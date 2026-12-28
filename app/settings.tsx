import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { getSchoolZone, SchoolZone, setSetting } from '../src/settings';
import { ensureSchoolHolidaysForYear } from '../src/database';

export default function SettingsScreen() {
  const db = useSQLiteContext(); const router = useRouter();
  const [zone, setZone] = useState<SchoolZone>('C'); const [loading, setLoading] = useState(true);
  useEffect(() => { getSchoolZone(db).then(value => { setZone(value); setLoading(false); }); }, [db]);
  async function chooseZone(value: SchoolZone) {
    setZone(value);
    await setSetting(db, 'school_zone', value);
    await db.runAsync("DELETE FROM calendar_events WHERE source = 'school'");
    const year = new Date().getFullYear();
    for (let y = year - 1; y <= year + 2; y++) await ensureSchoolHolidaysForYear(db, y, value);
  }
  return <SafeAreaView style={styles.safe}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>
    <View style={styles.header}><Pressable onPress={()=>router.back()} style={styles.back}><Ionicons name="chevron-back" size={23} color="#202B45"/></Pressable><Text style={styles.title}>Paramètres</Text></View>
    <View style={styles.card}><View style={styles.sectionIcon}><Ionicons name="school-outline" size={22} color="#6542D8"/></View><Text style={styles.cardTitle}>Vacances scolaires</Text><Text style={styles.description}>Choisis ta zone pour afficher les périodes de vacances correspondantes dans ton agenda.</Text>
      {(['A','B','C'] as SchoolZone[]).map(value=><Pressable key={value} onPress={()=>chooseZone(value)} style={[styles.zoneRow,zone===value&&styles.zoneSelected]}><View style={[styles.radio,zone===value&&styles.radioSelected]}>{zone===value?<View style={styles.radioDot}/>:null}</View><View style={{flex:1}}><Text style={styles.zoneTitle}>Zone {value}</Text><Text style={styles.zoneDescription}>{value==='A'?'Lyon, Grenoble, Bordeaux…':value==='B'?'Aix-Marseille, Lille, Nantes…':'Montpellier, Toulouse, Paris…'}</Text></View>{zone===value?<Ionicons name="checkmark-circle" size={20} color="#6542D8"/>:null}</Pressable>)}
      <Text style={styles.note}>{loading?'Chargement de la préférence…':'La sélection est enregistrée sur cet appareil.'}</Text>
    </View>
    <View style={styles.info}><Ionicons name="information-circle-outline" size={19} color="#8792A8"/><Text style={styles.infoText}>Les dates des vacances affichées dépendent du calendrier scolaire français métropolitain.</Text></View>
  </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F7F7FC'},container:{padding:20,paddingBottom:36},header:{flexDirection:'row',alignItems:'center',gap:12,marginTop:12,marginBottom:22},back:{width:40,height:40,borderRadius:13,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#ECECF4'},title:{fontSize:30,fontWeight:'800',color:'#202B45',letterSpacing:-.7},card:{backgroundColor:'#fff',borderRadius:22,padding:19,borderWidth:1,borderColor:'#ECECF4'},sectionIcon:{width:44,height:44,borderRadius:14,backgroundColor:'#F1EDFF',alignItems:'center',justifyContent:'center',marginBottom:14},cardTitle:{fontSize:18,fontWeight:'800',color:'#202B45'},description:{fontSize:13,lineHeight:19,color:'#758096',marginTop:7,marginBottom:16},zoneRow:{minHeight:70,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:12,borderRadius:17,borderWidth:1,borderColor:'#E9ECF3',marginTop:8},zoneSelected:{backgroundColor:'#F6F3FF',borderColor:'#CFC3FF'},radio:{width:21,height:21,borderRadius:11,borderWidth:1.7,borderColor:'#B8C0D0',alignItems:'center',justifyContent:'center'},radioSelected:{borderColor:'#6542D8'},radioDot:{width:11,height:11,borderRadius:6,backgroundColor:'#6542D8'},zoneTitle:{fontSize:14,fontWeight:'800',color:'#202B45'},zoneDescription:{fontSize:11,color:'#8792A8',marginTop:3},note:{fontSize:11,color:'#8792A8',marginTop:15},info:{flexDirection:'row',gap:9,marginTop:16,paddingHorizontal:4},infoText:{flex:1,color:'#8792A8',fontSize:11,lineHeight:17}});
