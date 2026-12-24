// Екран, збереження, таймер. Правила програми — у logic.js, вправи — у program.js.
import { MIN_WEIGHT } from './program.js';
import * as L from './logic.js';
import { DAY_ICON, STATUS_ICON, SCHEMES, VIEWS } from './art.js';

const VERSION = '1.7.0';
const videoUrls = [];
const KEY = 'trenuvannya-vdoma:data';
const KEY_TIMER = 'trenuvannya-vdoma:timer';
const KEY_COPY = 'trenuvannya-vdoma:last-backup';
const KEY_PREV = 'trenuvannya-vdoma:before-restore';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const WD = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const shortDate = d => `${WD[L.weekday(d)]} ${d.slice(8)}.${d.slice(5, 7)}`;
const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l5 5L20 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
};

/* ---------- Збереження ---------- */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* пам'ять недоступна */ } },
};
let broken = false;
function load() {
  const raw = store.get(KEY);
  if (!raw) return L.emptyState();
  try { return L.validate(JSON.parse(raw)); } catch {
    store.set(KEY + ':broken-' + Date.now(), raw); // пошкоджені дані не стираємо
    broken = true;
    return L.emptyState();
  }
}
let state = load();
function save() {
  if (!store.set(KEY, JSON.stringify(state))) toast('Не збережено: пам\'ять браузера недоступна або заповнена');
}

/* ---------- Стан екрана ---------- */
let today = L.dayOf(Date.now());
const ui = { tab: 'today', date: null, seg: null, ex: null };
const planFor = d => {
  const ahead = Math.max(0, L.diffDays(today, d));
  return L.timeline(state, today, ahead).rows.find(r => r.d === d);
};
function entry(d, pd) {
  const e = state.log[d] ??= { pd, sets: {}, stages: {}, note: '', finished: false };
  if (!L.hasMarks(e)) e.pd = pd;
  return e;
}

let toastId;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastId);
  toastId = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

/* ---------- Екрани ---------- */
function render() {
  const f = document.activeElement?.dataset?.f;
  $('view').innerHTML = { today: viewDay, week: viewWeek, progress: viewProgress, settings: viewSettings }[ui.tab]();
  $('tabs').innerHTML = [['today', 'Сьогодні'], ['week', 'Тиждень'], ['progress', 'Прогрес']]
    .map(([k, n]) => `<button data-act="tab" data-k="${k}" data-f="tab-${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${n}</button>`).join('');
  if (f) document.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  drawCharts();
}
const head = (left, title) => `<div class="top"><span class="dim">${left}</span>
  <button class="icon" data-act="tab" data-k="settings" data-f="gear" aria-label="Налаштування">${ICON.gear}</button></div><h1>${title}</h1>`;

function viewDay() {
  const d = ui.date || today, isToday = d === today;
  let row = planFor(d), out = '';
  if (d < state.start || !row) {
    return head(shortDate(d), 'Ще не почали') + `<div class="card"><p>Програма почнеться <b>${L.ua(state.start)}</b>.</p>
      <button class="main wide" data-act="start-today">Почати сьогодні</button></div>`;
  }
  const { pd } = row, day = L.dayAt(pd), e = state.log[d], future = d > today;
  const p = L.progressOf(e, pd);
  const left = `${ui.date ? `<button class="icon" style="display:inline-grid;vertical-align:middle" data-act="tab" data-k="week" aria-label="Назад до тижня">${ICON.back}</button>` : ''}${isToday ? 'Сьогодні, ' : ''}${shortDate(d)} · Тиждень ${L.weekOf(pd)}`;
  out += head(left, `<span class="title"><span class="ico">${DAY_ICON[day.id]}</span>${day.name}</span>`);
  const dur = day.dur || (() => { const s = 10 + L.mainSeconds(pd, e) / 60 + (day.exercises ? 5 : 0); return `≈${L.num(s)} хв`; })();
  out += `<p class="dim">${day.load} навантаження · ${dur}</p>`;
  if (broken) out += '<div class="warn"><b>Збережені дані пошкоджено.</b><p>Стару версію залишено в пам\'яті. Відновіть історію з резервної копії в налаштуваннях.</p></div>';
  if (isToday && !L.hasRecords(state) && state.start < today) {
    out += `<div class="warn"><b>Програма рахується з ${L.ua(state.start)}, а записів ще немає.</b><button class="main wide" data-act="start-today">Почати з сьогодні</button></div>`;
  } else if (isToday && L.timeline(state, today).ask) {
    out += `<div class="warn"><b>Була перерва 7 днів або довша.</b><p>Продовжити з того самого місця чи повернутися на тиждень назад?</p>
      <div class="row"><button data-act="resume" data-pd="${pd}">Продовжити</button><button class="main" data-act="resume" data-pd="${Math.max(1, pd - 7)}">На тиждень назад</button></div></div>`;
  }
  if (!future) {
    out += '<button class="wide" style="margin:4px 0 8px" data-act="pick" data-f="pick">Обрати інше тренування</button>';
    if (state.anchors[d] && !L.hasMarks(e)) out += '<p class="small dim">Тренування на цей день обрано вручну. <button data-act="resume-undo">Скасувати вибір</button></p>';
  }
  if (future) out += '<div class="card">Це майбутнє тренування: його можна лише переглянути.</div>';
  else if (!isToday && day.kind !== 'rest') out += '<div class="card">Минулий день: відмітки можна виправити.</div>';

  if (day.kind === 'rest') {
    out += `<div class="card"><p>${day.text}</p>${day.id === 'walk' && isToday ? '<button class="wide" data-act="free" data-t="walk">Таймер ходьби 20 хв</button>' : ''}</div>`;
    return out + '<p class="dim">Цей день зараховується сам.</p>';
  }
  out += `<div class="bar"><i style="width:${p.done / p.total * 100}%"></i></div><p class="small dim">${day.stages ? (day.exercises ? 'Етапи й підходи' : 'Етапи') : 'Підходи'}: ${p.done} з ${p.total}</p>`;
  if (day.stages) out += cardioCard(d, pd, e, isToday, future);
  if (day.kind === 'strength' && isToday) out += `<div class="card"><h3>Розминка: ходьба на доріжці</h3><button class="wide" data-act="free" data-t="warm">Почати 5 хв</button></div>`;
  if (day.stages && day.exercises) out += '<h2>Кор, 5 хв</h2>';
  for (const ex of day.exercises || []) out += exerciseCard(ex, d, pd, e, isToday, future);
  if (day.exercises) out += '<p class="small dim">Залишайте запас 2–3 повторення, не працюйте до відмови.</p>';
  if (day.kind === 'strength' && isToday) out += `<div class="card"><h3>Заминка 3–5 хв</h3><button class="wide" data-act="free" data-t="cool">Почати</button></div>`;
  if (!future) {
    out += `<label><span>Нотатка</span><textarea data-in="note" data-f="note" maxlength="2000">${esc(e?.note || '')}</textarea></label>`;
    out += e?.finished
      ? `<div class="card"><h3>Тренування завершено</h3><p class="dim">Виконано ${p.done} з ${p.total}.</p><button class="wide" data-act="finish" data-f="finish">Скасувати завершення</button></div>`
      : '<button class="main wide" data-act="finish" data-f="finish">Завершити тренування</button>';
  }
  return out;
}

