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

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F4F9FC'},container:{padding:22,paddingBottom:36,maxWidth:650,width:'100%',alignSelf:'center'},
 topRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:8},sun:{width:58,height:58,borderRadius:20,backgroundColor:'#E4F3FA',alignItems:'center',justifyContent:'center'},stepPill:{backgroundColor:'#E5F2F8',paddingHorizontal:12,paddingVertical:7,borderRadius:18},stepPillText:{fontSize:10,fontWeight:'900',letterSpacing:.7,color:'#247FA8'},
 eyebrow:{fontSize:11,fontWeight:'900',letterSpacing:1.5,color:'#247FA8',marginTop:20},title:{fontSize:38,fontWeight:'900',color:'#202B45',marginTop:4},date:{fontSize:15,color:'#758096',textTransform:'capitalize',marginTop:3,marginBottom:15},
 progressTrack:{height:5,backgroundColor:'#DFEAF0',borderRadius:5,overflow:'hidden',marginBottom:20},progressFill:{height:5,backgroundColor:'#247FA8',borderRadius:5},
 card:{backgroundColor:'#fff',borderRadius:23,padding:18,borderWidth:1,borderColor:'#DCE8EE'},cardHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},cardIcon:{width:42,height:42,borderRadius:14,backgroundColor:'#EAF5FA',alignItems:'center',justifyContent:'center'},section:{fontSize:19,fontWeight:'900',color:'#202B45',marginTop:3,marginBottom:4},cardSub:{fontSize:12,color:'#8792A8'},
 stats:{flexDirection:'row',gap:10,marginTop:16,marginBottom:12},stat:{flex:1,backgroundColor:'#F2F7FA',borderRadius:17,padding:14},statIconDone:{width:28,height:28,borderRadius:10,backgroundColor:'#E1F4EC',alignItems:'center',justifyContent:'center'},statIconPending:{width:28,height:28,borderRadius:10,backgroundColor:'#E1F0F7',alignItems:'center',justifyContent:'center'},statNumber:{fontSize:30,fontWeight:'900',color:'#202B45',marginTop:7},statLabel:{fontSize:11,color:'#8792A8',fontWeight:'800'},
 taskList:{borderTopWidth:1,borderTopColor:'#EEF2F5',paddingTop:4},item:{backgroundColor:'#fff',borderRadius:12,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:9},itemText:{flex:1,fontSize:13,fontWeight:'600',color:'#26334B'},status:{fontSize:10,color:'#8792A8',fontWeight:'800'},done:{textDecorationLine:'line-through',color:'#929BAD'},
 emptyState:{backgroundColor:'#F2F8FB',borderRadius:15,padding:15,flexDirection:'row',alignItems:'center',gap:10,marginTop:12},encouragement:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#E8F4F9',borderRadius:16,padding:14,marginTop:14},encouragementText:{flex:1,fontSize:12,lineHeight:18,color:'#315D73',fontWeight:'600'},
 transitionCard:{flexDirection:'row',alignItems:'center',gap:13,backgroundColor:'#E6F3F9',borderRadius:19,padding:16},transitionIcon:{width:45,height:45,borderRadius:15,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},transitionCopy:{flex:1},transitionTitle:{fontSize:17,fontWeight:'900',color:'#202B45'},
 movedList:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE8EE',borderRadius:17,paddingHorizontal:13,paddingVertical:3,marginTop:12},movedItem:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#EEF2F5'},movedIcon:{width:27,height:27,borderRadius:9,backgroundColor:'#E7F3F8',alignItems:'center',justifyContent:'center'},movedText:{flex:1,fontSize:12,fontWeight:'700',color:'#26334B'},movedDay:{fontSize:10,fontWeight:'900',color:'#247FA8'},
 todayCard:{backgroundColor:'#fff',borderRadius:19,borderWidth:1,borderColor:'#DCE8EE',padding:16,marginTop:14},todaySummary:{flexDirection:'row',alignItems:'center',gap:9,backgroundColor:'#F1F7FA',borderRadius:12,padding:10,marginTop:8,marginBottom:5},todaySummaryIcon:{width:29,height:29,borderRadius:9,backgroundColor:'#E0EFF6',alignItems:'center',justifyContent:'center'},todaySummaryText:{fontSize:12,fontWeight:'800',color:'#315D73'},moreText:{fontSize:11,color:'#8792A8',marginTop:4},agendaPreview:{borderTopWidth:1,borderTopColor:'#EDF1F4',marginTop:10,paddingTop:9},agendaTitle:{fontSize:12,fontWeight:'900',color:'#247FA8',marginBottom:2},
 mantra:{backgroundColor:'#E7F3F8',borderRadius:17,padding:16,marginTop:13,borderLeftWidth:3,borderLeftColor:'#247FA8'},label:{fontSize:10,fontWeight:'900',letterSpacing:1,color:'#247FA8'},mantraText:{fontSize:16,fontWeight:'700',lineHeight:23,color:'#202B45',marginTop:7},
 muted:{fontSize:12,color:'#8792A8',lineHeight:18,marginTop:4},button:{marginTop:18,backgroundColor:'#247FA8',borderRadius:15,padding:16,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8},buttonText:{fontSize:14,fontWeight:'900',color:'#fff'},bottomActions:{flexDirection:'row',alignItems:'center',gap:10,marginTop:18},backButton:{minHeight:52,paddingHorizontal:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderRadius:14,backgroundColor:'#E5F2F8'},backText:{fontSize:13,fontWeight:'800',color:'#247FA8'},startButton:{flex:1,marginTop:0},
 error:{backgroundColor:'#fff',borderRadius:17,padding:17,marginTop:12,borderWidth:1,borderColor:'#F0D8DB'},errorTitle:{fontSize:16,fontWeight:'900',color:'#202B45',marginBottom:5}
});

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
  const [step, setStep] = useState<1 | 2>(1);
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
      <View style={s.topRow}>
        <View style={s.sun}><Ionicons name={step === 1 ? "sunny" : "arrow-down"} size={30} color="#247FA8"/></View>
        <View style={s.stepPill}><Text style={s.stepPillText}>ÉTAPE {step} SUR 2</Text></View>
      </View>
      <Text style={s.eyebrow}>{step === 1 ? 'UN NOUVEAU JOUR' : 'TA JOURNÉE COMMENCE'}</Text>
      <Text style={s.title}>{step === 1 ? 'Bonjour !' : 'En route !'}</Text>
      <Text style={s.date}>{new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(new Date())}</Text>
      <View style={s.progressTrack}><View style={[s.progressFill,{width:step === 1 ? '50%' : '100%'}]}/></View>
      {error ? <View style={s.error}><Text style={s.errorTitle}>Bonjour n’a pas pu se préparer</Text><Text style={s.muted}>{error}</Text><Pressable style={s.button} onPress={()=>router.replace('/(tabs)')}><Text style={s.buttonText}>Retour à Aujourd’hui</Text></Pressable></View> : null}
      {!ready && !error ? <Text style={s.muted}>Préparation de ta journée…</Text> : null}
      {ready ? <Animated.View style={{opacity}}>
        {step === 1 ? <>
          <View style={s.card}>
            <View style={s.cardHeading}><View><Text style={s.section}>Le bilan d’hier</Text><Text style={s.cardSub}>Un petit retour sur ta journée</Text></View><View style={s.cardIcon}><Ionicons name="moon-outline" size={21} color="#247FA8"/></View></View>
            <View style={s.stats}>
              <View style={s.stat}><View style={s.statIconDone}><Ionicons name="checkmark" size={15} color="#249B75"/></View><Text style={s.statNumber}>{completed}</Text><Text style={s.statLabel}>terminées</Text></View>
              <View style={s.stat}><View style={s.statIconPending}><Ionicons name="refresh" size={15} color="#247FA8"/></View><Text style={s.statNumber}>{unfinished}</Text><Text style={s.statLabel}>à reporter</Text></View>
            </View>
            {yesterdayTasks.length ? <View style={s.taskList}>{yesterdayTasks.map(task=><View key={task.id} style={s.item}><Ionicons name={task.done?'checkmark-circle':'time-outline'} size={19} color={task.done?'#27A66F':'#E3A23B'}/><Text style={[s.itemText,task.done&&s.done]}>{task.title}</Text><Text style={s.status}>{task.done?'Terminée':'À reporter'}</Text></View>)}</View> : <View style={s.emptyState}><Ionicons name="leaf-outline" size={23} color="#247FA8"/><Text style={s.muted}>Aucune tâche enregistrée hier. Une nouvelle page commence !</Text></View>}
          </View>
          <View style={s.encouragement}><Ionicons name="sparkles-outline" size={20} color="#247FA8"/><Text style={s.encouragementText}>Chaque journée est une nouvelle occasion d’avancer à ton rythme.</Text></View>
          <Pressable style={s.button} onPress={()=>setStep(2)}><Text style={s.buttonText}>Découvrir ma journée</Text><Ionicons name="arrow-forward" size={19} color="#fff"/></Pressable>
        </> : <>
          <View style={s.transitionCard}>
            <View style={s.transitionIcon}><Ionicons name="arrow-down" size={23} color="#247FA8"/></View>
            <View style={s.transitionCopy}><Text style={s.transitionTitle}>Tes tâches te suivent</Text><Text style={s.muted}>{movedSummary}</Text></View>
          </View>
          {movedTasks.length ? <View style={s.movedList}>{movedTasks.map(task=>{
            const animation=rowAnimations[task.id] || opacity;
            return <Animated.View key={task.id} style={[s.movedItem,{opacity:animation,transform:[{translateY:animation.interpolate({inputRange:[0,1],outputRange:[18,0]})}]}]}>
              <View style={s.movedIcon}><Ionicons name="arrow-forward" size={15} color="#247FA8"/></View>
              <Text style={s.movedText}>{task.title}</Text>
              <Text style={s.movedDay}>Aujourd’hui</Text>
            </Animated.View>;
          })}</View> : <View style={s.emptyState}><Ionicons name="checkmark-circle-outline" size={25} color="#249B75"/><Text style={s.muted}>Aucune tâche à reporter. Tu pars sur une journée légère !</Text></View>}
          <View style={s.todayCard}>
            <Text style={s.section}>Le programme du jour</Text>
            <View style={s.todaySummary}><View style={s.todaySummaryIcon}><Ionicons name="checkbox-outline" size={18} color="#247FA8"/></View><Text style={s.todaySummaryText}>{tasks.length} tâche{tasks.length>1?'s':''} au programme</Text></View>
            {tasks.slice(0,4).map(task=><View key={task.id} style={s.item}><Ionicons name={task.done?'checkmark-circle':'ellipse-outline'} size={18} color={task.done?'#27A66F':'#91A1B2'}/><Text style={[s.itemText,task.done&&s.done]}>{task.title}</Text></View>)}
            {tasks.length>4 ? <Text style={s.moreText}>Et {tasks.length-4} autre{tasks.length-4>1?'s':''} tâche{tasks.length-4>1?'s':''} à découvrir dans Aujourd’hui.</Text> : null}
            {events.length ? <View style={s.agendaPreview}><Text style={s.agendaTitle}>À l’agenda</Text>{events.slice(0,3).map(event=><View key={event.id} style={s.item}><Ionicons name="calendar-outline" size={17} color="#247FA8"/><Text style={s.itemText}>{event.title}{event.start_time ? ' · '+event.start_time : ''}</Text></View>)}</View> : null}
          </View>
          <View style={s.mantra}><Text style={s.label}>TON MANTRA DU JOUR</Text><Text style={s.mantraText}>{getDailyMantra(new Date())}</Text></View>
          <View style={s.bottomActions}>
            <Pressable style={s.backButton} onPress={()=>setStep(1)}><Ionicons name="arrow-back" size={18} color="#247FA8"/><Text style={s.backText}>Retour</Text></Pressable>
            <Pressable style={[s.button,s.startButton]} onPress={()=>router.replace('/(tabs)')}><Text style={s.buttonText}>C’est parti !</Text><Ionicons name="arrow-forward" size={18} color="#fff"/></Pressable>
          </View>
        </>}
      </Animated.View> : null}
    </ScrollView>
  </SafeAreaView>;
}
