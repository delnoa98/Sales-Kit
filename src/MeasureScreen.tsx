import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FloorMeasureView, measureSupported, type FloorMeasureHandle, type MeasureEvent } from '../modules/floor-measure';
import { feet, measure } from './logic';
import { C, ui } from './ui';

export function MeasureScreen({ onUse }: { onUse: (note: string) => void }) {
  const ar = useRef<FloorMeasureHandle>(null);
  const [m, setM] = useState<MeasureEvent>({ ready: false, tracking: false, corners: [] });
  const [copied, setCopied] = useState(false);
  if (!measureSupported) return <View style={s.none}><Text style={ui.body}>This device can't measure with its camera.</Text></View>;

  const { sqft, sides } = measure(m.corners);
  const n = m.corners.length;
  const total = Math.round(sqft);
  const note = `About ${total} sq ft by camera (${sides.map(feet).join(', ')}), needs a tape check`;
  const tip = !m.tracking ? 'Move your phone slowly so it can see the floor'
    : !m.ready ? (n ? 'Aim lower, at the floor' : 'Point at the floor')
    : n === 0 ? 'Aim the ring at a corner, then tap Add corner'
    : n < 3 ? 'Go around the edge to the next corner' : 'Add more corners, or stop here. The yellow line closes the shape.';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <FloorMeasureView ref={ar} style={{ flex: 1 }} onChange={(e) => { setM(e.nativeEvent); }} />
      <View style={s.top} pointerEvents="none">
        <Text style={s.tip}>{tip}</Text>
        {m.live != null && <Text style={s.live}>{feet(m.live * 3.280839895)}</Text>}
      </View>
      <View style={ui.sheet}>
        <View style={[ui.row, { justifyContent: 'space-between', alignItems: 'baseline' }]}>
          <Text style={s.big}>{n > 2 ? `≈ ${total.toLocaleString('en-US')} sq ft` : `${n} corner${n === 1 ? '' : 's'}`}</Text>
          {n > 2 && <Text style={ui.dim}>Tape-check first</Text>}
        </View>
        {sides.length > 0 && <Text style={ui.dim}>{sides.map(feet).join('  ·  ')}</Text>}
        <Pressable style={[ui.btn, !m.ready && { opacity: 0.45 }]} disabled={!m.ready} onPress={async () => {
          setCopied(false);
          const ok = await ar.current?.addCorner();
          Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
        }}><Text style={ui.btnText}>Add corner</Text></Pressable>
        <View style={ui.row}>
          <Pressable style={[ui.ghost, { flex: 1 }]} disabled={!n} onPress={() => ar.current?.undo()}><Text style={[ui.ghostText, !n && { color: C.dim }]}>Undo</Text></Pressable>
          <Pressable style={[ui.ghost, { flex: 1 }]} disabled={!n} onPress={() => ar.current?.reset()}><Text style={[ui.ghostText, !n && { color: C.dim }]}>Start over</Text></Pressable>
        </View>
        {n > 2 && (
          <View style={ui.row}>
            <Pressable style={[ui.ghost, { flex: 1 }]} onPress={() => onUse(note)}><Text style={ui.ghostText}>Add to quote</Text></Pressable>
            <Pressable style={[ui.ghost, { flex: 1 }]} onPress={async () => { await Clipboard.setStringAsync(note); setCopied(true); }}><Text style={ui.ghostText}>{copied ? 'Copied' : 'Copy'}</Text></Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  top: { position: 'absolute', top: 12, left: 12, right: 12, alignItems: 'center', gap: 8 },
  tip: { color: '#fff', backgroundColor: '#000000B3', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, overflow: 'hidden', fontSize: 15, textAlign: 'center' },
  live: { color: '#fff', backgroundColor: '#000000B3', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, overflow: 'hidden', fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  big: { color: C.text, fontSize: 27, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
