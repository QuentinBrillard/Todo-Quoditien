import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { getTaskLists, getTasksForList, setTaskDone, Task, TaskList } from '../../src/database';

export default function SpaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listId = Number(id);
  const db = useSQLiteContext();
  const router = useRouter();
  const [space, setSpace] = useState<TaskList | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const lists = await getTaskLists(db);
    const current = lists.find(item => item.id === listId) ?? null;
    setSpace(current);
    setTasks(current ? await getTasksForList(db, listId) : []);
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
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <Pressable onPress={() => router.back()} style={s.back}><Ionicons name="chevron-back" size={23} color="#202B45" /></Pressable>
          <View style={s.heading}>
            <Text style={s.eyebrow}>ESPACE · LISTE</Text>
            <Text style={s.title}>{space?.name ?? 'Chargement…'}</Text>
            <Text style={s.subtitle}>{tasks.length} tâche{tasks.length === 1 ? '' : 's'} · {doneCount} terminée{doneCount === 1 ? '' : 's'}</Text>
          </View>
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Contenu de la liste</Text>
          <Text style={s.count}>{tasks.length}</Text>
        </View>

        {loading ? <Text style={s.empty}>Chargement…</Text> : tasks.length === 0 ? (
          <View style={s.emptyCard}>
            <Ionicons name="list-outline" size={28} color="#6559E8" />
            <Text style={s.emptyTitle}>Cette liste est vide</Text>
            <Text style={s.emptyText}>Associe des tâches à cette liste depuis leur fiche pour les retrouver ici.</Text>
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
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: '#CBD2DF', alignItems: 'center', justifyContent: 'center' },
  checkDone: { backgroundColor: '#27A66F', borderColor: '#27A66F' },
  taskMain: { flex: 1 },
  taskTitle: { color: '#202B45', fontSize: 14, fontWeight: '700' },
  taskDone: { color: '#929BAD', textDecorationLine: 'line-through' },
  taskDate: { color: '#929BAD', fontSize: 11, marginTop: 4 },
  openTask: { padding: 4 },
});