function exerciseCard(ex, d, pd, e, isToday, future) {
  const n = L.setsOf(ex, pd), rows = [];
  const own = (e?.sets[ex.id] || []).slice(0, n);
  const last = L.lastSession(state, ex.id, d);
  for (let i = 0; i < n; i++) {
    const s = L.setValue(state, ex, d, i), ok = !!s.ok;
    const reps = s.r == null ? 'Скільки?' : s.r + (ex.time ? ' с' : '');
    const main = ex.weight ? `${L.num(s.w)} кг × ${reps}` : reps + (ex.time || s.r == null ? '' : ' повт.');
    const sub = [ex.weight ? 'на гантель' : '', ex.sides ? `на кожну сторону: ліва і права` : ''].filter(Boolean).join(', ');
    rows.push(`<div class="set"><b>${i + 1}</b>
      <button class="val" ${ex.time && isToday && !future ? '' : 'style="grid-column:2/4"'} data-act="edit" data-ex="${ex.id}" data-i="${i}" ${future ? 'disabled' : ''} aria-label="Підхід ${i + 1}: ${main}. Змінити">${main}${sub ? `<small>${sub}</small>` : ''}</button>
      ${ex.time && isToday ? `<button class="play" data-act="hold" data-ex="${ex.id}" data-i="${i}" aria-label="Запустити таймер підходу ${i + 1}">▶</button>` : ''}
      <button class="chk" data-act="mark" data-ex="${ex.id}" data-i="${i}" data-f="m-${ex.id}-${i}" aria-pressed="${ok}" ${future ? 'disabled' : ''} aria-label="Підхід ${i + 1} виконано">${ICON.check}</button></div>`);
  }
  const max = state.settings.max, full = own.filter(s => s?.ok).length >= n;
  const h = L.hint(ex, own, n, max);
  const lastDay = last && L.dayAt(last.pd).exercises.find(x => x.id === ex.id);
  const hl = !h && last && !full && L.hint(ex, last.sets, L.setsOf(lastDay, last.pd), max);
  const reps = ex.reps + (ex.sides ? ` на ${ex.sides}` : '');
  return `<section class="card ${full ? 'full' : ''}"><h3>${esc(ex.name)}</h3>
    <p class="dim">${n} підходи × ${esc(reps)} · <span style="white-space:nowrap">відпочинок ${ex.rest.join('–')} с</span></p>
    <div class="links">${SCHEMES.has(ex.id) ? `<button data-act="scheme" data-ex="${ex.id}">Схема</button>` : ''}${ex.links.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</div>
    ${last ? `<p class="small dim">Минулого разу, ${L.ua(last.d).slice(0, 5)}: ${L.describeSets(ex, last.sets)}</p>` : ''}
    ${rows.join('')}
    ${h ? `<div class="tip">Усі підходи виконано. ${h}</div>` : hl ? `<div class="tip">Минулого разу все вийшло. ${hl}</div>` : ''}</section>`;
}

function cardioCard(d, pd, e, isToday, future) {
  const s = L.stageOf(pd), v = L.mainValue(pd, e), [lo, hi] = L.mainRange(pd);
  const running = timer?.kind === 'cardio' && timer.date === d;
  const info = { warm: ['Розминка', '5 хв ходьби'], cool: ['Заминка', '5 хв повільно'],
    main: ['Основна частина', s.n ? `${v} × (1 хв швидко + ${s.slow === 90 ? '90 с' : '2 хв'} повільно)` : `${v} хв`] };
  const left = L.STAGES.filter(k => !e?.stages[k]);
  return `<section class="card"><h3>На доріжці</h3><p>${s.text}</p><p class="dim">${s.aim}</p>
    ${L.STAGES.map(k => `<div class="stage"><div><b>${info[k][0]}</b><br><span class="dim">${info[k][1]}</span></div>
      <button class="chk" style="grid-column:2" data-act="stage" data-k="${k}" data-f="s-${k}" aria-pressed="${!!e?.stages[k]}" ${future ? 'disabled' : ''} aria-label="${info[k][0]}: виконано">${ICON.check}</button></div>`).join('')}
    ${hi > lo && !future ? `<p class="small dim" style="margin-top:16px">${s.n ? 'Інтервалів' : 'Хвилин основної частини'}: від ${lo} до ${hi}</p>
      <div class="step" style="margin-bottom:0"><button data-act="main" data-n="-1" data-f="main-" aria-label="Менше" ${running || e?.stages.main || v <= lo ? 'disabled' : ''}>−</button>
      <div style="display:grid;place-items:center;font-size:28px;font-weight:700">${v}</div>
      <button data-act="main" data-n="1" data-f="main+" aria-label="Більше" ${running || e?.stages.main || v >= hi ? 'disabled' : ''}>+</button></div>` : ''}
    ${future ? '' : speedField(d, pd, e)}
    ${isToday && left.length && !running ? `<button class="main wide" data-act="cardio">${left.length < 3 ? 'Продовжити' : 'Почати'}</button>` : ''}</section>`;
}

