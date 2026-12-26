import { useCallback, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { ProfileButton } from '../../src/components/ProfileMenu';
import { createTaskList, deleteTaskList, getTaskLists, getTasksForList, renameTaskList, setTaskDone, Task, TaskList } from '../../src/database';

export default function SpacesTabScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [lists, setLists] = useState<TaskList[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<TaskList | null>(null);
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const rows = await getTaskLists(db);
    setLists(rows);
    if (selected !== null) {
      if (rows.some(row => row.id === selected)) setTasks(await getTasksForList(db, selected));
      else { setSelected(null); setTasks([]); }
    }
  }, [db, selected]);

  useFocusEffect(useCallback(() => { refresh().catch(console.error); }, [refresh]));

  const visibleLists = useMemo(
    () => lists.filter(item => item.name.toLocaleLowerCase('fr-FR').includes(search.trim().toLocaleLowerCase('fr-FR'))),
    [lists, search]
  );

  async function openList(item: TaskList) {
    if (selected === item.id) { setSelected(null); setTasks([]); return; }
    setSelected(item.id);
    setTasks(await getTasksForList(db, item.id));
  }

  function openCreate() {
    setEditing(null);
    setDraft('');
    setModal(true);
  }

  function openRename(item: TaskList) {
    setEditing(item);
    setDraft(item.name);
    setModal(true);
  }

  async function saveSpace() {
    const clean = draft.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      if (editing) await renameTaskList(db, editing.id, clean);
      else await createTaskList(db, clean);
      setModal(false);
      setEditing(null);
      setDraft('');
      await refresh();
    } catch {
      Alert.alert(editing ? 'Modification impossible' : 'Création impossible', 'Une liste porte peut-être déjà ce nom.');
    } finally {
      setBusy(false);
    }
  }

  function remove(item: TaskList) {
    Alert.alert('Supprimer cet espace ?', item.name + '\nLes tâches resteront dans l’application, mais ne seront plus associées à cette liste.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        await deleteTaskList(db, item.id);
        if (selected === item.id) { setSelected(null); setTasks([]); }
        await refresh();
      } },
    ]);
  }

  async function toggle(task: Task) {
    try {
      await setTaskDone(db, task.id, !task.done);
      if (selected !== null) setTasks(await getTasksForList(db, selected));
      await refresh();
    } catch {
      Alert.alert('Journée clôturée', 'Cette tâche ne peut pas être modifiée pour le moment.');
    }
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <View style={s.heading}>
            <Text style={s.title}>Espaces</Text>
            <Text style={s.subtitle}>Tous tes espaces au même endroit</Text>
          </View>
          <View style={s.headerActions}>
            <ProfileButton />
            <Pressable onPress={openCreate} accessibilityLabel="Créer un espace" style={s.addButton}>
              <Ionicons name="add" size={25} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={19} color="#929BAD" />
          <TextInput value={search} onChangeText={setSearch} placeholder="Rechercher un espace…" placeholderTextColor="#A0A8B7" style={s.searchInput} returnKeyType="search" />
          {search.length > 0 ? <Pressable onPress={() => setSearch('')} hitSlop={8}><Ionicons name="close-circle" size={18} color="#929BAD" /></Pressable> : null}
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Tous les espaces</Text>
          <Text style={s.count}>{lists.length}</Text>
        </View>

        {visibleLists.length === 0 ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name={search ? 'search-outline' : 'layers-outline'} size={25} color="#6559E8" /></View>
            <Text style={s.emptyTitle}>{search ? 'Aucun résultat' : 'Aucun espace pour le moment'}</Text>
            <Text style={s.emptyText}>{search ? 'Essaie avec un autre nom.' : 'Crée ton premier espace avec le bouton +.'}</Text>
          </View>
        ) : visibleLists.map(item => (
          <View key={item.id} style={s.spaceWrap}>
            <View style={[s.card, selected === item.id && s.cardSelected]}>
              <Pressable onPress={() => openList(item)} style={s.spaceMain}>
                <View style={s.spaceIcon}><Ionicons name="list-outline" size={22} color="#FFFFFF" /></View>
                <View style={s.spaceInfo}>
                  <Text style={s.spaceName} numberOfLines={1}>{item.name}</Text>
                  <Text style={s.spaceMeta}>Liste · {item.task_count} tâche{item.task_count === 1 ? '' : 's'}</Text>
                </View>
                <View style={s.taskCount}><Text style={s.taskCountText}>{item.task_count}</Text></View>
                <Ionicons name={selected === item.id ? 'chevron-up' : 'chevron-down'} size={17} color="#929BAD" />
              </Pressable>
              <Pressable onPress={() => openRename(item)} hitSlop={8} style={s.action}><Ionicons name="ellipsis-horizontal" size={20} color="#758096" /></Pressable>
              <Pressable onPress={() => remove(item)} hitSlop={8} style={s.deleteAction}><Ionicons name="trash-outline" size={17} color="#B34B58" /></Pressable>
            </View>

            {selected === item.id ? (
              <View style={s.taskPanel}>
                {tasks.length === 0 ? <Text style={s.noTasks}>Aucune tâche dans cet espace.</Text> : tasks.map(task => (
                  <View key={task.id} style={s.taskRow}>
                    <Pressable onPress={() => toggle(task)} style={[s.check, task.done && s.checkDone]}>
                      {task.done ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                    </Pressable>
                    <Pressable style={s.taskTitle} onPress={() => router.push(`/task/${task.id}`)}>
                      <Text style={[s.taskText, task.done && s.taskDone]}>{task.title}</Text>
                      <Text style={s.taskDate}>{new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(task.day + 'T12:00:00'))}</Text>
                    </Pressable>
                  </View>
                ))}
                <Pressable onPress={() => router.push('/(tabs)')} style={s.addTaskLink}>
                  <Ionicons name="add-circle-outline" size={17} color="#6559E8" />
                  <Text style={s.addTaskText}>Ajouter une tâche dans Aujourd’hui, puis l’associer ici</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
        <Text style={s.note}>Les espaces sont affichés ensemble, quel que soit leur type. Une tâche peut rester sans espace ou être associée à une liste.</Text>
      </ScrollView>

      <Modal visible={modal} transparent animationType="fade" onRequestClose={() => setModal(false)}>
        <View style={s.overlay}>
          <View style={s.dialog}>
            <Text style={s.dialogTitle}>{editing ? 'Renommer la liste' : 'Créer un espace'}</Text>
            <TextInput value={draft} onChangeText={setDraft} autoFocus style={s.input} placeholder="Nom de l’espace" placeholderTextColor="#A0A8B7" maxLength={60} returnKeyType="done" onSubmitEditing={saveSpace} />
            <View style={s.dialogActions}>
              <Pressable onPress={() => setModal(false)} style={s.cancel}><Text style={s.cancelText}>Annuler</Text></Pressable>
              <Pressable onPress={saveSpace} disabled={!draft.trim() || busy} style={[s.confirm, (!draft.trim() || busy) && s.disabled]}><Text style={s.confirmText}>{editing ? 'Enregistrer' : 'Créer'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F7FC' },
  container: { padding: 20, paddingBottom: 30, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12, marginBottom: 22 },
  heading: { flex: 1 },
  title: { fontSize: 30, fontWeight: '800', color: '#202B45' },
  subtitle: { fontSize: 13, color: '#758096', marginTop: 5 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addButton: { width: 43, height: 43, borderRadius: 15, backgroundColor: '#6559E8', alignItems: 'center', justifyContent: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF4', borderRadius: 17, paddingHorizontal: 15, height: 52 },
  searchInput: { flex: 1, color: '#202B45', fontSize: 14, paddingVertical: 0 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 25, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#202B45' },
  count: { color: '#6559E8', backgroundColor: '#F0EEFF', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11, fontWeight: '800' },
  empty: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderStyle: 'dashed', borderColor: '#D9DEEA', borderRadius: 17, padding: 26 },
  emptyIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#F0EEFF', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: '#202B45', fontSize: 14, fontWeight: '800', marginTop: 12 },
  emptyText: { color: '#929BAD', fontSize: 12, marginTop: 5, textAlign: 'center' },
  spaceWrap: { marginBottom: 9 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF4', borderRadius: 20, padding: 12 },
  cardSelected: { borderColor: '#6559E8' },
  spaceMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11 },
  spaceIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#6559E8', alignItems: 'center', justifyContent: 'center' },
  spaceInfo: { flex: 1, minWidth: 0 },
  spaceName: { color: '#202B45', fontSize: 14, fontWeight: '800' },
  spaceMeta: { color: '#929BAD', fontSize: 11, marginTop: 4 },
  taskCount: { minWidth: 34, height: 30, borderRadius: 15, paddingHorizontal: 8, backgroundColor: '#F0F2F8', alignItems: 'center', justifyContent: 'center' },
  taskCountText: { color: '#48536A', fontSize: 12, fontWeight: '800' },
  action: { width: 30, height: 38, alignItems: 'center', justifyContent: 'center' },
  deleteAction: { width: 27, height: 38, alignItems: 'center', justifyContent: 'center' },
  taskPanel: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF4', borderRadius: 17, padding: 15, marginTop: 7 },
  noTasks: { color: '#929BAD', fontSize: 12, padding: 7 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0F2F6' },
  check: { width: 23, height: 23, borderRadius: 8, borderWidth: 1.5, borderColor: '#CBD2DF', alignItems: 'center', justifyContent: 'center' },
  checkDone: { backgroundColor: '#27A66F', borderColor: '#27A66F' },
  taskTitle: { flex: 1 },
  taskText: { color: '#202B45', fontSize: 13, fontWeight: '600' },
  taskDone: { color: '#929BAD', textDecorationLine: 'line-through' },
  taskDate: { color: '#929BAD', fontSize: 10, marginTop: 3 },
  addTaskLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  addTaskText: { color: '#6559E8', fontSize: 11, fontWeight: '700' },
  note: { color: '#929BAD', fontSize: 11, lineHeight: 17, marginTop: 18 },
  overlay: { flex: 1, backgroundColor: 'rgba(20,30,50,.4)', justifyContent: 'center', padding: 22 },
  dialog: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18 },
  dialogTitle: { color: '#202B45', fontSize: 17, fontWeight: '800', marginBottom: 14 },
  input: { backgroundColor: '#F7F8FB', borderWidth: 1, borderColor: '#ECECF4', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, color: '#202B45', fontSize: 14 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 16 },
  cancel: { padding: 12 },
  cancelText: { color: '#758096', fontWeight: '700' },
  confirm: { backgroundColor: '#6559E8', paddingHorizontal: 15, paddingVertical: 12, borderRadius: 11 },
  confirmText: { color: '#FFFFFF', fontWeight: '800' },
  disabled: { opacity: 0.45 },
});
