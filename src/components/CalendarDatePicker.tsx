import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minDate?: string;
};

const keyFor = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function CalendarDatePicker({ label, value, onChange, minDate }: Props) {
  const selected = value && /^\\d{4}-\\d{2}-\\d{2}$/.test(value) ? new Date(value + 'T12:00:00') : new Date();
  const [visible, setVisible] = useState(false);
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const offset = (first.getDay() + 6) % 7;
    const count = Math.ceil((offset + last.getDate()) / 7) * 7;
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(month.getFullYear(), month.getMonth(), index - offset + 1);
      return { date, key: keyFor(date), inMonth: date.getMonth() === month.getMonth() };
    });
  }, [month]);

  function open() {
    const current = value && /^\\d{4}-\\d{2}-\\d{2}$/.test(value) ? new Date(value + 'T12:00:00') : new Date();
    setMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    setVisible(true);
  }

  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={open} style={styles.trigger}>
        <Ionicons name="calendar-outline" size={18} color="#6559E8" />
        <Text style={styles.value}>{value ? new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value + 'T12:00:00')) : 'Choisir une date'}</Text>
        <Ionicons name="chevron-down" size={16} color="#929BAD" />
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.header}>
              <Pressable accessibilityRole="button" onPress={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() - 1, 1))} style={styles.arrow}><Ionicons name="chevron-back" size={20} color="#202B45" /></Pressable>
              <Text style={styles.month}>{new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(month)}</Text>
              <Pressable accessibilityRole="button" onPress={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() + 1, 1))} style={styles.arrow}><Ionicons name="chevron-forward" size={20} color="#202B45" /></Pressable>
            </View>
            <View style={styles.grid}>
              {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, index) => <Text key={index} style={styles.weekday}>{day}</Text>)}
              {days.map(({ date, key, inMonth }) => {
                const disabled = !!minDate && key < minDate;
                const active = key === value;
                return <Pressable key={key} disabled={disabled} onPress={() => { onChange(key); setVisible(false); }} style={styles.day}>
                  <View style={[styles.circle, active && styles.selected, key === keyFor(new Date()) && !active && styles.today]}>
                    <Text style={[styles.dayText, !inMonth && styles.outside, disabled && styles.disabled, active && styles.selectedText]}>{date.getDate()}</Text>
                  </View>
                </Pressable>;
              })}
            </View>
            <View style={styles.actions}>
              <Pressable onPress={() => { onChange(keyFor(new Date())); setVisible(false); }} style={styles.todayButton}><Text style={styles.todayText}>Aujourd’hui</Text></Pressable>
              <Pressable onPress={() => setVisible(false)} style={styles.close}><Text style={styles.closeText}>Fermer</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  label: { color: '#758096', fontSize: 11, fontWeight: '800', marginTop: 13, marginBottom: 6 },
  trigger: { minHeight: 48, borderWidth: 1, borderColor: '#E1E5EE', borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#fff' },
  value: { flex: 1, color: '#202B45', fontSize: 13, fontWeight: '600', textTransform: 'capitalize' },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,30,50,0.42)', justifyContent: 'center', padding: 22 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 17 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  arrow: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#F7F7FC', alignItems: 'center', justifyContent: 'center' },
  month: { color: '#202B45', fontSize: 16, fontWeight: '800', textTransform: 'capitalize' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', textAlign: 'center', color: '#929BAD', fontSize: 11, fontWeight: '800', paddingBottom: 8 },
  day: { width: '14.2857%', height: 43, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: '#6559E8' },
  today: { borderWidth: 1.5, borderColor: '#6559E8' },
  dayText: { color: '#202B45', fontSize: 13, fontWeight: '600' },
  outside: { color: '#C4CAD5' },
  disabled: { color: '#D8DCE5' },
  selectedText: { color: '#fff', fontWeight: '800' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, borderTopWidth: 1, borderTopColor: '#F0F2F6', paddingTop: 12 },
  todayButton: { padding: 9 },
  todayText: { color: '#6559E8', fontWeight: '800', fontSize: 13 },
  close: { backgroundColor: '#6559E8', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  closeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
