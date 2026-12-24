import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { KIT_BRIDGE, KIT_URL, openQuotes, setPasscodeJs, startQuote } from './kitBridge';
import { overdue, type Quote } from './logic';
import { MapScreen } from './MapScreen';
import { MeasureScreen } from './MeasureScreen';
import { allowReminders, onReminderTap, syncReminders } from './notify';
import { SettingsScreen, type Settings } from './SettingsScreen';
import { load, save } from './storage';
import { C } from './ui';
import { useHouses } from './useHouses';
import { WebTab, type WebHandle } from './WebTab';

type Tab = 'kit' | 'map' | 'measure' | 'cc' | 'bp' | 'vip';
const TABS: [Tab, string][] = [['kit', 'Kit'], ['map', 'Map'], ['measure', 'Measure'], ['cc', 'CompanyCam'], ['bp', 'BuilderPrime'], ['vip', 'VIPLead']];
const DEFAULT_LINKS = { cc: 'https://app.companycam.com', bp: 'https://revamp.builderprime.com/admin/login', vip: 'https://app.viplead.io/admin' };

export default function App() {
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('kit');
  const [opened, setOpened] = useState<Tab[]>(['kit']);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [passcode, setPasscode] = useState('');
  const pins = useHouses(passcode);
  const kit = useRef<WebHandle>(null);
  const kitReady = useRef(false);
  const pending = useRef<string | null>(null);

  const go = (t: Tab) => { setTab(t); setOpened((o) => (o.includes(t) ? o : [...o, t])); };
  const inKit = (js: string) => { go('kit'); if (kitReady.current) kit.current?.run(js); else pending.current = js; };

  useEffect(() => {
    load<Quote[]>('quotes', []).then((q) => setQuotes((now) => (now.length ? now : q)));
    load<Settings>('settings', { remind: true, hour: 9, asked: false }).then(setSettings);
    return onReminderTap(() => inKit(openQuotes));
  }, []);
  useEffect(() => {
    if (!settings) return;
    const run = () => syncReminders(quotes, settings.remind, settings.hour).catch(() => {});
    run();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') run(); });
    return () => sub.remove();
  }, [quotes, settings]);
  // Ask about notifications once there is a follow-up to remind about, not on first launch.
  useEffect(() => {
    if (!settings || settings.asked || !quotes.some((q) => q.fu)) return;
    change({ ...settings, asked: true });
    allowReminders().then((ok) => { if (ok) syncReminders(quotes, settings.remind, settings.hour); });
  }, [quotes, settings]);

  function change(next: Settings) { setSettings(next); save('settings', next); }

  const due = overdue(quotes);
  // Every tab has to fit in one row. Side by side the names are about 25 times the letter size, plus the gaps and the gear.
  const tabFont = Math.max(10.5, Math.min(15, (width - 24 - TABS.length * 10 - 30) / (due ? 27.5 : 25)));
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'left', 'right', 'bottom']}>
        {!(presenting && tab === 'kit') && <View style={s.tabs}>
          {TABS.map(([k, label]) => (
            <Pressable key={k} onPress={() => go(k)} style={[s.tab, tab === k && s.on]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.tabText, { fontSize: tabFont }, tab === k && { color: '#fff' }]}>{label}{k === 'kit' && due ? ` (${due})` : ''}</Text>
            </Pressable>
          ))}
          <Pressable style={s.gear} onPress={() => setShowSettings(true)} accessibilityLabel="Settings"><Text allowFontScaling={false} style={{ color: C.dim, fontSize: 20 }}>⚙︎</Text></Pressable>
        </View>}
        {/* Web tabs stay loaded once opened, so a half-filled form is still there when you switch back. */}
        <View style={{ flex: 1 }}>
          <Pane show={tab === 'kit'}>
            <WebTab ref={kit} url={KIT_URL} inject={KIT_BRIDGE}
              onLoaded={() => { kitReady.current = true; if (pending.current) { const js = pending.current; pending.current = null; setTimeout(() => kit.current?.run(js), 400); } }}
              onMessage={(e) => {
                if (!e.nativeEvent.url.startsWith(KIT_URL)) return;
                let m; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
                if (m.t === 'quotes' && Array.isArray(m.quotes)) { setQuotes(m.quotes); save('quotes', m.quotes); }
                if (m.t === 'code' && typeof m.code === 'string') setPasscode(m.code);
                if (m.t === 'present') setPresenting(!!m.on);
                if (m.t === 'tab' && ['cc', 'bp', 'vip'].includes(m.tab)) go(m.tab);
              }} />
          </Pane>
          {opened.includes('map') && <Pane show={tab === 'map'}><MapScreen quotes={quotes} houses={pins.houses} keep={pins.keep} remove={pins.remove} onQuote={(h) => inKit(startQuote(h))} onOpenQuotes={() => inKit(openQuotes)} /></Pane>}
          {tab === 'measure' && <MeasureScreen onUse={(notes) => inKit(startQuote({ notes }))} />}
          {(['cc', 'bp', 'vip'] as const).map((k) => opened.includes(k) && <Pane key={k} show={tab === k}><WebTab url={DEFAULT_LINKS[k]} bar /></Pane>)}
        </View>
      </SafeAreaView>
      {settings && <SettingsScreen show={showSettings} onClose={() => setShowSettings(false)} settings={settings} onChange={change}
        passcode={passcode} onPasscode={(code) => kit.current?.run(setPasscodeJs(code))} backup={pins.state} onBackup={pins.sync} />}
    </SafeAreaProvider>
  );
}
const Pane = ({ show, children }: { show: boolean; children: React.ReactNode }) => <View style={[StyleSheet.absoluteFill, !show && { display: 'none' }]}>{children}</View>;
const s = StyleSheet.create({
  tabs: { flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  tab: { minHeight: 46, paddingHorizontal: 5, justifyContent: 'center', borderBottomWidth: 3, borderColor: 'transparent' },
  on: { borderColor: C.go },
  tabText: { color: C.dim, fontWeight: '600' },
  gear: { width: 30, alignItems: 'center', justifyContent: 'center' },
});