const SPEED_NAME = { easy: 'Швидкість основної частини, км/год', intervals: 'Швидкість швидких інтервалів, км/год' };
function speedField(d, pd, e) {
  const id = L.dayAt(pd).id, last = L.lastSpeed(state, id, d);
  return `<label for="speed" style="margin-top:16px"><span>${SPEED_NAME[id]} (за бажанням)</span></label>
    <div class="step" style="margin-bottom:0"><button data-act="speed" data-n="-1" data-f="speed-" aria-label="Повільніше">−</button>
    <input id="speed" data-in="speed" data-f="speed" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="${last ? L.num(last[1]) : ''}" value="${e?.speed ? L.num(e.speed) : ''}">
    <button data-act="speed" data-n="1" data-f="speed+" aria-label="Швидше">+</button></div>
    ${last ? `<p class="small dim" style="margin-top:8px">Минулого разу, ${L.ua(last[0]).slice(0, 5)}: ${L.num(last[1])} км/год</p>` : ''}`;
}

const STATUS = { done: 'Виконано', partial: 'Частково', missed: 'Пропущено', rest: 'Відпочинок', plan: '', today: 'Сьогодні' };
const status = k => STATUS[k] ? STATUS_ICON[k] + STATUS[k] : '';
function viewWeek() {
  const all = L.timeline(state, today, 35).rows;
  if (!all.length || state.start > today) return head('', 'Тиждень') + `<p>Програма почнеться ${L.ua(state.start)}.</p>`;
  const cur = all.find(r => r.d === today).seg, seg = ui.seg ?? cur, rows = all.filter(r => r.seg === seg);
  const btn = r => {
    const past = r.d <= today, p = L.progressOf(state.log[r.d], r.pd);
    return `<button class="day ${r.d === today ? 'now' : ''}" data-act="open" data-d="${r.d}"><span>${shortDate(r.d).replace(' ', '<br>')}</span>
      <span class="ico">${DAY_ICON[L.dayAt(r.pd).id]}</span><span><b>${L.dayAt(r.pd).name}</b><span class="small dim">${r.status === 'missed' ? 'Перенесено на наступний день' : r.status === 'partial' || r.status === 'done' ? `${p.done} з ${p.total}` : L.dayAt(r.pd).load}</span></span>
      <span class="st ${r.status}">${r.status === 'rest' && !past ? '' : status(r.status)}</span></button>`;
  };
  let html = '', run = [];
  const flush = () => {
    if (run.length > 3) html += `<details><summary>${shortDate(run[0].d)} – ${shortDate(run.at(-1).d)}: пропущено днів — ${run.length}</summary>${run.map(btn).join('')}</details>`;
    else html += run.map(btn).join('');
    run = [];
  };
  for (const r of rows) { if (r.status === 'missed') run.push(r); else { flush(); html += btn(r); } }
  flush();
  return head(`${L.ua(rows[0].d)} – ${L.ua(rows.at(-1).d)}`, `Тиждень ${L.weekOf(rows[0].pd)}`) +
    `<div class="row"><button data-act="seg" data-n="${seg - 1}" data-f="seg-" ${seg <= 0 ? 'disabled' : ''}>Попередній</button><button data-act="seg" data-n="${seg + 1}" data-f="seg+" ${seg >= cur + 4 ? 'disabled' : ''}>Наступний</button></div>${html}
    ${seg >= cur ? '<p class="small dim">Дати попереду вказано за умови, що пропусків не буде.</p>' : ''}`;
}

