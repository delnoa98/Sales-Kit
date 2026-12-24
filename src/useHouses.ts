import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { EMPTY, merge, outgoing, type Book, type Item } from './backup';
import type { House } from './logic';
import { load, save } from './storage';

const URL_ = 'https://app-sync.delnoa98.workers.dev/sync/kit';
export type BackupState = 'nocode' | 'badcode' | 'working' | 'saved' | 'offline';

/** The map's houses. They always live on this phone; with the kit's passcode they're also backed up and shared with your other devices. */
export function useHouses(passcode: string) {
  const [houses, setHouses] = useState<House[] | null>(null);
  const [state, setState] = useState<BackupState>('nocode');
  const now = useRef<House[]>([]), book = useRef<Book>(EMPTY), code = useRef(''), busy = useRef(false), again = useRef(false), ready = useRef(false);

  const put = useCallback((next: House[], b: Book) => {
    now.current = next; book.current = b; setHouses(next);
    Promise.all([save('houses', next), save('backup', b)]).catch(() => Alert.alert('Not saved', "Your phone couldn't save that house. Check that it has free storage."));
  }, []);

  const sync = useCallback(async () => {
    if (!ready.current) return;
    if (!code.current) return setState('nocode');
    if (busy.current) { again.current = true; return; }
    busy.current = true; setState('working');
    try {
      for (let more = true; more;) {
        const sent = outgoing(now.current, book.current).slice(0, 5000);
        const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', 'x-kit-code': code.current }, body: JSON.stringify({ since: book.current.rev, items: sent }) });
        if (r.status === 401) { setState('badcode'); return; }
        if (!r.ok) throw new Error(String(r.status));
        const a = (await r.json()) as { rev: number; items: Item[]; more: boolean };
        const m = merge(now.current, book.current, sent, a.rev, a.items);
        put(m.houses, m.book);
        more = a.more;
      }
      setState('saved');
    } catch { setState('offline'); }
    finally { busy.current = false; if (again.current) { again.current = false; sync(); } }
  }, [put]);

  useEffect(() => {
    Promise.all([load<House[]>('houses', []), load<Book | null>('backup', null)]).then(([h, b]) => {
      now.current = h;
      // First run with backups: everything already on the phone still needs sending.
      book.current = b ?? { ...EMPTY, dirty: h.map((x) => x.id) };
      ready.current = true; setHouses(h); sync();
    });
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') sync(); });
    return () => sub.remove();
  }, [sync]);
  useEffect(() => { code.current = passcode; sync(); }, [passcode, sync]);

  const mark = (id: string) => [...new Set([...book.current.dirty, id])];
  const keep = (h: House) => {
    const saved = { ...h, updated: Math.max(Date.now(), h.updated + 1) };
    put([saved, ...now.current.filter((x) => x.id !== h.id)], { ...book.current, dirty: mark(h.id) });
    sync();
    return saved;
  };
  const remove = (h: House) => {
    put(now.current.filter((x) => x.id !== h.id), { ...book.current, dirty: mark(h.id), gone: { ...book.current.gone, [h.id]: Math.max(Date.now(), h.updated + 1) } });
    sync();
  };
  return { houses, keep, remove, state, sync };
}
