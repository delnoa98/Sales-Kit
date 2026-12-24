/** Everything here is plain math and text so it can be tested without a phone (scripts/test.ts). */

export type Status = 'nothome' | 'notint' | 'interested' | 'quoted' | 'sold' | 'lost';
export type Point = { lat: number; lng: number };
export type House = Point & { id: string; status: Status; addr: string; name?: string; notes: string; created: number; updated: number };
export type Quote = {
  id: number; name?: string; phone?: string; addr?: string; notes?: string; status?: string;
  fu?: string; price?: number; soldPrice?: number; date?: string;
};

export const STATUS: Record<Status, { label: string; color: string; icon: string }> = {
  nothome: { label: 'Not home', color: '#8E8E93', icon: 'moon.zzz.fill' },
  notint: { label: 'Not interested', color: '#FF453A', icon: 'xmark' },
  interested: { label: 'Interested', color: '#FF9F0A', icon: 'star.fill' },
  quoted: { label: 'Quoted', color: '#0A84FF', icon: 'doc.text.fill' },
  sold: { label: 'Sold', color: '#30D158', icon: 'checkmark' },
  lost: { label: 'Lost', color: '#636366', icon: 'minus' },
};

export const SAN_ANTONIO: Point = { lat: 29.4252, lng: -98.4946 };

export function metersBetween(a: Point, b: Point) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** A tap this close to a saved house means that house, not a new one. */
export function houseAt(houses: House[], p: Point, within = 10): House | null {
  let best: House | null = null, d = within;
  for (const h of houses) { const m = metersBetween(h, p); if (m <= d) { d = m; best = h; } }
  return best;
}

/** Quotes are often saved with only a street, so give the map a city to look in. */
export function searchable(addr: string) {
  const a = addr.trim().replace(/\s+/g, ' ');
  return /\b\d{5}(-\d{4})?$|\bTX\b|\btexas\b/i.test(a) ? a : a.includes(',') ? `${a}, TX` : `${a}, San Antonio, TX`;
}
export const addrKey = (addr: string) => addr.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function quoteStatus(q: Quote): Status {
  return q.status === 'sold' ? 'sold' : q.status === 'lost' ? 'lost' : 'quoted';
}

const FT = 3.280839895;
export function measure(corners: { x: number; z: number }[]) {
  let twice = 0;
  const sides: number[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const a = corners[i], b = corners[(i + 1) % n];
    twice += a.x * b.z - b.x * a.z;
    if (i < n - 1 || n > 2) sides.push(Math.hypot(b.x - a.x, b.z - a.z) * FT);
  }
  return { sqft: n > 2 ? (Math.abs(twice) / 2) * FT * FT : 0, sides };
}
export function feet(v: number) {
  let ft = Math.floor(v), inch = Math.round((v - ft) * 12);
  if (inch === 12) { ft++; inch = 0; }
  return `${ft}' ${inch}"`;
}

export type Reminder = { id: string; at: Date; title: string; body: string };
/** One reminder per follow-up day at the chosen hour. iPhone keeps at most 64 waiting, so take the soonest 40 days. */
export function reminders(quotes: Quote[], hour: number, now = new Date()): Reminder[] {
  const days = new Map<string, Quote[]>();
  for (const q of quotes) {
    if (!q.fu || !/^\d{4}-\d{2}-\d{2}$/.test(q.fu) || quoteStatus(q) !== 'quoted') continue;
    days.set(q.fu, [...(days.get(q.fu) ?? []), q]);
  }
  const out: Reminder[] = [];
  for (const [day, list] of days) {
    const [y, m, d] = day.split('-').map(Number);
    const at = new Date(y, m - 1, d, hour, 0, 0);
    if (+at <= +now) continue;
    const names = list.map((q) => q.name || 'No name');
    out.push({
      id: `fu-${day}`, at,
      title: list.length === 1 ? `Follow up with ${names[0]}` : `${list.length} follow-ups today`,
      body: list.length === 1 ? [list[0].addr, list[0].notes].filter(Boolean).join(' · ') || 'Quote still pending.'
        : names.slice(0, 4).join(', ') + (names.length > 4 ? ` and ${names.length - 4} more` : ''),
    });
  }
  return out.sort((a, b) => +a.at - +b.at).slice(0, 40);
}
export function overdue(quotes: Quote[], now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  return quotes.filter((q) => q.fu && q.fu <= today && quoteStatus(q) === 'quoted').length;
}

export function addSpoken(before: string, said: string) {
  const b = before.trim(), t = said.trim();
  if (!b || !t) return b || t;
  return `${b}${/[.!?,;:]$/.test(b) ? '' : '.'} ${t[0].toUpperCase()}${t.slice(1)}`;
}
