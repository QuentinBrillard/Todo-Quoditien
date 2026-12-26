import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DEFAULT_NOTIFICATIONS, getNotificationPreferences, NotificationPreferences, saveNotificationPreferences } from '../src/settings';

export default function NotificationsScreen() {
  const db=useSQLiteContext(); const router=useRouter(); const [prefs,setPrefs]=useState<NotificationPreferences>(DEFAULT_NOTIFICATIONS);
  useEffect(()=>{getNotificationPreferences(db).then(setPrefs);},[db]);
  async function update(key:keyof NotificationPreferences,value:boolean){const next={...prefs,[key]:value};setPrefs(next);await saveNotificationPreferences(db,next);}
  const rows:[keyof NotificationPreferences,string,string][]=[['taskReminders','Rappels de tâches','Être rappelé des tâches à effectuer.'],['eventReminders','Rappels des événements','Recevoir un rappel pour les événements de l’agenda.'],['unfinishedTaskReminders','Tâches non terminées','Être averti lorsque des tâches restent à faire.']];
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.container}><View style={styles.header}><Pressable onPress={()=>router.back()} style={styles.back}><Ionicons name="chevron-back" size={23} color="#1D2940"/></Pressable><Text style={styles.title}>Notifications</Text></View><View style={styles.card}>{rows.map(([key,title,description],i)=><View key={key} style={[styles.row,i>0&&styles.rowBorder]}><View style={{flex:1,paddingRight:12}}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.description}>{description}</Text></View><Switch value={prefs[key]} onValueChange={value=>update(key,value)} trackColor={{false:'#D9DEEA',true:'#B9ADF7'}} thumbColor={prefs[key]?'#6542D8':'#fff'}/></View>)}</View><View style={styles.info}><Ionicons name="information-circle-outline" size={19} color="#8792A8"/><Text style={styles.infoText}>Ces préférences sont enregistrées sur cet appareil. Les notifications système seront activées dans une prochaine étape.</Text></View></ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F6FA'},container:{padding:20,paddingBottom:36},header:{flexDirection:'row',alignItems:'center',gap:12,marginTop:12,marginBottom:22},back:{width:40,height:40,borderRadius:13,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#E8EBF1'},title:{fontSize:30,fontWeight:'800',color:'#1D2940',letterSpacing:-.7},card:{backgroundColor:'#fff',borderRadius:20,paddingHorizontal:17,borderWidth:1,borderColor:'#E8EBF1'},row:{minHeight:86,flexDirection:'row',alignItems:'center',paddingVertical:15},rowBorder:{borderTopWidth:1,borderTopColor:'#EEF0F5'},rowTitle:{fontSize:14,fontWeight:'800',color:'#1D2940'},description:{fontSize:11,lineHeight:16,color:'#8792A8',marginTop:4},info:{flexDirection:'row',gap:9,marginTop:16,paddingHorizontal:4},infoText:{flex:1,color:'#8792A8',fontSize:11,lineHeight:17}});
