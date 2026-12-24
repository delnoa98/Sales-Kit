import assert from 'node:assert/strict';
import { addrKey, feet, houseAt, measure, metersBetween, overdue, reminders, searchable, type House, type Quote } from '../src/logic';
const near = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const m = 0.3048;
const garage = [[0, 0], [20, 0], [20, 22], [0, 22]].map(([x, z]) => ({ x: x * m, z: z * m }));
near(measure(garage).sqft, 440, 0.01);
near(measure([...garage].reverse()).sqft, 440, 0.01);
near(measure([[0, 0], [30, 0], [30, 10], [20, 10], [20, 20], [0, 20]].map(([x, z]) => ({ x: x * m, z: z * m }))).sqft, 500, 0.01);
assert.equal(measure(garage).sides.length, 4); assert.equal(measure(garage.slice(0, 2)).sqft, 0); assert.equal(measure(garage.slice(0, 2)).sides.length, 1);
assert.equal(feet(19.99), `20' 0"`); assert.equal(feet(8.5), `8' 6"`);
near(metersBetween({ lat: 29.5, lng: -98.5 }, { lat: 29.501, lng: -98.5 }), 111.2, 0.5);
const h = (id: string, lat: number): House => ({ id, lat, lng: -98.5, status: 'nothome', addr: '', notes: '', created: 0, updated: 0 });
const hs = [h('a', 29.5), h('b', 29.50012)];
assert.equal(houseAt(hs, { lat: 29.50010, lng: -98.5 })?.id, 'b'); assert.equal(houseAt(hs, { lat: 29.5005, lng: -98.5 }), null);
assert.equal(searchable('123 Main St'), '123 Main St, San Antonio, TX'); assert.equal(searchable('1 Oak, Boerne'), '1 Oak, Boerne, TX');
assert.equal(searchable('1 Oak, Boerne, TX 78006'), '1 Oak, Boerne, TX 78006'); assert.equal(addrKey(' 123  Main St. '), '123 main st');
const now = new Date(2026, 11, 24, 10);
const q: Quote[] = [
  { id: 1, name: 'Ann', fu: '2026-12-26', status: 'pending', addr: '1 A' }, { id: 2, name: 'Bo', fu: '2026-12-26', status: 'pending' },
  { id: 3, name: 'Cy', fu: '2026-12-25', status: 'sold' }, { id: 4, name: 'Di', fu: '2026-12-24', status: 'pending' }, { id: 5, name: 'Ed', fu: '', status: 'pending' }];
const r = reminders(q, 9, now);
assert.equal(r.length, 1); assert.equal(r[0].title, '2 follow-ups today'); assert.equal(r[0].at.getHours(), 9); assert.equal(overdue(q, now), 1);
console.log('ok');
