import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { addTaskListItem, deleteTaskListItem, getTaskListItems, getTaskLists, getTasksForList, setTaskDone, setTaskListItemDone, Task, TaskList, TaskListItem } from '../../src/database';

export default function SpaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listId = Number(id);
  const db = useSQLiteContext();
  const router = useRouter();
  const [space, setSpace] = useState<TaskList | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [items, setItems] = useState<TaskListItem[]>([]);
  const [newItem, setNewItem] = useState('');
  const [savingItem, setSavingItem] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const lists = await getTaskLists(db);
    const current = lists.find(item => item.id === listId) ?? null;
    setSpace(current);
    const [taskRows, itemRows] = current ? await Promise.all([getTasksForList(db, listId), getTaskListItems(db, listId)]) : [[], []];
    setTasks(taskRows);
    setItems(itemRows);
    setLoading(false);
  }, [db, listId]);

  useFocusEffect(useCallback(() => {
    refresh().catch(error => {
      console.error(error);
      Alert.alert('Erreur', 'Impossible de charger cet espace.');
    });
  }, [refresh]));

  async function toggle(task: Task) {
    try {
      await setTaskDone(db, task.id, !task.done);
      await refresh();
    } catch {
      Alert.alert('Journée clôturée', 'Cette tâche ne peut pas être modifiée pour le moment.');
    }
  }

  async function addItem() {
    const title = newItem.trim();
    if (!title || savingItem) return;
    setSavingItem(true);
    try {
      await addTaskListItem(db, listId, title);
      setNewItem('');
      await refresh();
    } catch (error) {
      console.error('Erreur lors de l’ajout de l’élément', error);
      Alert.alert('Ajout impossible', 'L’élément n’a pas pu être ajouté.');
    } finally {
      setSavingItem(false);
    }
  }

  async function toggleItem(item: TaskListItem) {
    try {
      await setTaskListItemDone(db, item.id, !item.done);
      await refresh();
    } catch (error) {
      console.error('Erreur lors de la validation de l’élément', error);
      Alert.alert('Modification impossible', 'Cet élément n’a pas pu être modifié.');
    }
  }

  function removeItem(item: TaskListItem) {
    Alert.alert('Supprimer cet élément ?', item.title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => { await deleteTaskListItem(db, item.id); await refresh(); } },
    ]);
  }

  if (!loading && !space) {
    return <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.back}><Ionicons name="chevron-back" size={23} color="#202B45" /></Pressable>
        <Text style={s.title}>Espace introuvable</Text>
      </View>
    </SafeAreaView>;
  }

  const doneCount = tasks.filter(task => task.done).length;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.container}>
        <View style={s.header}>
          <Pressable onPress={() => router.back()} style={s.back}><Ionicons name="chevron-back" size={23} color="#202B45" /></Pressable>
          <View style={s.heading}>
            <Text style={s.eyebrow}>ESPACE · LISTE</Text>
            <Text style={s.title}>{space?.name ?? 'Chargement…'}</Text>
            <Text style={s.subtitle}>{items.length} élément{items.length === 1 ? '' : 's'} · {items.filter(item => item.done).length} coché{items.filter(item => item.done).length === 1 ? '' : 's'} · {tasks.length} tâche{tasks.length === 1 ? '' : 's'}</Text>
          </View>
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Éléments de la liste</Text>
          <Text style={s.count}>{items.length}</Text>
        </View>
        <View style={s.addItemRow}>
          <TextInput value={newItem} onChangeText={setNewItem} placeholder="Ajouter un élément…" placeholderTextColor="#A0A8B7" style={s.addItemInput} maxLength={180} returnKeyType="done" onSubmitEditing={addItem}/>
          <Pressable onPress={addItem} disabled={!newItem.trim() || savingItem} style={[s.addItemButton, (!newItem.trim() || savingItem) && { opacity: 0.45 }]}>
            <Ionicons name="add" size={22} color="#FFFFFF"/>
          </Pressable>
        </View>
        {items.length === 0 ? <Text style={s.emptyHint}>Ajoute des éléments puis coche-les au fur et à mesure. Un élément coché reste visible jusqu’au lendemain.</Text> : items.map(item => (
          <View key={item.id} style={s.taskRow}>
            <Pressable onPress={() => toggleItem(item)} style={[s.check, item.done && s.checkDone]}>
              {item.done ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
            </Pressable>
            <View style={s.taskMain}>
              <Text style={[s.taskTitle, item.done && s.taskDone]}>{item.title}</Text>
              {item.done ? <Text style={s.taskDate}>Terminé · disparaîtra demain</Text> : null}
            </View>
            <Pressable onPress={() => removeItem(item)} hitSlop={8} style={s.openTask}>
              <Ionicons name="trash-outline" size={17} color="#929BAD"/>
            </Pressable>
          </View>
        ))}

        <View style={[s.sectionHeader, { marginTop: 26 }]}>
          <Text style={s.sectionTitle}>Tâches associées</Text>
          <Text style={s.count}>{tasks.length}</Text>
        </View>

        {loading ? <Text style={s.empty}>Chargement…</Text> : tasks.length === 0 ? (
          <View style={s.emptyCard}>
            <Ionicons name="list-outline" size={28} color="#6559E8" />
            <Text style={s.emptyTitle}>Aucune tâche associée</Text>
            <Text style={s.emptyText}>Tu peux associer des tâches à cette liste depuis leur fiche.</Text>
          </View>
        ) : tasks.map(task => (
          <View key={task.id} style={s.taskRow}>
            <Pressable onPress={() => toggle(task)} style={[s.check, task.done && s.checkDone]}>
              {task.done ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
            </Pressable>
            <Pressable style={s.taskMain} onPress={() => router.push(`/task/${task.id}`)}>
              <Text style={[s.taskTitle, task.done && s.taskDone]}>{task.title}</Text>
              <Text style={s.taskDate}>{new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(task.day + 'T12:00:00'))}</Text>
            </Pressable>
            <Pressable onPress={() => router.push(`/task/${task.id}`)} hitSlop={8} style={s.openTask}>
              <Ionicons name="chevron-forward" size={18} color="#929BAD" />
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F7FC' },
  container: { padding: 20, paddingBottom: 36, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 24 },
  back: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF4', alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: '#929BAD', marginBottom: 4 },
  title: { fontSize: 26, fontWeight: '800', color: '#202B45' },
  subtitle: { fontSize: 12, color: '#758096', marginTop: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#202B45' },
  count: { color: '#6559E8', backgroundColor: '#F0EEFF', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11, fontWeight: '800' },
  emptyCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderStyle: 'dashed', borderColor: '#D9DEEA', borderRadius: 18, padding: 28, marginTop: 4 },
  empty: { color: '#929BAD', fontSize: 13, padding: 20, textAlign: 'center' },
  emptyTitle: { color: '#202B45', fontSize: 15, fontWeight: '800', marginTop: 12 },
  emptyText: { color: '#929BAD', fontSize: 12, lineHeight: 18, marginTop: 6, textAlign: 'center' },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF4', borderRadius: 15, padding: 13, marginBottom: 8 },
  addItemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF4', borderRadius: 15, padding: 7, marginBottom: 10 },
  addItemInput: { flex: 1, minWidth: 0, color: '#202B45', fontSize: 14, paddingHorizontal: 8, paddingVertical: 9 },
  addItemButton: { width: 39, height: 39, borderRadius: 12, backgroundColor: '#6559E8', alignItems: 'center', justifyContent: 'center' },
  emptyHint: { color: '#929BAD', fontSize: 12, lineHeight: 18, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14 },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: '#CBD2DF', alignItems: 'center', justifyContent: 'center' },
  checkDone: { backgroundColor: '#27A66F', borderColor: '#27A66F' },
  taskMain: { flex: 1 },
  taskTitle: { color: '#202B45', fontSize: 14, fontWeight: '700' },
  taskDone: { color: '#929BAD', textDecorationLine: 'line-through' },
  taskDate: { color: '#929BAD', fontSize: 11, marginTop: 4 },
  openTask: { padding: 4 },
});
