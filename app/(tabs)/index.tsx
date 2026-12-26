import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Alert, FlatList, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Task, addTask, deleteTask, getDailyCycle, getTaskReminders, getTasksForToday, setTaskDone } from '../../src/database';
import { useFocusEffect, useRouter } from 'expo-router';
import { getDailyMantra } from '../../src/mantras';
import { ProfileButton } from '../../src/components/ProfileMenu';
import { cancelTaskNotifications } from '../../src/notifications';

const dateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function HomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState('');
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [today, setToday] = useState(dateKey());

  const headingDate = useMemo(() => new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long'
  }).format(new Date(`${today}T12:00:00`)), [today]);

  const dailyMantra = useMemo(() => getDailyMantra(new Date(`${today}T12:00:00`)), [today]);

  const refresh = useCallback(async () => {
    const currentDay = dateKey();
    setToday(currentDay);
    const cycle = await getDailyCycle(db, currentDay);
    if (!cycle.greeted) { router.replace('/bonjour'); return; }
    setLocked(cycle.locked);
    const rows = await getTasksForToday(db, currentDay);
    setTasks(rows);
    setLoading(false);
  }, [db, router]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const completed = tasks.filter(task => task.done).length;
  const progress = tasks.length ? completed / tasks.length : 0;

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
        <View style={styles.header}>
          <View style={styles.titleRow}><Text style={styles.date}>{headingDate}</Text><View style={{flexDirection:"row",alignItems:"center",gap:10}}><Pressable onPress={() => router.push("/lists")} style={styles.listsButton}><Ionicons name="list-outline" size={19} color="#596EE8"/></Pressable><ProfileButton /></View></View>
          <View style={styles.mantra}>
            <Text style={styles.mantraLabel}>LE MANTRA DU JOUR</Text>
            <Text style={styles.mantraText}>{dailyMantra}</Text>
          </View>
          <View style={styles.progressRow}>
            <View style={styles.dot} />
            <Text style={styles.progressText}>{completed} / {tasks.length} tâche{tasks.length > 1 ? 's' : ''} terminée{completed > 1 ? 's' : ''}</Text>
          </View>
          <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }]} /></View>
        </View>

        <FlatList
          data={tasks}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={tasks.length ? styles.list : styles.emptyList}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={!loading ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><Ionicons name="sunny-outline" size={27} color="#6878E8" /></View>
              <Text style={styles.emptyTitle}>Journée légère !</Text>
              <Text style={styles.emptyText}>Ajoute ta première tâche juste en dessous.</Text>
            </View>
          ) : null}
          renderItem={({ item }) => (
            <View style={[styles.task, item.done && styles.taskDone]}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: item.done }}
                accessibilityLabel={item.done ? 'Marquer comme à faire' : 'Marquer comme terminée'}
                onPress={() => onToggle(item)} style={[styles.check, item.done && styles.checkDone]}>
                {item.done ? <Ionicons name="checkmark" size={18} color="#fff" /> : null}
              </Pressable>
              <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Modifier ${item.title}`} onPress={() => { if (!locked) router.push(`/task/${item.id}`); }}><Pressable style={styles.taskTitlePressable} onPress={() => router.push(`/task/${item.id}`)} accessibilityRole="button" accessibilityLabel={`Modifier ${item.title}`}><Text style={[styles.taskTitle, item.done && styles.taskTitleDone]}>{item.title}</Text></Pressable></Pressable>
              <Pressable onPress={() => confirmDelete(item)} hitSlop={10} accessibilityLabel="Supprimer la tâche" style={styles.delete}>
                <Ionicons name="close" size={21} color="#A1A9B8" />
              </Pressable>
            </View>
          )}
        />

        {locked ? <View style={styles.lockNotice}><Ionicons name="lock-closed" size={16} color="#18865D"/><Text style={styles.lockNoticeText}>Journée clôturée jusqu’au prochain Bonjour.</Text></View> : null}
        <View style={[styles.addBar, locked && { opacity: 0.45 }]} pointerEvents={locked ? 'none' : 'auto'}>
          <TextInput value={newTask} onChangeText={setNewTask} placeholder="Ajouter une tâche…"
            placeholderTextColor="#A0A8B7" returnKeyType="done" onSubmitEditing={onAdd}
            maxLength={180} style={styles.input} accessibilityLabel="Nouvelle tâche" />
          <Pressable onPress={onAdd} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
            <Ionicons name="add" size={19} color="#fff" /><Text style={styles.addText}>Ajouter</Text>
          </Pressable>
        </View>
        <Text style={styles.footer}>Tes tâches sont enregistrées sur cet appareil.</Text>
        <Pressable onPress={() => router.push('/bonnenuit')} style={styles.nightButton}><Ionicons name="moon" size={17} color="#FFFFFF"/><Text style={styles.nightText}>Bonne nuit</Text></Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F6FA' },
  container: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 16 : 12, paddingBottom: 10 },
  header: { paddingTop: 16, paddingBottom: 22 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  listsButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center' },
  date: { flex: 1, color: '#1D2940', fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: -1.1, textTransform: 'capitalize' },
  mantra: { borderLeftWidth: 3, borderLeftColor: '#596EE8', paddingLeft: 13, marginTop: 14, marginBottom: 2 },
  mantraLabel: { color: '#596EE8', fontSize: 11, letterSpacing: 1.1, fontWeight: '800', marginBottom: 5 },
  mantraText: { color: '#1D2940', fontSize: 15, lineHeight: 22, fontWeight: '500' },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 19, gap: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#18865D' },
  progressText: { color: '#758096', fontSize: 12, fontWeight: '600' },
  track: { height: 5, borderRadius: 5, backgroundColor: '#E6E9F1', marginTop: 10, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#18865D', borderRadius: 5 },
  list: { paddingBottom: 14, gap: 10 },
  emptyList: { flexGrow: 1, justifyContent: 'center', paddingBottom: 20 },
  empty: { backgroundColor: '#fff', borderWidth: 1, borderStyle: 'dashed', borderColor: '#D9DEEA', borderRadius: 18, alignItems: 'center', padding: 28 },
  emptyIcon: { backgroundColor: '#EEF0FF', width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: '#1D2940', fontSize: 17, fontWeight: '700' },
  emptyText: { color: '#758096', fontSize: 13, marginTop: 5, textAlign: 'center' },
  task: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E8EBF1', borderRadius: 16, paddingVertical: 13, paddingHorizontal: 14, shadowColor: '#1D2940', shadowOpacity: 0.025, shadowRadius: 8, elevation: 1 },
  taskDone: { backgroundColor: '#FCFDFC' },
  check: { width: 27, height: 27, borderRadius: 9, borderWidth: 2, borderColor: '#CBD2DF', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  checkDone: { backgroundColor: '#18865D', borderColor: '#18865D' },
  taskTitlePressable: { flex: 1, minHeight: 36, justifyContent: 'center' },
  taskTitle: { color: '#1D2940', fontSize: 15, fontWeight: '600' },
  taskTitleDone: { color: '#929BAD', textDecorationLine: 'line-through' },
  delete: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  lockNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#E9F6EF', borderRadius: 11, padding: 10, marginTop: 8 },
  lockNoticeText: { color: '#246B4C', fontSize: 11, fontWeight: '700' },
  nightButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#596EE8', borderRadius: 12, paddingVertical: 10, marginTop: 8, marginBottom: 2 },
  nightText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  addBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E8EBF1', borderRadius: 16, padding: 7, marginTop: 10, shadowColor: '#1D2940', shadowOpacity: 0.08, shadowRadius: 15, elevation: 4 },
  input: { flex: 1, minWidth: 0, color: '#1D2940', paddingHorizontal: 9, paddingVertical: 10, fontSize: 15 },
  addButton: { backgroundColor: '#596EE8', flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11 },
  addText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  footer: { color: '#929BAD', textAlign: 'center', fontSize: 11, marginTop: 11, marginBottom: 4 }
});
