import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DAYS } from '../program.js';
import * as L from '../logic.js';

const st = () => L.emptyState();
const ex = (day, id) => DAYS.find(d => d.id === day).exercises.find(e => e.id === id);
const doDay = (s, d, pd, { all = true, w = 8, r } = {}) => {
  const e = s.log[d] = { pd, sets: {}, stages: {}, note: '', finished: false };
  const day = L.dayAt(pd);
  if (day.stages && all) L.STAGES.forEach(k => { e.stages[k] = true; });
  for (const x of day.exercises || []) {
    e.sets[x.id] = Array.from({ length: L.setsOf(x, pd) }, () => ({ w: x.weight ? w : null, r: r ?? x.top ?? 9, ok: true }));
    if (!all) { e.sets[x.id] = [e.sets[x.id][0]]; break; }
  }
};
const at = (s, today, d = today) => L.timeline(s, today, 20).rows.find(r => r.d === d);

test('А1: A з 5 вправ, B з 6, C з 5 у свої дні', () => {
  const s = st();
  doDay(s, '2026-12-22', 1); doDay(s, '2026-12-23', 2); doDay(s, '2026-12-24', 3); doDay(s, '2026-12-26', 5);
  const got = ['2026-12-22', '2026-12-24', '2026-12-27'].map(d => L.dayAt(at(s, '2026-12-27', d).pd));
  assert.deepEqual(got.map(d => [d.id, d.exercises.length]), [['A', 5], ['B', 6], ['C', 5]]);
  doDay(s, '2026-12-27', 6);
  assert.equal(at(s, '2026-12-28').status, 'rest');
});
test('А2: підходи в тижнях 2 і 3', () => {
  assert.equal(L.setsOf(ex('A', 'goblet-squat'), 14), 2);
  assert.equal(L.setsOf(ex('A', 'goblet-squat'), 15), 3);
  assert.equal(L.setsOf(ex('B', 'hammer-curl'), 10), 2);
  assert.equal(L.setsOf(ex('B', 'hammer-curl'), 17), 2);
});
const SRC = process.env.SOURCE_MD;
test('А3: програма збігається з вихідною таблицею', { skip: !SRC || !existsSync(SRC) }, () => {
  const md = readFileSync(SRC, 'utf8').split('### 5.2')[1].split('### 5.3')[0];
  const parts = md.split(/\*\*(?:Понеділок|Середа|Субота)[^*]*\*\*/).slice(1);
  let n = 0;
  parts.forEach((part, k) => {
    const rows = part.split('\n').filter(l => /^\| \d/.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim()));
    const mine = DAYS.find(d => d.id === 'ABC'[k]).exercises;
    assert.equal(rows.length, mine.length);
    rows.forEach((r, i) => {
      const x = mine[i];
      assert.deepEqual(r.slice(1), [x.name, String(x.sets[0]), String(x.sets[1]), x.reps + (x.sides ? ' на ' + x.sides : ''),
        x.rest.join('–') + ' с', x.links.map(([t, u]) => `[${t}](${u})`).join(', ')]);
      n++;
    });
  });
  assert.equal(n, 16);
});
test('А4: пропуск переносить тренування й усе після нього', () => {
  const s = st(); doDay(s, '2026-12-22', 1); doDay(s, '2026-12-23', 2);
  assert.equal(at(s, '2026-12-25', '2026-12-24').status, 'missed');
  assert.equal(L.dayAt(at(s, '2026-12-25').pd).id, 'B');
  assert.equal(L.dayAt(at(s, '2026-12-25', '2026-12-26').pd).id, 'walk');
});
test('А5: один підхід — «частково», програма йде далі', () => {
  const s = st(); doDay(s, '2026-12-22', 1, { all: false });
  assert.equal(at(s, '2026-12-23', '2026-12-22').status, 'partial');
  assert.equal(L.dayAt(at(s, '2026-12-23').pd).id, 'easy');
});
test('А6: питання після 7 пропусків, обидва вибори', () => {
  const s = st(); let d = '2026-12-22';
  for (let pd = 1; pd <= 9; pd++, d = L.addDays(d, 1)) if (L.dayAt(pd).kind !== 'rest') doDay(s, d, pd);
  const back = d; // пропущено від цієї дати
  assert.equal(L.timeline(s, L.addDays(back, 6)).ask, false);
  const t = L.addDays(back, 7), before = JSON.stringify(s.log);
  assert.equal(L.timeline(s, t).ask, true);
  s.anchors[t] = 10; assert.equal(at(s, t).pd, 10); assert.equal(L.timeline(s, t).ask, false);
  s.anchors[t] = 3; assert.equal(at(s, t).pd, 3); assert.equal(at(s, t, L.addDays(t, 1)).pd, 4);
  assert.equal(JSON.stringify(s.log), before);
});
test('Виправлення минулого дня не змінює пізніших записів', () => {
  const s = st(); doDay(s, '2026-12-22', 1); doDay(s, '2026-12-24', 2);
  doDay(s, '2026-12-23', 2);
  assert.equal(at(s, '2026-12-25', '2026-12-24').pd, 2);
  assert.equal(at(s, '2026-12-25').pd, 3);
});
test('П5: доба змінюється о 03:00; місяць і рік переходять правильно', () => {
  assert.equal(L.dayOf(new Date(2027, 0, 1, 2, 59)), '2026-12-31');
  assert.equal(L.dayOf(new Date(2027, 0, 1, 3, 0)), '2027-01-01');
  assert.equal(L.addDays('2027-03-27', 2), '2027-03-29');
});
test('А9: підказки', () => {
  const g = ex('A', 'goblet-squat'), two = (w, r) => [{ w, r, ok: true }, { w, r, ok: true }];
  assert.match(L.hint(g, two(8, 12), 2, 12), /додати вагу або повторення/);
  assert.match(L.hint(g, two(12, 12), 2, 12), /повільніше опускання, паузу внизу або більше повторень/);
  assert.equal(L.hint(g, two(8, 11), 2, 12), null);
  assert.equal(L.hint(g, two(8, 12), 3, 12), null);
  assert.match(L.hint(ex('A', 'plank'), two(null, 30), 2, 12), /час/);
  assert.match(L.hint(ex('C', 'dead-bug'), two(null, 10), 2, 12), /повторення/);
  assert.equal(L.hint(ex('C', 'push-up'), two(null, 50), 2, 12), null);
});
test('В4: підстановка — перший раз, з минулого разу, у межах дня', () => {
  const s = st(), g = ex('A', 'goblet-squat');
  assert.deepEqual(L.setValue(s, g, '2026-12-22', 0), { w: 5, r: 12, ok: false });
  doDay(s, '2026-12-22', 1, { w: 8, r: 10 });
  assert.deepEqual(L.setValue(s, g, '2026-12-29', 2), { w: 8, r: 10, ok: false });
  s.log['2026-12-29'] = { pd: 8, sets: { 'goblet-squat': [{ w: 9, r: 11, ok: true }] }, stages: {}, note: '', finished: false };
  assert.equal(L.setValue(s, g, '2026-12-29', 1).w, 9);
  assert.equal(L.setValue(s, ex('C', 'one-arm-row'), '2026-12-27', 0).w, 8); // П6: спільна історія A і C
});
test('А10: кардіо в тижнях 1, 3 і 5', () => {
  const sum = pd => L.cardioPhases(pd, null).reduce((a, p) => a + p.sec, 0) / 60;
  assert.deepEqual([2, 16, 30].map(sum), [25, 30, 35]);
  assert.deepEqual([5, 19, 33].map(sum), [25, 28, 30]);
  assert.deepEqual([5, 19, 33].map(pd => L.cardioPhases(pd, null).filter(p => p.cls === 'fast').length), [5, 6, 8]);
  assert.equal(L.mainValue(19, { main: 99 }), 8);
});
test('Таймер: час від старту, пауза, сигнали 60 і 90 с', () => {
  const t = { startAt: 0, pausedAt: null, phases: [{ sec: 60 }, { sec: 30 }] };
  assert.equal(L.timerAt(t, 30000).left, 30);
  assert.equal(L.timerAt(t, 59999).i, 0); assert.equal(L.timerAt(t, 60000).i, 1); assert.equal(L.timerAt(t, 90000).i, 2);
  assert.equal(L.timerAt({ ...t, pausedAt: 10000 }, 50000).left, 50);
  assert.equal(L.mmss(60), '01:00');
});
test('А13, А14: копія відновлюється точно, поганий файл відхиляється', () => {
  const s = st(); doDay(s, '2026-12-22', 1); s.body['2026-12-22'] = 80.5; s.log['2026-12-22'].note = 'є; "лапки"\nрядок';
  const f = L.makeBackup(s, 0);
  assert.deepEqual(L.readBackup(f), s);
  const spoil = fn => { const x = JSON.parse(f); fn(x); return JSON.stringify(x); };
  for (const bad of ['', '{}', f.slice(0, 200), spoil(x => { x.app = 'інше'; }), spoil(x => { x.data.log['2026-12-22'].sets.plank[0].r = '<b>'; }),
    spoil(x => { x.data.log['2026-13-45'] = x.data.log['2026-12-22']; }), spoil(x => { x.data.body['2026-12-22'] = '80'; }), spoil(x => { delete x.data.settings; })])
    assert.throws(() => L.readBackup(bad));
});
test('А15: CSV — рядок на кожен запис, кома, лапки, формули', () => {
  const s = st(); doDay(s, '2026-12-22', 1, { w: 7.5 }); doDay(s, '2026-12-23', 2); s.body['2026-12-22'] = 80.5;
  s.log['2026-12-22'].note = '=1+1; тест';
  const csv = L.makeCsv(s);
  assert.equal(csv[0], '\uFEFF');
  assert.equal(csv.trim().split('\r\n').length, 1 + 10 + 1 + 1 + 3);
  assert.ok(csv.includes('22.12.2026;Підхід;1;Силове A;Присідання з гантеллю біля грудей (goblet squat);1;7,5;12;;'));
  assert.ok(csv.includes('"\'=1+1; тест"')); assert.ok(csv.includes(';80,5;'));
});
test('В25: швидкість — копія, стара копія, межі, CSV, минулий раз окремо для кожного виду', () => {
  const s = st(); doDay(s, '2026-12-22', 2); doDay(s, '2026-12-25', 5); doDay(s, '2026-12-29', 9);
  assert.deepEqual(L.readBackup(L.makeBackup(s, 0)), s); // записи без швидкості читаються, як раніше
  s.log['2026-12-22'].speed = 6.5; s.log['2026-12-25'].speed = 9;
  assert.deepEqual(L.readBackup(L.makeBackup(s, 0)), s);
  assert.deepEqual(L.lastSpeed(s, 'easy', '2026-12-29'), ['2026-12-22', 6.5]);
  assert.equal(L.lastSpeed(s, 'easy', '2026-12-22'), null);
  assert.deepEqual(L.speedPoints(s, 'intervals'), [['2026-12-25', 9]]);
  const rows = L.makeCsv(s).trim().split('\r\n');
  assert.ok(rows.every(r => r.split(';').length === 11)); assert.ok(rows[0].endsWith(';Нотатка;Швидкість, км/год'));
  assert.ok(rows.includes('22.12.2026;Кардіо;1;Легке кардіо;Основна частина;;;;900;;6,5'));
  assert.ok(rows.includes('22.12.2026;Кардіо;1;Легке кардіо;Розминка;;;;300;;'));
  for (const bad of ['6,5', 0, 99, null]) { s.log['2026-12-22'].speed = bad; assert.throws(() => L.readBackup(L.makeBackup(s, 0))); }
});
test('Кожна схема має три відео з першими кадрами, і всі вони доступні офлайн', async () => {
  const { SCHEMES, VIEWS } = await import('../art.js');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.deepEqual([...SCHEMES.keys()].sort(), [...new Set(DAYS.flatMap(d => (d.exercises || []).map(e => e.id)))].sort(), 'схема є для кожної вправи');
  for (const id of SCHEMES.keys()) for (const [v] of VIEWS) for (const t of ['webp', 'mp4']) {
    assert.ok(existsSync(new URL(`../schemes/${id}-${v}.${t}`, import.meta.url)), id + v);
    assert.ok(sw.includes(`'schemes/${id}-${v}.${t}'`), 'sw.js: ' + id + v);
  }
});
