import * as Location from 'expo-location';
import { AppleMaps } from 'expo-maps';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { addrKey, houseAt, metersBetween, quoteStatus, SAN_ANTONIO, searchable, STATUS, type House, type Point, type Quote, type Status } from './logic';
import { load, save } from './storage';
import { C, Chip, ui } from './ui';

type Placed = Record<string, Point | 'none'>;
type Props = { quotes: Quote[]; onQuote: (h: { addr: string; name?: string; notes: string }) => void; onOpenQuotes: () => void };
const HOUSE_STATUSES: Status[] = ['nothome', 'notint', 'interested', 'quoted', 'sold'];

export function MapScreen({ quotes, onQuote, onOpenQuotes }: Props) {
  const map = useRef<AppleMaps.MapView>(null);
  const [houses, setHouses] = useState<House[] | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [draft, setDraft] = useState<House | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [hidden, setHidden] = useState<Status[]>([]);
  const [located, setLocated] = useState(false);
  const [satellite, setSatellite] = useState(true);
  const lookup = useRef(0);

  useEffect(() => {
    load<House[]>('houses', []).then(setHouses);
    load<Placed>('places', {}).then(setPlaced);
    goToMe();
  }, []);

  async function goToMe() {
    const p = await Location.requestForegroundPermissionsAsync();
    setLocated(p.granted);
    if (!p.granted) return;
    try {
      const at = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync());
      map.current?.setCameraPosition({ coordinates: at.coords, zoom: 18 });
    } catch { /* no fix yet: the map stays where it is */ }
  }

  // Find each quote's address once and remember it. Apple limits lookups, so they go slowly, one at a time.
  const waiting = useMemo(() => {
    if (!placed) return [];
    return [...new Map(quotes.filter((q) => q.addr?.trim()).map((q) => [addrKey(q.addr!), q.addr!])).entries()].filter(([k]) => !(k in placed));
  }, [quotes, placed]);
  useEffect(() => {
    if (!waiting.length || !placed) return;
    let live = true;
    const [key, addr] = waiting[0];
    const timer = setTimeout(async () => {
      let found: Point | 'none';
      try {
        const hit = (await Location.geocodeAsync(searchable(addr)))[0];
        const p = hit && { lat: hit.latitude, lng: hit.longitude };
        found = p && metersBetween(p, SAN_ANTONIO) < 250000 ? p : 'none';
      } catch { return; } // offline or rate limited: tried again next time quotes load
      if (!live) return;
      const next = { ...placed, [key]: found };
      setPlaced(next);
      save('places', next);
    }, 1300);
    return () => { live = false; clearTimeout(timer); };
  }, [waiting, placed]);

  const quotePins = useMemo(() => quotes.flatMap((q) => {
    const p = q.addr && placed?.[addrKey(q.addr)];
    return p && p !== 'none' ? [{ q, p }] : [];
  }), [quotes, placed]);
  const lost = quotes.filter((q) => q.addr && placed?.[addrKey(q.addr)] === 'none').length;

  const markers = useMemo(() => {
    const show = (s: Status) => !hidden.includes(s === 'lost' ? 'notint' : s);
    const pins = quotePins.filter(({ q }) => show(quoteStatus(q))).map(({ q, p }) => {
      const s = STATUS[quoteStatus(q)];
      return { id: `q:${q.id}`, coordinates: { latitude: p.lat, longitude: p.lng }, title: q.name || q.addr, tintColor: s.color, systemImage: s.icon };
    });
    // A saved quote is the newer word on a house, so its pin replaces the visit pin underneath it.
    const visits = (houses ?? []).filter((h) => show(h.status) && !quotePins.some(({ p }) => metersBetween(p, h) < 15)).map((h) => ({
      id: `h:${h.id}`, coordinates: { latitude: h.lat, longitude: h.lng }, title: h.name || h.addr, tintColor: STATUS[h.status].color, systemImage: STATUS[h.status].icon,
    }));
    return [...pins, ...visits];
  }, [houses, quotePins, hidden]);

  async function tapMap(lat?: number, lng?: number) {
    if (lat == null || lng == null || !houses) return;
    if (draft || quote) { Keyboard.dismiss(); setDraft(null); setQuote(null); return; }
    const near = houseAt(houses, { lat, lng });
    if (near) return setDraft(near);
    const id = String(Date.now()), mine = ++lookup.current;
    setDraft({ id, lat, lng, status: 'nothome', addr: '', notes: '', created: Date.now(), updated: 0 });
    try {
      const a = (await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
      const street = a && ([a.streetNumber, a.street].filter(Boolean).join(' ') || a.name);
      const addr = a ? [street, a.city, [a.region, a.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
      if (mine === lookup.current) setDraft((d) => (d?.id === id && !d.addr ? { ...d, addr } : d));
    } catch { /* offline: the pin still saves, and the address can be typed */ }
  }

  function tapPin(id?: string) {
    if (!id) return;
    if (id.startsWith('q:')) { setDraft(null); setQuote(quotes.find((q) => `q:${q.id}` === id) ?? null); }
    else { setQuote(null); setDraft(houses?.find((h) => `h:${h.id}` === id) ?? null); }
  }

  function keep(h: House) {
    const saved = { ...h, updated: Date.now() };
    const next = [saved, ...(houses ?? []).filter((x) => x.id !== h.id)];
    setHouses(next);
    save('houses', next).catch(() => Alert.alert('Not saved', "Your phone couldn't save that house. Check that it has free storage."));
    return saved;
  }
  function remove(h: House) {
    Alert.alert('Delete this house?', h.addr || 'Its notes will be gone too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        const next = (houses ?? []).filter((x) => x.id !== h.id);
        setHouses(next); save('houses', next); setDraft(null);
      } },
    ]);
  }

  const directions = (to: string) => Linking.openURL(`https://maps.apple.com/?daddr=${encodeURIComponent(to)}`);
  const visitNotes = quote && houses ? houses.find((h) => { const p = quote.addr && placed?.[addrKey(quote.addr)]; return p && p !== 'none' && metersBetween(p, h) < 15 && h.notes; })?.notes : '';

  return (
    <View style={{ flex: 1 }}>
      <AppleMaps.View
        ref={map}
        style={StyleSheet.absoluteFill}
        cameraPosition={START}
        markers={markers}
        properties={{ isMyLocationEnabled: located, mapType: satellite ? AppleMaps.MapType.HYBRID : AppleMaps.MapType.STANDARD, pointsOfInterest: { including: [] } }}
        uiSettings={{ compassEnabled: true, myLocationButtonEnabled: false, togglePitchEnabled: false }}
        onMapClick={(e) => tapMap(e.coordinates.latitude, e.coordinates.longitude)}
        onMarkerClick={(m) => tapPin(m.id)}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filters} contentContainerStyle={{ gap: 6, paddingHorizontal: 10 }}>
        {HOUSE_STATUSES.map((k) => (
          <Chip key={k} label={k === 'notint' ? 'Not int. / lost' : STATUS[k].label} color={STATUS[k].color} on={!hidden.includes(k)}
            onPress={() => setHidden(hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k])} />
        ))}
      </ScrollView>
      <View style={s.side}>
        <Pressable style={s.round} onPress={goToMe} accessibilityLabel="Go to my location"><Text style={s.roundText}>◎</Text></Pressable>
        <Pressable style={s.round} onPress={() => setSatellite(!satellite)} accessibilityLabel="Switch map style"><Text style={s.roundText}>{satellite ? 'Map' : 'Sat'}</Text></Pressable>
      </View>
      {!draft && !quote && (
        <View style={s.hint} pointerEvents="none">
          <Text style={s.hintText}>
            {waiting.length ? `Placing ${waiting.length} quote${waiting.length === 1 ? '' : 's'} on the map…`
              : lost ? `${lost} quote${lost === 1 ? " has an address the map can't find" : "s have addresses the map can't find"}` : 'Tap a house to log it'}
          </Text>
        </View>
      )}
      <KeyboardAvoidingView behavior="padding" style={s.dock} pointerEvents="box-none">
        {draft && (
          <View style={ui.sheet}>
            <TextInput style={[ui.input, { fontWeight: '600' }]} value={draft.addr} placeholder="Address" placeholderTextColor={C.dim} onChangeText={(addr) => setDraft({ ...draft, addr })} />
            <View style={s.wrap}>
              {HOUSE_STATUSES.map((k) => (
                <Chip key={k} label={STATUS[k].label} color={STATUS[k].color} on={draft.updated > 0 && draft.status === k} onPress={() => setDraft(keep({ ...draft, status: k }))} />
              ))}
            </View>
            <TextInput style={ui.input} value={draft.name ?? ''} placeholder="Name" placeholderTextColor={C.dim} onChangeText={(name) => setDraft({ ...draft, name })} />
            <TextInput style={[ui.input, { minHeight: 56 }]} multiline value={draft.notes} placeholder="Notes" placeholderTextColor={C.dim} onChangeText={(notes) => setDraft({ ...draft, notes })} />
            <View style={ui.row}>
              <Pressable style={[ui.btn, { flex: 1 }]} onPress={() => { keep(draft); setDraft(null); Keyboard.dismiss(); }}><Text style={ui.btnText}>Save</Text></Pressable>
              <Pressable style={[ui.ghost, { flex: 1 }]} onPress={() => { const h = keep({ ...draft, status: 'quoted' }); setDraft(null); onQuote(h); }}><Text style={ui.ghostText}>Start quote</Text></Pressable>
            </View>
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Pressable hitSlop={8} onPress={() => directions(draft.addr || `${draft.lat},${draft.lng}`)}><Text style={ui.link}>Directions</Text></Pressable>
              {draft.updated > 0 && <Pressable hitSlop={8} onPress={() => remove(draft)}><Text style={[ui.link, { color: C.red }]}>Delete</Text></Pressable>}
              <Pressable hitSlop={8} onPress={() => setDraft(null)}><Text style={ui.link}>Close</Text></Pressable>
            </View>
          </View>
        )}
        {quote && (
          <View style={ui.sheet}>
            <Text style={ui.title}>{quote.name || 'No name'}</Text>
            <Text style={ui.body}>{quote.addr}</Text>
            <Text style={[ui.body, { color: STATUS[quoteStatus(quote)].color, fontWeight: '700' }]}>
              {STATUS[quoteStatus(quote)].label}{quote.price ? ` · $${Math.round(quote.soldPrice || quote.price).toLocaleString('en-US')}` : ''}{quote.date ? ` · ${quote.date}` : ''}
            </Text>
            {!!quote.fu && quoteStatus(quote) === 'quoted' && <Text style={ui.body}>Follow up {quote.fu}</Text>}
            {!!quote.notes && <Text style={ui.body}>{quote.notes}</Text>}
            {!!visitNotes && <Text style={ui.body}>From your visit: {visitNotes}</Text>}
            <View style={ui.row}>
              {!!quote.phone && <Pressable style={[ui.btn, { flex: 1 }]} onPress={() => Linking.openURL(`tel:${quote.phone!.replace(/[^\d+]/g, '')}`)}><Text style={ui.btnText}>Call</Text></Pressable>}
              <Pressable style={[ui.ghost, { flex: 1 }]} onPress={() => { setQuote(null); onOpenQuotes(); }}><Text style={ui.ghostText}>Open quotes</Text></Pressable>
            </View>
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Pressable hitSlop={8} onPress={() => directions(quote.addr!)}><Text style={ui.link}>Directions</Text></Pressable>
              <Pressable hitSlop={8} onPress={() => setQuote(null)}><Text style={ui.link}>Close</Text></Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const START = { coordinates: { latitude: SAN_ANTONIO.lat, longitude: SAN_ANTONIO.lng }, zoom: 11 };
const s = StyleSheet.create({
  filters: { position: 'absolute', top: 10, left: 0, right: 0, flexGrow: 0 },
  side: { position: 'absolute', right: 12, top: 58, gap: 8 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.panel, alignItems: 'center', justifyContent: 'center' },
  roundText: { color: C.text, fontSize: 14, fontWeight: '700' },
  hint: { position: 'absolute', bottom: 20, alignSelf: 'center', backgroundColor: C.panel, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  hintText: { color: C.text, fontSize: 14 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