function viewProgress() {
  const body = Object.entries(state.body).sort();
  const lastBody = body.at(-1);
  const logs = Object.keys(state.log).filter(d => L.hasMarks(state.log[d])).sort();
  const monday = d => L.addDays(d, -((L.weekday(d) + 6) % 7));
  const weeks = Array.from({ length: 8 }, (_, i) => L.addDays(monday(today), -7 * i)).reverse();
  const count = w => logs.filter(d => monday(d) === w).length;
  const exs = usedExercises(logs);
  if (!exs.some(x => x.id === ui.ex)) ui.ex = exs[0]?.id || null;
  let out = head('', 'Прогрес') + `<h2>Вага тіла</h2><div class="card">
    ${!lastBody || L.diffDays(lastBody[0], today) >= 7 ? '<p>Час зважитися: достатньо одного разу на тиждень.</p>' : `<p class="dim">Останнє зважування: ${L.ua(lastBody[0])}</p>`}
    <div class="row" style="align-items:end"><label><span>Вага сьогодні, кг</span><input data-f="kg" id="kg" inputmode="decimal" autocomplete="off" placeholder="${lastBody ? L.num(lastBody[1]) : 'наприклад, 80,5'}"></label><button class="main" style="margin-bottom:12px" data-act="body">Записати</button></div>
    ${body.length ? '<svg class="chart" id="c-body" role="img" aria-label="Графік ваги тіла"></svg>' : ''}
    <label><span>Цільова вага, кг (необов'язково)</span><input data-in="goal" data-f="goal" inputmode="decimal" autocomplete="off" value="${state.settings.goal == null ? '' : L.num(state.settings.goal)}"></label>
    ${body.length ? `<details><summary>Усі записи: ${body.length}</summary><ul class="list">${body.slice().reverse().map(([d, k]) => `<li><span>${L.ua(d)}: ${L.num(k)} кг</span><button data-act="body-del" data-d="${d}">Видалити</button></li>`).join('')}</ul></details>` : ''}</div>`;
  if (!logs.length) return out + '<h2>Тренування</h2><p class="dim">Історія з\'явиться після першої відмітки.</p>';
  const top = Math.max(...weeks.map(count), 1);
  out += `<h2>Тренувань за тиждень</h2><div class="card weeks">${weeks.map(w => `<div><span class="dim">${w.slice(8)}.${w.slice(5, 7)}–${L.addDays(w, 6).slice(8)}.${L.addDays(w, 6).slice(5, 7)}</span><i style="width:${count(w) / top * 100}%"></i><b>${count(w)}</b></div>`).join('')}</div>`;
  if (exs.length) {
    const ex = exs.find(x => x.id === ui.ex), pts = exercisePoints(ex);
    out += `<h2>${ex.weight ? 'Робоча вага' : ex.time ? 'Час' : 'Повторення'} по вправі</h2><div class="card"><select data-in="ex" data-f="ex" aria-label="Вправа">${exs.map(x => `<option value="${x.id}" ${x.id === ui.ex ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <p class="small dim" style="margin-top:12px">${ex.weight ? 'Найбільша вага за тренування, кг на гантель' : ex.time ? 'Найдовший підхід, с' : 'Найбільше повторень за підхід'}</p>
      ${pts.length ? '<svg class="chart" id="c-ex" role="img" aria-label="Графік по вправі"></svg>' : '<p>Для цієї вправи ще не вказано повторення.</p>'}
      <details><summary>Усі підходи</summary><ul class="list">${logs.filter(d => state.log[d].sets[ex.id]?.some(s => s?.ok)).reverse().map(d => `<li><span>${L.ua(d)}</span><span>${L.describeSets(ex, state.log[d].sets[ex.id].filter(s => s?.ok))}</span></li>`).join('')}</ul></details></div>`;
  }
  const speeds = Object.keys(SPEED_NAME).map(id => [id, L.speedPoints(state, id)]).filter(([, a]) => a.length);
  if (speeds.length) out += '<h2>Швидкість на доріжці</h2>' + speeds.map(([id, a]) => `<div class="card"><p class="dim">${SPEED_NAME[id]}</p><svg class="chart" id="c-${id}" role="img" aria-label="Графік швидкості"></svg>
    <details><summary>Усі записи: ${a.length}</summary><ul class="list">${a.slice().reverse().map(([d, v]) => `<li><span>${L.ua(d)}</span><span>${L.num(v)} км/год</span></li>`).join('')}</ul></details></div>`).join('');
  out += `<h2>Історія</h2>${logs.slice().reverse().map(d => {
    const e = state.log[d], p = L.progressOf(e, e.pd), st = p.done >= p.total ? 'done' : 'partial';
    return `<button class="day" data-act="open" data-d="${d}"><span>${shortDate(d).replace(' ', '<br>')}</span><span class="ico">${DAY_ICON[L.dayAt(e.pd).id]}</span><span><b>${L.dayAt(e.pd).name}</b><span class="small dim">${e.note.trim() ? esc(e.note.trim().slice(0, 80)) : `${p.done} з ${p.total}`}</span></span><span class="st ${st}">${status(st)}</span></button>`;
  }).join('')}`;
  return out;
}
function usedExercises(logs) {
  const map = new Map();
  for (const d of logs) for (const ex of L.dayAt(state.log[d].pd).exercises || []) if (state.log[d].sets[ex.id]?.some(s => s?.ok)) map.set(ex.id, ex);
  return [...map.values()];
}
const exercisePoints = ex => Object.keys(state.log).sort().map(d => {
  const v = (state.log[d].sets[ex.id] || []).filter(s => s?.ok).map(s => ex.weight ? s.w : s.r).filter(x => x != null);
  return v.length ? [d, Math.max(...v)] : null;
}).filter(Boolean);

function viewSettings() {
  const s = state.settings, locked = L.hasRecords(state), copy = store.get(KEY_COPY);
  return head('', 'Налаштування') + `<h2>Гантелі</h2><div class="card">
    <label><span>Крок зміни ваги однієї гантелі</span><select data-in="step" data-f="step">${[...new Set([0.5, 1, 1.5, 2, 2.5, 5, s.step])].sort((a, b) => a - b).map(x => `<option value="${x}" ${x === s.step ? 'selected' : ''}>${L.num(x)} кг</option>`).join('')}</select></label>
    <label><span>Найбільша вага на одну гантель, кг</span><input data-in="max" data-f="max" inputmode="decimal" value="${L.num(s.max)}"></label></div>
    <h2>Початок програми</h2><div class="card"><label><span>День 1, силове A</span><input type="date" data-in="start" data-f="start" value="${state.start}" ${locked ? 'disabled' : ''}></label>
    ${locked ? '<p class="small dim">Дату вже не можна змінити, бо є записи тренувань.</p>' : ''}</div>
    <h2>Звук таймера</h2><div class="card"><p>Два звуки: можна починати. Три звуки: час вийшов.</p><div class="row"><button data-act="sound" data-k="next">Два звуки</button><button data-act="sound" data-k="end">Три звуки</button></div><p class="small dim">Не чути? Вимкніть беззвучний режим і додайте гучність.</p></div>
    <h2>Ваші дані</h2><div class="card"><p>Записи є лише в цьому телефоні. Якщо видалити іконку додатка, вони можуть зникнути, тому робіть копію.</p>
    <p class="dim">Остання копія: ${copy && L.isDate(copy) ? L.ua(copy) : 'ще не було'}</p>
    <button class="main wide" data-act="backup">Зберегти копію</button>
    <button class="wide" data-act="restore">Відновити з копії</button><input type="file" id="file" accept=".json,application/json" hidden>
    ${store.get(KEY_PREV) ? '<button class="wide" data-act="unrestore">Скасувати останнє відновлення</button>' : ''}
    <button class="wide" data-act="csv">Експорт для Excel (CSV)</button></div>
    <p class="small dim">Версія ${VERSION}</p>
    <p class="small dim">Фігура в анімаціях: змінена модель Z-Anatomy та BodyParts3D, ліцензія <a href="https://creativecommons.org/licenses/by-sa/4.0/" style="display:inline-block;padding:13px 0" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>`;
}

/* ---------- Графіки ---------- */
function drawCharts() {
  if (ui.tab !== 'progress') return;
  if ($('c-body')) chart($('c-body'), Object.entries(state.body).sort(), 'кг', state.settings.goal);
  for (const id of Object.keys(SPEED_NAME)) if ($('c-' + id)) chart($('c-' + id), L.speedPoints(state, id), 'км/год', null);
  if ($('c-ex')) {
    const ex = usedExercises(Object.keys(state.log)).find(x => x.id === ui.ex);
    chart($('c-ex'), exercisePoints(ex), ex.weight ? 'кг' : ex.time ? 'с' : 'повт.', null);
  }
}
function chart(svg, pts, unit, goal) {
  const W = svg.clientWidth || 320, H = 210, l = 42, r = 16, t = 30, b = 28;
  const vals = pts.map(p => p[1]).concat(goal ?? []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const gap = Math.max((hi - lo) * 0.15, 1); lo -= gap; hi += gap;
  const t0 = Date.parse(pts[0][0]), t1 = Date.parse(pts.at(-1)[0]);
  const x = d => t1 === t0 ? (l + W - r) / 2 : l + (Date.parse(d) - t0) / (t1 - t0) * (W - l - r);
  const y = v => t + (hi - v) / (hi - lo) * (H - t - b);
  const raw = (hi - lo) / 3, stepY = [0.5, 1, 2, 5, 10, 20, 50, 100].find(s => s >= raw) || 200;
  let g = '';
  for (let v = Math.ceil(lo / stepY) * stepY; v <= hi; v += stepY) g += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="#363940"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${L.num(v)}</text>`;
  if (goal != null) g += `<line x1="${l}" x2="${W - r}" y1="${y(goal)}" y2="${y(goal)}" stroke="#b0b2b8" stroke-width="2" stroke-dasharray="6 5" data-goal="${goal}"/><text x="${W - r}" y="${y(goal) - 6}" text-anchor="end">ціль ${L.num(goal)}</text>`;
  g += `<polyline points="${pts.map(p => x(p[0]) + ',' + y(p[1])).join(' ')}" fill="none" stroke="#e85a3a" stroke-width="2"/>`;
  g += pts.map(p => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4.5" fill="#e85a3a" stroke="#212327" stroke-width="2" data-v="${p[1]}"/>`).join('');
  g += `<text x="${l}" y="${H - 6}">${L.ua(pts[0][0]).slice(0, 5)}</text>${t1 > t0 ? `<text x="${W - r}" y="${H - 6}" text-anchor="end">${L.ua(pts.at(-1)[0]).slice(0, 5)}</text>` : ''}`;
  g += '<g class="pick"></g>';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g;
  // Значення точки показується вгорі: спочатку останнє, після дотику — найближче.
  const pick = p => {
    svg.querySelector('.pick').innerHTML = `<line x1="${x(p[0])}" x2="${x(p[0])}" y1="${t}" y2="${H - b}" stroke="#747984"/><circle cx="${x(p[0])}" cy="${y(p[1])}" r="6" fill="#e85a3a" stroke="#f3f1ec" stroke-width="2"/><text x="${l}" y="16" style="fill:#f3f1ec;font-size:15px;font-weight:600">${L.ua(p[0])}: ${L.num(p[1])} ${unit}</text>`;
  };
  pick(pts.at(-1));
  svg.onpointermove = svg.onpointerdown = ev => {
    const px = ev.clientX - svg.getBoundingClientRect().left;
    pick(pts.reduce((a, p) => Math.abs(x(p[0]) - px) < Math.abs(x(a[0]) - px) ? p : a));
  };
}

/* ---------- Таймер, звук, екран ---------- */
let timer = null, audio = null, lock = null, tickId = null;
try {
  const t = JSON.parse(store.get(KEY_TIMER));
  if (t && Array.isArray(t.phases) && t.phases.length && typeof t.startAt === 'number' && t.date === today) timer = t;
} catch { /* старий таймер не читається — просто не показуємо */ }
const keepTimer = () => timer ? store.set(KEY_TIMER, JSON.stringify(timer)) : store.del(KEY_TIMER);

function unlockAudio() { // iPhone дозволяє звук лише після дотику
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* без звуку працює зміна кольору */ }
}
// Сигнали різні: «можна починати» — два звуки, «час вийшов» — три, останній вищий.
const SIGNAL = { next: [1175, 1175], fast: [1175, 1568], end: [1175, 1175, 1568] };
function beep(freqs) {
  if (!audio) return;
  if (audio.state !== 'running') audio.resume().catch(() => {});
  freqs.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + 0.05 + i * 0.36;
    o.type = 'square'; // гучніший і помітніший на динаміку телефона
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.5, at + 0.015);
    g.gain.setValueAtTime(0.5, at + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    o.connect(g).connect(audio.destination);
    o.start(at); o.stop(at + 0.31);
  });
}
// Поки йде таймер, тримаємо звук телефона «розбудженим» нечутним сигналом, щоб перший звук не губився.
let hum = null;
function keepSound() {
  const need = audio && timer && timer.pausedAt == null;
  if (need && !hum) {
    const g = audio.createGain();
    hum = audio.createConstantSource();
    g.gain.value = 0.0001;
    hum.connect(g).connect(audio.destination);
    hum.start();
  } else if (!need && hum) { hum.stop(); hum = null; }
}
async function keepAwake() {
  keepSound();
  const need = timer && timer.pausedAt == null && document.visibilityState === 'visible';
  try {
    if (need && !lock) {
      const l = await navigator.wakeLock?.request('screen');
      if (l) { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }
      if (!timer || timer.pausedAt != null) { lock?.release(); lock = null; }
    } else if (!need && lock) { lock.release(); lock = null; }
  } catch { lock = null; }
}
function startTimer(t) {
  timer = { ...t, startAt: Date.now(), pausedAt: null, seen: 0, skipped: [], date: today };
  keepTimer(); keepAwake(); tick();
}
function stopTimer() { timer = null; keepTimer(); keepAwake(); tick(); }
const exById = (pd, id) => L.dayAt(pd).exercises?.find(x => x.id === id);

