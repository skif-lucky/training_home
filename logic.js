// Правила програми без екрана: дати, перенесення, підказки, копія, CSV.
import { DAYS, START, MIN_WEIGHT } from './program.js';

/* ---------- Дати (рядки РРРР-ММ-ДД) ---------- */
const pad = n => String(n).padStart(2, '0');
export const addDays = (d, n) => {
  const [y, m, k] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, k + n)).toISOString().slice(0, 10);
};
export const diffDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const weekday = d => new Date(Date.parse(d)).getUTCDay(); // 0 = неділя
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  !isNaN(Date.parse(s)) && new Date(Date.parse(s)).toISOString().slice(0, 10) === s;
// Нова доба починається о 03:00 (П5).
export const dayOf = now => {
  const d = new Date(now);
  if (d.getHours() < 3) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const ua = d => d.split('-').reverse().join('.');
export const num = n => String(Math.round(n * 100) / 100).replace('.', ',');

/* ---------- Програма ---------- */
export const weekOf = pd => Math.floor((pd - 1) / 7) + 1;
export const dayAt = pd => DAYS[(pd - 1) % 7];
export const setsOf = (ex, pd) => ex.sets[weekOf(pd) >= 3 ? 1 : 0];
export const stageOf = pd => {
  const day = dayAt(pd), w = weekOf(pd);
  return day.stages ? day.stages[w >= 5 ? 2 : w >= 3 ? 1 : 0] : null;
};
export const STAGES = ['warm', 'main', 'cool'];
// Обране значення основної частини: хвилини або кількість інтервалів.
export const mainRange = pd => { const s = stageOf(pd); return s.n || s.main; };
export const mainValue = (pd, e) => {
  const [lo, hi] = mainRange(pd);
  return Math.min(hi, Math.max(lo, e?.main ?? lo));
};
export const mainSeconds = (pd, e) => {
  const s = stageOf(pd), v = mainValue(pd, e);
  return s.n ? v * (s.fast + s.slow) : v * 60;
};

// Швидкість на доріжці, км/год: записується за бажанням, для кожного виду кардіо окремо.
export const SPEED = [1, 30];
export const isSpeed = v => typeof v === 'number' && v >= SPEED[0] && v <= SPEED[1];
export const speedPoints = (st, dayId) => Object.keys(st.log).sort()
  .filter(d => { const e = st.log[d]; return dayAt(e.pd).id === dayId && e.stages.main && isSpeed(e.speed); }).map(d => [d, st.log[d].speed]);
export const lastSpeed = (st, dayId, before) => speedPoints(st, dayId).filter(([d]) => d < before).at(-1) || null;

/* ---------- Стан ---------- */
export const emptyState = () => ({ v: 1, start: START, settings: { step: 1, max: 12, goal: null }, log: {}, anchors: {}, body: {} });

export function progressOf(e, pd) {
  const day = dayAt(pd);
  let total = 0, done = 0;
  for (const ex of day.exercises || []) {
    const n = setsOf(ex, pd);
    total += n;
    done += (e?.sets?.[ex.id] || []).slice(0, n).filter(s => s?.ok).length;
  }
  if (day.stages) {
    total += 3;
    done += STAGES.filter(k => e?.stages?.[k]).length;
  }
  return { total, done };
}
export const hasMarks = e => !!e && (Object.values(e.sets).some(a => a.some(s => s?.ok)) || STAGES.some(k => e.stages[k]));
export const hasRecords = st => Object.values(st.log).some(hasMarks);

// Календар: кожній даті — день програми й статус.
// Запис із відмітками має власний день програми, тому виправлення минулого не псує історію.
export function timeline(st, today, future = 0) {
  const rows = [];
  let pd = 1, missed = 0, seg = 0, prevWeek = 1, ask = false;
  const push = (d, p, status, back) => {
    if (rows.length && (weekOf(p) !== prevWeek || back)) seg++;
    prevWeek = weekOf(p);
    rows.push({ d, pd: p, status, seg });
  };
  let d = st.start;
  for (; d <= today; d = addDays(d, 1)) {
    let back = false;
    if (st.anchors[d]) { back = st.anchors[d] < pd; pd = st.anchors[d]; missed = 0; }
    const e = st.log[d];
    if (hasMarks(e)) {
      const p = progressOf(e, e.pd);
      push(d, e.pd, p.done >= p.total ? 'done' : 'partial', back);
      pd = e.pd + 1; missed = 0;
    } else if (dayAt(pd).kind === 'rest') {
      push(d, pd, 'rest', back); pd++; missed = 0;
    } else if (d < today) {
      push(d, pd, 'missed', back); missed++;
    } else {
      ask = missed >= 7;
      push(d, pd, 'today', back); pd++;
    }
  }
  for (let i = 0; i < future; i++, d = addDays(d, 1), pd++) {
    push(d, pd, dayAt(pd).kind === 'rest' ? 'rest' : 'plan', false);
  }
  return { rows, ask };
}

/* ---------- Підстановка минулого разу та підказки ---------- */
export function lastSession(st, exId, before) {
  const ds = Object.keys(st.log).filter(d => d < before && st.log[d].sets[exId]?.some(s => s?.ok)).sort();
  const d = ds.at(-1);
  if (!d) return null;
  return { d, pd: st.log[d].pd, sets: st.log[d].sets[exId].filter(s => s?.ok) };
}
export function setValue(st, ex, date, i) {
  const own = st.log[date]?.sets[ex.id] || [];
  if (own[i]) return own[i];
  const last = lastSession(st, ex.id, date)?.sets;
  const prev = last && (last[i] || last.at(-1));
  let w = null;
  if (ex.weight) {
    for (let k = i - 1; k >= 0 && w == null; k--) w = own[k]?.w ?? null;
    w = Math.min(w ?? prev?.w ?? MIN_WEIGHT, Math.max(st.settings.max, MIN_WEIGHT));
  }
  return { w, r: prev?.r ?? ex.top, ok: false };
}
// Повертає текст підказки, якщо всі підходи виконано до верхньої межі.
export function hint(ex, sets, need, max) {
  if (ex.top == null) return null;
  const ok = sets.filter(s => s?.ok);
  if (ok.length < need || ok.some(s => s.r == null || s.r < ex.top)) return null;
  if (ex.time) return 'Можна додати час.';
  if (!ex.weight) return 'Можна додати повторення.';
  return ok.some(s => s.w < max) ? 'Можна додати вагу або повторення.'
    : 'Вага вже максимальна: спробуйте повільніше опускання, паузу внизу або більше повторень.';
}
export const describeSets = (ex, sets) => {
  const unit = ex.time ? ' с' : '';
  const one = s => (s.r == null ? '?' : s.r + unit);
  if (!ex.weight) return sets.map(one).join(', ');
  return sets.map(s => `${num(s.w)} кг × ${one(s)}`).join(', ');
};

/* ---------- Перевірка даних: копія та пам'ять телефона ---------- */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const inRange = (x, a, b) => typeof x === 'number' && isFinite(x) && x >= a && x <= b;
const EX = new Set(DAYS.flatMap(d => (d.exercises || []).map(e => e.id)));

export function validate(x) {
  const bad = why => { throw new Error(why); };
  if (!isObj(x) || x.v !== 1) bad('невідомий формат даних');
  if (!isDate(x.start)) bad('дата старту');
  if (!isObj(x.settings) || !inRange(x.settings.step, 0.1, 10) || !inRange(x.settings.max, MIN_WEIGHT, 100) ||
    !(x.settings.goal === null || inRange(x.settings.goal, 20, 400))) bad('налаштування');
  if (!isObj(x.log) || !isObj(x.anchors) || !isObj(x.body)) bad('розділи даних');
  for (const [d, p] of Object.entries(x.anchors)) if (!isDate(d) || !Number.isInteger(p) || p < 1) bad('перерви');
  for (const [d, kg] of Object.entries(x.body)) if (!isDate(d) || !inRange(kg, 20, 400)) bad('вага тіла');
  for (const [d, e] of Object.entries(x.log)) {
    if (!isDate(d) || !isObj(e) || !Number.isInteger(e.pd) || e.pd < 1 || !isObj(e.sets) || !isObj(e.stages) ||
      typeof e.note !== 'string' || typeof e.finished !== 'boolean') bad('тренування ' + d);
    if (e.main !== undefined && !inRange(e.main, 1, 100)) bad('кардіо ' + d);
    if (e.speed !== undefined && !isSpeed(e.speed)) bad('швидкість ' + d);
    for (const [k, v] of Object.entries(e.stages)) if (!STAGES.includes(k) || typeof v !== 'boolean') bad('кардіо ' + d);
    for (const [id, a] of Object.entries(e.sets)) {
      if (!EX.has(id) || !Array.isArray(a) || a.length > 10) bad('вправа ' + d);
      for (const s of a) {
        if (s === null) continue;
        if (!isObj(s) || typeof s.ok !== 'boolean' || !(s.w === null || inRange(s.w, 0, 200)) ||
          !(s.r === null || (Number.isInteger(s.r) && s.r >= 0 && s.r <= 3600))) bad('підхід ' + d);
      }
    }
  }
  return x;
}
export const makeBackup = (st, now) => JSON.stringify({ app: 'trenuvannya-vdoma', saved: new Date(now).toISOString(), data: st }, null, 1);
export function readBackup(text) {
  let x;
  try { x = JSON.parse(text); } catch { throw new Error('файл пошкоджений або це не резервна копія'); }
  if (!isObj(x) || x.app !== 'trenuvannya-vdoma') throw new Error('це не резервна копія цього додатка');
  try { return validate(x.data); } catch (e) { throw new Error('у файлі помилка: ' + e.message); }
}

/* ---------- CSV для Excel ---------- */
const STAGE_NAME = { warm: 'Розминка', main: 'Основна частина', cool: 'Заминка' };
export function makeCsv(st) {
  const cell = v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // щоб Excel не прийняв нотатку за формулу
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const out = [['Дата', 'Тип', 'Тиждень програми', 'Тренування', 'Вправа або етап', 'Підхід', 'Вага, кг', 'Повторення', 'Час, с', 'Нотатка', 'Швидкість, км/год']];
  const dates = [...new Set([...Object.keys(st.log), ...Object.keys(st.body)])].sort();
  for (const d of dates) {
    const e = st.log[d];
    if (e) {
      const day = dayAt(e.pd), head = t => [ua(d), t, weekOf(e.pd), day.name];
      if (day.stages) for (const k of STAGES) if (e.stages[k]) {
        out.push([...head('Кардіо'), STAGE_NAME[k], '', '', '', k === 'main' ? mainSeconds(e.pd, e) : 300, '', k === 'main' && e.speed ? num(e.speed) : '']);
      }
      for (const ex of day.exercises || []) (e.sets[ex.id] || []).forEach((s, i) => {
        if (s?.ok) out.push([...head('Підхід'), ex.name, i + 1, s.w == null ? '' : num(s.w), ex.time ? '' : s.r, ex.time ? s.r : '', '', '']);
      });
      if (e.note.trim()) out.push([...head('Нотатка'), '', '', '', '', '', e.note.trim(), '']);
    }
    if (st.body[d] != null) out.push([ua(d), 'Вага тіла', '', '', '', '', num(st.body[d]), '', '', '', '']);
  }
  return '\uFEFF' + out.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

/* ---------- Таймер: усе рахується від часу старту, тому блокування екрана не заважає ---------- */
// t = { phases: [{name, sec, cls, stage?}], startAt, pausedAt }
export function timerAt(t, now) {
  let left = ((t.pausedAt ?? now) - t.startAt) / 1000;
  for (let i = 0; i < t.phases.length; i++) {
    if (left < t.phases[i].sec) return { i, left: t.phases[i].sec - left, over: 0 };
    left -= t.phases[i].sec;
  }
  return { i: t.phases.length, left: 0, over: left };
}
export const mmss = s => { const n = Math.max(0, Math.ceil(s - 1e-6)); return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`; };
export function cardioPhases(pd, e) {
  const s = stageOf(pd), out = [];
  if (!e?.stages.warm) out.push({ name: 'Розминка: ходьба', sec: 300, cls: 'slow', stage: 'warm' });
  if (!e?.stages.main) {
    const v = mainValue(pd, e);
    if (s.n) for (let i = 1; i <= v; i++) {
      out.push({ name: `Швидко ${i} з ${v}`, sec: s.fast, cls: 'fast', stage: 'main' });
      out.push({ name: `Повільно ${i} з ${v}`, sec: s.slow, cls: 'slow', stage: 'main' });
    } else out.push({ name: 'Швидка ходьба', sec: v * 60, cls: 'fast', stage: 'main' });
  }
  if (!e?.stages.cool) out.push({ name: 'Заминка: повільно', sec: 300, cls: 'slow', stage: 'cool' });
  return out;
}
