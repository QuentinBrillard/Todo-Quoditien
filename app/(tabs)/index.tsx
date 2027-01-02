import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Alert, Animated, FlatList, Keyboard, PanResponder, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CalendarEvent, Task, addTask, deferTaskForToday, deleteTask, getDailyCycle, getDeferredTasksForToday, getEventsForDay, getTaskReminders, getTasksForToday, openBonjourCycle, restoreDeferredTaskForToday, rolloverOpenTasks, setTaskDone } from '../../src/database';
import { useFocusEffect, useRouter } from 'expo-router';
import { getDailyMantra } from '../../src/mantras';
import { ProfileButton } from '../../src/components/ProfileMenu';
import { cancelTaskNotifications } from '../../src/notifications';
import { getSetting, setSetting } from '../../src/settings';

const dateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

type SwipeableTaskRowProps = {
  children: React.ReactNode;
  disabled: boolean;
  onDefer: () => void;
};

function SwipeableTaskRow({ children, disabled, onDefer }: SwipeableTaskRowProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const onDeferRef = useRef(onDefer);
  const disabledRef = useRef(disabled);
  onDeferRef.current = onDefer;
  disabledRef.current = disabled;

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) =>
      !disabledRef.current && gesture.dx < -12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onPanResponderMove: (_, gesture) => {
      translateX.setValue(Math.max(-125, Math.min(0, gesture.dx)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx <= -82 || gesture.vx <= -0.75) {
        Animated.timing(translateX, { toValue: -420, duration: 150, useNativeDriver: true }).start(() => {
          onDeferRef.current();
        });
      } else {
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true, tension: 90, friction: 12 }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    },
    onPanResponderTerminationRequest: () => false,
  })).current;

  return (
    <View style={styles.swipeContainer}>
      <View pointerEvents="none" style={styles.swipeAction}>
        <Ionicons name="arrow-undo" size={19} color="#FFFFFF" />
        <Text style={styles.swipeActionText}>Reporter</Text>
      </View>
      <Animated.View {...panResponder.panHandlers} style={{ transform: [{ translateX }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

export default function HomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deferredTasks, setDeferredTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [newTask, setNewTask] = useState('');
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [today, setToday] = useState(dateKey());
  const firstLaunchInitialization = useRef<Promise<void> | null>(null);

  const headingDate = useMemo(() => new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long'
  }).format(new Date(`${today}T12:00:00`)), [today]);

  const dailyMantra = useMemo(() => getDailyMantra(new Date(`${today}T12:00:00`)), [today]);

  const refresh = useCallback(async () => {
    const currentDay = dateKey();
    setToday(currentDay);
    // Le premier lancement est identifié par un réglage persistant, pas par daily_cycles :
    // cette table peut déjà contenir des lignes créées par une ancienne version.
    if (!firstLaunchInitialization.current) {
      firstLaunchInitialization.current = (async () => {
        const initialized = await getSetting(db, 'first_home_initialization_done', 'false');
        if (initialized !== 'true') {
          await openBonjourCycle(db, currentDay);
          await setSetting(db, 'first_home_initialization_done', 'true');
        }
      })();
    }
    await firstLaunchInitialization.current;
    // Filet de sécurité : récupère les tâches en retard à chaque retour sur Aujourd'hui,
    // même si le cycle Bonjour avait déjà été marqué comme traité.
    await rolloverOpenTasks(db, currentDay);
    const cycle = await getDailyCycle(db, currentDay);
    if (!cycle.greeted) { router.replace('/bonjour'); return; }
    setLocked(cycle.locked);
    const [rows, deferredRows, dayEvents] = await Promise.all([
      getTasksForToday(db, currentDay),
      getDeferredTasksForToday(db, currentDay),
      getEventsForDay(db, currentDay),
    ]);
    setTasks(rows);
    setDeferredTasks(deferredRows);
    setEvents(dayEvents);
    setLoading(false);
  }, [db, router]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);


  async function onAdd() {
    const title = newTask.trim();
    if (!title || locked) return;
    await addTask(db, title, today);
    setNewTask('');
    Keyboard.dismiss();
    await refresh();
  }

  async function onToggle(task: Task) {
    if (locked) return;
    await setTaskDone(db, task.id, !task.done);
    await refresh();
  }

  async function onDefer(task: Task) {
    if (locked || task.done) return;
    try {
      await deferTaskForToday(db, task.id, today);
      await refresh();
    } catch (error) {
      Alert.alert('Report impossible', 'Cette tâche ne peut pas être reportée pour le moment.');
      await refresh();
    }
  }

  async function onRestoreDeferred(task: Task) {
    if (locked) return;
    try {
      await restoreDeferredTaskForToday(db, task.id, today);
      await refresh();
    } catch {
      Alert.alert('Restauration impossible', 'La tâche n’a pas pu être remise dans Mes tâches.');
    }
  }

  function confirmDelete(task: Task) {
    if (locked) return;
    Alert.alert('Supprimer cette tâche ?', task.title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        const reminders = await getTaskReminders(db, task.id);
        await cancelTaskNotifications(reminders.map(reminder => reminder.notification_id));
        await deleteTask(db, task.id);
        await refresh();
      }}
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <FlatList
          data={tasks}
          showsVerticalScrollIndicator={false}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View>
              <View style={styles.header}>
                <View style={styles.topBar}>
                  <Text style={styles.brand}>Memento</Text>
                  <ProfileButton />
                </View>
                <View style={styles.dateIllustration}>
                  <View style={styles.illustrationSun} />
                  <View style={styles.illustrationCloudOne} />
                  <View style={styles.illustrationCloudTwo} />
                  <View style={styles.illustrationHillBack} />
                  <View style={styles.illustrationHillFront} />
                  <View style={styles.illustrationBoat}>
                    <View style={styles.boatMast}/>
                    <View style={styles.boatSailBack}/>
                    <View style={styles.boatSailFront}/>
                    <View style={styles.boatHull}/>
                    <View style={styles.boatDeck}/>
                  </View>
                  <View style={styles.waveFoamOne}/>
                  <View style={styles.waveFoamTwo}/>
                  <View style={styles.dateContent}>
                    <Text style={styles.dateEyebrow}>AUJOURD’HUI</Text>
                    <Text style={styles.date}>{headingDate}</Text>
                  </View>
                </View>
                <View style={styles.mantra}>
                  <Text style={styles.mantraLabel}>LE MANTRA DU JOUR</Text>
                  <Text style={styles.mantraText}>{dailyMantra}</Text>
                </View>
              </View>
              <View style={styles.agendaSection}>
                <View style={styles.agendaHeadingRow}>
                  <Text style={styles.agendaHeading}>Agenda du jour</Text>
                  <Text style={styles.agendaCount}>{events.length} événement{events.length > 1 ? 's' : ''}</Text>
                </View>
                {events.length ? events.map(event => (
                  <View key={event.id} style={styles.agendaItem}>
                    <View style={[
                      styles.agendaMarker,
                      event.source === 'school' ? styles.agendaSchool : event.source === 'personal' ? styles.agendaPersonal : styles.agendaFrench,
                    ]} />
                    <View style={styles.agendaDetails}>
                      <Text style={styles.agendaTitle}>{event.title}</Text>
                      {event.start_time ? (
                        <Text style={styles.agendaMeta}>
                          {event.start_time}{event.end_time ? ' – ' + event.end_time : ''}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons name="calendar-outline" size={17} color="#929BAD" />
                  </View>
                )) : <Text style={styles.agendaEmpty}>Aucun événement prévu aujourd’hui.</Text>}
              </View>
              <View style={styles.tasksHeader}>
                <Text style={styles.tasksHeading}>Mes tâches ({tasks.length})</Text>
                {locked ? <Text style={styles.lockedLabel}>Journée clôturée</Text> : null}
              </View>
              <View style={[styles.addBar, locked && { opacity: 0.45 }]} pointerEvents={locked ? 'none' : 'auto'}>
                <TextInput value={newTask} onChangeText={setNewTask} placeholder="Ajouter une tâche…"
                  placeholderTextColor="#A0A8B7" returnKeyType="done" onSubmitEditing={onAdd}
                  maxLength={180} style={styles.input} accessibilityLabel="Nouvelle tâche" />
                <Pressable onPress={onAdd} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
                  <Ionicons name="add" size={19} color="#fff" /><Text style={styles.addText}>Ajouter</Text>
                </Pressable>
              </View>
            </View>
          }
          ListFooterComponent={
            <View style={styles.listFooter}>
              {deferredTasks.length > 0 ? (
                <View style={styles.deferredSection}>
                  <View style={styles.deferredHeader}>
                    <View style={styles.deferredTitleWrap}>
                      <Ionicons name="arrow-undo-circle-outline" size={21} color="#6C55D9" />
                      <Text style={styles.deferredTitle}>Tâches reportées ({deferredTasks.length})</Text>
                    </View>
                    <Text style={styles.deferredSubtitle}>À garder en tête, sans encombrer ta liste</Text>
                  </View>
                  {deferredTasks.map(task => (
                    <View key={task.id} style={[styles.deferredTask, task.done && styles.taskDone]}>
                      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.done }}
                        accessibilityLabel={task.done ? 'Marquer comme à faire' : 'Marquer comme terminée'}
                        onPress={() => onToggle(task)} style={[styles.check, task.done && styles.checkDone]}>
                        {task.done ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
                      </Pressable>
                      <Pressable style={styles.deferredTaskMain} onPress={() => { if (!locked) router.push(`/task/${task.id}`); }}>
                        <Text numberOfLines={2} style={[styles.deferredTaskTitle, task.done && styles.taskTitleDone]}>{task.title}</Text>
                        <Text style={styles.deferredTaskMeta}>Reportée aujourd’hui</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remettre ${task.title} dans Mes tâches`}
                        hitSlop={8} disabled={locked} onPress={() => onRestoreDeferred(task)} style={styles.restoreButton}>
                        <Ionicons name="arrow-undo-outline" size={18} color="#6C55D9" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {locked ? <View style={styles.lockNotice}><Ionicons name="lock-closed" size={16} color="#27A66F"/><Text style={styles.lockNoticeText}>Journée clôturée jusqu’au prochain Bonjour.</Text></View> : null}
              <Text style={styles.footer}>Tes tâches sont enregistrées sur cet appareil.</Text>
              <Pressable onPress={() => router.push('/bonnenuit')} style={styles.nightButton}><Ionicons name="moon" size={17} color="#FFFFFF"/><Text style={styles.nightText}>Bonne nuit</Text></Pressable>
            </View>
          }
          ListEmptyComponent={!loading && deferredTasks.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><Ionicons name="sunny-outline" size={27} color="#247FA8" /></View>
              <Text style={styles.emptyTitle}>Journée légère !</Text>
              <Text style={styles.emptyText}>Ajoute ta première tâche juste au-dessus.</Text>
            </View>
          ) : null}
          renderItem={({ item }) => (
            <SwipeableTaskRow disabled={locked || item.done} onDefer={() => onDefer(item)}>
            <View style={[styles.task, item.done && styles.taskDone, !item.done && (item.is_priority || item.auto_priority) && styles.taskPriority]}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: item.done }}
                accessibilityLabel={item.done ? 'Marquer comme à faire' : 'Marquer comme terminée'}
                onPress={() => onToggle(item)} style={[styles.check, item.done && styles.checkDone]}>
                {item.done ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
              </Pressable>
              <Pressable style={styles.taskTitlePressable} accessibilityRole="button" accessibilityLabel={`Modifier ${item.title}`} onPress={() => { if (!locked) router.push(`/task/${item.id}`); }}>
                <Text style={[styles.taskTitle, item.done && styles.taskTitleDone, !item.done && (item.is_priority || item.auto_priority) && styles.taskTitlePriority]}>{item.title}</Text>
                <View style={styles.taskMetaRow}>
                  <Text style={styles.taskAge}>{Math.max(0, Math.floor((new Date(today + 'T12:00:00').getTime() - new Date(item.created_at.slice(0, 10) + 'T12:00:00').getTime()) / 86400000)) === 0 ? "Aujourd’hui" : 'Depuis ' + Math.floor((new Date(today + 'T12:00:00').getTime() - new Date(item.created_at.slice(0, 10) + 'T12:00:00').getTime()) / 86400000) + ' j'}</Text>
                  {item.event_title ? <Text numberOfLines={1} style={styles.taskEvent}>· {item.event_title}</Text> : null}
                </View>
              </Pressable>
              {!item.done && (item.is_priority || item.auto_priority) ? <View style={styles.priorityFlag}><Ionicons name="flag" size={15} color="#D64545"/></View> : null}
              <Pressable onPress={() => confirmDelete(item)} hitSlop={10} accessibilityLabel="Supprimer la tâche" style={styles.delete}>
                <Ionicons name="close" size={19} color="#A1A9B8" />
              </Pressable>
            </View>
            </SwipeableTaskRow>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F9FC' },
  container: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 16 : 12, paddingBottom: 10 },
  header: { paddingTop: 4, paddingBottom: 4 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  brand: { color: '#17466A', fontSize: 19, fontWeight: '800', letterSpacing: -0.5 },
  dateIllustration: { height: 158, overflow: 'hidden', backgroundColor: 'transparent', justifyContent: 'center', paddingHorizontal: 18, position: 'relative' },
  illustrationSun: { position: 'absolute', width: 66, height: 66, borderRadius: 33, backgroundColor: '#FFE2A0', right: 48, top: 8 },
  illustrationCloudOne: { position: 'absolute', width: 48, height: 14, borderRadius: 10, backgroundColor: '#F8FCFE', right: 100, top: 30, opacity: 0.95 },
  illustrationCloudTwo: { position: 'absolute', width: 38, height: 12, borderRadius: 9, backgroundColor: '#F8FCFE', right: 8, top: 55, opacity: 0.9 },
  illustrationHillBack: { position: 'absolute', width: 245, height: 94, borderRadius: 125, backgroundColor: '#B9E0EC', right: -40, bottom: -62, transform: [{ scaleX: 1.25 }] },
  illustrationHillFront: { position: 'absolute', width: 260, height: 82, borderRadius: 130, backgroundColor: '#79C1D7', right: 72, bottom: -66, transform: [{ scaleX: 1.2 }] },
  illustrationBoat: { position: 'absolute', right: 18, bottom: 20, width: 124, height: 105, zIndex: 2 },
  boatMast: { position: 'absolute', left: 62, top: 2, width: 3, height: 91, borderRadius: 2, backgroundColor: '#176D94' },
  boatSailBack: { position: 'absolute', left: 65, top: 8, width: 0, height: 0, borderLeftWidth: 0, borderRightWidth: 45, borderBottomWidth: 70, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#FFFFFF' },
  boatSailFront: { position: 'absolute', left: 17, top: 28, width: 0, height: 0, borderLeftWidth: 43, borderRightWidth: 0, borderBottomWidth: 50, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#B9E0EC' },
  boatHull: { position: 'absolute', left: 4, bottom: 4, width: 116, height: 17, backgroundColor: '#17466A', borderBottomLeftRadius: 38, borderBottomRightRadius: 38, borderTopLeftRadius: 5, borderTopRightRadius: 5, transform: [{ rotate: '-2deg' }] },
  boatDeck: { position: 'absolute', left: 49, bottom: 21, width: 32, height: 4, borderRadius: 3, backgroundColor: '#FFFFFF' },
  waveFoamOne: { position: 'absolute', right: 130, bottom: 21, width: 28, height: 4, borderRadius: 4, backgroundColor: '#F8FCFE', transform: [{ rotate: '-12deg' }], zIndex: 2 },
  waveFoamTwo: { position: 'absolute', right: 112, bottom: 15, width: 18, height: 3, borderRadius: 4, backgroundColor: '#F8FCFE', transform: [{ rotate: '-12deg' }], zIndex: 2 },
  dateContent: { zIndex: 3, maxWidth: '68%' },
  dateEyebrow: { color: '#247FA8', fontSize: 10, fontWeight: '900', letterSpacing: 1.3, marginBottom: 7 },
  date: { color: '#17466A', fontSize: 23, lineHeight: 29, fontWeight: '800', letterSpacing: -0.7, textTransform: 'capitalize' },
  mantra: { backgroundColor: '#E6F3F9', borderRadius: 15, paddingHorizontal: 14, paddingVertical: 11, marginTop: 12, marginBottom: 0, borderWidth: 1, borderColor: '#D7EAF3' },
  mantraLabel: { color: '#247FA8', fontSize: 10, letterSpacing: 0.1, fontWeight: '800', marginBottom: 4 },
  mantraText: { color: '#202B45', fontSize: 14, lineHeight: 19, fontWeight: '600' },

  list: { paddingTop: 8, paddingBottom: 24, gap: 12 },
  agendaSection: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E4EDF3', borderRadius: 17, padding: 14, marginTop: 14 },
  agendaHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  agendaHeading: { color: '#202B45', fontSize: 16, fontWeight: '800' },
  agendaCount: { color: '#929BAD', fontSize: 11, fontWeight: '700' },
  agendaItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#F1F2F6' },
  agendaMarker: { width: 4, height: 31, borderRadius: 3 },
  agendaSchool: { backgroundColor: '#E5A33B' },
  agendaPersonal: { backgroundColor: '#27A66F' },
  agendaFrench: { backgroundColor: '#247FA8' },
  agendaDetails: { flex: 1, minWidth: 0 },
  agendaTitle: { color: '#26334B', fontSize: 13, fontWeight: '700' },
  agendaMeta: { color: '#929BAD', fontSize: 10, marginTop: 3 },
  agendaEmpty: { color: '#929BAD', fontSize: 12, paddingVertical: 5 },
  tasksHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  tasksHeading: { color: '#202B45', fontSize: 20, fontWeight: '800' },
  lockedLabel: { color: '#27A66F', fontSize: 11, fontWeight: '700' },
  listFooter: { paddingTop: 8, paddingBottom: 8 },
  empty: { backgroundColor: '#fff', borderWidth: 1, borderStyle: 'dashed', borderColor: '#D9DEEA', borderRadius: 18, alignItems: 'center', padding: 28 },
  emptyIcon: { backgroundColor: '#EEF0FF', width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: '#202B45', fontSize: 17, fontWeight: '700' },
  emptyText: { color: '#758096', fontSize: 13, marginTop: 5, textAlign: 'center' },
  swipeContainer: { position: 'relative', overflow: 'hidden', borderRadius: 16 },
  swipeAction: { ...StyleSheet.absoluteFillObject, backgroundColor: '#6C55D9', borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7, paddingRight: 19 },
  swipeActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  deferredSection: { marginTop: 18, padding: 12, backgroundColor: '#F0EDFF', borderRadius: 18, borderWidth: 1, borderColor: '#E1DBFF' },
  deferredHeader: { marginBottom: 9 },
  deferredTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  deferredTitle: { color: '#3F347C', fontSize: 15, fontWeight: '800' },
  deferredSubtitle: { color: '#8177A9', fontSize: 10, marginTop: 3, marginLeft: 28 },
  deferredTask: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E2FA', borderRadius: 13, paddingHorizontal: 10, paddingVertical: 8, marginTop: 6 },
  deferredTaskMain: { flex: 1, minWidth: 0, justifyContent: 'center' },
  deferredTaskTitle: { color: '#202B45', fontSize: 13, fontWeight: '700' },
  deferredTaskMeta: { color: '#8B80B8', fontSize: 10, marginTop: 3 },
  restoreButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#F0EDFF' },
  task: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E4EDF3', borderRadius: 16, paddingVertical: 9, paddingHorizontal: 13, shadowColor: '#29314B', shadowOpacity: 0.035, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  taskDone: { backgroundColor: '#F1FAF5', borderColor: '#E2F3E9' },
  taskPriority: { backgroundColor: '#FFF7F7', borderColor: '#E8A6A6', borderLeftWidth: 4, borderLeftColor: '#D64545' },
  taskTitlePriority: { color: '#C83D3D' },
  priorityFlag: { width: 25, height: 28, alignItems: 'center', justifyContent: 'center' },
  check: { width: 25, height: 25, borderRadius: 8, borderWidth: 1.8, borderColor: '#AEB6C7', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  checkDone: { backgroundColor: '#27A66F', borderColor: '#27A66F' },
  taskTitlePressable: { flex: 1, minHeight: 40, justifyContent: 'center', paddingVertical: 2 },
  taskTitle: { color: '#202B45', fontSize: 15, fontWeight: '700' },
  taskMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3, minWidth: 0 },
  taskAge: { color: '#929BAD', fontSize: 10, fontWeight: '700' },
  taskEvent: { flex: 1, color: '#247FA8', fontSize: 10, fontWeight: '700' },
  taskTitleDone: { color: '#929BAD', textDecorationLine: 'line-through' },
  delete: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  lockNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#E9F6EF', borderRadius: 11, padding: 10, marginTop: 8 },
  lockNoticeText: { color: '#246B4C', fontSize: 11, fontWeight: '700' },
  nightButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#247FA8', borderRadius: 16, paddingVertical: 13, marginTop: 10, marginBottom: 2 },
  nightText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  addBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E8EBF1', borderRadius: 20, padding: 8, marginTop: 10, shadowColor: '#29314B', shadowOpacity: 0.07, shadowRadius: 16, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  input: { flex: 1, minWidth: 0, color: '#202B45', paddingHorizontal: 9, paddingVertical: 10, fontSize: 15 },
  addButton: { backgroundColor: '#247FA8', flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 15, paddingHorizontal: 15, paddingVertical: 13 },
  addText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  footer: { color: '#929BAD', textAlign: 'center', fontSize: 11, marginTop: 14, marginBottom: 4 }
});
