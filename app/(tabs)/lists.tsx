import { useCallback, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { ProfileButton } from '../../src/components/ProfileMenu';
import { createTaskList, deleteTaskList, getTaskLists, renameTaskList, TaskList, createSpaceTable, deleteSpaceTable, getSpaceTables, renameSpaceTable, SpaceTable, CoupleAccount, createCoupleAccount, deleteCoupleAccount, getCoupleAccounts, renameCoupleAccount } from '../../src/database';

type Editing = { kind: 'list'; item: TaskList } | { kind: 'table'; item: SpaceTable } | { kind: 'account'; item: CoupleAccount } | null;

export default function SpacesTabScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [lists, setLists] = useState<TaskList[]>([]);
  const [tables, setTables] = useState<SpaceTable[]>([]);
  const [accounts, setAccounts] = useState<CoupleAccount[]>([]);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [createKind, setCreateKind] = useState<'list' | 'table' | 'account'>('list');
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [listRows, tableRows, accountRows] = await Promise.all([getTaskLists(db), getSpaceTables(db), getCoupleAccounts(db)]);
    setLists(listRows); setTables(tableRows); setAccounts(accountRows);
  }, [db]);

  useFocusEffect(useCallback(() => { refresh().catch(console.error); }, [refresh]));

  const visibleLists = useMemo(() => lists.filter(x => x.name.toLocaleLowerCase('fr-FR').includes(search.trim().toLocaleLowerCase('fr-FR'))), [lists, search]);
  const visibleTables = useMemo(() => tables.filter(x => x.name.toLocaleLowerCase('fr-FR').includes(search.trim().toLocaleLowerCase('fr-FR'))), [tables, search]);

  function openCreate(kind: 'list' | 'table' | 'account') { setEditing(null); setCreateKind(kind); setDraft(''); setModal(true); }
  function openRename(edit: Editing) { if (!edit) return; setEditing(edit); setCreateKind(edit.kind); setDraft(edit.item.name); setModal(true); }

  async function saveSpace() {
    const clean = draft.trim(); if (!clean || busy) return;
    setBusy(true);
    try {
      if (editing?.kind === 'list') await renameTaskList(db, editing.item.id, clean);
      else if (editing?.kind === 'table') await renameSpaceTable(db, editing.item.id, clean);
      else if (editing?.kind === 'account') await renameCoupleAccount(db, editing.item.id, clean);
      else if (createKind === 'list') await createTaskList(db, clean);
      else if (createKind === 'table') await createSpaceTable(db, clean);
      else await createCoupleAccount(db, clean);
      setModal(false); setEditing(null); setDraft(''); await refresh();
    } catch { Alert.alert('Modification impossible', 'Un espace porte peut-être déjà ce nom.'); }
    finally { setBusy(false); }
  }

  function removeList(item: TaskList) {
    Alert.alert('Supprimer cette liste ?', item.name + '\nLes tâches resteront dans l’application, mais ne seront plus associées à cette liste.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => { await deleteTaskList(db, item.id); await refresh(); } },
    ]);
  }
  function removeTable(item: SpaceTable) {
    Alert.alert('Supprimer ce tableau ?', item.name + '\nToutes les cellules et leur texte seront supprimés.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => { await deleteSpaceTable(db, item.id); await refresh(); } },
    ]);
  }

  return <SafeAreaView style={s.safe}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <View style={s.header}><View style={s.heading}><Text style={s.title}>Espaces</Text><Text style={s.subtitle}>Listes et tableaux au même endroit</Text></View><View style={s.headerActions}><ProfileButton/><Pressable onPress={() => openCreate('list')} style={s.addButton}><Ionicons name="add" size={25} color="#fff"/></Pressable></View></View>
      <View style={s.createRow}>
        <Pressable onPress={() => openCreate('list')} style={s.createButton}><Ionicons name="list-outline" size={18} color="#6559E8"/><Text style={s.createText}>Nouvelle liste</Text></Pressable>
        <Pressable onPress={() => openCreate('table')} style={s.createButton}><Ionicons name="grid-outline" size={18} color="#6559E8"/><Text style={s.createText}>Nouveau tableau</Text></Pressable>
        <Pressable onPress={() => openCreate('account')} style={s.createButton}><Ionicons name="wallet-outline" size={18} color="#6559E8"/><Text style={s.createText}>Nouveau compte</Text></Pressable>
      </View>
      <View style={s.searchBox}><Ionicons name="search-outline" size={19} color="#929BAD"/><TextInput value={search} onChangeText={setSearch} placeholder="Rechercher un espace…" placeholderTextColor="#A0A8B7" style={s.searchInput}/>{search.length>0&&<Pressable onPress={()=>setSearch('')}><Ionicons name="close-circle" size={18} color="#929BAD"/></Pressable>}</View>
      <View style={s.sectionHeader}><Text style={s.sectionTitle}>Listes</Text><Text style={s.count}>{lists.length}</Text></View>
      {visibleLists.length===0 ? <Text style={s.empty}>{search?'Aucune liste trouvée.':'Aucune liste pour le moment.'}</Text> : visibleLists.map(item=><View key={item.id} style={s.card}>
        <Pressable onPress={()=>router.push(`/space/${item.id}`)} style={s.main}><View style={s.icon}><Ionicons name="list-outline" size={22} color="#fff"/></View><View style={s.info}><Text style={s.name}>{item.name}</Text><Text style={s.meta}>{item.item_count} élément{item.item_count===1?'':'s'} · {item.task_count} tâche{item.task_count===1?'':'s'}</Text></View><Ionicons name="chevron-forward" size={18} color="#929BAD"/></Pressable>
        <Pressable onPress={()=>openRename({kind:'list',item})} style={s.action}><Ionicons name="ellipsis-horizontal" size={19} color="#758096"/></Pressable><Pressable onPress={()=>removeList(item)} style={s.action}><Ionicons name="trash-outline" size={17} color="#B34B58"/></Pressable>
      </View>)}
      <View style={s.sectionHeader}><Text style={s.sectionTitle}>Comptes</Text><Text style={s.count}>{accounts.length}</Text></View>
      {accounts.filter(x=>x.name.toLocaleLowerCase('fr-FR').includes(search.trim().toLocaleLowerCase('fr-FR'))).length===0?<Text style={s.empty}>{search?'Aucun compte trouvé.':'Crée un compte pour répartir les dépenses du couple au prorata.'}</Text>:accounts.filter(x=>x.name.toLocaleLowerCase('fr-FR').includes(search.trim().toLocaleLowerCase('fr-FR'))).map(item=><View key={item.id} style={s.card}>
        <Pressable onPress={()=>router.push(`/account/${item.id}`)} style={s.main}><View style={[s.icon,{backgroundColor:'#287F91'}]}><Ionicons name="wallet-outline" size={22} color="#fff"/></View><View style={s.info}><Text style={s.name}>{item.name}</Text><Text style={s.meta}>Répartition des dépenses du couple</Text></View><Ionicons name="chevron-forward" size={18} color="#929BAD"/></Pressable>
        <Pressable onPress={()=>openRename({kind:'account',item})} style={s.action}><Ionicons name="ellipsis-horizontal" size={19} color="#758096"/></Pressable>
        <Pressable onPress={()=>Alert.alert('Supprimer ce compte ?',item.name,[{text:'Annuler',style:'cancel'},{text:'Supprimer',style:'destructive',onPress:async()=>{await deleteCoupleAccount(db,item.id);await refresh();}}])} style={s.action}><Ionicons name="trash-outline" size={17} color="#B34B58"/></Pressable>
      </View>)}
      <View style={s.sectionHeader}><Text style={s.sectionTitle}>Tableaux</Text><Text style={s.count}>{tables.length}</Text></View>
      {visibleTables.length===0 ? <Text style={s.empty}>{search?'Aucun tableau trouvé.':'Crée un tableau pour organiser tes informations librement.'}</Text> : visibleTables.map(item=><View key={item.id} style={s.card}>
        <Pressable onPress={()=>router.push(`/table/${item.id}`)} style={s.main}><View style={[s.icon,{backgroundColor:'#287F91'}]}><Ionicons name="grid-outline" size={22} color="#fff"/></View><View style={s.info}><Text style={s.name}>{item.name}</Text><Text style={s.meta}>{item.row_count} lignes · {item.column_count} colonnes</Text></View><Ionicons name="chevron-forward" size={18} color="#929BAD"/></Pressable>
        <Pressable onPress={()=>openRename({kind:'table',item})} style={s.action}><Ionicons name="ellipsis-horizontal" size={19} color="#758096"/></Pressable><Pressable onPress={()=>removeTable(item)} style={s.action}><Ionicons name="trash-outline" size={17} color="#B34B58"/></Pressable>
      </View>)}
      <Text style={s.note}>Les tâches s’associent aux listes depuis leur fiche. Les tableaux contiennent du texte libre dans des cellules.</Text>
    </ScrollView>
    <Modal visible={modal} transparent animationType="fade" onRequestClose={()=>setModal(false)}>
      <View style={s.overlay}><View style={s.dialog}><Text style={s.dialogTitle}>{editing?'Renommer':createKind==='list'?'Créer une liste':createKind==='table'?'Créer un tableau':'Créer un compte'}</Text><TextInput value={draft} onChangeText={setDraft} autoFocus style={s.input} placeholder="Nom de l’espace" placeholderTextColor="#A0A8B7" maxLength={60} returnKeyType="done" onSubmitEditing={saveSpace}/><View style={s.dialogActions}><Pressable onPress={()=>setModal(false)} style={s.cancel}><Text style={s.cancelText}>Annuler</Text></Pressable><Pressable onPress={saveSpace} disabled={!draft.trim()||busy} style={[s.confirm,(!draft.trim()||busy)&&s.disabled]}><Text style={s.confirmText}>{editing?'Enregistrer':'Créer'}</Text></Pressable></View></View></View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F7F7FC'},container:{padding:20,paddingBottom:34,flexGrow:1},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginTop:12,marginBottom:18},heading:{flex:1},title:{fontSize:30,fontWeight:'800',color:'#202B45'},subtitle:{fontSize:13,color:'#758096',marginTop:5},headerActions:{flexDirection:'row',alignItems:'center',gap:12},addButton:{width:43,height:43,borderRadius:15,backgroundColor:'#6559E8',alignItems:'center',justifyContent:'center'},
 createRow:{flexDirection:'row',gap:9,marginBottom:14},createButton:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingVertical:13,backgroundColor:'#F0EEFF',borderRadius:14},createText:{fontSize:12,fontWeight:'800',color:'#5548C8'},
 searchBox:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',borderRadius:17,paddingHorizontal:15,height:50},searchInput:{flex:1,color:'#202B45',fontSize:14},sectionHeader:{flexDirection:'row',alignItems:'center',gap:9,marginTop:23,marginBottom:11},sectionTitle:{fontSize:16,fontWeight:'800',color:'#202B45'},count:{color:'#6559E8',backgroundColor:'#F0EEFF',overflow:'hidden',borderRadius:12,paddingHorizontal:8,paddingVertical:3,fontSize:11,fontWeight:'800'},
 card:{flexDirection:'row',alignItems:'center',gap:3,backgroundColor:'#fff',borderWidth:1,borderColor:'#ECECF4',borderRadius:18,padding:11,marginBottom:8},main:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:11},icon:{width:44,height:44,borderRadius:14,backgroundColor:'#6559E8',alignItems:'center',justifyContent:'center'},info:{flex:1,minWidth:0},name:{color:'#202B45',fontSize:14,fontWeight:'800'},meta:{color:'#929BAD',fontSize:11,marginTop:4},action:{width:30,height:38,alignItems:'center',justifyContent:'center'},empty:{color:'#929BAD',fontSize:12,padding:14,backgroundColor:'#fff',borderRadius:14},note:{color:'#929BAD',fontSize:11,lineHeight:17,marginTop:18},
 overlay:{flex:1,backgroundColor:'rgba(20,30,50,.4)',justifyContent:'center',padding:22},dialog:{backgroundColor:'#fff',borderRadius:18,padding:18},dialogTitle:{color:'#202B45',fontSize:17,fontWeight:'800',marginBottom:14},input:{backgroundColor:'#F7F8FB',borderWidth:1,borderColor:'#ECECF4',borderRadius:11,paddingHorizontal:12,paddingVertical:11,color:'#202B45',fontSize:14},dialogActions:{flexDirection:'row',justifyContent:'flex-end',gap:9,marginTop:16},cancel:{padding:12},cancelText:{color:'#758096',fontWeight:'700'},confirm:{backgroundColor:'#6559E8',paddingHorizontal:15,paddingVertical:12,borderRadius:11},confirmText:{color:'#fff',fontWeight:'800'},disabled:{opacity:.45}
});