function tick() {
  clearTimeout(tickId);
  const box = $('timer');
  document.body.classList.toggle('timing', !!timer);
  if (!timer) { box.hidden = true; box.innerHTML = ''; return; }
  const now = Date.now(), pos = L.timerAt(timer, now);
  if (pos.i > timer.seen) {
    // Після блокування екрана пропущені сигнали не програємо: лише якщо етап щойно закінчився.
    const cur = timer.phases[pos.i];
    const fresh = cur ? cur.sec - pos.left < 2 : pos.over < 2;
    const from = timer.seen;
    timer.seen = pos.i;
    keepTimer();
    if (fresh) beep(!cur ? SIGNAL.end : cur.cls === 'fast' ? SIGNAL.fast : SIGNAL.next);
    if (timer.kind === 'cardio') finishStages(from, pos.i);
    if (!cur) { endTimer(); return; }
  }
  const p = timer.phases[pos.i], next = timer.phases[pos.i + 1];
  if (box.hidden || box.dataset.i !== `${timer.startAt}-${pos.i}-${timer.pausedAt}`) {
    box.dataset.i = `${timer.startAt}-${pos.i}-${timer.pausedAt}`;
    box.className = p.cls;
    box.innerHTML = `<b>${esc(p.name)}</b><div class="head"><span class="big"></span><span class="next">${next ? 'Далі: ' + esc(next.name) : ''}</span></div>
      <div class="row"><button data-act="t-pause">${timer.pausedAt == null ? 'Пауза' : 'Далі'}</button>${timer.kind === 'cardio' ? '<button data-act="t-skip">Пропустити</button>' : ''}<button data-act="t-stop">Зупинити</button></div>`;
    box.hidden = false;
  }
  box.querySelector('.big').textContent = L.mmss(pos.left);
  if (timer.pausedAt == null) tickId = setTimeout(tick, 200);
}
function finishStages(from, to) {
  const row = planFor(timer.date);
  if (!row) return;
  let changed = false;
  for (let i = from; i < to; i++) {
    const s = timer.phases[i].stage;
    if (timer.phases[i + 1]?.stage !== s && !timer.skipped.includes(s)) { entry(timer.date, row.pd).stages[s] = true; changed = true; }
  }
  if (changed) { save(); render(); }
}
function endTimer() {
  const t = timer;
  stopTimer();
  if (t.kind === 'hold') {
    const row = planFor(t.date), ex = row && exById(row.pd, t.ex);
    if (ex && !state.log[t.date]?.sets[ex.id]?.[t.i]?.ok) mark(t.date, row.pd, ex, t.i, true);
    toast('Підхід зараховано');
  } else toast(t.end || 'Час вийшов');
  render();
}
function startRest(ex) {
  const [a, b] = ex.rest;
  const phases = [{ name: 'Відпочинок', sec: a, cls: 'slow' }];
  if (b) phases.push({ name: 'Можна починати', sec: b - a, cls: 'ready' });
  startTimer({ kind: 'rest', phases, end: 'Відпочинок закінчено: наступний підхід' });
}
const FREE = {
  warm: { phases: [{ name: 'Розминка: ходьба', sec: 300, cls: 'slow' }], end: 'Розминку закінчено' },
  cool: { phases: [{ name: 'Заминка', sec: 180, cls: 'slow' }, { name: 'Заминка: можна закінчувати', sec: 120, cls: 'ready' }], end: 'Заминку закінчено' },
  walk: { phases: [{ name: 'Легка ходьба', sec: 1200, cls: 'slow' }], end: 'Ходьбу закінчено, далі розтяжка' },
};

