import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { allowReminders } from './notify';
import { C, Chip, ui } from './ui';
import type { BackupState } from './useHouses';

export type Settings = { remind: boolean; hour: number; asked: boolean };
type Props = {
  show: boolean; onClose: () => void; settings: Settings; onChange: (s: Settings) => void;
  passcode: string; onPasscode: (code: string) => void; backup: BackupState; onBackup: () => void;
};
const HOURS: [number, string][] = [[8, '8 am'], [9, '9 am'], [10, '10 am'], [12, 'Noon'], [17, '5 pm']];

export function SettingsScreen({ show, onClose, settings, onChange, passcode, onPasscode, backup, onBackup }: Props) {
  const [text, setText] = useState(passcode), [see, setSee] = useState(false), [sent, setSent] = useState<string | null>(null);
  const typing = useRef(false);
  useEffect(() => { if (!typing.current) setText(passcode); }, [passcode, show]);
  // The Kit tab confirms the new passcode a moment after it's sent; until then the old answer would be misleading.
  const waiting = sent !== null && sent !== passcode;
  const submit = () => {
    const code = text.trim();
    typing.current = false; Keyboard.dismiss();
    if (code === passcode) return onBackup();
    setSent(code); onPasscode(code);
  };
  const [status, color] = waiting ? ['Checking…', C.dim] : ({
    nocode: ['Type it once on each device. Your quotes and map pins then match on all of them.', C.dim],
    badcode: ["That passcode isn't right. Check it and try again.", C.red],
    working: ['Checking…', C.dim],
    saved: ['Connected. Your quotes and map pins are backed up.', '#4cd07d'],
    offline: ["No connection. Your pins are safe on this phone and will back up when you're online.", C.dim],
  } as const)[backup];
  return (
    <Modal visible={show} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
            <View style={s.page}>
              <View style={s.head}>
                <Text style={s.title}>Settings</Text>
                <Pressable hitSlop={12} onPress={() => { Keyboard.dismiss(); onClose(); }} accessibilityRole="button"><Text style={s.done}>Done</Text></Pressable>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 30 }}>
                <View style={s.card}>
                  <Text style={s.name}>Sync passcode</Text>
                  <View style={s.field}>
                    <TextInput style={s.input} value={text} placeholder="Your sync passcode" placeholderTextColor={C.dim} secureTextEntry={!see}
                      autoCapitalize="none" autoCorrect={false} spellCheck={false} textContentType="none" autoComplete="off" returnKeyType="done"
                      onChangeText={(t) => { typing.current = true; setText(t); }} onSubmitEditing={submit} accessibilityLabel="Sync passcode" />
                    <Pressable hitSlop={10} onPress={() => setSee(!see)} accessibilityRole="button"><Text style={ui.link}>{see ? 'Hide' : 'Show'}</Text></Pressable>
                  </View>
                  <Pressable style={[ui.btn, !text.trim() && { opacity: 0.45 }]} disabled={!text.trim()} onPress={submit}><Text style={ui.btnText}>{text.trim() === passcode && passcode ? 'Back up now' : 'Save'}</Text></Pressable>
                  <Text style={[ui.dim, { color }]}>{status}</Text>
                </View>
                <View style={s.card}>
                  <View style={[ui.row, { justifyContent: 'space-between' }]}>
                    <Text style={[s.name, { flex: 1 }]}>Follow-up reminders</Text>
                    <Switch value={settings.remind} onValueChange={async (remind) => {
                      onChange({ ...settings, remind, asked: true });
                      if (!remind) return;
                      if (await allowReminders()) onChange({ ...settings, remind, asked: true });
                      else Alert.alert('Notifications are off', 'Turn them on for this app in iPhone Settings.', [{ text: 'Not now' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]);
                    }} />
                  </View>
                  {settings.remind && <View style={s.hours}>{HOURS.map(([h, label]) => <Chip key={h} label={label} color={C.go} on={settings.hour === h} onPress={() => onChange({ ...settings, hour: h })} />)}</View>}
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 18 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14 },
  title: { color: C.text, fontSize: 28, fontWeight: '800' },
  done: { color: C.link, fontSize: 18, fontWeight: '700' },
  card: { backgroundColor: '#222', borderRadius: 16, padding: 16, gap: 12 },
  name: { color: C.text, fontSize: 17, fontWeight: '700' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#181818', borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingRight: 12 },
  input: { flex: 1, color: C.text, fontSize: 17, paddingHorizontal: 12, paddingVertical: 12 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
