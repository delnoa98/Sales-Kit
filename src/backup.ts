import type { House } from './logic';

/** What the backup service stores for each record; the newest change wins. */
export type Item = { id: string; u: number; d: string | null };
export type Book = { rev: number; dirty: string[]; gone: Record<string, number> };
export const EMPTY: Book = { rev: 0, dirty: [], gone: {} };

export const outgoing = (houses: House[], book: Book): Item[] => book.dirty.flatMap((id): Item[] => {
  const h = houses.find((x) => x.id === id);
  if (h) return [{ id, u: h.updated, d: JSON.stringify(h) }];
  return book.gone[id] ? [{ id, u: book.gone[id], d: null }] : [];
});

/** Folds in the service's answer without losing anything changed on this phone while it was on its way. */
export function merge(houses: House[], book: Book, sent: Item[], rev: number, items: Item[]): { houses: House[]; book: Book } {
  const map = new Map(houses.map((h) => [h.id, h]));
  const gone = { ...book.gone };
  for (const i of items) {
    const mine = Math.max(map.get(i.id)?.updated ?? 0, gone[i.id] ?? 0);
    if (i.u < mine) continue;
    if (i.d === null) { map.delete(i.id); delete gone[i.id]; continue; }
    try { map.set(i.id, { ...(JSON.parse(i.d) as House), id: i.id, updated: i.u }); delete gone[i.id]; } catch { /* skip an unreadable record */ }
  }
  const done = new Set(sent.filter((s) => (houses.find((h) => h.id === s.id)?.updated ?? gone[s.id] ?? s.u) <= s.u).map((s) => s.id));
  for (const s of sent) if (s.d === null && done.has(s.id)) delete gone[s.id];
  return { houses: [...map.values()].sort((a, b) => b.updated - a.updated), book: { rev, dirty: book.dirty.filter((id) => !done.has(id)), gone } };
}
