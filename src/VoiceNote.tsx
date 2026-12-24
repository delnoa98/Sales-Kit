import * as Haptics from 'expo-haptics';
import { ExpoSpeechRecognitionModule as Speech, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, Text } from 'react-native';
import { addSpoken } from './logic';
import { C, ui } from './ui';

/** Tap, talk, tap. Words land in the notes as you speak and are added after what's already there. */
export function VoiceNote({ notes, onNotes }: { notes: string; onNotes: (text: string) => void }) {
  const [on, setOn] = useState(false);
  const before = useRef(''), live = useRef(false);

  useSpeechRecognitionEvent('result', (e) => {
    if (!live.current) return;
    const text = addSpoken(before.current, e.results[0]?.transcript ?? '');
    // A pause closes one sentence and starts another, so finished words become part of the notes to add to.
    if (e.isFinal) before.current = text;
    onNotes(text);
  });
  const done = () => { live.current = false; setOn(false); };
  useSpeechRecognitionEvent('end', done);
  useSpeechRecognitionEvent('error', (e) => {
    const quiet = e.error === 'no-speech' || e.error === 'aborted';
    if (live.current && !quiet) Alert.alert("Couldn't listen", 'Try again, or type the note.');
    done();
  });
  useEffect(() => () => { if (live.current) { live.current = false; Speech.abort(); } }, []);

  async function start() {
    const p = await Speech.requestPermissionsAsync();
    if (!p.granted) return Alert.alert('Microphone is off', 'Turn on Microphone and Speech Recognition for this app in iPhone Settings.', [{ text: 'Not now' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]);
    before.current = notes.trim(); live.current = true; setOn(true);
    Haptics.selectionAsync();
    // On the phone itself when it can: works with no signal, and what's said about a customer stays on it.
    Speech.start({ lang: 'en-US', interimResults: true, continuous: true, addsPunctuation: true, requiresOnDeviceRecognition: Speech.supportsOnDeviceRecognition(), contextualStrings: ['RevaFlex', 'polyaspartic', 'flake', 'epoxy', 'HOA', 'GreenSky', 'square feet'] });
  }
  return (
    <Pressable style={[ui.ghost, on && { borderColor: C.red, backgroundColor: '#3a1c1c' }]} accessibilityRole="button" onPress={() => { if (on) { Haptics.selectionAsync(); Speech.stop(); } else start(); }}>
      <Text style={ui.ghostText}>{on ? '● Listening… tap to stop' : '🎙 Talk a note'}</Text>
    </Pressable>
  );
}