/* ---------- Дії ---------- */
function mark(d, pd, ex, i, on) {
  const v = { ...L.setValue(state, ex, d, i) };
  const e = entry(d, pd), arr = e.sets[ex.id] ??= [];
  while (arr.length < i) arr.push(null);
  arr[i] = { w: v.w, r: v.r, ok: on };
  if (!L.hasMarks(e)) e.finished = false;
  save();
  if (d !== today) return;
  if (!on) { if (timer?.kind === 'rest') stopTimer(); return; }
  const p = L.progressOf(e, pd);
  if (p.done < p.total && timer?.kind !== 'cardio') startRest(ex);
  else if (p.done >= p.total && timer?.kind === 'rest') stopTimer();
}
function openSheet(html) { $('sheet').innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; $('sheet').hidden = false; $('sheet').querySelector('button,input')?.focus(); }
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; }
function ask(title, text, yes, fn) {
  openSheet(`<h2 style="margin-top:0">${title}</h2><p>${text}</p><button class="main wide" data-act="yes">${yes}</button><button class="wide" data-act="close">Скасувати</button>`);
  ask.fn = fn;
}
const parseNum = s => { const n = Number(String(s).trim().replace(',', '.')); return String(s).trim() && isFinite(n) ? Math.round(n * 100) / 100 : null; };
const current = () => { const d = ui.date || today; return { d, pd: planFor(d)?.pd }; };
let editing = null;

