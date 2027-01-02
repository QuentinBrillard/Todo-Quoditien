import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { getSpaceTable, getSpaceTableCells, getTasksForTable, resizeSpaceTable, setSpaceTableCell, SpaceTable, Task } from '../../src/database';

export default function SpaceTableScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tableId = Number(id);
  const db = useSQLiteContext();
  const router = useRouter();
  const [table, setTable] = useState<SpaceTable | null>(null);
  const [cells, setCells] = useState<Record<string, string>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const current = await getSpaceTable(db, tableId);
    setTable(current);
    const [rows, linkedTasks] = current ? await Promise.all([getSpaceTableCells(db, tableId), getTasksForTable(db, tableId)]) : [[], []];
    setTasks(linkedTasks);
    const next: Record<string, string> = {};
    rows.forEach(cell => { next[`${cell.row_index}-${cell.column_index}`] = cell.content; });
    setCells(next);
    setLoading(false);
  }, [db, tableId]);

  useFocusEffect(useCallback(() => { refresh().catch(error => { console.error(error); Alert.alert('Erreur', 'Impossible de charger ce tableau.'); }); }, [refresh]));

  async function saveCell(row: number, column: number, value: string) {
    try { await setSpaceTableCell(db, tableId, row, column, value); }
    catch { Alert.alert('Erreur', 'Impossible d’enregistrer cette cellule.'); }
  }

  async function resize(axis: 'row' | 'column', delta: number) {
    if (!table) return;
    const rows = table.row_count + (axis === 'row' ? delta : 0);
    const columns = table.column_count + (axis === 'column' ? delta : 0);
    if (rows < 1 || columns < 1 || rows > 30 || columns > 12) return;
    try { await resizeSpaceTable(db, tableId, rows, columns); await refresh(); }
    catch { Alert.alert('Erreur', 'Impossible de modifier les dimensions du tableau.'); }
  }

  if (loading) return <SafeAreaView style={s.safe}><Text style={s.loading}>Chargement…</Text></SafeAreaView>;
  if (!table) return <SafeAreaView style={s.safe}><Text style={s.loading}>Tableau introuvable.</Text></SafeAreaView>;

  return <SafeAreaView style={s.safe}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <View style={s.header}><Pressable onPress={()=>router.back()} style={s.back}><Ionicons name="chevron-back" size={23} color="#202B45"/></Pressable><View style={s.heading}><Text style={s.eyebrow}>ESPACE · TABLEAU</Text><Text style={s.title}>{table.name}</Text><Text style={s.subtitle}>{table.row_count} lignes · {table.column_count} colonnes</Text></View></View>
      <View style={s.controls}>
        <View style={s.controlGroup}><Text style={s.controlLabel}>Lignes</Text><View style={s.stepper}><Pressable onPress={()=>resize('row',-1)} style={s.step}><Ionicons name="remove" size={18} color="#6559E8"/></Pressable><Text style={s.value}>{table.row_count}</Text><Pressable onPress={()=>resize('row',1)} style={s.step}><Ionicons name="add" size={18} color="#6559E8"/></Pressable></View></View>
        <View style={s.controlGroup}><Text style={s.controlLabel}>Colonnes</Text><View style={s.stepper}><Pressable onPress={()=>resize('column',-1)} style={s.step}><Ionicons name="remove" size={18} color="#6559E8"/></Pressable><Text style={s.value}>{table.column_count}</Text><Pressable onPress={()=>resize('column',1)} style={s.step}><Ionicons name="add" size={18} color="#6559E8"/></Pressable></View></View>
      </View>
      <Text style={s.help}>Appuie dans une cellule pour saisir du texte. Le contenu est enregistré automatiquement lorsque tu quittes la cellule.</Text>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false}>
        <View style={s.grid}>
          {Array.from({length:table.row_count},(_,row)=><View key={row} style={s.gridRow}>
            {Array.from({length:table.column_count},(_,column)=>{
              const key=`${row}-${column}`;
              return <View key={key} style={s.cell}><TextInput multiline value={cells[key]??''} onChangeText={value=>setCells(current=>({...current,[key]:value}))} onEndEditing={event=>saveCell(row,column,event.nativeEvent.text)} placeholder={row===0?'Texte…':''} placeholderTextColor="#A0A8B7" style={s.cellInput}/></View>;
            })}
          </View>)}
        </View>
      </ScrollView>
      <View style={s.tasksSection}>
        <View style={s.tasksHeader}><Text style={s.tasksTitle}>Tâches associées</Text><Text style={s.tasksCount}>{tasks.length}</Text></View>
        {tasks.length === 0 ? <Text style={s.tasksEmpty}>Aucune tâche associée à ce tableau.</Text> : tasks.map(task => (
          <Pressable key={task.id} style={s.taskRow} onPress={() => router.push(`/task/${task.id}`)}>
            <View style={s.taskInfo}><Text style={s.taskName}>{task.title}</Text><Text style={s.taskDate}>{new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long'}).format(new Date(task.day+'T12:00:00'))}</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#929BAD"/>
          </Pressable>
        ))}
      </View>
      <Text style={s.footer}>Maximum : 30 lignes et 12 colonnes. Les cellules supprimées lors d’une réduction de taille sont également supprimées.</Text>
    </ScrollView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F7F7FC'},container:{padding:18,paddingBottom:36},loading:{padding:24,color:'#758096'},header:{flexDirection:'row',alignItems:'center',gap:12,marginTop:12,marginBottom:20},back:{width:42,height:42,borderRadius:14,backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',alignItems:'center',justifyContent:'center'},heading:{flex:1},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1,color:'#929BAD',marginBottom:4},title:{fontSize:25,fontWeight:'800',color:'#202B45'},subtitle:{fontSize:12,color:'#758096',marginTop:4},
 controls:{flexDirection:'row',gap:12,marginBottom:14},controlGroup:{flex:1,backgroundColor:'#fff',borderRadius:16,borderWidth:1,borderColor:'#ECECF4',padding:12},controlLabel:{fontSize:11,fontWeight:'800',color:'#758096',marginBottom:8},stepper:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},step:{width:32,height:32,borderRadius:10,backgroundColor:'#F0EEFF',alignItems:'center',justifyContent:'center'},value:{fontSize:16,fontWeight:'800',color:'#202B45'},help:{fontSize:12,lineHeight:18,color:'#758096',marginBottom:14},
 tasksSection:{marginTop:20,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DDEAF2',borderRadius:16,padding:13},
 tasksHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},
 tasksTitle:{fontSize:15,fontWeight:'800',color:'#202B45'},
 tasksCount:{fontSize:11,fontWeight:'800',color:'#176D94',backgroundColor:'#E4F2F8',borderRadius:10,paddingHorizontal:8,paddingVertical:3,overflow:'hidden'},
 tasksEmpty:{fontSize:12,color:'#8793A5',paddingVertical:8},
 taskRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:10,borderTopWidth:1,borderTopColor:'#F0F2F6'},
 taskInfo:{flex:1,minWidth:0},
 taskName:{fontSize:13,fontWeight:'700',color:'#202B45'},
 taskDate:{fontSize:10,color:'#929BAD',marginTop:3},
 grid:{borderTopWidth:1,borderLeftWidth:1,borderColor:'#DDE2EC',borderRadius:10,overflow:'hidden'},gridRow:{flexDirection:'row'},cell:{width:140,minHeight:82,backgroundColor:'#fff',borderRightWidth:1,borderBottomWidth:1,borderColor:'#DDE2EC',padding:7},cellInput:{flex:1,minHeight:66,color:'#202B45',fontSize:13,textAlignVertical:'top'},footer:{fontSize:10,lineHeight:16,color:'#929BAD',marginTop:14}
});
