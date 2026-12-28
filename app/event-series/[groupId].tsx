import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { addRecurringEventTaskTemplate, deleteRecurringEventSeries, deleteRecurringEventTaskTemplate, getRecurringEventSeries, getRecurringEventTaskTemplates, RecurringEventSeries, RecurringEventTaskTemplate, updateRecurringEventSeries } from '../../src/database';

export default function EventSeriesScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [series, setSeries] = useState<RecurringEventSeries | null>(null);
  const [templates, setTemplates] = useState<RecurringEventTaskTemplate[]>([]);
  const [title, setTitle] = useState('');
  const [newTask, setNewTask] = useState('');
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const item = await getRecurringEventSeries(db, groupId);
    setSeries(item);
    setTitle(item?.title || '');
    setTemplates(await getRecurringEventTaskTemplates(db, groupId));
  }

  useEffect(() => { refresh().catch(error => console.error(error)); }, [groupId, db]);

  async function saveTitle() {
    if (!title.trim()) { Alert.alert('Nom manquant', 'Saisis un nom pour la série.'); return; }
    await updateRecurringEventSeries(db, groupId, title);
    await refresh();
    Alert.alert('Série modifiée', 'Le nom a été mis à jour sur toutes les occurrences.');
  }

  async function addTemplate() {
    if (!newTask.trim() || saving) return;
    setSaving(true);
    try {
      await addRecurringEventTaskTemplate(db, groupId, newTask);
      setNewTask('');
      await refresh();
    } catch (error) {
      console.error(error);
      Alert.alert('Ajout impossible', 'La tâche n’a pas pu être ajoutée à toutes les occurrences.');
    } finally { setSaving(false); }
  }

  function removeTemplate(item: RecurringEventTaskTemplate) {
    Alert.alert('Retirer cette tâche ?', 'Elle sera supprimée de toutes les occurrences de la série.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer partout', style: 'destructive', onPress: async () => { await deleteRecurringEventTaskTemplate(db, item.id); await refresh(); } }
    ]);
  }

  function removeSeries() {
    Alert.alert('Supprimer toute la série ?', 'Toutes les occurrences et les tâches qui leur sont associées seront supprimées. Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer la série', style: 'destructive', onPress: async () => { await deleteRecurringEventSeries(db, groupId); router.back(); } }
    ]);
  }

  if (!series) return <SafeAreaView style={styles.safe}><View style={styles.container}><Text style={styles.heading}>Série introuvable</Text><Pressable onPress={() => router.back()}><Text style={styles.link}>Retour à l’agenda</Text></Pressable></View></SafeAreaView>;

  const frequency = series.recurrence_frequency === 'weekly' ? 'Chaque semaine' : series.recurrence_frequency === 'monthly' ? 'Chaque mois' : 'Chaque année';
  return <SafeAreaView style={styles.safe}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color="#202B45"/></Pressable>
        <Text style={styles.headerTitle}>Gérer la série</Text>
        <View style={{width:36}}/>
      </View>
      <Text style={styles.heading}>Événement récurrent</Text>
      <Text style={styles.description}>Les réglages effectués ici s’appliquent à toutes les occurrences de cet événement.</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Nom de l’événement</Text>
        <TextInput value={title} onChangeText={setTitle} style={styles.input} placeholder="Nom de l’événement"/>
        <Pressable onPress={saveTitle} style={styles.primary}><Text style={styles.primaryText}>Appliquer à toutes les occurrences</Text></Pressable>
        <View style={styles.meta}><Text style={styles.metaText}>{frequency}</Text><Text style={styles.metaText}>{series.occurrence_count} occurrences</Text></View>
      </View>
      <Text style={styles.section}>Tâches à ajouter à chaque occurrence</Text>
      <Text style={styles.description}>Chaque tâche créée ici sera ajoutée aux occurrences à venir. Tu peux toujours ajouter ou supprimer des tâches indépendamment sur une occurrence précise dans l’Agenda.</Text>
      {templates.map(item => <View key={item.id} style={styles.taskRow}><Ionicons name="repeat" size={17} color="#6559E8"/><Text style={styles.taskTitle}>{item.title}</Text><Pressable onPress={() => removeTemplate(item)} hitSlop={10}><Ionicons name="trash-outline" size={18} color="#B34B58"/></Pressable></View>)}
      {templates.length === 0 ? <Text style={styles.empty}>Aucune tâche commune pour le moment.</Text> : null}
      <View style={styles.addRow}><TextInput value={newTask} onChangeText={setNewTask} placeholder="Nouvelle tâche à répéter…" style={styles.taskInput} onSubmitEditing={addTemplate} returnKeyType="done"/><Pressable onPress={addTemplate} disabled={!newTask.trim() || saving} style={styles.addButton}><Ionicons name="add" size={22} color="#fff"/></Pressable></View>
      <Pressable onPress={removeSeries} style={styles.deleteSeries}><Ionicons name="trash-outline" size={18} color="#B34B58"/><Text style={styles.deleteText}>Supprimer toutes les occurrences</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F7F7FC'},container:{width:'100%',maxWidth:720,alignSelf:'center',padding:20,paddingBottom:40},
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:24},back:{padding:7},headerTitle:{fontSize:16,fontWeight:'800',color:'#202B45'},
 heading:{fontSize:27,fontWeight:'800',color:'#202B45'},description:{fontSize:12,lineHeight:18,color:'#758096',marginTop:8,marginBottom:16},
 card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',borderRadius:18,padding:16},label:{fontSize:11,fontWeight:'800',color:'#758096',marginBottom:7},input:{borderWidth:1,borderColor:'#E1E5EE',borderRadius:12,padding:13,color:'#202B45',fontSize:14},
 primary:{backgroundColor:'#6559E8',borderRadius:12,padding:13,alignItems:'center',marginTop:11},primaryText:{color:'#fff',fontSize:12,fontWeight:'800'},meta:{flexDirection:'row',justifyContent:'space-between',marginTop:14},metaText:{fontSize:11,color:'#929BAD',fontWeight:'700'},
 section:{fontSize:17,fontWeight:'800',color:'#202B45',marginTop:27},taskRow:{minHeight:49,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',borderRadius:13,paddingHorizontal:13,marginBottom:8},taskTitle:{flex:1,color:'#202B45',fontSize:13,fontWeight:'700'},empty:{color:'#929BAD',fontSize:12,padding:14},
 addRow:{flexDirection:'row',gap:8,marginTop:8},taskInput:{flex:1,backgroundColor:'#fff',borderWidth:1,borderColor:'#E1E5EE',borderRadius:12,paddingHorizontal:13,color:'#202B45'},addButton:{width:48,height:48,backgroundColor:'#6559E8',borderRadius:13,alignItems:'center',justifyContent:'center'},
 deleteSeries:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,borderWidth:1,borderColor:'#F0D8DB',borderRadius:13,padding:14,marginTop:34},deleteText:{color:'#B34B58',fontSize:13,fontWeight:'800'},link:{color:'#6559E8',marginTop:12}
});
