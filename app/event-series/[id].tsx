import { useCallback, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  addRecurringEventTaskTemplate,
  deleteRecurringEventSeries,
  deleteRecurringEventTaskTemplate,
  getRecurringEventSeries,
  getRecurringEventTaskTemplates,
  RecurringEventSeries,
  RecurringEventTaskTemplate,
  updateRecurringEventSeries,
  updateRecurringEventTaskTemplateLeadDays,
} from '../../src/database';

const dateLabel = (value: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value + 'T12:00:00'));

export default function EventSeriesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = typeof id === 'string' ? decodeURIComponent(id) : '';
  const db = useSQLiteContext();
  const router = useRouter();
  const [series, setSeries] = useState<RecurringEventSeries | null>(null);
  const [templates, setTemplates] = useState<RecurringEventTaskTemplate[]>([]);
  const [title, setTitle] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskLeadDays, setNewTaskLeadDays] = useState('0');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    const [current, rows] = await Promise.all([
      getRecurringEventSeries(db, groupId),
      getRecurringEventTaskTemplates(db, groupId),
    ]);
    setSeries(current);
    setTemplates(rows);
    if (current) setTitle(current.title);
    setLoading(false);
  }, [db, groupId]);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    Promise.all([getRecurringEventSeries(db, groupId), getRecurringEventTaskTemplates(db, groupId)])
      .then(([current, rows]) => {
        if (!active) return;
        setSeries(current);
        setTemplates(rows);
        if (current) setTitle(current.title);
        setLoading(false);
      })
      .catch(error => {
        console.error('Erreur de chargement de la série', error);
        if (active) {
          setLoading(false);
          Alert.alert('Série indisponible', 'Impossible de charger les occurrences de cet événement.');
        }
      });
    return () => { active = false; };
  }, [db, groupId]));

  async function saveTitle() {
    const clean = title.trim();
    if (!clean || !series || clean === series.title || saving) return;
    setSaving(true);
    try {
      await updateRecurringEventSeries(db, groupId, clean);
      await refresh();
      Keyboard.dismiss();
      Alert.alert('Événement modifié', 'Le nom a été mis à jour sur toutes les occurrences.');
    } catch (error) {
      console.error(error);
      Alert.alert('Modification impossible', 'Le nom de la série n’a pas pu être modifié.');
    } finally { setSaving(false); }
  }

  async function addTaskTemplate() {
    const clean = newTaskTitle.trim();
    if (!clean || saving) return;
    setSaving(true);
    try {
      await addRecurringEventTaskTemplate(db, groupId, clean, Number(newTaskLeadDays) || 0);
      setNewTaskTitle('');
      setNewTaskLeadDays('0');
      Keyboard.dismiss();
      await refresh();
      Alert.alert('Tâches ajoutées', 'Cette tâche a été créée pour chaque occurrence à venir.');
    } catch (error) {
      console.error(error);
      Alert.alert('Ajout impossible', 'La tâche commune n’a pas pu être ajoutée.');
    } finally { setSaving(false); }
  }

  async function changeTemplateLeadDays(item: RecurringEventTaskTemplate, delta: number) {
    const next = Math.max(0, Math.min(365, item.lead_days + delta));
    if (next === item.lead_days || saving) return;
    setSaving(true);
    try {
      await updateRecurringEventTaskTemplateLeadDays(db, item.id, next);
      await refresh();
    } catch (error) {
      console.error(error);
      Alert.alert('Modification impossible', 'Le délai de cette tâche n’a pas pu être enregistré.');
    } finally { setSaving(false); }
  }

  function removeTemplate(item: RecurringEventTaskTemplate) {
    Alert.alert('Supprimer cette tâche commune ?', item.title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try {
          await deleteRecurringEventTaskTemplate(db, item.id);
          await refresh();
        } catch (error) {
          console.error(error);
          Alert.alert('Suppression impossible', 'La tâche commune n’a pas pu être supprimée.');
        }
      } },
    ]);
  }

  function removeSeries() {
    Alert.alert('Supprimer toute la série ?', 'Toutes les occurrences de cet événement et les tâches qui leur sont associées seront supprimées. Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer la série', style: 'destructive', onPress: async () => {
        try {
          await deleteRecurringEventSeries(db, groupId);
          router.replace('/(tabs)/agenda');
        } catch (error) {
          console.error(error);
          Alert.alert('Suppression impossible', 'La série n’a pas pu être supprimée.');
        }
      } },
    ]);
  }

  const frequencyLabel = series?.recurrence_frequency === 'weekly' ? 'Chaque semaine' : series?.recurrence_frequency === 'monthly' ? 'Chaque mois' : 'Chaque année';

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color="#202B45" /></Pressable>
            <Text style={styles.headerTitle}>Gérer les occurrences</Text>
            <View style={styles.backPlaceholder} />
          </View>

          {loading ? <Text style={styles.muted}>Chargement…</Text> : !series ? (
            <View style={styles.empty}>
              <Ionicons name="calendar-clear-outline" size={30} color="#929BAD" />
              <Text style={styles.emptyTitle}>Série introuvable</Text>
              <Text style={styles.muted}>Cet événement récurrent n’existe plus.</Text>
            </View>
          ) : <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}><Ionicons name="repeat" size={23} color="#247FA8" /></View>
              <Text style={styles.eyebrow}>ÉVÉNEMENT RÉCURRENT</Text>
              <Text style={styles.heroTitle}>{series.title}</Text>
              <Text style={styles.heroMeta}>{frequencyLabel} · {series.occurrence_count} occurrences</Text>
              <Text style={styles.heroMeta}>À partir du {dateLabel(series.date)}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Nom de l’événement</Text>
              <Text style={styles.helper}>Le nouveau nom sera appliqué à toutes les occurrences de la série.</Text>
              <TextInput value={title} onChangeText={setTitle} style={styles.input} placeholder="Nom de l’événement" placeholderTextColor="#A0A8B7" returnKeyType="done" onSubmitEditing={saveTitle} maxLength={120} />
              <Pressable disabled={!title.trim() || title.trim() === series.title || saving} onPress={saveTitle} style={[styles.primaryButton, (!title.trim() || title.trim() === series.title || saving) && styles.disabled]}>
                <Text style={styles.primaryText}>{saving ? 'Enregistrement…' : 'Enregistrer le nom'}</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Tâches communes</Text>
              <Text style={styles.helper}>Chaque tâche ajoutée ici sera créée pour toutes les occurrences à venir. Les tâches propres à une date restent gérables depuis l’Agenda.</Text>
              <View style={styles.addRow}>
                <TextInput value={newTaskTitle} onChangeText={setNewTaskTitle} style={styles.taskInput} placeholder="Ex. Acheter un cadeau…" placeholderTextColor="#A0A8B7" returnKeyType="done" onSubmitEditing={addTaskTemplate} maxLength={180} />
                <Pressable accessibilityRole="button" disabled={!newTaskTitle.trim() || saving} onPress={addTaskTemplate} style={[styles.addButton, (!newTaskTitle.trim() || saving) && styles.disabled]}><Ionicons name="add" size={22} color="#fff" /></Pressable>
              </View>
              <View style={styles.newLeadRow}>
                <Text style={styles.leadLabel}>Afficher cette tâche avant l’événement</Text>
                <View style={styles.leadStepper}>
                  <Pressable onPress={() => setNewTaskLeadDays(String(Math.max(0, (Number(newTaskLeadDays) || 0) - 1)))} style={styles.stepButton}><Ionicons name="remove" size={17} color="#247FA8"/></Pressable>
                  <TextInput value={newTaskLeadDays} onChangeText={value => setNewTaskLeadDays(String(Math.max(0, Math.min(365, parseInt(value.replace(/[^0-9]/g, ''), 10) || 0))))} keyboardType="number-pad" style={styles.daysInput}/>
                  <Pressable onPress={() => setNewTaskLeadDays(String(Math.min(365, (Number(newTaskLeadDays) || 0) + 1)))} style={styles.stepButton}><Ionicons name="add" size={17} color="#247FA8"/></Pressable>
                  <Text style={styles.daysUnit}>jours avant</Text>
                </View>
              </View>
              {templates.length ? templates.map(item => (
                <View key={item.id} style={styles.templateCard}>
                  <View style={styles.templateRow}>
                    <View style={styles.templateIcon}><Ionicons name="repeat" size={16} color="#247FA8" /></View>
                    <Text style={styles.templateTitle}>{item.title}</Text>
                    <Pressable onPress={() => removeTemplate(item)} hitSlop={10} style={styles.deleteButton}><Ionicons name="trash-outline" size={18} color="#A1A9B8" /></Pressable>
                  </View>
                  <View style={styles.templateLeadRow}>
                    <Text style={styles.leadLabel}>Apparaît {item.lead_days === 0 ? 'le jour même' : item.lead_days + ' jour' + (item.lead_days > 1 ? 's' : '') + ' avant'}</Text>
                    <View style={styles.leadStepper}>
                      <Pressable onPress={() => changeTemplateLeadDays(item, -1)} style={styles.stepButton}><Ionicons name="remove" size={17} color="#247FA8"/></Pressable>
                      <Text style={styles.daysValue}>{item.lead_days}</Text>
                      <Pressable onPress={() => changeTemplateLeadDays(item, 1)} style={styles.stepButton}><Ionicons name="add" size={17} color="#247FA8"/></Pressable>
                      <Text style={styles.daysUnit}>j</Text>
                    </View>
                  </View>
                </View>
              )) : <Text style={styles.emptyTasks}>Aucune tâche commune pour le moment.</Text>}
            </View>

            <View style={styles.warning}>
              <Ionicons name="information-circle-outline" size={19} color="#8A6A28" />
              <Text style={styles.warningText}>La fréquence et les dates de répétition ne sont pas modifiables depuis cette page. Les tâches communes sont appliquées aux occurrences à venir.</Text>
            </View>

            <Pressable onPress={removeSeries} style={styles.dangerButton}>
              <Ionicons name="trash-outline" size={18} color="#B34B58" />
              <Text style={styles.dangerText}>Supprimer toute la série</Text>
            </Pressable>
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F9FC' },
  flex: { flex: 1 },
  container: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 36 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  back: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  backPlaceholder: { width: 40 },
  headerTitle: { flex: 1, color: '#202B45', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  hero: { backgroundColor: '#E4F3FA', borderRadius: 20, padding: 18, marginBottom: 15 },
  heroIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  eyebrow: { color: '#247FA8', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#202B45', fontSize: 21, fontWeight: '800', marginTop: 5 },
  heroMeta: { color: '#758096', fontSize: 12, marginTop: 5 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#DCE8EE', borderRadius: 18, padding: 16, marginBottom: 13 },
  sectionTitle: { color: '#202B45', fontSize: 16, fontWeight: '800' },
  helper: { color: '#929BAD', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#DCE6EC', borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, color: '#202B45', fontSize: 14 },
  primaryButton: { backgroundColor: '#247FA8', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  primaryText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  addRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#DCE6EC', borderRadius: 12, paddingLeft: 12, paddingRight: 5 },
  taskInput: { flex: 1, minWidth: 0, color: '#202B45', fontSize: 13, paddingVertical: 12 },
  addButton: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#247FA8', alignItems: 'center', justifyContent: 'center' },
  templateCard: { backgroundColor: '#F5F9FC', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, marginTop: 9 },
  templateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  newLeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10, paddingVertical: 8 },
  templateLeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#E4EDF2', paddingTop: 8, paddingBottom: 4 },
  leadLabel: { flex: 1, color: '#758096', fontSize: 11, fontWeight: '700' },
  leadStepper: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepButton: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#E4F3FA', alignItems: 'center', justifyContent: 'center' },
  daysInput: { minWidth: 34, textAlign: 'center', color: '#202B45', fontSize: 13, fontWeight: '800', paddingVertical: 3 },
  daysValue: { minWidth: 20, textAlign: 'center', color: '#202B45', fontSize: 13, fontWeight: '800' },
  daysUnit: { color: '#758096', fontSize: 10, fontWeight: '700' },
  templateIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#E4F4EF', alignItems: 'center', justifyContent: 'center' },
  templateTitle: { flex: 1, color: '#26334B', fontSize: 13, fontWeight: '700' },
  deleteButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  emptyTasks: { color: '#929BAD', fontSize: 12, paddingVertical: 14 },
  warning: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: '#FFF8E8', borderRadius: 13, padding: 12, marginBottom: 15 },
  warningText: { flex: 1, color: '#80652E', fontSize: 11, lineHeight: 16 },
  dangerButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#E9C9CD', borderRadius: 13, paddingVertical: 14, backgroundColor: '#FFF8F8' },
  dangerText: { color: '#B34B58', fontSize: 13, fontWeight: '800' },
  empty: { alignItems: 'center', backgroundColor: '#fff', borderRadius: 18, padding: 24, gap: 8 },
  emptyTitle: { color: '#202B45', fontSize: 16, fontWeight: '800' },
  muted: { color: '#929BAD', fontSize: 12 },
});
