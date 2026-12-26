import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { addTaskReminder, assertDayEditable, clearTaskReminders, deleteTask, getTaskById, getTaskLists, getTaskReminders, setTaskEventLeadDays, setTaskList, TaskList, TaskReminder, updateTaskTitle } from '../../src/database';
import { cancelTaskNotifications, scheduleTaskNotification } from '../../src/notifications';
import { TimeWheelPicker } from '../../src/components/TimeWheelPicker';

type DraftReminder = { key: string; date: string; time: string };
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate()+1); return dateKey(d); };
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const taskId = Number(id);
  const db = useSQLiteContext();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [lists, setLists] = useState<TaskList[]>([]);
  const [listId, setListId] = useState<number | null>(null);
  const [eventLeadDays, setEventLeadDays] = useState(0);
  const [eventTitle, setEventTitle] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState<string | null>(null);
  const [hasEvent, setHasEvent] = useState(false);
  const [reminders, setReminders] = useState<DraftReminder[]>([]);
  const [savedReminders, setSavedReminders] = useState<TaskReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const task = await getTaskById(db, taskId);
      if (!task) { Alert.alert('Tâche introuvable', 'Cette tâche n’existe plus.'); router.back(); return; }
      const rows = await getTaskReminders(db, taskId);
      const availableLists = await getTaskLists(db);
      if (!active) return;
      setTitle(task.title);
      setLists(availableLists);
      setListId(task.list_id ?? null);
      setEventLeadDays(task.event_lead_days ?? 0);
      setEventTitle(task.event_title ?? null);
      setEventDate(task.event_date ?? null);
      setHasEvent(task.event_id !== null);
      setSavedReminders(rows);
      setReminders(rows.map(row => ({ key: String(row.id), date: row.datetime.slice(0,10), time: row.datetime.slice(11,16) })));
      setLoading(false);
    })().catch(error => { console.error(error); Alert.alert('Erreur', 'Impossible de charger cette tâche.'); router.back(); });
    return () => { active = false; };
  }, [db, taskId, router]));

  function addReminder() {
    setReminders(rows => [...rows, { key: `${Date.now()}-${Math.random()}`, date: tomorrow(), time: '09:00' }]);
  }

  async function save() {
    const cleanTitle = title.trim();
    const currentTask = await getTaskById(db, taskId);
    if (currentTask) { try { await assertDayEditable(db, currentTask.day); } catch { Alert.alert('Journée clôturée', 'Cette tâche sera de nouveau modifiable après le prochain Bonjour.'); return; } }
    if (!cleanTitle) { Alert.alert('Nom manquant', 'Saisis un nom pour cette tâche.'); return; }
    const parsed = reminders.map(item => ({ ...item, date: item.date.trim(), time: item.time.trim() }));
    for (const item of parsed) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) {
        Alert.alert('Rappel invalide', 'Utilise une date au format AAAA-MM-JJ et une heure au format HH:MM.'); return;
      }
      if (new Date(`${item.date}T${item.time}:00`).getTime() <= Date.now()) {
        Alert.alert('Date passée', 'Chaque rappel doit être programmé dans le futur.'); return;
      }
    }
    setSaving(true);
    try {
      await cancelTaskNotifications(savedReminders.map(row => row.notification_id));
      await clearTaskReminders(db, taskId);
      await updateTaskTitle(db, taskId, cleanTitle);
      await setTaskList(db, taskId, listId);
      if (hasEvent) await setTaskEventLeadDays(db, taskId, eventLeadDays);
      let permissionMissing = false;
      for (const item of parsed) {
        const date = new Date(`${item.date}T${item.time}:00`);
        const notificationId = await scheduleTaskNotification(cleanTitle, date);
        if (!notificationId) permissionMissing = true;
        await addTaskReminder(db, taskId, `${item.date}T${item.time}:00`, notificationId);
      }
      if (permissionMissing && parsed.length) Alert.alert('Rappels enregistrés', 'Autorise les notifications dans les réglages du téléphone pour recevoir les alertes.');
      router.back();
    } catch (error) {
      console.error('Erreur sauvegarde tâche', error);
      Alert.alert('Enregistrement impossible', 'La tâche ou ses rappels n’ont pas pu être enregistrés.');
    } finally { setSaving(false); }
  }

  async function remove() {
    const currentTask = await getTaskById(db, taskId);
    if (currentTask) { try { await assertDayEditable(db, currentTask.day); } catch { Alert.alert('Journée clôturée', 'Cette tâche ne peut plus être supprimée avant le prochain Bonjour.'); return; } }
    Alert.alert('Supprimer cette tâche ?', title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        await cancelTaskNotifications(savedReminders.map(row => row.notification_id));
        await deleteTask(db, taskId);
        router.back();
      } },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color="#202B45" /></Pressable>
            <Text style={styles.headerTitle}>Détail de la tâche</Text>
            <Pressable onPress={remove} style={styles.delete}><Ionicons name="trash-outline" size={20} color="#B34B58" /></Pressable>
          </View>
          <Text style={styles.heading}>Modifier la tâche</Text>
          <Text style={styles.label}>Nom de la tâche</Text>
          <TextInput value={title} onChangeText={setTitle} placeholder="Nom de la tâche" style={styles.input} maxLength={180} editable={!loading} />
          <View style={styles.sectionHeader}>
            <View><Text style={styles.sectionTitle}>Rappels et notifications</Text><Text style={styles.hint}>Une notification sera envoyée à chaque date et heure.</Text></View>
            <View style={styles.count}><Text style={styles.countText}>{reminders.length}</Text></View>
          </View>
          {reminders.map((reminder, index) => (
            <View key={reminder.key} style={styles.reminder}>
              <View style={styles.reminderTop}><Text style={styles.reminderTitle}>Rappel {index+1}</Text><Pressable onPress={() => setReminders(rows => rows.filter(row => row.key !== reminder.key))}><Ionicons name="trash-outline" size={18} color="#A1A9B8" /></Pressable></View>
              <View style={styles.fields}>
                <View style={styles.field}><Text style={styles.labelSmall}>Date (AAAA-MM-JJ)</Text><TextInput value={reminder.date} onChangeText={value => setReminders(rows => rows.map(row => row.key === reminder.key ? { ...row, date: value } : row))} style={styles.inputSmall} placeholder="2026-12-27" /></View>
                <View style={styles.field}><Text style={styles.labelSmall}>Heure (HH:MM)</Text><TimeWheelPicker value={reminder.time} onChange={value => setReminders(rows => rows.map(row => row.key === reminder.key ? { ...row, time: value } : row))} label={`Heure du rappel ${index + 1}`} /></View>
              </View>
            </View>
          ))}
          <Pressable onPress={addReminder} style={styles.addReminder}><Ionicons name="add-circle-outline" size={19} color="#6559E8" /><Text style={styles.addReminderText}>Ajouter un rappel</Text></Pressable>
          <Text style={styles.note}>Les rappels sont indépendants de l’échéance d’un événement. Une tâche peut aussi exister sans liste ni événement.</Text>
          <View style={styles.associations}>
            <Text style={styles.sectionTitle}>Associations</Text>
            {hasEvent ? <View style={styles.eventTiming}>
              <View style={styles.eventTimingHeader}><Ionicons name="calendar-outline" size={19} color="#6559E8"/><View style={{flex:1}}><Text style={styles.associationTitle}>Préparation de l’événement</Text><Text style={styles.hint}>{eventTitle || 'Événement associé'}{eventDate ? ' · ' + new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric'}).format(new Date(eventDate+'T12:00:00')) : ''}</Text></View></View>
              <Text style={styles.eventDescription}>Afficher cette tâche avant l’événement, puis la reporter chaque jour tant qu’elle n’est pas terminée.</Text>
              <View style={styles.leadDaysRow}><Text style={styles.leadDaysLabel}>Afficher</Text><View style={styles.stepper}><Pressable onPress={()=>setEventLeadDays(value=>Math.max(0,value-1))} style={styles.stepButton}><Ionicons name="remove" size={18} color="#6559E8"/></Pressable><Text style={styles.stepValue}>{eventLeadDays} j</Text><Pressable onPress={()=>setEventLeadDays(value=>Math.min(365,value+1))} style={styles.stepButton}><Ionicons name="add" size={18} color="#6559E8"/></Pressable></View><Text style={styles.leadDaysAfter}>avant l’événement</Text></View>
            </View> : null}
            <View style={styles.associationRow}>
              <Ionicons name="list-outline" size={19} color="#758096" />
              <View style={styles.associationText}><Text style={styles.associationTitle}>Liste</Text><Text style={styles.hint}>{lists.find(item => item.id === listId)?.name || 'Aucune liste associée'}</Text></View>
              <Pressable onPress={() => router.push('/(tabs)/lists')}><Text style={styles.manageLists}>Gérer</Text></Pressable>
            </View>
            <View style={styles.listChoices}>
              <Pressable onPress={() => setListId(null)} style={[styles.listChoice, listId === null && styles.listChoiceSelected]}><Text style={[styles.listChoiceText, listId === null && styles.listChoiceTextSelected]}>Aucune</Text></Pressable>
              {lists.map(item => <Pressable key={item.id} onPress={() => setListId(item.id)} style={[styles.listChoice, listId === item.id && styles.listChoiceSelected]}><Text style={[styles.listChoiceText, listId === item.id && styles.listChoiceTextSelected]}>{item.name}</Text></Pressable>)}
            </View>
            <Pressable onPress={() => router.push('/(tabs)/lists')} style={styles.createListLink}><Ionicons name="add-circle-outline" size={17} color="#6559E8"/><Text style={styles.createListText}>Créer une liste</Text></Pressable>
          </View>
          <Pressable disabled={saving || loading} onPress={save} style={[styles.save, (saving || loading) && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:'#F7F7FC'}, flex:{flex:1}, container:{width:'100%',maxWidth:720,alignSelf:'center',padding:20,paddingBottom:36},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:25}, back:{padding:7}, headerTitle:{fontSize:16,fontWeight:'800',color:'#202B45'}, delete:{padding:8},
  heading:{fontSize:27,fontWeight:'800',color:'#202B45',marginBottom:20}, label:{fontSize:12,fontWeight:'800',color:'#758096',marginBottom:8}, input:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E3E7EF',borderRadius:16,padding:15,fontSize:15,color:'#202B45'},
  sectionHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:28,marginBottom:13},sectionTitle:{fontSize:16,fontWeight:'800',color:'#202B45'},hint:{fontSize:11,color:'#929BAD',marginTop:4},count:{backgroundColor:'#F0EEFF',borderRadius:20,minWidth:28,padding:7,alignItems:'center'},countText:{color:'#6559E8',fontWeight:'800'},
  reminder:{backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',borderRadius:15,padding:13,marginBottom:10},reminderTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12},reminderTitle:{fontSize:13,fontWeight:'800',color:'#202B45'},fields:{flexDirection:'row',gap:10},field:{flex:1},labelSmall:{fontSize:10,color:'#929BAD',fontWeight:'700',marginBottom:5},inputSmall:{backgroundColor:'#F7F8FB',borderWidth:1,borderColor:'#ECECF4',borderRadius:10,padding:10,color:'#202B45'},
  addReminder:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderWidth:1,borderColor:'#D9DEEA',borderStyle:'dashed',borderRadius:13,padding:13,marginTop:2},addReminderText:{fontSize:13,fontWeight:'800',color:'#6559E8'},note:{fontSize:11,lineHeight:17,color:'#929BAD',marginTop:18},
  associations:{marginTop:24},associationTitle:{fontSize:13,fontWeight:'800',color:'#202B45'},associationRow:{minHeight:58,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',borderRadius:14,paddingHorizontal:13,marginTop:13},associationText:{flex:1,minWidth:0},manageLists:{fontSize:12,fontWeight:'800',color:'#6559E8',padding:8},listChoices:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:11},listChoice:{borderWidth:1,borderColor:'#E2E6EF',borderRadius:12,backgroundColor:'#fff',paddingHorizontal:13,paddingVertical:9},listChoiceSelected:{backgroundColor:'#F0EEFF',borderColor:'#6559E8'},listChoiceText:{fontSize:12,fontWeight:'700',color:'#758096'},listChoiceTextSelected:{color:'#6559E8'},createListLink:{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',paddingVertical:11,paddingHorizontal:3},
  createListText:{fontSize:12,fontWeight:'800',color:'#6559E8'},eventTiming:{backgroundColor:'#F3F5FF',borderWidth:1,borderColor:'#E0E5FF',borderRadius:17,padding:14,marginTop:12,marginBottom:15},eventTimingHeader:{flexDirection:'row',alignItems:'center',gap:9},eventDescription:{fontSize:11,lineHeight:16,color:'#758096',marginTop:9},leadDaysRow:{flexDirection:'row',alignItems:'center',marginTop:13,gap:7},leadDaysLabel:{fontSize:12,fontWeight:'700',color:'#202B45'},stepper:{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderRadius:10,borderWidth:1,borderColor:'#E0E5FF'},stepButton:{width:34,height:34,alignItems:'center',justifyContent:'center'},stepValue:{minWidth:36,textAlign:'center',fontSize:13,fontWeight:'800',color:'#202B45'},leadDaysAfter:{fontSize:12,color:'#758096'},save:{backgroundColor:'#6559E8',borderRadius:14,alignItems:'center',padding:15,marginTop:24},saveText:{color:'#fff',fontSize:14,fontWeight:'800'},disabled:{opacity:.5}
});
