import { Pressable, StyleSheet, Text } from 'react-native';

export const C = { bg: '#161616', panel: '#222222F2', line: '#3a3a3a', text: '#f4f4f4', dim: '#9a9a9a', go: '#2f9e5b', link: '#6cb6ff', red: '#ff6961' };

export function Chip({ label, color, on, onPress }: { label: string; color: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ minHeight: 38, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 19, borderWidth: 1.5, borderColor: color, backgroundColor: on ? color : C.panel }}>
      <Text style={{ color: on && color === '#FF9F0A' ? '#161616' : '#fff', fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
export const ui = StyleSheet.create({
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 11 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  title: { color: C.text, fontSize: 19, fontWeight: '700' },
  body: { color: C.text, fontSize: 15, lineHeight: 21 },
  dim: { color: C.dim, fontSize: 14, lineHeight: 20 },
  input: { backgroundColor: '#242424', borderColor: C.line, borderWidth: 1, borderRadius: 11, color: C.text, fontSize: 16, paddingHorizontal: 12, paddingVertical: 10 },
  btn: { backgroundColor: C.go, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ghost: { borderColor: C.line, borderWidth: 1.5, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  ghostText: { color: C.text, fontSize: 16, fontWeight: '600' },
  link: { color: C.link, fontSize: 15, fontWeight: '600', paddingVertical: 4 },
});
