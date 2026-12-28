import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getEventsForDay, getRolledOverTasksForDay, getTasksForDay, openBonjourCycle, Task, CalendarEvent } from '../src/database';
import { getDailyMantra } from '../src/mantras';

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const previousDay = (value: string) => { const d = new Date(value + 'T12:00:00'); d.setDate(d.getDate()-1); return key(d); };

export default function BonjourScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const today = key(new Date());
  const yesterday = previousDay(today);
  const [moved, setMoved] = useState(0);
  const [movedTasks, setMovedTasks] = useState<Task[]>([]);
  const [yesterdayTasks, setYesterdayTasks] = useState<Task[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const rowAnimations = useRef<Record<number, Animated.Value>>({}).current;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setReady(false);
      setError(null);
      // Lire le bilan d'hier avant le report automatique des tâches.
      const previousTasks = await getTasksForDay(db, yesterday);
      // Le report est idempotent : une seule ouverture effective par jour.
      const count = await openBonjourCycle(db, today);
      // Les données du jour sont chargées ensemble après le report.
      const [rolled, currentTasks, currentEvents] = await Promise.all([
        getRolledOverTasksForDay(db, today),
        getTasksForDay(db, today),
        getEventsForDay(db, today),
      ]);
      if (cancelled) return;
      setYesterdayTasks(previousTasks);
      setMovedTasks(rolled);
      setMoved(rolled.length || count);
      setTasks(currentTasks);
      setEvents(currentEvents);
      setReady(true);
      opacity.setValue(0);
      const sequence = rolled.map(task => {
        const value = new Animated.Value(0);
        rowAnimations[task.id] = value;
        return Animated.timing(value, { toValue: 1, duration: 420, useNativeDriver: true });
      });
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      if (sequence.length) Animated.stagger(360, sequence).start();
    })().catch(e => {
      console.error('Bonjour screen:', e);
      if (!cancelled) setError(e instanceof Error ? e.message : 'Impossible de préparer ta journée.');
    });
    return () => { cancelled = true; };
  }, [db, today, yesterday, opacity, rowAnimations]);

  const completed = yesterdayTasks.filter(task => task.done).length;
  const unfinished = yesterdayTasks.filter(task => !task.done).length;
  const movedSummary = moved === 0 ? 'Aucune tâche à reporter.' : moved + ' tâche' + (moved > 1 ? 's' : '') + ' rejoint' + (moved > 1 ? 'ent' : '') + ' ta journée.';

  return <SafeAreaView style={s.safe}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.container}>
      <View style={s.sun}><Ionicons name="sunny" size={34} color="#E6A23C"/></View>
      <Text style={s.eyebrow}>UN NOUVEAU JOUR</Text>
      <Text style={s.title}>Bonjour !</Text>
      <Text style={s.date}>{new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(new Date())}</Text>
      {error ? <View style={s.error}><Text style={s.errorTitle}>Bonjour n’a pas pu se préparer</Text><Text style={s.muted}>{error}</Text><Pressable style={s.button} onPress={()=>router.replace('/(tabs)')}><Text style={s.buttonText}>Retour à Aujourd’hui</Text></Pressable></View> : null}
      {!ready && !error ? <Text style={s.muted}>Préparation de ta journée…</Text> : null}
      {ready ? <Animated.View style={{opacity}}>
        <View style={s.card}>
          <Text style={s.section}>Le bilan d’hier</Text>
          <View style={s.stats}>
            <View style={s.stat}><Text style={s.statNumber}>{completed}</Text><Text style={s.statLabel}>terminées</Text></View>
            <View style={s.stat}><Text style={s.statNumber}>{unfinished}</Text><Text style={s.statLabel}>à reporter</Text></View>
          </View>
          {yesterdayTasks.length ? yesterdayTasks.map(task=><View key={task.id} style={s.item}><Ionicons name={task.done?'checkmark-circle':'time-outline'} size={18} color={task.done?'#27A66F':'#E3A23B'}/><Text style={[s.itemText,task.done&&s.done]}>{task.title}</Text><Text style={s.status}>{task.done?'Terminée':'Non terminée'}</Text></View>) : <Text style={s.muted}>Aucune tâche enregistrée hier.</Text>}
        </View>

        <View style={s.transition}>
          <View style={s.transitionLine}/>
          <View style={s.transitionIcon}><Ionicons name="arrow-down" size={21} color="#6559E8"/></View>
          <Text style={s.transitionTitle}>Passage vers aujourd’hui</Text>
          <Text style={s.muted}>{movedSummary}</Text>
        </View>
        {movedTasks.length ? <View style={s.movedList}>{movedTasks.map((task,index)=>{
          const animation=rowAnimations[task.id] || opacity;
          return <Animated.View key={task.id} style={[s.movedItem,{opacity:animation,transform:[{translateY:animation.interpolate({inputRange:[0,1],outputRange:[24,0]})}]}]}>
            <Ionicons name="arrow-down-circle" size={19} color="#6559E8"/>
            <Text style={s.movedText}>{task.title}</Text>
            <Text style={s.movedDay}>Aujourd’hui</Text>
          </Animated.View>;
        })}</View> : null}

        <View style={s.mantra}><Text style={s.label}>TON MANTRA DU JOUR</Text><Text style={s.mantraText}>{getDailyMantra(new Date())}</Text></View>
        <Text style={s.section}>Tes tâches aujourd’hui · {tasks.length}</Text>
        {tasks.map(task=><View key={task.id} style={s.item}><Ionicons name={task.done?'checkmark-circle':'ellipse-outline'} size={19} color={task.done?'#27A66F':'#929BAD'}/><Text style={[s.itemText,task.done&&s.done]}>{task.title}</Text></View>)}
        <Text style={s.section}>Ton agenda · {events.length}</Text>
        {events.map(event=><View key={event.id} style={s.item}><Ionicons name="calendar-outline" size={18} color="#6559E8"/><Text style={s.itemText}>{event.title}{event.start_time ? ' · ' + event.start_time : ''}</Text></View>)}
        <Pressable style={s.button} onPress={()=>router.replace('/(tabs)')}><Text style={s.buttonText}>C’est parti !</Text><Ionicons name="arrow-forward" size={18} color="#fff"/></Pressable>
      </Animated.View> : null}
    </ScrollView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F7F7FC'},container:{padding:22,paddingBottom:40,maxWidth:650,width:'100%',alignSelf:'center'},
 sun:{width:68,height:68,borderRadius:24,backgroundColor:'#FFF4DA',alignItems:'center',justifyContent:'center',marginTop:12},
 eyebrow:{fontSize:11,fontWeight:'800',letterSpacing:1.5,color:'#D18A27',marginTop:18},title:{fontSize:38,fontWeight:'900',color:'#202B45',marginTop:5},
 date:{fontSize:14,color:'#758096',textTransform:'capitalize',marginTop:3,marginBottom:20},
 card:{backgroundColor:'#fff',borderRadius:17,padding:16,borderWidth:1,borderColor:'#ECECF4'},
 section:{fontSize:16,fontWeight:'900',color:'#202B45',marginTop:7,marginBottom:10},
 stats:{flexDirection:'row',gap:10,marginBottom:8},stat:{flex:1,backgroundColor:'#F7F7FC',borderRadius:13,padding:12},statNumber:{fontSize:25,fontWeight:'900',color:'#202B45'},statLabel:{fontSize:11,color:'#8792A8',fontWeight:'700'},
 item:{backgroundColor:'#fff',borderRadius:12,paddingVertical:11,flexDirection:'row',alignItems:'center',gap:9},itemText:{flex:1,fontSize:13,fontWeight:'600',color:'#26334B'},status:{fontSize:9,color:'#8792A8',fontWeight:'700'},done:{textDecorationLine:'line-through',color:'#929BAD'},
 transition:{alignItems:'center',paddingVertical:17},transitionLine:{width:2,height:18,backgroundColor:'#DCD7FF'},transitionIcon:{width:40,height:40,borderRadius:20,backgroundColor:'#EEEFFF',alignItems:'center',justifyContent:'center'},transitionTitle:{fontSize:15,fontWeight:'900',color:'#202B45',marginTop:8},
 movedList:{backgroundColor:'#F0F2FF',borderRadius:14,paddingHorizontal:12,paddingVertical:4},movedItem:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#DFE3FA'},movedText:{flex:1,fontSize:12,fontWeight:'700',color:'#26334B'},movedDay:{fontSize:10,fontWeight:'800',color:'#6559E8'},
 mantra:{backgroundColor:'#EEEFFF',borderRadius:17,padding:17,marginTop:16,borderLeftWidth:3,borderLeftColor:'#6559E8'},label:{fontSize:10,fontWeight:'900',letterSpacing:1,color:'#6559E8'},mantraText:{fontSize:16,fontWeight:'700',lineHeight:23,color:'#202B45',marginTop:7},
 muted:{fontSize:12,color:'#8792A8',lineHeight:18,marginTop:4},button:{marginTop:25,backgroundColor:'#6559E8',borderRadius:15,padding:16,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8},buttonText:{fontSize:14,fontWeight:'800',color:'#fff'},
 error:{backgroundColor:'#fff',borderRadius:17,padding:17,marginTop:12,borderWidth:1,borderColor:'#F0D8DB'},errorTitle:{fontSize:16,fontWeight:'900',color:'#202B45',marginBottom:5}
});
