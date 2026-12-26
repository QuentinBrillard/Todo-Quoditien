import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getEventsForDay, getOpenTasksBeforeDay, getTasksForDay, openBonjourCycle, Task, CalendarEvent } from '../src/database';
import { getDailyMantra } from '../src/mantras';

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export default function BonjourScreen() {
  const db=useSQLiteContext(); const router=useRouter(); const today=key(new Date());
  const [moved,setMoved]=useState(0); const [movedTasks,setMovedTasks]=useState<Task[]>([]); const [tasks,setTasks]=useState<Task[]>([]); const [events,setEvents]=useState<CalendarEvent[]>([]);
  const [ready,setReady]=useState(false); const opacity=useRef(new Animated.Value(0)).current; const rise=useRef(new Animated.Value(18)).current;
  useEffect(()=>{(async()=>{const pending=await getOpenTasksBeforeDay(db,today);const count=await openBonjourCycle(db,today);setMoved(count);setMovedTasks(pending);setTasks(await getTasksForDay(db,today));setEvents(await getEventsForDay(db,today));setReady(true);Animated.parallel([Animated.timing(opacity,{toValue:1,duration:500,useNativeDriver:true}),Animated.spring(rise,{toValue:0,useNativeDriver:true})]).start();})().catch(console.error);},[db,today,opacity,rise]);
  return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.container}>
    <View style={s.sun}><Ionicons name="sunny" size={34} color="#E6A23C"/></View><Text style={s.eyebrow}>UN NOUVEAU JOUR</Text><Text style={s.title}>Bonjour !</Text>
    <Text style={s.date}>{new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(new Date())}</Text>
    {ready?<Animated.View style={{opacity,transform:[{translateY:rise}]}}>
      <View style={s.roll}><Ionicons name="repeat" size={22} color="#6559E8"/><View style={{flex:1}}><Text style={s.rollTitle}>{moved===0?'Ta journée commence':`${moved} tâche${moved>1?'s':''} reportée${moved>1?'s':''}`}</Text><Text style={s.muted}>{moved===0?'Aucune tâche en retard à reporter.':'Tes tâches non terminées ont rejoint aujourd’hui, sans doublon.'}</Text></View></View>
      {movedTasks.length>0?<View style={s.movedList}>{movedTasks.map(task=><Animated.View key={task.id} style={[s.movedItem,{opacity,transform:[{translateY:rise}]}]}><Ionicons name="arrow-down-circle" size={18} color="#6559E8"/><Text style={s.movedText}>{task.title}</Text><Text style={s.movedDay}>Aujourd’hui</Text></Animated.View>)}</View>:null}
      <View style={s.mantra}><Text style={s.label}>TON MANTRA DU JOUR</Text><Text style={s.mantraText}>{getDailyMantra(new Date())}</Text></View>
      <Text style={s.section}>Tes tâches aujourd’hui · {tasks.length}</Text>{tasks.map(t=><View key={t.id} style={s.item}><Ionicons name={t.done?'checkmark-circle':'ellipse-outline'} size={19} color={t.done?'#27A66F':'#929BAD'}/><Text style={[s.itemText,t.done&&s.done]}>{t.title}</Text></View>)}
      <Text style={s.section}>Ton agenda · {events.length}</Text>{events.map(e=><View key={e.id} style={s.item}><Ionicons name="calendar-outline" size={18} color="#6559E8"/><Text style={s.itemText}>{e.title}{e.start_time?` · ${e.start_time}`:''}</Text></View>)}
      <Pressable style={s.button} onPress={()=>router.replace('/(tabs)')}><Text style={s.buttonText}>C’est parti !</Text><Ionicons name="arrow-forward" size={18} color="#fff"/></Pressable>
    </Animated.View>:<Text style={s.muted}>Préparation de ta journée…</Text>}
  </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#F7F7FC'},container:{padding:22,paddingBottom:40,maxWidth:650,width:'100%',alignSelf:'center'},sun:{width:68,height:68,borderRadius:24,backgroundColor:'#FFF4DA',alignItems:'center',justifyContent:'center',marginTop:20},eyebrow:{fontSize:11,fontWeight:'800',letterSpacing:1.5,color:'#D18A27',marginTop:24},title:{fontSize:38,fontWeight:'900',color:'#202B45',marginTop:5},date:{fontSize:14,color:'#758096',textTransform:'capitalize',marginTop:3,marginBottom:24},roll:{backgroundColor:'#fff',borderRadius:17,padding:16,flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderColor:'#ECECF4'},rollTitle:{fontSize:15,fontWeight:'800',color:'#202B45'},muted:{fontSize:12,color:'#8792A8',lineHeight:18,marginTop:4},movedList:{backgroundColor:'#F0F2FF',borderRadius:14,paddingHorizontal:12,paddingVertical:4,marginTop:10},movedItem:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#DFE3FA'},movedText:{flex:1,fontSize:12,fontWeight:'700',color:'#26334B'},movedDay:{fontSize:10,fontWeight:'800',color:'#6559E8'},mantra:{backgroundColor:'#EEEFFF',borderRadius:17,padding:17,marginTop:13,borderLeftWidth:3,borderLeftColor:'#6559E8'},label:{fontSize:10,fontWeight:'900',letterSpacing:1,color:'#6559E8'},mantraText:{fontSize:16,fontWeight:'700',lineHeight:23,color:'#202B45',marginTop:7},section:{fontSize:16,fontWeight:'900',color:'#202B45',marginTop:24,marginBottom:9},item:{backgroundColor:'#fff',borderRadius:12,padding:13,marginBottom:7,flexDirection:'row',alignItems:'center',gap:10},itemText:{flex:1,fontSize:13,fontWeight:'600',color:'#26334B'},done:{textDecorationLine:'line-through',color:'#929BAD'},button:{marginTop:25,backgroundColor:'#6559E8',borderRadius:15,padding:16,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8},buttonText:{fontSize:14,fontWeight:'800',color:'#fff'}});
