import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProfileButton } from '../../src/components/ProfileMenu';
import { CalendarDatePicker } from '../../src/components/CalendarDatePicker';
import { cancelTaskNotifications } from '../../src/notifications';
import { getSchoolZone } from '../../src/settings';
import { ensureSchoolHolidaysForYear, addEvent, addTaskToEvent, CalendarEvent, deleteEvent, deleteTask, ensureFrenchEventsForYear, getEventsForMonth, getTasksForDay, getTasksForEvent, getTaskReminders, setTaskDone, updateEvent, Task, EventTypeTemplate, getEventTypeTemplates, applyEventTypeTemplateToEvent } from '../../src/database';

const keyFor = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const monthTitle = (date: Date) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date);
const dayTitle = (date: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00`));

export default function AgendaScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(keyFor(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasksByEvent, setTasksByEvent] = useState<Record<number, Task[]>>({});
  const [dayTasks, setDayTasks] = useState<Task[]>([]);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventTime, setNewEventTime] = useState('');
  const [timePickerVisible, setTimePickerVisible] = useState(false);
  const [pickerHour, setPickerHour] = useState('14');
  const [pickerMinute, setPickerMinute] = useState('00');
  const [newEventStartDate, setNewEventStartDate] = useState(keyFor(new Date()));
  const [newEventEndDate, setNewEventEndDate] = useState('');
  const [recurrence, setRecurrence] = useState<'none' | 'weekly' | 'monthly' | 'yearly'>('none');
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null);
  const [newTaskTitles, setNewTaskTitles] = useState<Record<number, string>>({});
  const [eventModal, setEventModal] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [savingTasks, setSavingTasks] = useState<Record<number, boolean>>({});
  const [schoolZone, setSchoolZone] = useState<'A' | 'B' | 'C'>('C');
  const [eventTypeTemplates, setEventTypeTemplates] = useState<EventTypeTemplate[]>([]);
  const [selectedEventTypeId, setSelectedEventTypeId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    const zone = await getSchoolZone(db);
    setSchoolZone(zone);
    setEventTypeTemplates(await getEventTypeTemplates(db));
    await ensureFrenchEventsForYear(db, month.getFullYear());
    await ensureSchoolHolidaysForYear(db, month.getFullYear(), zone);
    const rows = await getEventsForMonth(db, month.getFullYear(), month.getMonth());
    setEvents(rows);
    const pairs = await Promise.all(rows.map(async event => [event.id, await getTasksForEvent(db, event.id)] as const));
    setTasksByEvent(Object.fromEntries(pairs));
    const selectedDayTasks = await getTasksForDay(db, selectedDate);
    setDayTasks(selectedDayTasks);
  }, [db, month, selectedDate]);

  useFocusEffect(useCallback(() => {
    let active = true;
    refresh().catch(error => {
      console.error('Erreur lors du chargement de l’agenda', error);
      if (active) Alert.alert('Agenda indisponible', 'Impossible de charger les événements et les tâches. Réessaie en revenant sur cet écran.');
    });
    return () => { active = false; };
  }, [refresh]));


  const selectedEvents = useMemo(() => events.filter(event => event.date <= selectedDate && (event.end_date || event.date) >= selectedDate).sort((a, b) => { const priority = { personal: 0, french: 1, school: 2 }; return priority[a.source] - priority[b.source] || (a.start_time || '').localeCompare(b.start_time || '') || a.title.localeCompare(b.title, 'fr'); }), [events, selectedDate]);
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const mondayOffset = (first.getDay() + 6) % 7;
    const count = Math.ceil((mondayOffset + last.getDate()) / 7) * 7;
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(month.getFullYear(), month.getMonth(), index - mondayOffset + 1);
      return { date, key: keyFor(date), inMonth: date.getMonth() === month.getMonth() };
    });
  }, [month]);

  async function createEvent() {
    const title = newEventTitle.trim();
    if (!title || savingEvent) return;
    const time = newEventTime.trim();
    if (time && !/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
      Alert.alert('Heure invalide', 'Saisis une heure au format 9:30 ou 14:00.');
      return;
    }
    const startDate = newEventStartDate;
    const endDate = newEventEndDate.trim();
    if (endDate && (Number.isNaN(new Date(endDate + 'T12:00:00').getTime()) || endDate < startDate)) {
      Alert.alert('Date de fin invalide', 'Choisis une date de fin égale ou postérieure à la date de début.');
      return;
    }

    setSavingEvent(true);
    try {
      if (editingEvent) {
        await updateEvent(db, editingEvent.id, title, startDate, time || null, newEventEndDate.trim() || null);
      } else {
        const createdIds = await addEvent(db, title, startDate, time || null, newEventEndDate.trim() || null, recurrence);
        if (selectedEventTypeId !== null) {
          for (const eventId of createdIds) await applyEventTypeTemplateToEvent(db, selectedEventTypeId, eventId);
        }
      }
      setSelectedDate(startDate);
      setMonth(new Date(Number(startDate.slice(0,4)), Number(startDate.slice(5,7))-1, 1));
      setNewEventTitle('');
      setNewEventTime('');
      setNewEventEndDate('');
      setRecurrence('none');
      setSelectedEventTypeId(null);
      setEditingEvent(null);
      setEventModal(false);
      Keyboard.dismiss();
      await refresh();
    } catch (error) {
      console.error('Erreur lors de la création de l’événement', error);
      Alert.alert('Création impossible', 'L’événement n’a pas pu être enregistré. Réessaie.');
    } finally {
      setSavingEvent(false);
    }
  }

  async function createTask(event: CalendarEvent) {
    const title = (newTaskTitles[event.id] || '').trim();
    if (!title || savingTasks[event.id]) return;

    setSavingTasks(current => ({ ...current, [event.id]: true }));
    try {
      const today = keyFor(new Date());
      await addTaskToEvent(db, title, event.id, event.date < today ? today : event.date);
      setNewTaskTitles(current => ({ ...current, [event.id]: '' }));
      await refresh();
    } catch (error) {
      console.error('Erreur lors de l’ajout de la tâche à l’événement', error);
      Alert.alert('Ajout impossible', 'La tâche n’a pas pu être enregistrée. Réessaie.');
    } finally {
      setSavingTasks(current => ({ ...current, [event.id]: false }));
    }
  }

  async function toggleTask(task: Task) {
    try {
      await setTaskDone(db, task.id, !task.done);
      await refresh();
    } catch (error) {
      console.error('Erreur lors de la modification de la tâche', error);
      Alert.alert('Modification impossible', 'Cette tâche ne peut pas être modifiée car sa journée est clôturée.');
    }
  }

  function removeEvent(event: CalendarEvent) {
    if (event.source !== 'personal') return;
    Alert.alert('Supprimer cet événement ?', event.title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try {
          const eventTasks = await getTasksForEvent(db, event.id);
          const reminders = (await Promise.all(eventTasks.map(task => getTaskReminders(db, task.id)))).flat();
          await deleteEvent(db, event.id);
          await cancelTaskNotifications(reminders.map(reminder => reminder.notification_id));
          await refresh();
        } catch (error) {
          console.error('Erreur lors de la suppression de l’événement', error);
          Alert.alert('Suppression impossible', 'Cet événement contient peut-être des tâches liées à une journée clôturée.');
        }
      }}
    ]);
  }

  function changeMonth(offset: number) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    const currentDay = Number(selectedDate.slice(8, 10));
    const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
    const nextDay = Math.min(currentDay, lastDay);
    setMonth(nextMonth);
    setSelectedDate(keyFor(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), nextDay)));
  }

  const weekDays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.keyboardAvoid} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardDismissMode="on-drag" contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <Text style={styles.brand}>Memento</Text>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Gérer les événements types" onPress={() => router.push("/event-types")} style={styles.eventTypesButton}><Ionicons name="copy-outline" size={19} color="#247FA8" /></Pressable>
            <ProfileButton />
          </View>
        </View>
        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <Text style={styles.title}>Agenda</Text>
            <Text style={styles.subtitle}>Organise tes journées sereinement</Text>
          </View>
          <View style={styles.heroArt} accessibilityLabel="Illustration d’un calendrier">
            <View style={styles.heroGlow}/>
            <View style={styles.heroPlantLeft}/>
            <View style={styles.heroPlantRight}/>
            <View style={styles.heroCalendar}>
              <View style={styles.heroCalendarTop}/>
              <View style={styles.heroRingOne}/>
              <View style={styles.heroRingTwo}/>
              <View style={styles.heroTiles}>
                <View style={styles.heroTile}><Ionicons name="checkmark" size={15} color="#247FA8"/></View>
                <View style={styles.heroTile}/>
                <View style={styles.heroTile}><Ionicons name="checkmark" size={15} color="#247FA8"/></View>
                <View style={styles.heroTile}><Ionicons name="checkmark" size={15} color="#247FA8"/></View>
                <View style={styles.heroTile}/>
                <View style={styles.heroTile}/>
              </View>
            </View>
          </View>
        </View>
        <View style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <Pressable onPress={() => changeMonth(-1)} style={styles.monthButton}>
              <Ionicons name="chevron-back" size={20} color="#202B45" />
            </Pressable>
            <Text style={styles.monthTitle}>{monthTitle(month)}</Text>
            <Pressable onPress={() => changeMonth(1)} style={styles.monthButton}>
              <Ionicons name="chevron-forward" size={20} color="#202B45" />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {weekDays.map((day, index) => <Text key={index} style={styles.weekDay}>{day}</Text>)}
            {days.map(({ date, key, inMonth }) => {
              const dayEvents = events.filter(event => event.date <= key && (event.end_date || event.date) >= key);
              const count = dayEvents.length;
              // Une seule bande par catégorie et par jour : jamais deux bandes orange/vertes/bleues superposées.
              const rangeEvents = (['school', 'personal', 'french'] as const)
                .map(source => dayEvents.find(event => event.source === source && !!event.end_date && event.end_date > event.date)
                  || dayEvents.find(event => event.source === source))
                .filter((event): event is CalendarEvent => !!event);
              const selected = selectedDate === key;
              const today = key === keyFor(new Date());
              return (
                <Pressable key={key} onPress={() => { setSelectedDate(key); if (!inMonth) setMonth(new Date(date.getFullYear(), date.getMonth(), 1)); }} style={styles.dayCell}>
                  <View style={[styles.dayCircle, selected && styles.daySelected, today && !selected && styles.dayToday]}>
                    <Text style={[styles.dayText, !inMonth && styles.dayOutside, selected && styles.daySelectedText]}>{date.getDate()}</Text>
                  </View>
                  {rangeEvents.length > 0 ? (
                    <View style={styles.rangeTracks}>
                      {rangeEvents.map(event => (
                        <View key={event.source} style={[
                          styles.rangePill,
                          event.source === 'school' ? styles.rangeSchool : event.source === 'personal' ? styles.rangePersonal : styles.rangeFrench,
                          event.date === key && styles.rangeStart,
                          (event.end_date || event.date) === key && styles.rangeEnd,
                        ]} />
                      ))}
                    </View>
                  ) : (
                    <View style={styles.dots}>
                      {count > 0 ? <View style={[styles.eventDot, selected && styles.eventDotSelected]} /> : null}
                      {count > 1 ? <View style={[styles.eventDot, selected && styles.eventDotSelected]} /> : null}
                      {count > 2 ? <Text style={styles.moreDot}>+</Text> : null}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}><View style={styles.legendFrench} /><Text style={styles.legendText}>Fêtes françaises</Text></View>
            <View style={styles.legendItem}><View style={styles.legendPersonal} /><Text style={styles.legendText}>Mes événements</Text></View>
            <View style={styles.legendItem}><View style={styles.legendSchool} /><Text style={styles.legendText}>Zone {schoolZone}</Text></View>
          </View>
        </View>

        <View style={styles.eventsHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>{dayTitle(selectedDate)}</Text>
            <Text style={styles.sectionSubtitle}>{selectedEvents.length} événement{selectedEvents.length > 1 ? 's' : ''}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setEditingEvent(null); setNewEventTitle(''); setNewEventTime(''); setNewEventStartDate(selectedDate); setNewEventEndDate(''); setRecurrence('none'); setSelectedEventTypeId(null); setEventModal(true); }} style={styles.addEventButton}>
            <Ionicons name="add" size={18} color="#fff" /><Text style={styles.addEventText}>Événement</Text>
          </Pressable>
        </View>

        {selectedEvents.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="calendar-clear-outline" size={25} color="#8792A8" />
            <Text style={styles.emptyTitle}>Rien de prévu</Text>
            <Text style={styles.emptyText}>Ajoute un événement à cette date.</Text>
          </View>
        ) : selectedEvents.map(event => {
          const tasks = tasksByEvent[event.id] || [];
          const completed = tasks.filter(task => task.done).length;
          return (
            <View key={event.id} style={styles.eventCard}>
              <View style={styles.eventTop}>
                <View style={[styles.eventMarker, event.source === 'french' ? styles.frenchMarker : event.source === 'school' ? styles.schoolMarker : styles.personalMarker]} />
                <View style={[styles.eventIconTile, event.source === 'french' ? styles.frenchIconTile : event.source === 'school' ? styles.schoolIconTile : styles.personalIconTile]}>
                  <Ionicons name={event.source === 'school' ? 'school-outline' : event.source === 'french' ? 'sparkles-outline' : 'calendar-outline'} size={23} color={event.source === 'school' ? '#D58C19' : event.source === 'french' ? '#247FA8' : '#23966A'}/>
                </View>
                <Pressable style={{ flex: 1 }} onPress={() => { if (event.recurrence_group_id || (event.recurrence_frequency && event.recurrence_frequency !== 'none')) setDetailEvent(event); else { setEditingEvent(event); setNewEventTitle(event.title); setNewEventTime(event.start_time || ''); setNewEventStartDate(event.date); setNewEventEndDate(event.end_date || ''); setSelectedDate(event.date); setEventModal(true); } }} accessibilityRole="button" accessibilityLabel={`Ouvrir ${event.title}`}>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  {event.start_time ? <Text style={styles.eventTime}>{event.start_time}</Text> : null}
                  <Text style={styles.eventType}>{event.source === 'french' ? (event.category === 'holiday' ? 'Jour férié' : 'Fête traditionnelle') : event.source === 'school' ? `Vacances scolaires · zone ${schoolZone}` : 'Événement personnel'}</Text>
                </Pressable>
                {(event.recurrence_group_id || (event.recurrence_frequency && event.recurrence_frequency !== 'none')) ? <Pressable onPress={() => setDetailEvent(event)} hitSlop={10} style={styles.eventInfoButton}><Ionicons name="repeat" size={19} color="#247FA8"/></Pressable> : null}
                {event.source === 'personal' ? (
                  <Pressable onPress={() => removeEvent(event)} hitSlop={10}><Ionicons name="trash-outline" size={18} color="#A1A9B8" /></Pressable>
                ) : null}
              </View>
              <View style={styles.taskHeader}>
                <Text style={styles.taskSection}>Tâches associées</Text>
              </View>
              {tasks.map(task => (
                <View key={task.id} style={styles.taskRow}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: task.done }}
                    accessibilityLabel={task.done ? "Marquer comme à faire" : "Marquer comme terminée"}
                    onPress={() => toggleTask(task)}
                    style={[styles.checkbox, task.done && styles.checkboxDone]}
                  >
                    {task.done ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                  </Pressable>
                  <Pressable
                    style={styles.taskTitleButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Modifier ${task.title}`}
                    onPress={() => router.push(`/task/${task.id}`)}
                  >
                    <Text style={[styles.taskText, task.done && styles.taskDone]}>{task.title}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer ${task.title}`}
                    onPress={async () => {
                      const reminders = await getTaskReminders(db, task.id);
                      await cancelTaskNotifications(reminders.map(reminder => reminder.notification_id));
                      try {
                        await deleteTask(db, task.id);
                        await refresh();
                      } catch (error) {
                        console.error('Erreur lors de la suppression de la tâche', error);
                        Alert.alert('Suppression impossible', 'Cette tâche ne peut pas être supprimée car sa journée est clôturée.');
                      }
                    }}
                    hitSlop={8}
                    style={styles.deleteTaskButton}
                  >
                    <Ionicons name="trash-outline" size={17} color="#929BAD" />
                  </Pressable>
                </View>
              ))}
              <View style={styles.taskAdd}>
                <TextInput value={newTaskTitles[event.id] || ''} onChangeText={value => setNewTaskTitles(current => ({ ...current, [event.id]: value }))}
                  placeholder="Ajouter une tâche à cet événement…" placeholderTextColor="#A0A8B7"
                  onSubmitEditing={() => createTask(event)} returnKeyType="done" style={styles.taskInput} maxLength={180} />
                <Pressable accessibilityRole="button" disabled={!!savingTasks[event.id]} onPress={() => createTask(event)} style={[styles.taskAddButton, !!savingTasks[event.id] && { opacity: 0.45 }]}>
                  <Ionicons name="add" size={19} color="#247FA8" />
                </Pressable>
              </View>
            </View>
          );
        })}

        {dayTasks.some(task => task.done) ? (
          <View style={styles.completedCard}>
            <View style={styles.completedHeader}>
              <Ionicons name="checkmark-done-circle" size={19} color="#27A66F" />
              <Text style={styles.completedTitle}>Tâches terminées · {dayTasks.filter(task => task.done).length}</Text>
            </View>
            {dayTasks.filter(task => task.done).map(task => (
              <View key={task.id} style={styles.completedTask}>
                <Ionicons name="checkmark-circle" size={17} color="#27A66F" />
                <Text style={styles.completedTaskText}>{task.title}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={eventModal} transparent animationType="fade" onRequestClose={() => { setEventModal(false); setEditingEvent(null); }}>
        <View style={styles.modalBackdrop}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{editingEvent ? 'Modifier l’événement' : 'Nouvel événement'}</Text>
              <Text style={styles.modalDate}>Choisis les dates de l’événement</Text>
              <TextInput value={newEventTitle} onChangeText={setNewEventTitle} placeholder="Nom de l’événement"
                placeholderTextColor="#A0A8B7" autoFocus maxLength={120} returnKeyType="next" style={styles.modalInput} />
              <Pressable accessibilityRole="button" accessibilityLabel="Choisir l’heure de l’événement" onPress={() => {
                const match = /^(\\d{2}):(\\d{2})$/.exec(newEventTime);
                setPickerHour(match ? match[1] : '14');
                setPickerMinute(match ? match[2] : '00');
                Keyboard.dismiss();
                setTimePickerVisible(true);
              }} style={[styles.modalInput, styles.timePickerTrigger]}>
                <Text style={newEventTime ? styles.timePickerValue : styles.timePickerPlaceholder}>{newEventTime || 'Heure (facultatif)'}</Text>
                <Ionicons name="time-outline" size={20} color="#247FA8" />
              </Pressable>
              <CalendarDatePicker label="Date de début" value={newEventStartDate} onChange={value => { setNewEventStartDate(value); if (newEventEndDate && newEventEndDate < value) setNewEventEndDate(''); }} />
              <CalendarDatePicker label="Date de fin (facultatif)" value={newEventEndDate} minDate={newEventStartDate} onChange={setNewEventEndDate} />
              {!editingEvent && eventTypeTemplates.length ? <>
                <Text style={styles.formLabel}>Modèle d’événement (facultatif)</Text>
                <View style={styles.repeatChoices}>
                  <Pressable onPress={() => setSelectedEventTypeId(null)} style={[styles.repeatChoice, selectedEventTypeId === null && styles.repeatChoiceSelected]}>
                    <Text style={[styles.repeatChoiceText, selectedEventTypeId === null && styles.repeatChoiceTextSelected]}>Aucun</Text>
                  </Pressable>
                  {eventTypeTemplates.map(template => (
                    <Pressable key={template.id} onPress={() => setSelectedEventTypeId(template.id)} style={[styles.repeatChoice, selectedEventTypeId === template.id && styles.repeatChoiceSelected]}>
                      <Text style={[styles.repeatChoiceText, selectedEventTypeId === template.id && styles.repeatChoiceTextSelected]}>{template.name} · {template.tasks.length}</Text>
                    </Pressable>
                  ))}
                </View>
                {selectedEventTypeId !== null ? <Text style={styles.helperText}>Les tâches du modèle seront copiées dans chaque occurrence comme des tâches indépendantes.</Text> : null}
              </> : null}
              {!editingEvent ? <>
                <Text style={styles.formLabel}>Répétition</Text>
                <View style={styles.repeatChoices}>
                  {([{value:'none',label:'Aucune'},{value:'weekly',label:'Chaque semaine'},{value:'monthly',label:'Chaque mois'},{value:'yearly',label:'Chaque année'}] as const).map(item => (
                    <Pressable key={item.value} onPress={() => setRecurrence(item.value)} style={[styles.repeatChoice, recurrence === item.value && styles.repeatChoiceSelected]}>
                      <Text style={[styles.repeatChoiceText, recurrence === item.value && styles.repeatChoiceTextSelected]}>{item.label}</Text>
                    </Pressable>
                  ))}
                </View>
                {recurrence !== 'none' ? <Text style={styles.helperText}>Les occurrences seront créées automatiquement pour les 5 prochaines années.</Text> : null}
              </> : <Text style={styles.helperText}>La modification concerne uniquement cette occurrence de la série.</Text>}
              <View style={styles.modalActions}>
                <Pressable onPress={() => { setEventModal(false); setEditingEvent(null); setNewEventTitle(''); setNewEventTime(''); setNewEventStartDate(selectedDate); setNewEventEndDate(''); setRecurrence('none'); }} style={styles.cancelButton}><Text style={styles.cancelText}>Annuler</Text></Pressable>
                <Pressable accessibilityRole="button" disabled={savingEvent || !newEventTitle.trim()} onPress={createEvent} style={[styles.saveButton, (savingEvent || !newEventTitle.trim()) && { opacity: 0.45 }]}><Text style={styles.saveText}>{savingEvent ? 'Enregistrement…' : editingEvent ? 'Enregistrer' : 'Créer'}</Text></Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={timePickerVisible} transparent animationType="fade" onRequestClose={() => setTimePickerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.timePickerCard}>
            <Text style={styles.modalTitle}>Choisir une heure</Text>
            <Text style={styles.modalDate}>Sélectionne l’heure et les minutes</Text>
            <View style={styles.timeColumns}>
              <View style={styles.timeColumn}>
                <Text style={styles.timeColumnLabel}>HEURE</Text>
                <ScrollView style={styles.timeOptions} showsVerticalScrollIndicator={false}>
                  {Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0')).map(value => (
                    <Pressable key={value} onPress={() => setPickerHour(value)} style={[styles.timeOption, pickerHour === value && styles.timeOptionSelected]}>
                      <Text style={[styles.timeOptionText, pickerHour === value && styles.timeOptionTextSelected]}>{value}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
              <View style={styles.timeColumn}>
                <Text style={styles.timeColumnLabel}>MINUTES</Text>
                <View style={styles.minuteOptions}>
                  {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map(value => (
                    <Pressable key={value} onPress={() => setPickerMinute(value)} style={[styles.timeOption, pickerMinute === value && styles.timeOptionSelected]}>
                      <Text style={[styles.timeOptionText, pickerMinute === value && styles.timeOptionTextSelected]}>{value}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
            <View style={styles.modalActions}>
              <Pressable onPress={() => { setNewEventTime(''); setTimePickerVisible(false); }} style={styles.cancelButton}><Text style={styles.cancelText}>Sans heure</Text></Pressable>
              <Pressable onPress={() => { setNewEventTime(pickerHour + ':' + pickerMinute); setTimePickerVisible(false); }} style={styles.saveButton}><Text style={styles.saveText}>Valider</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!detailEvent} transparent animationType="fade" onRequestClose={() => setDetailEvent(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.detailModalCard}>
            {detailEvent ? <>
              <View style={styles.detailHero}>
                <View style={styles.detailHeroIcon}><Ionicons name="repeat" size={30} color="#247FA8"/></View>
                <Pressable onPress={() => setDetailEvent(null)} hitSlop={12} style={styles.detailClose}><Ionicons name="close" size={22} color="#26344D"/></Pressable>
              </View>
              <View style={styles.recurringBadge}><Ionicons name="repeat" size={14} color="#247FA8"/><Text style={styles.recurringBadgeText}>ÉVÉNEMENT RÉCURRENT</Text></View>
              <Text style={styles.modalTitle}>{detailEvent.title}</Text>
              <View style={styles.detailMetaRow}><Ionicons name="calendar-outline" size={18} color="#718099"/><Text style={styles.detailMetaText}>{dayTitle(detailEvent.date)}{detailEvent.end_date ? ` – ${dayTitle(detailEvent.end_date)}` : ''}</Text></View>
              {detailEvent.start_time ? <View style={styles.detailMetaRow}><Ionicons name="time-outline" size={18} color="#718099"/><Text style={styles.detailMetaText}>{detailEvent.start_time}</Text></View> : null}
              <View style={styles.detailMetaRow}><Ionicons name="pricetag-outline" size={18} color="#718099"/><Text style={styles.detailMetaText}>Événement personnel</Text></View>
              <View style={styles.detailSeparator}/>
              <Text style={styles.detailSectionTitle}>Modifier</Text>
              <Pressable onPress={() => { setDetailEvent(null); setEditingEvent(detailEvent); setNewEventTitle(detailEvent.title); setNewEventTime(detailEvent.start_time || ''); setNewEventStartDate(detailEvent.date); setNewEventEndDate(detailEvent.end_date || ''); setSelectedDate(detailEvent.date); setEventModal(true); }} style={styles.detailOption}>
                <View style={styles.detailOptionIcon}><Ionicons name="calendar-outline" size={21} color="#247FA8"/></View>
                <View style={styles.detailOptionCopy}><Text style={styles.detailOptionTitle}>Cette occurrence uniquement</Text><Text style={styles.detailOptionHint}>Modifier seulement cette date</Text></View>
                <Ionicons name="chevron-forward" size={20} color="#718099"/>
              </Pressable>
              <Pressable onPress={() => { const groupId = detailEvent.recurrence_group_id; setDetailEvent(null); if (groupId) router.push(`/event-series/${encodeURIComponent(groupId)}`); }} style={styles.detailOption}>
                <View style={styles.detailOptionIcon}><Ionicons name="repeat" size={21} color="#247FA8"/></View>
                <View style={styles.detailOptionCopy}><Text style={styles.detailOptionTitle}>Toute la série</Text><Text style={styles.detailOptionHint}>Modifier toutes les occurrences</Text></View>
                <Ionicons name="chevron-forward" size={20} color="#718099"/>
              </Pressable>
              <View style={styles.detailFooter}>
                <Pressable onPress={() => { setDetailEvent(null); removeEvent(detailEvent); }} style={styles.detailDelete}><Ionicons name="trash-outline" size={17} color="#C83D3D"/><Text style={styles.detailDeleteText}>Supprimer</Text></Pressable>
                <Pressable onPress={() => setDetailEvent(null)} style={styles.detailCloseButton}><Text style={styles.detailCloseText}>Fermer</Text></Pressable>
              </View>
            </> : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F9FC' },
  keyboardAvoid: { flex: 1 },
  container: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 16 : 12, paddingBottom: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4, marginBottom: 4 },
  brand: { color: '#17466A', fontSize: 23, fontWeight: '900', letterSpacing: -0.8 },
  hero: { minHeight: 125, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  heroCopy: { flex: 1, minWidth: 0, zIndex: 2 },
  subtitle: { color: '#718099', fontSize: 13, lineHeight: 18, marginTop: -10, maxWidth: 210 },
  heroArt: { width: 170, height: 125, position: 'relative', alignItems: 'center', justifyContent: 'flex-end', marginLeft: -20 },
  heroGlow: { position: 'absolute', width: 155, height: 105, borderRadius: 60, backgroundColor: '#DFF1FA', right: 4, bottom: 4 },
  heroCalendar: { width: 105, height: 91, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#B8DCEC', borderRadius: 12, overflow: 'hidden', transform: [{ rotate: '-3deg' }], marginBottom: 8, elevation: 2 },
  heroCalendarTop: { height: 20, backgroundColor: '#247FA8' },
  heroRingOne: { position: 'absolute', zIndex: 3, top: -5, left: 20, width: 8, height: 19, borderWidth: 3, borderColor: '#176D94', borderRadius: 5 },
  heroRingTwo: { position: 'absolute', zIndex: 3, top: -5, right: 20, width: 8, height: 19, borderWidth: 3, borderColor: '#176D94', borderRadius: 5 },
  heroTiles: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', padding: 8, gap: 5 },
  heroTile: { width: 23, height: 20, borderRadius: 4, backgroundColor: '#E4F2F8', alignItems: 'center', justifyContent: 'center' },
  heroPlantLeft: { position: 'absolute', left: 7, bottom: 24, width: 32, height: 13, borderRadius: 20, backgroundColor: '#8CCBAE', transform: [{ rotate: '-38deg' }] },
  heroPlantRight: { position: 'absolute', right: 0, bottom: 35, width: 35, height: 13, borderRadius: 20, backgroundColor: '#72B99C', transform: [{ rotate: '-55deg' }] },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eventTypesButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#E6F3F9', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#202B45', fontSize: 34, lineHeight: 39, fontWeight: '800', letterSpacing: -1.1, marginBottom: 13 },
  calendarCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDEAF2', borderRadius: 24, padding: 17, shadowColor: '#6B9BB7', shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  monthButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#EDF6FB', alignItems: 'center', justifyContent: 'center' },
  monthTitle: { color: '#202B45', fontSize: 16, fontWeight: '800', textTransform: 'capitalize' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekDay: { width: '14.2857%', textAlign: 'center', color: '#929BAD', fontSize: 11, fontWeight: '800', paddingBottom: 8 },
  dayCell: { width: '14.2857%', minHeight: 61, alignItems: 'center', paddingTop: 2 },
  dayCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: '#247FA8' },
  dayToday: { borderWidth: 1.5, borderColor: '#247FA8' },
  dayText: { color: '#202B45', fontSize: 13, fontWeight: '600' },
  dayOutside: { color: '#C4CAD5' },
  daySelectedText: { color: '#fff', fontWeight: '800' },
  dots: { height: 9, flexDirection: 'row', alignItems: 'center', gap: 2 },
  eventDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#247FA8' },
  eventDotSelected: { backgroundColor: '#fff' },
  moreDot: { color: '#247FA8', fontSize: 8, fontWeight: '800' },
  rangeTracks: { width: '100%', gap: 2, marginTop: 2 },
  rangePill: { width: '100%', height: 5 },
  rangeStart: { borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  rangeEnd: { borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  rangeSchool: { backgroundColor: '#E5A33B' },
  rangePersonal: { backgroundColor: '#27A66F' },
  rangeFrench: { backgroundColor: '#247FA8' },
  legend: { flexDirection: 'row', gap: 18, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F0F2F6', marginTop: 5 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendFrench: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#247FA8' },
  legendPersonal: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#27A66F' },
  legendSchool: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#E5A33B' },
  legendText: { color: '#758096', fontSize: 10, fontWeight: '600' },
  eventsHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 12, gap: 10 },
  sectionTitle: { color: '#202B45', fontSize: 18, fontWeight: '800', textTransform: 'capitalize' },
  sectionSubtitle: { color: '#929BAD', fontSize: 12, marginTop: 3 },
  addEventButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#247FA8', borderRadius: 15, paddingHorizontal: 14, paddingVertical: 12 },
  addEventText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  empty: { backgroundColor: '#fff', borderWidth: 1, borderStyle: 'dashed', borderColor: '#D9DEEA', borderRadius: 18, alignItems: 'center', padding: 25 },
  emptyTitle: { color: '#202B45', fontSize: 16, fontWeight: '700', marginTop: 9 },
  emptyText: { color: '#758096', fontSize: 12, marginTop: 4 },
  completedCard: { backgroundColor: '#EAF6EF', borderWidth: 1, borderColor: '#D8EFE1', borderRadius: 18, padding: 15, marginBottom: 14 },
  completedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  completedTitle: { color: '#246B4C', fontSize: 13, fontWeight: '800' },
  completedTask: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  completedTaskText: { flex: 1, color: '#527361', fontSize: 13, textDecorationLine: 'line-through' },
  eventCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDEAF2', borderRadius: 20, padding: 13, marginBottom: 11, shadowColor: '#6B9BB7', shadowOpacity: 0.05, shadowRadius: 8, elevation: 1 },
  eventTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  eventIconTile: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  frenchIconTile: { backgroundColor: '#E4F2F8' },
  schoolIconTile: { backgroundColor: '#FFF0D5' },
  personalIconTile: { backgroundColor: '#DDF5EA' },
  eventInfoButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EFF6FB', alignItems: 'center', justifyContent: 'center' },
  eventMarker: { width: 9, height: 34, borderRadius: 5 },
  frenchMarker: { backgroundColor: '#247FA8' },
  personalMarker: { backgroundColor: '#27A66F' },
  schoolMarker: { backgroundColor: '#E5A33B' },
  eventTitle: { color: '#202B45', fontSize: 15, fontWeight: '800' },
  eventTime: { color: '#247FA8', fontSize: 12, fontWeight: '700', marginTop: 3 },
  eventType: { color: '#929BAD', fontSize: 11, marginTop: 3 },
  taskHeader: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, marginBottom: 7 },
  taskSection: { color: '#758096', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.7 },
  taskCount: { color: '#929BAD', fontSize: 11, fontWeight: '700' },
  taskRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#F5F9FC', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 11, marginTop: 7 },
  checkbox: { width: 23, height: 23, borderRadius: 8, borderWidth: 1.7, borderColor: '#CBD2DF', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  checkboxDone: { backgroundColor: '#27A66F', borderColor: '#27A66F' },
  taskTitleButton: { flex: 1, minWidth: 0, minHeight: 38, justifyContent: 'center' },
  taskText: { color: '#202B45', fontSize: 14, lineHeight: 19, fontWeight: '600' },
  taskDone: { color: '#929BAD', textDecorationLine: 'line-through' },
  deleteTaskButton: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#EEF0F5', alignItems: 'center', justifyContent: 'center' },
  taskAdd: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E4EDF3', borderRadius: 11, paddingLeft: 10, paddingRight: 5, marginTop: 9 },
  taskInput: { flex: 1, minWidth: 0, color: '#202B45', fontSize: 12, paddingVertical: 9 },
  taskAddButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20,30,50,0.35)', justifyContent: 'center', padding: 22 },
  modalScroll: { flexGrow: 1, justifyContent: 'center' },
  formLabel: { color: '#758096', fontSize: 11, fontWeight: '800', marginTop: 13, marginBottom: 6 },
  repeatChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  repeatChoice: { borderWidth: 1, borderColor: '#E1E5EE', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  repeatChoiceSelected: { backgroundColor: '#E6F3F9', borderColor: '#247FA8' },
  repeatChoiceText: { color: '#758096', fontSize: 11, fontWeight: '700' },
  repeatChoiceTextSelected: { color: '#247FA8' },
  helperText: { color: '#929BAD', fontSize: 11, lineHeight: 16, marginTop: 10 },
  detailInfo: { color: '#46516A', fontSize: 13, marginTop: 8 },
  detailModalCard: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 0, overflow: 'hidden', shadowColor: '#173A54', shadowOpacity: 0.18, shadowRadius: 24, elevation: 12 },
  detailHero: { height: 94, backgroundColor: '#E4F3FA', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' },
  detailHeroIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CDE6F1' },
  detailClose: { position: 'absolute', right: 15, top: 14, width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  recurringBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E7F4FA', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7, marginHorizontal: 20, marginTop: 17 },
  recurringBadgeText: { color: '#247FA8', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  modalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20 },
  modalTitle: { color: '#202B45', fontSize: 19, fontWeight: '800' },
  detailMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginHorizontal: 22, marginTop: 13 },
  detailMetaText: { color: '#526078', fontSize: 14, fontWeight: '600' },
  detailSeparator: { height: 1, backgroundColor: '#E9EFF4', marginHorizontal: 20, marginTop: 20, marginBottom: 17 },
  detailSectionTitle: { color: '#202B45', fontSize: 16, fontWeight: '900', marginHorizontal: 20, marginBottom: 10 },
  detailOption: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#F0F7FB', borderRadius: 16, marginHorizontal: 16, marginTop: 8, padding: 12 },
  detailOptionIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  detailOptionCopy: { flex: 1 },
  detailOptionTitle: { color: '#26344D', fontSize: 13, fontWeight: '800' },
  detailOptionHint: { color: '#718099', fontSize: 11, marginTop: 3 },
  detailFooter: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 17, marginTop: 8, borderTopWidth: 1, borderTopColor: '#EDF1F5' },
  detailDelete: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, borderWidth: 1, borderColor: '#F0C8CB', backgroundColor: '#FFF8F8' },
  detailDeleteText: { color: '#C83D3D', fontSize: 13, fontWeight: '800' },
  detailCloseButton: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#EDF3F7' },
  detailCloseText: { color: '#26344D', fontSize: 13, fontWeight: '800' },
  modalDate: { color: '#758096', fontSize: 12, marginTop: 5, marginBottom: 15, textTransform: 'capitalize' },
  modalInput: { borderWidth: 1, borderColor: '#E1E5EE', borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, color: '#202B45', fontSize: 14 },
  timePickerTrigger: { marginTop: 9, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timePickerValue: { color: '#202B45', fontSize: 14 },
  timePickerPlaceholder: { color: '#A0A8B7', fontSize: 14 },
  timePickerCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, maxHeight: '80%' },
  timeColumns: { flexDirection: 'row', gap: 14 },
  timeColumn: { flex: 1, minWidth: 0 },
  timeColumnLabel: { color: '#929BAD', fontSize: 10, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  timeOptions: { maxHeight: 250 },
  minuteOptions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 },
  timeOption: { minWidth: 42, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 9, alignItems: 'center', backgroundColor: '#F7F8FB' },
  timeOptionSelected: { backgroundColor: '#E6F3F9', borderWidth: 1, borderColor: '#247FA8' },
  timeOptionText: { color: '#46516A', fontSize: 14, fontWeight: '700' },
  timeOptionTextSelected: { color: '#247FA8' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 17 },
  cancelButton: { paddingHorizontal: 14, paddingVertical: 11 },
  cancelText: { color: '#758096', fontSize: 13, fontWeight: '700' },
  saveButton: { backgroundColor: '#247FA8', borderRadius: 11, paddingHorizontal: 18, paddingVertical: 11 },
  saveText: { color: '#fff', fontSize: 13, fontWeight: '800' },
});
