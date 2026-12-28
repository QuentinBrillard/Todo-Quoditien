import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { deleteEventTypeTemplate, EventTypeTemplate, getEventTypeTemplates, saveEventTypeTemplate } from '../../src/database';

export default function EventTypesScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [items, setItems] = useState<EventTypeTemplate[]>([]);
  const [name, setName] = useState('');
  const [task, setTask] = useState('');
  const [tasks, setTasks] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<number | undefined>();
  const [saving, setSaving] = useState(false);
  const refresh = useCallback(async () => setItems(await getEventTypeTemplates(db)), [db]);
  useFocusEffect(useCallback(() => { refresh().catch(error => { console.error(error); Alert.alert('Erreur', 'Impossible de charger les modèles.'); }); }, [refresh]));

  function startEdit(item?: EventTypeTemplate) {
    setEditingId(item?.id);
    setName(item?.name || '');
    setTasks(item?.tasks.map(row => row.title) || []);
    setTask('');
  }
  async function save() {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await saveEventTypeTemplate(db, name, [...tasks, task], editingId);
      startEdit();
      await refresh();
    } catch (error) {
      console.error(error);
      Alert.alert('Enregistrement impossible', 'Vérifie que ce nom de modèle n’existe pas déjà.');
    } finally { setSaving(false); }
  }
  function remove(item: EventTypeTemplate) {
    Alert.alert('Supprimer ce modèle ?', item.name + '. Les événements déjà créés ne seront pas modifiés.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => { await deleteEventTypeTemplate(db, item.id); await refresh(); } },
    ]);
  }
  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color="#202B45"/></Pressable>
          <Text style={styles.heading}>Événements types</Text>
          <View style={styles.back}/>
        </View>
        <Text style={styles.intro}>Crée des modèles réutilisables avec leurs tâches. Chaque événement créé depuis un modèle reçoit ses propres tâches indépendantes.</Text>
        <View style={styles.card}>
          <Text style={styles.section}>{editingId ? 'Modifier le modèle' : 'Nouveau modèle'}</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Ex. Anniversaire" style={styles.input} maxLength={100}/>
          <Text style={styles.label}>Tâches à préremplir</Text>
          {tasks.map((value,index)=><View key={index} style={styles.taskRow}><Text style={styles.taskText}>{value}</Text><Pressable onPress={()=>setTasks(rows=>rows.filter((_,i)=>i!==index))}><Ionicons name="close-circle" size={20} color="#A1A9B8"/></Pressable></View>)}
          <View style={styles.addRow}><TextInput value={task} onChangeText={setTask} placeholder="Ajouter une tâche au modèle" style={styles.taskInput} onSubmitEditing={()=>{if(task.trim()){setTasks(rows=>[...rows,task.trim()]);setTask('');}}}/><Pressable style={styles.addButton} onPress={()=>{if(task.trim()){setTasks(rows=>[...rows,task.trim()]);setTask('');}}}><Ionicons name="add" size={22} color="#fff"/></Pressable></View>
          <View style={styles.actions}>
            {editingId ? <Pressable onPress={()=>startEdit()} style={styles.cancel}><Text style={styles.cancelText}>Annuler</Text></Pressable> : null}
            <Pressable disabled={!name.trim()||saving} onPress={save} style={[styles.save,(!name.trim()||saving)&&{opacity:.45}]}><Text style={styles.saveText}>{saving?'Enregistrement…':editingId?'Enregistrer':'Créer le modèle'}</Text></Pressable>
          </View>
        </View>
        <Text style={styles.section}>Mes modèles · {items.length}</Text>
        {items.map(item=><View key={item.id} style={styles.item}>
          <View style={{flex:1}}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.meta}>{item.tasks.length} tâche{item.tasks.length>1?'s':''} · {item.tasks.map(t=>t.title).join(', ')||'Aucune tâche'}</Text></View>
          <Pressable onPress={()=>startEdit(item)} hitSlop={8}><Ionicons name="create-outline" size={20} color="#6559E8"/></Pressable>
          <Pressable onPress={()=>remove(item)} hitSlop={8}><Ionicons name="trash-outline" size={19} color="#A1A9B8"/></Pressable>
        </View>)}
        {!items.length?<Text style={styles.empty}>Aucun modèle créé pour le moment.</Text>:null}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F7F7FC'},flex:{flex:1},container:{padding:20,paddingBottom:40},
 header:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:15},back:{width:38,height:38,alignItems:'center',justifyContent:'center'},heading:{flex:1,textAlign:'center',fontSize:21,fontWeight:'800',color:'#202B45'},
 intro:{fontSize:13,lineHeight:19,color:'#758096',marginBottom:17},card:{backgroundColor:'#fff',borderRadius:18,borderWidth:1,borderColor:'#ECECF4',padding:15,marginBottom:22},
 section:{fontSize:16,fontWeight:'800',color:'#202B45',marginBottom:10},input:{borderWidth:1,borderColor:'#E1E5EE',borderRadius:11,padding:12,color:'#202B45'},label:{fontSize:12,fontWeight:'700',color:'#758096',marginTop:15,marginBottom:7},
 taskRow:{flexDirection:'row',alignItems:'center',paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#F0F2F6'},taskText:{flex:1,color:'#26334B',fontSize:13},
 addRow:{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#E1E5EE',borderRadius:11,paddingLeft:10,marginTop:8},taskInput:{flex:1,paddingVertical:11,color:'#202B45'},addButton:{width:36,height:36,borderRadius:9,backgroundColor:'#6559E8',alignItems:'center',justifyContent:'center',margin:4},
 actions:{flexDirection:'row',justifyContent:'flex-end',gap:8,marginTop:14},save:{backgroundColor:'#6559E8',borderRadius:11,paddingHorizontal:17,paddingVertical:12},saveText:{color:'#fff',fontWeight:'800',fontSize:12},cancel:{padding:12},cancelText:{color:'#758096'},
 item:{backgroundColor:'#fff',borderRadius:14,padding:14,marginBottom:9,flexDirection:'row',alignItems:'center',gap:14},itemName:{fontSize:14,fontWeight:'800',color:'#202B45'},meta:{fontSize:11,color:'#929BAD',marginTop:4,lineHeight:16},empty:{color:'#929BAD',fontSize:12,paddingVertical:12}
});