const ACT = {
  tab(b) { ui.tab = b.dataset.k; ui.date = null; ui.seg = null; render(); scrollTo(0, 0); },
  open(b) { ui.tab = 'today'; ui.date = b.dataset.d === today ? null : b.dataset.d; render(); scrollTo(0, 0); },
  seg(b) { ui.seg = Number(b.dataset.n); render(); },
  'start-today'() { state.start = today; state.anchors = {}; save(); render(); },
  resume(b) { state.anchors[today] = Number(b.dataset.pd); save(); render(); },
  'resume-undo'() { delete state.anchors[current().d]; save(); render(); },
  pick() {
    const { pd } = current(), first = (L.weekOf(pd) - 1) * 7 + 1;
    openSheet(`<h2 style="margin-top:0">Яке тренування в цей день?</h2><p class="dim">Далі програма піде по порядку від обраного.</p>
      ${Array.from({ length: 7 }, (_, i) => first + i).map(p => `<button class="wide ${p === pd ? 'main' : ''}" data-act="pick-set" data-pd="${p}">${L.dayAt(p).name}${p === pd ? ' (зараз)' : ''}</button>`).join('')}
      <button class="wide" style="background:none" data-act="close">Скасувати</button>`);
  },
  'pick-set'(b) {
    const { d, pd } = current(), to = Number(b.dataset.pd), e = state.log[d];
    closeSheet();
    if (to === pd) return;
    const go = () => {
      if (e) { e.sets = {}; e.stages = {}; e.finished = false; delete e.main; delete e.speed; e.pd = to; }
      state.anchors[d] = to;
      if (timer && d === today) stopTimer();
      save(); render(); scrollTo(0, 0);
    };
    if (L.hasMarks(e)) ask('Стерти відмітки цього дня?', `${L.ua(d)} уже є відмітки в тренуванні «${L.dayAt(pd).name}»: ${L.progressOf(e, pd).done}${e.speed ? ' і швидкість' : ''}. Щоб перейти на «${L.dayAt(to).name}», їх буде стерто. Нотатка й інші дні залишаться.`, 'Стерти й перейти', go);
    else go();
  },
  mark(b) {
    const { d, pd } = current(), ex = exById(pd, b.dataset.ex), i = Number(b.dataset.i);
    if (d > today) return;
    if (timer?.kind === 'hold' && timer.ex === ex.id && timer.i === i) stopTimer();
    mark(d, pd, ex, i, !L.setValue(state, ex, d, i).ok);
    render();
  },
  stage(b) {
    const { d, pd } = current(), e = entry(d, pd), k = b.dataset.k;
    if (timer?.kind === 'cardio' && timer.date === d) { toast('Спершу зупиніть таймер'); return; }
    e.stages[k] = !e.stages[k];
    if (!L.hasMarks(e)) e.finished = false;
    save(); render();
  },
  main(b) {
    const { d, pd } = current(), e = entry(d, pd), [lo, hi] = L.mainRange(pd);
    e.main = Math.min(hi, Math.max(lo, L.mainValue(pd, e) + Number(b.dataset.n)));
    save(); render();
  },
  speed(b) { // перше натискання підставляє минулу швидкість
    const { d, pd } = current(), old = state.log[d]?.speed, [lo, hi] = L.SPEED;
    entry(d, pd).speed = old ? Math.min(hi, Math.max(lo, Math.round((old + Number(b.dataset.n) * 0.1) * 100) / 100)) : L.lastSpeed(state, L.dayAt(pd).id, d)?.[1] ?? 6;
    save(); render();
  },
  cardio() { const { d, pd } = current(); startTimer({ kind: 'cardio', phases: L.cardioPhases(pd, state.log[d]), end: 'Кардіо закінчено' }); render(); },
  free(b) { startTimer({ kind: 'free', ...FREE[b.dataset.t] }); },
  hold(b) {
    const { d, pd } = current(), ex = exById(pd, b.dataset.ex), i = Number(b.dataset.i), sec = L.setValue(state, ex, d, i).r;
    const phases = ex.sides
      ? [{ name: 'Приготуйтесь: лівий бік', sec: 5, cls: 'prep' }, { name: 'Лівий бік', sec, cls: 'fast' }, { name: 'Змініть бік', sec: 5, cls: 'prep' }, { name: 'Правий бік', sec, cls: 'fast' }]
      : [{ name: 'Приготуйтесь', sec: 5, cls: 'prep' }, { name: ex.name, sec, cls: 'fast' }];
    startTimer({ kind: 'hold', ex: ex.id, i, phases });
  },
  finish() {
    const { d, pd } = current(), e = entry(d, pd);
    if (!L.hasMarks(e)) { toast('Спершу відмітьте хоча б один підхід або етап'); return; }
    e.finished = !e.finished;
    save();
    if (e.finished && timer && d === today) stopTimer();
    render();
  },
  edit(b) {
    const { d, pd } = current(), ex = exById(pd, b.dataset.ex), i = Number(b.dataset.i), s = L.setValue(state, ex, d, i);
    editing = { d, pd, ex, i };
    const field = (k, name, v) => `<label for="e-${k}"><span>${name}</span></label><div class="step"><button data-act="nudge" data-k="${k}" data-n="-1" aria-label="Менше">−</button><input id="e-${k}" inputmode="${k === 'w' ? 'decimal' : 'numeric'}" autocomplete="off" value="${v == null ? '' : L.num(v)}"><button data-act="nudge" data-k="${k}" data-n="1" aria-label="Більше">+</button></div>`;
    openSheet(`<h3>${esc(ex.name)}</h3><p class="dim">Підхід ${i + 1}</p>${ex.weight ? field('w', 'Вага однієї гантелі, кг', s.w) : ''}
      ${field('r', (ex.time ? 'Час, с' : 'Повторення') + (ex.sides ? ' на кожну сторону' : ''), s.r)}<button class="main wide" data-act="edit-save">Готово</button><button class="wide" data-act="close">Скасувати</button>`);
  },
  nudge(b) {
    const inp = $('e-' + b.dataset.k), n = Number(b.dataset.n), v = parseNum(inp.value);
    const { ex } = editing, max = Math.max(state.settings.max, MIN_WEIGHT);
    inp.value = b.dataset.k === 'w' ? L.num(Math.min(max, Math.max(MIN_WEIGHT, (v ?? MIN_WEIGHT) + n * state.settings.step)))
      : String(Math.min(3600, Math.max(ex.time ? 5 : 0, Math.round(v ?? 0) + n * (ex.time ? 5 : 1))));
  },
  'edit-save'() {
    const { d, pd, ex, i } = editing, old = L.setValue(state, ex, d, i), max = Math.max(state.settings.max, MIN_WEIGHT);
    const w = ex.weight ? parseNum($('e-w').value) : null, r = parseNum($('e-r').value);
    if (ex.weight && (w == null || w < MIN_WEIGHT || w > max)) { toast(`Вага має бути від ${MIN_WEIGHT} до ${L.num(max)} кг. Максимум змінюється в налаштуваннях`); return; }
    if (r == null || !Number.isInteger(r) || r < (ex.time ? 1 : 0) || r > 3600) { toast('Вкажіть ціле число'); return; }
    const arr = entry(d, pd).sets[ex.id] ??= [];
    while (arr.length < i) arr.push(null);
    arr[i] = { w, r, ok: !!old.ok };
    save(); closeSheet(); render();
  },
  body() {
    const kg = parseNum($('kg').value);
    if (kg == null || kg < 20 || kg > 400) { toast('Вкажіть вагу в кілограмах, наприклад 80,5'); return; }
    state.body[today] = kg; save(); render(); toast('Записано');
  },
  'body-del'(b) { const d = b.dataset.d; ask('Видалити запис?', `${L.ua(d)}: ${L.num(state.body[d])} кг`, 'Видалити', () => { delete state.body[d]; save(); render(); }); },
  async backup() {
    if (await giveFile(`trenuvannya-kopiya-${today}.json`, 'application/json', L.makeBackup(state, Date.now()))) { store.set(KEY_COPY, today); render(); }
  },
  csv() { giveFile(`trenuvannya-${today}.csv`, 'text/csv', L.makeCsv(state)); },
  scheme(b) {
    const id = b.dataset.ex, ex = exById(current().pd, id);
    openSheet(`<div class="top2"><h3>${esc(ex.name)}</h3><button class="icon" data-act="close" aria-label="Закрити">${ICON.close}</button></div>
      ${VIEWS.map(([v, name], i) => { const [w, h] = SCHEMES.get(id)[i]; return `<figure class="paused${w > h ? ' wide' : ''}"><video data-act="play" data-src="schemes/${id}-${v}.mp4" poster="schemes/${id}-${v}.webp" width="${w}" height="${h}" autoplay muted loop playsinline disablepictureinpicture aria-label="${esc(ex.name)}, ${name.toLowerCase()}: анімація руху"></video></figure>`; }).join('')}
      <button class="main wide" data-act="close">Закрити</button>`);
    $('sheet').firstChild.scrollTop = 0;
    videoUrls.splice(0).forEach(u => URL.revokeObjectURL(u));
    // Відео беремо цілим файлом: так воно працює на iPhone і без інтернету.
    for (const v of $('sheet').querySelectorAll('video')) {
      v.muted = true;
      v.onplay = v.onpause = () => v.parentNode.classList.toggle('paused', v.paused);
      fetch(v.dataset.src).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(d => {
        if (!v.isConnected) return;
        const url = URL.createObjectURL(new Blob([d], { type: 'video/mp4' }));
        videoUrls.push(url); v.src = url; v.play().catch(() => {}); // якщо телефон не дав запустити, спрацює дотик
      }).catch(() => {});
    }
  },
  play(v) { if (v.paused) v.play().catch(() => {}); else v.pause(); },
  sound(b) { beep(SIGNAL[b.dataset.k]); },
  restore() { $('file').value = ''; $('file').click(); },
  unrestore() {
    ask('Скасувати відновлення?', 'Повернуться записи, які були до нього. Усе, що ви додали після відновлення, зникне.', 'Повернути попередні', () => {
      try { state = L.validate(JSON.parse(store.get(KEY_PREV))); } catch { toast('Попередні записи не читаються'); return; }
      save(); store.del(KEY_PREV); stopTimer(); render(); toast('Попередні записи повернуто');
    });
  },
  't-pause'() {
    if (timer.pausedAt == null) timer.pausedAt = Date.now();
    else { timer.startAt += Date.now() - timer.pausedAt; timer.pausedAt = null; }
    keepTimer(); keepAwake(); tick();
  },
  't-skip'() {
    const pos = L.timerAt(timer, Date.now()), s = timer.phases[pos.i]?.stage;
    if (!s) return;
    let sec = pos.left, j = pos.i + 1;
    while (timer.phases[j]?.stage === s) sec += timer.phases[j++].sec;
    timer.skipped.push(s);
    timer.startAt -= sec * 1000 + 1;
    tick();
  },
  't-stop'() { stopTimer(); render(); },
  yes() { const fn = ask.fn; closeSheet(); fn(); },
  close() { closeSheet(); },
};
document.addEventListener('click', ev => {
  unlockAudio();
  if (ev.target.id === 'sheet') { closeSheet(); return; }
  const b = ev.target.closest('[data-act]');
  if (!b || b.disabled) return;
  if (checkDay()) return; // настала нова доба — спершу показуємо новий день
  ACT[b.dataset.act](b);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
document.addEventListener('input', ev => {
  if (ev.target.dataset.in === 'speed') { // зберігаємо під час набору, щоб нічого не загубилося
    const { d, pd } = current(), v = parseNum(ev.target.value);
    if (!ev.target.value.trim()) { if (state.log[d]?.speed) { delete state.log[d].speed; save(); } } else if (L.isSpeed(v)) { entry(d, pd).speed = v; save(); }
    return;
  }
  if (ev.target.dataset.in !== 'note') return;
  const { d, pd } = current();
  entry(d, pd).note = ev.target.value;
  save();
});
document.addEventListener('change', ev => {
  const el = ev.target, s = state.settings;
  if (el.id === 'file') { readFile(el.files[0]); return; }
  switch (el.dataset.in) {
    case 'speed': { // без перемальовування: інакше загубився б дотик до сусідньої кнопки
      const v = parseNum(el.value), old = state.log[current().d]?.speed;
      if (el.value.trim() && !L.isSpeed(v)) toast(`Вкажіть швидкість від ${L.SPEED[0]} до ${L.SPEED[1]} км/год, наприклад 6,5`);
      el.value = old ? L.num(old) : '';
      return;
    }
    case 'ex': ui.ex = el.value; break;
    case 'step': s.step = Number(el.value); break;
    case 'max': {
      const n = parseNum(el.value);
      if (n == null || n < MIN_WEIGHT || n > 100) toast(`Вкажіть число від ${MIN_WEIGHT} до 100`); else s.max = n;
      break;
    }
    case 'goal': {
      const n = parseNum(el.value);
      if (!el.value.trim()) s.goal = null;
      else if (n == null || n < 20 || n > 400) toast('Вкажіть вагу в кілограмах, наприклад 75'); else s.goal = n;
      break;
    }
    case 'start':
      if (L.isDate(el.value) && !L.hasRecords(state) && Math.abs(L.diffDays(today, el.value)) <= 366) { state.start = el.value; state.anchors = {}; } else toast('Оберіть дату в межах року');
      break;
    default: return;
  }
  save(); render();
});

/* ---------- Файли ---------- */
async function giveFile(name, type, text) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) {
      if (e.name === 'AbortError') return false; // закрили вікно «Поділитися»
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
async function readFile(file) {
  if (!file) return;
  let next;
  try { next = L.readBackup(await file.text()); } catch (e) {
    ask('Копію не відновлено', `${esc(e.message[0].toUpperCase() + e.message.slice(1))}. Ваші поточні записи не змінено.`, 'Зрозуміло', () => {});
    return;
  }
  const n = s => Object.values(s.log).filter(L.hasMarks).length;
  ask('Замінити всі записи?', `У копії: тренувань ${n(next)}, зважувань ${Object.keys(next.body).length}.<br>Зараз у телефоні: тренувань ${n(state)}, зважувань ${Object.keys(state.body).length}.<br><b>Поточні записи буде замінено.</b>`, 'Замінити', () => {
    if (!store.set(KEY_PREV, JSON.stringify(state))) { toast('Не вистачає пам\'яті: записи не змінено'); return; }
    state = next; broken = false; save(); stopTimer(); render(); toast('Записи відновлено');
  });
}

/* ---------- Запуск ---------- */
function checkDay() {
  const d = L.dayOf(Date.now());
  if (d === today) return false;
  today = d; ui.date = null; ui.seg = null;
  closeSheet();
  if (timer) stopTimer();
  render();
  return true;
}
// Safari на iPhone: забороняємо масштаб двома пальцями.
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, ev => ev.preventDefault(), { passive: false });
setInterval(checkDay, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkDay(); keepAwake(); tick();
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  worker?.update().catch(() => {});
});
addEventListener('storage', ev => { if (ev.key === KEY) { state = load(); render(); } });
addEventListener('resize', drawCharts);
let worker = null;
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { worker = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Додаток оновлено. Нова версія з\'явиться після наступного відкриття'); });
}
navigator.storage?.persist?.().catch(() => {});
render(); tick(); keepAwake();
