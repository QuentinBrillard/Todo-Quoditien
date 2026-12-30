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
  const [filter, setFilter] = useState<'all' | 'list' | 'table' | 'account'>('all');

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

  const accountMatches = accounts.filter(x => x.name.toLocaleLowerCase('fr-FR').includes(search.trim().toLocaleLowerCase('fr-FR')));
  const totalSpaces = lists.length + tables.length + accounts.length;

  const spaces = [
    ...(filter === 'all' || filter === 'list' ? visibleLists.map(item => ({ kind: 'list' as const, item })) : []),
    ...(filter === 'all' || filter === 'table' ? visibleTables.map(item => ({ kind: 'table' as const, item })) : []),
    ...(filter === 'all' || filter === 'account' ? accountMatches.map(item => ({ kind: 'account' as const, item })) : []),
  ];

  return <SafeAreaView style={s.safe}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <View style={s.heading}>
          <Text style={s.title}>Mes espaces</Text>
          <Text style={s.subtitle}>Tout est rangé au même endroit</Text>
        </View>
        <ProfileButton/>
      </View>

      <View style={s.warehouseHero} accessibilityLabel="Illustration d’un entrepôt avec des boîtes rangées sur des étagères">
        <View style={s.warehouseGlow}/>
        <View style={s.warehouseLamp}><View style={s.lampShade}/><View style={s.lampLight}/></View>
        <View style={s.plantPot}><View style={s.plantLeafLeft}/><View style={s.plantLeafRight}/><View style={s.plantStem}/></View>
        <View style={s.rack}>
          <View style={s.rackPostLeft}/><View style={s.rackPostRight}/>
          <View style={[s.rackShelf,s.rackShelfTop]}/>
          <View style={[s.rackShelf,s.rackShelfBottom]}/>
          <View style={[s.warehouseBox,s.boxList]}><Ionicons name="checkbox-outline" size={23} color="#176D94"/></View>
          <View style={[s.warehouseBox,s.boxTable]}><Ionicons name="grid-outline" size={23} color="#176D94"/></View>
          <View style={[s.warehouseBox,s.boxAccount]}><Ionicons name="wallet-outline" size={23} color="#176D94"/></View>
        </View>
        <View style={s.floorBox}><View style={s.boxTape}/></View>
      </View>

      <View style={s.searchBox}>
        <Ionicons name="search-outline" size={19} color="#8292A7"/>
        <TextInput value={search} onChangeText={setSearch} placeholder="Rechercher un espace…" placeholderTextColor="#A0A8B7" style={s.searchInput}/>
        {search.length>0&&<Pressable onPress={()=>setSearch('')}><Ionicons name="close-circle" size={18} color="#929BAD"/></Pressable>}
      </View>

      <View style={s.createRow}>
        <Pressable onPress={() => openCreate('list')} style={s.createButton}><Ionicons name="list-outline" size={19} color="#247FA8"/><Text style={s.createText}>Nouvelle liste</Text></Pressable>
        <Pressable onPress={() => openCreate('table')} style={s.createButton}><Ionicons name="grid-outline" size={19} color="#247FA8"/><Text style={s.createText}>Nouveau tableau</Text></Pressable>
        <Pressable onPress={() => openCreate('account')} style={s.createButton}><Ionicons name="wallet-outline" size={19} color="#247FA8"/><Text style={s.createText}>Nouveau compte</Text></Pressable>
      </View>

      <View style={s.filters}>
        {([{key:'all',label:'Tous',count:totalSpaces,icon:'apps-outline'},{key:'list',label:'Listes',count:lists.length,icon:'list-outline'},{key:'table',label:'Tableaux',count:tables.length,icon:'grid-outline'},{key:'account',label:'Comptes',count:accounts.length,icon:'wallet-outline'}] as const).map(option=>
          <Pressable key={option.key} onPress={()=>setFilter(option.key)} style={[s.filterChip,filter===option.key&&s.filterChipActive]}>
            <Ionicons name={option.icon} size={15} color={filter===option.key?'#FFFFFF':'#718099'}/>
            <Text style={[s.filterText,filter===option.key&&s.filterTextActive]}>{option.label}</Text>
            <Text style={[s.filterCount,filter===option.key&&s.filterCountActive]}>{option.count}</Text>
          </Pressable>
        )}
      </View>

      <View style={s.resultsHeader}>
        <Text style={s.resultsTitle}>{filter==='all'?'Tous mes espaces':filter==='list'?'Mes listes':filter==='table'?'Mes tableaux':'Mes comptes'}</Text>
        <Text style={s.resultsCount}>{spaces.length} espace{spaces.length>1?'s':''}</Text>
      </View>

      {spaces.length===0 ? (
        <View style={s.emptyCard}>
          <View style={s.emptyIllustration}>
            <View style={s.emptyBoxOne}><Ionicons name="grid-outline" size={23} color="#247FA8"/></View>
            <View style={s.emptyBoxTwo}><Ionicons name="wallet-outline" size={23} color="#247FA8"/></View>
          </View>
          <Text style={s.emptyTitle}>{search?'Aucun résultat':'Ton entrepôt est encore vide'}</Text>
          <Text style={s.empty}>{search?'Essaie un autre nom.':'Crée une liste, un tableau ou un compte pour commencer à organiser tes idées.'}</Text>
        </View>
      ) : spaces.map(space => {
        const isList = space.kind === 'list';
        const isTable = space.kind === 'table';
        const item = space.item;
        const kindLabel = isList ? 'Liste' : isTable ? 'Tableau' : 'Compte';
        const iconName = isList ? 'list-outline' : isTable ? 'grid-outline' : 'wallet-outline';
        const meta = isList ? `${item.item_count} élément${item.item_count===1?'':'s'} · ${item.task_count} tâche${item.task_count===1?'':'s'}` : isTable ? `${item.row_count} lignes · ${item.column_count} colonnes` : 'Répartition des dépenses du couple';
        return <View key={space.kind+'-'+item.id} style={s.spaceCard}>
          <Pressable onPress={()=>router.push(isList?`/space/${item.id}`:isTable?`/table/${item.id}`:`/account/${item.id}`)} style={s.spaceMain}>
            <View style={[s.spaceIcon,isTable&&s.spaceIconTable,!isList&&!isTable&&s.spaceIconAccount]}><Ionicons name={iconName} size={23} color="#176D94"/></View>
            <View style={s.info}>
              <Text style={s.name} numberOfLines={1}>{item.name}</Text>
              <View style={s.spaceMetaLine}><Text style={s.kindTag}>{kindLabel}</Text><Text style={s.meta} numberOfLines={1}>{meta}</Text></View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#718099"/>
          </Pressable>
          <Pressable onPress={()=>space.kind==='list'?openRename({kind:'list',item:space.item}):space.kind==='table'?openRename({kind:'table',item:space.item}):openRename({kind:'account',item:space.item})} style={s.action}><Ionicons name="ellipsis-vertical" size={19} color="#758096"/></Pressable>
          <Pressable onPress={()=>space.kind==='list'?removeList(space.item):space.kind==='table'?removeTable(space.item):Alert.alert('Supprimer ce compte ?',space.item.name,[{text:'Annuler',style:'cancel'},{text:'Supprimer',style:'destructive',onPress:async()=>{await deleteCoupleAccount(db,space.item.id);await refresh();}}])} style={s.action}><Ionicons name="trash-outline" size={17} color="#B34B58"/></Pressable>
        </View>;
      })}
      <Text style={s.note}>Chaque espace rassemble tes informations au même endroit.</Text>
    </ScrollView>
    <Modal visible={modal} transparent animationType="fade" onRequestClose={()=>setModal(false)}>
      <View style={s.overlay}><View style={s.dialog}><Text style={s.dialogTitle}>{editing?'Renommer':createKind==='list'?'Créer une liste':createKind==='table'?'Créer un tableau':'Créer un compte'}</Text><TextInput value={draft} onChangeText={setDraft} autoFocus style={s.input} placeholder="Nom de l’espace" placeholderTextColor="#A0A8B7" maxLength={60} returnKeyType="done" onSubmitEditing={saveSpace}/><View style={s.dialogActions}><Pressable onPress={()=>setModal(false)} style={s.cancel}><Text style={s.cancelText}>Annuler</Text></Pressable><Pressable onPress={saveSpace} disabled={!draft.trim()||busy} style={[s.confirm,(!draft.trim()||busy)&&s.disabled]}><Text style={s.confirmText}>{editing?'Enregistrer':'Créer'}</Text></Pressable></View></View></View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F5F9FC'},
 container:{paddingHorizontal:20,paddingTop:10,paddingBottom:28,flexGrow:1},
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginTop:5,marginBottom:2},
 heading:{flex:1},title:{fontSize:30,fontWeight:'800',color:'#202B45',letterSpacing:-.6},subtitle:{fontSize:13,color:'#758096',marginTop:5},
 warehouseHero:{height:125,marginBottom:8,position:'relative',overflow:'hidden',justifyContent:'flex-end',alignItems:'center'},
 warehouseGlow:{position:'absolute',width:250,height:145,borderRadius:100,backgroundColor:'#E2F2FA',right:12,top:2},
 warehouseLamp:{position:'absolute',top:0,right:125,alignItems:'center'},lampShade:{width:34,height:15,borderBottomLeftRadius:18,borderBottomRightRadius:18,backgroundColor:'#17466A'},lampLight:{width:48,height:48,borderRadius:24,backgroundColor:'#FFE9B8',opacity:.28,marginTop:-2},
 plantPot:{position:'absolute',bottom:10,left:45,width:24,height:22,borderBottomLeftRadius:5,borderBottomRightRadius:5,backgroundColor:'#A7C9D7',alignItems:'center'},
 plantStem:{position:'absolute',width:2,height:35,backgroundColor:'#398F79',top:-30},
 plantLeafLeft:{position:'absolute',width:19,height:10,borderRadius:18,backgroundColor:'#72B99C',top:-25,left:-10,transform:[{rotate:'-35deg'}]},
 plantLeafRight:{position:'absolute',width:20,height:11,borderRadius:18,backgroundColor:'#8BCBAE',top:-35,left:9,transform:[{rotate:'35deg'}]},
 rack:{width:205,height:112,position:'relative',marginBottom:5},
 rackPostLeft:{position:'absolute',left:4,top:0,bottom:0,width:8,backgroundColor:'#247FA8',borderRadius:3},
 rackPostRight:{position:'absolute',right:4,top:0,bottom:0,width:8,backgroundColor:'#247FA8',borderRadius:3},
 rackShelf:{position:'absolute',left:0,right:0,height:9,backgroundColor:'#176D94',borderRadius:3,zIndex:3},
 rackShelfTop:{top:51},rackShelfBottom:{bottom:0},
 warehouseBox:{position:'absolute',width:88,height:48,backgroundColor:'#F3C879',borderWidth:2,borderColor:'#D9A94F',borderRadius:5,alignItems:'center',justifyContent:'center',shadowColor:'#17466A',shadowOpacity:.08,shadowRadius:3,elevation:2},
 boxList:{left:14,top:6},boxTable:{right:14,top:6,backgroundColor:'#E9F3F8'},boxAccount:{left:59,bottom:8,backgroundColor:'#E9F3F8'},
 floorBox:{position:'absolute',right:35,bottom:8,width:48,height:40,backgroundColor:'#D8A85C',borderRadius:4,borderWidth:1,borderColor:'#C79448'},
 boxTape:{position:'absolute',left:20,top:0,width:8,height:38,backgroundColor:'#F4D59A'},
 searchBox:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DDEAF2',borderRadius:16,paddingHorizontal:15,height:48,marginBottom:11},
 searchInput:{flex:1,color:'#202B45',fontSize:14},
 createRow:{flexDirection:'row',gap:8,marginBottom:13},
 createButton:{flex:1,minWidth:0,height:58,alignItems:'center',justifyContent:'center',gap:4,paddingHorizontal:3,backgroundColor:'#E5F3FA',borderWidth:1,borderColor:'#D7EAF3',borderRadius:14},
 createText:{fontSize:9,fontWeight:'800',color:'#176D94',textAlign:'center'},
 filters:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5,marginBottom:1},
 filterChip:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,height:38,flexGrow:0,flexShrink:1,borderWidth:1,borderColor:'#D6E3EE',backgroundColor:'#FFFFFF',borderRadius:19,paddingHorizontal:8,paddingVertical:0},
 filterChipActive:{backgroundColor:'#176D94',borderColor:'#176D94'},
 filterText:{fontSize:10,fontWeight:'700',color:'#53647E'},filterTextActive:{color:'#FFFFFF'},
 filterCount:{fontSize:9,fontWeight:'800',color:'#176D94',backgroundColor:'#E2F1F8',overflow:'hidden',borderRadius:9,paddingHorizontal:5,paddingVertical:2},
 filterCountActive:{color:'#FFFFFF',backgroundColor:'#318EAA'},
 resultsHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:14,marginBottom:9},
 resultsTitle:{fontSize:18,fontWeight:'800',color:'#202B45'},resultsCount:{fontSize:11,color:'#8290A4',fontWeight:'700'},
 spaceCard:{flexDirection:'row',alignItems:'center',gap:2,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DDEAF2',borderRadius:19,padding:10,marginBottom:9},
 spaceMain:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:11},
 spaceIcon:{width:48,height:48,borderRadius:15,backgroundColor:'#DDF0F8',alignItems:'center',justifyContent:'center'},
 spaceIconTable:{backgroundColor:'#E7ECFA'},spaceIconAccount:{backgroundColor:'#E9F1F8'},
 info:{flex:1,minWidth:0},name:{color:'#202B45',fontSize:14,fontWeight:'800'},
 spaceMetaLine:{flexDirection:'row',alignItems:'center',gap:7,marginTop:4},kindTag:{fontSize:10,fontWeight:'800',color:'#176D94',backgroundColor:'#E4F2F8',overflow:'hidden',borderRadius:8,paddingHorizontal:7,paddingVertical:3},
 meta:{color:'#8793A5',fontSize:10,flexShrink:1},action:{width:27,height:40,alignItems:'center',justifyContent:'center'},
 emptyCard:{alignItems:'center',backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DDEAF2',borderRadius:20,padding:20,marginTop:5},
 emptyIllustration:{height:78,width:170,flexDirection:'row',alignItems:'flex-end',justifyContent:'center',gap:8,marginBottom:12},
 emptyBoxOne:{width:68,height:58,borderRadius:10,backgroundColor:'#E4F2F8',borderWidth:1,borderColor:'#BBDCEB',alignItems:'center',justifyContent:'center',transform:[{rotate:'-5deg'}]},
 emptyBoxTwo:{width:68,height:58,borderRadius:10,backgroundColor:'#E9EDFA',borderWidth:1,borderColor:'#C9D4EF',alignItems:'center',justifyContent:'center',transform:[{rotate:'5deg'}]},
 emptyTitle:{fontSize:16,fontWeight:'800',color:'#202B45',textAlign:'center',marginBottom:5},empty:{color:'#8290A4',fontSize:12,lineHeight:18,textAlign:'center'},
 note:{color:'#A0A9B7',fontSize:10,lineHeight:16,marginTop:14,textAlign:'center'},
 overlay:{flex:1,backgroundColor:'rgba(20,30,50,.4)',justifyContent:'center',padding:22},
 dialog:{backgroundColor:'#FFFFFF',borderRadius:18,padding:18},dialogTitle:{color:'#202B45',fontSize:17,fontWeight:'800',marginBottom:14},
 input:{backgroundColor:'#F7F8FB',borderWidth:1,borderColor:'#E4EDF3',borderRadius:11,paddingHorizontal:12,paddingVertical:11,color:'#202B45',fontSize:14},
 dialogActions:{flexDirection:'row',justifyContent:'flex-end',gap:9,marginTop:16},cancel:{padding:12},cancelText:{color:'#758096',fontWeight:'700'},
 confirm:{backgroundColor:'#247FA8',paddingHorizontal:15,paddingVertical:12,borderRadius:11},confirmText:{color:'#FFFFFF',fontWeight:'800'},disabled:{opacity:.45}
});
