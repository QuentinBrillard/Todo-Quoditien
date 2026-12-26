import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DEFAULT_NOTIFICATIONS, getNotificationPreferences, NotificationPreferences, saveNotificationPreferences, getSetting, setSetting } from '../src/settings';
import { cancelNotification, scheduleDailyRoutineNotification, sendTestNotification } from '../src/notifications';
import { TimeWheelPicker } from '../src/components/TimeWheelPicker';

export default function NotificationsScreen() {
 const db=useSQLiteContext();const router=useRouter();const [prefs,setPrefs]=useState<NotificationPreferences>(DEFAULT_NOTIFICATIONS);
 const [bonjour,setBonjour]=useState(false);const [night,setNight]=useState(false);const [morningTime,setMorningTime]=useState('08:00');const [nightTime,setNightTime]=useState('21:30');const [saving,setSaving]=useState(false);const [testing,setTesting]=useState(false);
 useEffect(()=>{(async()=>{setPrefs(await getNotificationPreferences(db));setBonjour((await getSetting(db,'daily_bonjour_enabled','false'))==='true');setNight((await getSetting(db,'daily_night_enabled','false'))==='true');setMorningTime(await getSetting(db,'daily_bonjour_time','08:00'));setNightTime(await getSetting(db,'daily_night_time','21:30'));})().catch(console.error);},[db]);
 async function update(key:keyof NotificationPreferences,value:boolean){const next={...prefs,[key]:value};setPrefs(next);await saveNotificationPreferences(db,next);}
 function validTime(value:string){return /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(value);}
 async function testNotification(){
  setTesting(true);
  try{
   await sendTestNotification();
   Alert.alert('Test envoyé','Une notification de test vient d’être envoyée. Verrouille ton téléphone ou quitte l’application pour vérifier son affichage.');
  }catch(e){
   console.error(e);
   Alert.alert('Test impossible',e instanceof Error?e.message:'Impossible d’envoyer la notification de test.');
  }finally{setTesting(false);}
 }
 async function saveRoutine(){
  if((bonjour&&!validTime(morningTime))||(night&&!validTime(nightTime))){Alert.alert('Heure invalide','Saisis une heure au format HH:MM.');return;}
  setSaving(true);
  try{
   const old=JSON.parse(await getSetting(db,'daily_notification_ids','{}')) as {bonjour?:string;bonnenuit?:string};
   await cancelNotification(old.bonjour||null);await cancelNotification(old.bonnenuit||null);
   const ids:{bonjour?:string;bonnenuit?:string}={};
   if(bonjour){const [hour,minute]=morningTime.split(':').map(Number);const id=await scheduleDailyRoutineNotification('bonjour',hour,minute);if(id)ids.bonjour=id;}
   if(night){const [hour,minute]=nightTime.split(':').map(Number);const id=await scheduleDailyRoutineNotification('bonnenuit',hour,minute);if(id)ids.bonnenuit=id;}
   await setSetting(db,'daily_notification_ids',JSON.stringify(ids));await setSetting(db,'daily_bonjour_enabled',String(bonjour));await setSetting(db,'daily_night_enabled',String(night));await setSetting(db,'daily_bonjour_time',morningTime);await setSetting(db,'daily_night_time',nightTime);
   if((bonjour&&!ids.bonjour)||(night&&!ids.bonnenuit))Alert.alert('Notifications non autorisées','Les réglages sont enregistrés, mais autorise les notifications dans les paramètres du téléphone.');
   else Alert.alert('Enregistré','Tes notifications quotidiennes sont programmées.');
  }catch(e){console.error(e);Alert.alert('Erreur','Impossible de programmer les notifications.');}finally{setSaving(false);}
 }
 const rows:[keyof NotificationPreferences,string,string][]=[['taskReminders','Rappels de tâches','Être rappelé des tâches à effectuer.'],['eventReminders','Rappels des événements','Recevoir un rappel pour les événements de l’agenda.'],['unfinishedTaskReminders','Tâches non terminées','Être averti lorsque des tâches restent à faire.']];
 return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.container}>
 <View style={styles.header}><Pressable onPress={()=>router.back()} style={styles.back}><Ionicons name="chevron-back" size={23} color="#1D2940"/></Pressable><Text style={styles.title}>Notifications</Text></View>
 <View style={styles.card}><Text style={styles.heading}>Rituels quotidiens</Text><Text style={styles.hint}>Les notifications ouvrent directement le rituel correspondant.</Text>
 <View style={styles.routine}><View style={styles.routineText}><Text style={styles.rowTitle}>Bonjour ☀️</Text><Text style={styles.description}>Lancer ta journée et reporter les tâches en attente.</Text></View><Switch value={bonjour} onValueChange={setBonjour}/></View>
 <Text style={styles.timeLabel}>Heure de Bonjour</Text><TimeWheelPicker value={morningTime} onChange={setMorningTime} label="Heure de Bonjour" />
 <View style={styles.routine}><View style={styles.routineText}><Text style={styles.rowTitle}>Bonne nuit 🌙</Text><Text style={styles.description}>Faire le bilan et verrouiller la journée.</Text></View><Switch value={night} onValueChange={setNight}/></View>
 <Text style={styles.timeLabel}>Heure de Bonne nuit</Text><TimeWheelPicker value={nightTime} onChange={setNightTime} label="Heure de Bonne nuit" />
 <Pressable disabled={saving} onPress={saveRoutine} style={styles.save}><Text style={styles.saveText}>{saving?'Programmation…':'Enregistrer les horaires'}</Text></Pressable></View>
 <View style={[styles.card,{marginTop:15}]}>
 <Text style={styles.heading}>Tester les notifications</Text>
 <Text style={styles.hint}>Envoie immédiatement une notification sur cet appareil pour vérifier les autorisations et l’affichage.</Text>
 <Pressable disabled={testing} onPress={testNotification} style={[styles.save,{marginTop:13,opacity:testing?0.65:1}]}>
 <Ionicons name="notifications-outline" size={17} color="#fff"/><Text style={styles.saveText}>{testing?'Envoi en cours…':'Envoyer une notification de test'}</Text>
 </Pressable>
 </View>
 <View style={[styles.card,{marginTop:15}]}>{rows.map(([key,title,description],i)=><View key={key} style={[styles.row,i>0&&styles.rowBorder]}><View style={{flex:1,paddingRight:12}}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.description}>{description}</Text></View><Switch value={prefs[key]} onValueChange={value=>update(key,value)} trackColor={{false:'#D9DEEA',true:'#B9ADF7'}} thumbColor={prefs[key]?'#6542D8':'#fff'}/></View>)}</View>
 <View style={styles.info}><Ionicons name="information-circle-outline" size={19} color="#8792A8"/><Text style={styles.infoText}>Les horaires sont enregistrés sur cet appareil. Le report des tâches est effectué une seule fois lors du premier Bonjour de chaque jour.</Text></View>
 </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F6FA'},container:{padding:20,paddingBottom:36},header:{flexDirection:'row',alignItems:'center',gap:12,marginTop:12,marginBottom:22},back:{width:40,height:40,borderRadius:13,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#E8EBF1'},title:{fontSize:30,fontWeight:'800',color:'#1D2940',letterSpacing:-.7},card:{backgroundColor:'#fff',borderRadius:20,padding:17,borderWidth:1,borderColor:'#E8EBF1'},heading:{fontSize:17,fontWeight:'900',color:'#1D2940'},hint:{fontSize:11,color:'#8792A8',marginTop:5,lineHeight:16},routine:{flexDirection:'row',alignItems:'center',marginTop:18},routineText:{flex:1,paddingRight:10},rowTitle:{fontSize:14,fontWeight:'800',color:'#1D2940'},description:{fontSize:11,lineHeight:16,color:'#8792A8',marginTop:4},timeLabel:{fontSize:11,fontWeight:'800',color:'#758096',marginTop:10,marginBottom:6},time:{backgroundColor:'#F7F8FB',borderWidth:1,borderColor:'#E8EBF1',borderRadius:11,padding:11,color:'#1D2940',width:105},save:{backgroundColor:'#596EE8',padding:13,borderRadius:12,flexDirection:'row',gap:8,justifyContent:'center',alignItems:'center',marginTop:17},saveText:{color:'#fff',fontSize:13,fontWeight:'800'},row:{minHeight:78,flexDirection:'row',alignItems:'center',paddingVertical:14},rowBorder:{borderTopWidth:1,borderTopColor:'#EEF0F5'},info:{flexDirection:'row',gap:9,marginTop:16,paddingHorizontal:4},infoText:{flex:1,color:'#8792A8',fontSize:11,lineHeight:17}});
