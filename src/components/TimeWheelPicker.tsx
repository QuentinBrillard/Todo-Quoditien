import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type Props = { value: string; onChange: (value: string) => void; label?: string };
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const ROW_HEIGHT = 48;

export function TimeWheelPicker({ value, onChange, label = 'Choisir une heure' }: Props) {
  const [visible, setVisible] = useState(false);
  const [hour, setHour] = useState(Number(value.split(':')[0]) || 0);
  const [minute, setMinute] = useState(Number(value.split(':')[1]) || 0);

  useEffect(() => {
    if (visible) {
      const [h, m] = value.split(':').map(Number);
      setHour(Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 8);
      setMinute(Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0);
    }
  }, [visible, value]);

  const confirm = () => {
    onChange(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    setVisible(false);
  };

  const column = (data: number[], selected: number, setter: (n: number) => void, suffix: string) => (
    <View style={styles.column}>
      <Text style={styles.columnLabel}>{suffix === 'h' ? 'HEURES' : 'MINUTES'}</Text>
      <FlatList showsVerticalScrollIndicator={false}
        data={data}
        keyExtractor={item => String(item)}
        initialScrollIndex={selected}
        getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        onMomentumScrollEnd={event => {
          const index = Math.round(event.nativeEvent.contentOffset.y / ROW_HEIGHT);
          const next = data[Math.max(0, Math.min(data.length - 1, index))];
          if (next !== undefined) setter(next);
        }}
        renderItem={({ item }) => (
          <Pressable onPress={() => setter(item)} style={[styles.valueRow, selected === item && styles.selectedRow]}>
            <Text style={[styles.valueText, selected === item && styles.selectedText]}>{String(item).padStart(2, '0')}</Text>
          </Pressable>
        )}
      />
    </View>
  );

  return <>
    <Pressable onPress={() => setVisible(true)} style={styles.trigger} accessibilityRole="button" accessibilityLabel={`Choisir l'heure ${value}`}>
      <Ionicons name="time-outline" size={18} color="#596EE8" />
      <Text style={styles.triggerText}>{value}</Text>
      <Ionicons name="chevron-down" size={15} color="#8792A8" />
    </Pressable>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Text style={styles.title}>{label}</Text>
            <Pressable onPress={() => setVisible(false)} hitSlop={10}><Ionicons name="close" size={22} color="#758096" /></Pressable>
          </View>
          <View style={styles.wheels}>
            {column(HOURS, hour, setHour, 'h')}
            <Text style={styles.separator}>:</Text>
            {column(MINUTES, minute, setMinute, 'm')}
          </View>
          <View style={styles.preview}><Text style={styles.previewText}>{String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')}</Text></View>
          <View style={styles.actions}>
            <Pressable onPress={() => setVisible(false)} style={styles.cancel}><Text style={styles.cancelText}>Annuler</Text></Pressable>
            <Pressable onPress={confirm} style={styles.confirm}><Text style={styles.confirmText}>Valider</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: { minHeight: 44, minWidth: 112, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: '#F7F8FB', borderWidth: 1, borderColor: '#E8EBF1', borderRadius: 11, paddingHorizontal: 12 },
  triggerText: { color: '#1D2940', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  overlay: { flex: 1, backgroundColor: 'rgba(17,25,44,0.42)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, elevation: 15 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { color: '#1D2940', fontSize: 17, fontWeight: '800' },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  column: { flex: 1, alignItems: 'center' },
  columnLabel: { color: '#8792A8', fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 5 },
  list: { height: 240, width: '100%' },
  listContent: { paddingVertical: 96 },
  valueRow: { height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  selectedRow: { backgroundColor: '#EEF0FF' },
  valueText: { color: '#9AA3B3', fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  selectedText: { color: '#596EE8', fontSize: 25, fontWeight: '900' },
  separator: { color: '#596EE8', fontSize: 25, fontWeight: '900', marginTop: 16 },
  preview: { alignItems: 'center', marginTop: 5 },
  previewText: { color: '#596EE8', fontSize: 23, fontWeight: '900', fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancel: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center', backgroundColor: '#F2F4F8' },
  cancelText: { color: '#657086', fontWeight: '800' },
  confirm: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center', backgroundColor: '#596EE8' },
  confirmText: { color: '#FFFFFF', fontWeight: '800' },
});