import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { addCoupleExpense, CoupleAccount, CoupleExpense, deleteCoupleExpense, getCoupleAccount, getCoupleExpenses, updateCoupleAccount } from '../../src/database';

const monthKey=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
const money=(n:number)=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const parse=(v:string)=>Number(v.replace(',','.'))||0;
export default function AccountScreen(){
 const {id}=useLocalSearchParams<{id:string}>(); const accountId=Number(id); const db=useSQLiteContext(); const router=useRouter();
 const [account,setAccount]=useState<CoupleAccount|null>(null); const [expenses,setExpenses]=useState<CoupleExpense[]>([]); const [month,setMonth]=useState(monthKey(new Date()));
 const [salaryA,setSalaryA]=useState('0'); const [salaryB,setSalaryB]=useState('0'); const [personA,setPersonA]=useState('Personne A'); const [personB,setPersonB]=useState('Personne B');
 const [title,setTitle]=useState(''); const [amount,setAmount]=useState(''); const [source,setSource]=useState<CoupleExpense['source']>('shared'); const [busy,setBusy]=useState(false);
 const refresh=useCallback(async()=>{const a=await getCoupleAccount(db,accountId);setAccount(a);if(a){setSalaryA(String(a.salary_a));setSalaryB(String(a.salary_b));setPersonA(a.person_a);setPersonB(a.person_b);setExpenses(await getCoupleExpenses(db,accountId,month));}},[db,accountId,month]);
 useFocusEffect(useCallback(()=>{refresh().catch(e=>Alert.alert('Erreur','Impossible de charger le compte.'));},[refresh]));
 const a=parse(salaryA),b=parse(salaryB),totalSalary=a+b,ratioA=totalSalary?a/totalSalary:0,ratioB=totalSalary?b/totalSalary:0;
 const shared=expenses.filter(e=>e.source==='shared').reduce((s,e)=>s+e.amount,0);
 const personalA=expenses.filter(e=>e.source==='personal_a').reduce((s,e)=>s+e.amount,0);
 const personalB=expenses.filter(e=>e.source==='personal_b').reduce((s,e)=>s+e.amount,0);
 const dueA=shared*ratioA-personalA/2+personalB/2, dueB=shared*ratioB-personalB/2+personalA/2;
 async function saveSalaries(){try{await updateCoupleAccount(db,accountId,a,b,personA,personB);Alert.alert('Enregistré','Les salaires et le prorata sont à jour.');}catch{Alert.alert('Erreur','Salaires non enregistrés.');}}
 async function add(){if(!title.trim()||parse(amount)<=0)return;setBusy(true);try{await addCoupleExpense(db,accountId,month,title,parse(amount),source);setTitle('');setAmount('');await refresh();}catch{Alert.alert('Erreur','Dépense non ajoutée.');}finally{setBusy(false);}}
 function changeMonth(delta:number){const d=new Date(month+'-15T12:00:00');d.setMonth(d.getMonth()+delta);setMonth(monthKey(d));}
 if(!account)return <SafeAreaView style={s.safe}><Text style={s.muted}>Chargement du compte…</Text></SafeAreaView>;
 return <SafeAreaView style={s.safe}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
  <View style={s.header}><Pressable onPress={()=>router.back()} style={s.back}><Ionicons name="chevron-back" size={22} color="#202B45"/></Pressable><View style={{flex:1}}><Text style={s.eyebrow}>ESPACE · COMPTE</Text><Text style={s.title}>{account.name}</Text></View></View>
  <View style={s.month}><Pressable onPress={()=>changeMonth(-1)}><Ionicons name="chevron-back" size={22} color="#6559E8"/></Pressable><Text style={s.monthText}>{new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric'}).format(new Date(month+'-15T12:00:00'))}</Text><Pressable onPress={()=>changeMonth(1)}><Ionicons name="chevron-forward" size={22} color="#6559E8"/></Pressable></View>
  <Text style={s.section}>Salaires nets mensuels</Text><View style={s.card}>
   <TextInput value={personA} onChangeText={setPersonA} style={s.input} placeholder="Personne A"/><TextInput value={salaryA} onChangeText={setSalaryA} keyboardType="decimal-pad" style={s.input} placeholder="Salaire net A (€)"/>
   <TextInput value={personB} onChangeText={setPersonB} style={s.input} placeholder="Personne B"/><TextInput value={salaryB} onChangeText={setSalaryB} keyboardType="decimal-pad" style={s.input} placeholder="Salaire net B (€)"/>
   <View style={s.ratios}><View style={{flex:1}}><Text style={s.muted}>{personA}: {(ratioA*100).toFixed(2)} %</Text><Text style={s.ratio}>{money(a)}</Text></View><View style={{flex:1}}><Text style={s.muted}>{personB}: {(ratioB*100).toFixed(2)} %</Text><Text style={s.ratio}>{money(b)}</Text></View></View>
   <Pressable onPress={saveSalaries} style={s.primary}><Text style={s.primaryText}>Enregistrer les salaires</Text></Pressable>
  </View>
  <Text style={s.section}>Ajouter une dépense commune</Text><View style={s.card}>
   <TextInput value={title} onChangeText={setTitle} style={s.input} placeholder="Ex. Loyer, courses, électricité"/>
   <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={s.input} placeholder="Montant en €"/>
   <View style={s.sources}>{([{v:'shared',t:'Compte commun'},{v:'personal_a',t:personA},{v:'personal_b',t:personB}] as const).map(x=><Pressable key={x.v} onPress={()=>setSource(x.v)} style={[s.source,source===x.v&&s.sourceOn]}><Text style={[s.sourceText,source===x.v&&s.sourceTextOn]}>{x.t}</Text></Pressable>)}</View>
   <Pressable disabled={busy||!title.trim()||parse(amount)<=0} onPress={add} style={[s.primary,(!title.trim()||parse(amount)<=0)&&{opacity:.45}]}><Text style={s.primaryText}>Ajouter la dépense</Text></Pressable>
  </View>
  <Text style={s.section}>Bilan du mois</Text><View style={s.card}>
   <View style={s.line}><Text style={s.muted}>Dépenses du compte commun</Text><Text style={s.value}>{money(shared)}</Text></View>
   <View style={s.line}><Text style={s.muted}>Payé personnellement par {personA}</Text><Text style={s.value}>{money(personalA)}</Text></View>
   <View style={s.line}><Text style={s.muted}>Payé personnellement par {personB}</Text><Text style={s.value}>{money(personalB)}</Text></View>
   <View style={s.rule}/><Text style={s.section}>Versement à effectuer sur le compte commun</Text>
   <View style={s.result}><Text style={s.resultName}>{personA}</Text><Text style={s.resultValue}>{money(dueA)}</Text></View>
   <View style={s.result}><Text style={s.resultName}>{personB}</Text><Text style={s.resultValue}>{money(dueB)}</Text></View>
   <Text style={s.muted}>Un montant négatif signifie que la personne a avancé plus que sa part et doit recevoir la différence.</Text>
  </View>
  <Text style={s.section}>Dépenses enregistrées ({expenses.length})</Text>
  {expenses.length===0?<Text style={s.muted}>Aucune dépense pour ce mois.</Text>:expenses.map(e=><View key={e.id} style={s.expense}><View style={{flex:1}}><Text style={s.expenseTitle}>{e.title}</Text><Text style={s.muted}>{e.source==='shared'?'Compte commun':e.source==='personal_a'?personA:personB}</Text></View><Text style={s.value}>{money(e.amount)}</Text><Pressable onPress={()=>Alert.alert('Supprimer cette dépense ?',e.title,[{text:'Annuler',style:'cancel'},{text:'Supprimer',style:'destructive',onPress:async()=>{await deleteCoupleExpense(db,e.id);await refresh();}}])}><Ionicons name="trash-outline" size={18} color="#B34B58"/></Pressable></View>)}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#F7F7FC'},container:{padding:18,paddingBottom:40},header:{flexDirection:'row',alignItems:'center',gap:12,marginVertical:12},back:{width:42,height:42,borderRadius:14,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1,color:'#929BAD'},title:{fontSize:25,fontWeight:'800',color:'#202B45'},month:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#F0EEFF',borderRadius:14,padding:12},monthText:{fontSize:15,fontWeight:'800',color:'#202B45',textTransform:'capitalize'},section:{fontSize:16,fontWeight:'800',color:'#202B45',marginTop:22,marginBottom:10},card:{backgroundColor:'#fff',borderRadius:17,padding:14,borderWidth:1,borderColor:'#ECECF4',gap:9},input:{backgroundColor:'#F7F8FB',borderRadius:11,paddingHorizontal:12,paddingVertical:11,color:'#202B45',fontSize:14},ratios:{flexDirection:'row',gap:12,marginVertical:5},muted:{fontSize:12,color:'#929BAD',lineHeight:18},ratio:{fontSize:18,fontWeight:'800',color:'#6559E8',marginTop:4},primary:{backgroundColor:'#6559E8',borderRadius:12,padding:13,alignItems:'center'},primaryText:{color:'#fff',fontWeight:'800',fontSize:13},sources:{flexDirection:'row',flexWrap:'wrap',gap:6},source:{paddingHorizontal:10,paddingVertical:9,borderRadius:10,backgroundColor:'#F3F4F8'},sourceOn:{backgroundColor:'#F0EEFF',borderWidth:1,borderColor:'#6559E8'},sourceText:{fontSize:11,color:'#758096',fontWeight:'700'},sourceTextOn:{color:'#6559E8'},line:{flexDirection:'row',justifyContent:'space-between',gap:10},value:{fontSize:13,fontWeight:'800',color:'#202B45'},rule:{height:1,backgroundColor:'#ECECF4',marginVertical:5},result:{flexDirection:'row',justifyContent:'space-between',backgroundColor:'#F7F6FF',borderRadius:12,padding:12,marginBottom:7},resultName:{fontSize:13,fontWeight:'700',color:'#202B45'},resultValue:{fontSize:17,fontWeight:'900',color:'#6559E8'},expense:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#fff',padding:13,borderRadius:13,marginBottom:7},expenseTitle:{fontSize:13,fontWeight:'800',color:'#202B45'}});
