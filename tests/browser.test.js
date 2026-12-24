// Повна перевірка додатка в Chromium на екрані 375×667. Запуск: npm test
import http from 'node:http';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', webmanifest: 'application/manifest+json' };
let swVersion = null, down = false;
const server = http.createServer(async (q, r) => {
  if (down) { q.socket.destroy(); return; }
  let f = new URL(q.url, 'http://x').pathname.replace(/^\/app\//, '') || 'index.html';
  try {
    let b = await readFile(path.join(ROOT, f));
    if (f === 'sw.js' && swVersion) b = String(b).replace(/VERSION = '[^']+'/, `VERSION = '${swVersion}'`);
    r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'text/plain' }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);
const URL0 = `http://localhost:${server.address().port}/app/`;
const browser = await chromium.launch();
const errors = [];
let passed = 0;
async function open(when = '2026-12-22T20:00:00', data, opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, timezoneId: 'Europe/Kyiv', locale: 'uk-UA', acceptDownloads: true, serviceWorkers: opt.sw ? 'allow' : 'block' });
  await ctx.addInitScript(() => {
    window.beeps = 0;
    const o = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () { window.beeps++; return o.call(this); };
  });
  if (data) await ctx.addInitScript(d => { if (!localStorage.getItem('trenuvannya-vdoma:data')) localStorage.setItem('trenuvannya-vdoma:data', d); }, JSON.stringify(data));
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => m.type() === 'error' && !down && errors.push(m.text()));
  if (!opt.sw) { await p.clock.install({ time: new Date(when + '+02:00') }); }
  await p.goto(URL0);
  await p.waitForSelector('h1');
  return p;
}
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('trenuvannya-vdoma:data')));
const h1 = p => p.textContent('h1');
const pass = n => { passed++; console.log('✓ ' + n); };
const shot = (p, n, full) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: !!full });
const layout = async (p, n) => {
  const bad = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('ширина ' + document.documentElement.scrollWidth);
    for (const b of document.querySelectorAll('button,a,select,input:not([type=file])')) {
      const r = b.getBoundingClientRect();
      if (r.width && (r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth + 0.5)) out.push(`${b.textContent.slice(0, 25)} ${r.width}×${r.height}`);
    }
    return out;
  });
  assert.deepEqual(bad, [], n);
};
const day = (pd, w, ok = true) => ({ pd, sets: { 'goblet-squat': [{ w, r: 12, ok }, { w, r: 12, ok }] }, stages: {}, note: '', finished: false });
const base = extra => ({ v: 1, start: '2026-12-22', settings: { step: 1, max: 12, goal: null }, log: {}, anchors: {}, body: {}, ...extra });

const parts = [];
parts.push(async () => { // Силове тренування
  const p = await open();
  assert.equal(await h1(p), 'Силове A');
  assert.equal(await p.locator('section.card').count(), 5);
  await layout(p, 'сьогодні'); await shot(p, '1-sohodni'); await shot(p, '1-sohodni-vse', true);
  const chk = p.locator('[data-f="m-goblet-squat-0"]');
  await chk.click(); assert.equal(await chk.getAttribute('aria-pressed'), 'true');
  assert.match(await p.textContent('#timer .big'), /01:00|00:59/);
  await chk.click(); assert.equal(await chk.getAttribute('aria-pressed'), 'false');
  assert.equal(await p.isVisible('#timer'), false);
  await chk.click(); assert.equal((await saved(p)).log['2026-12-22'].sets['goblet-squat'][0].ok, true);
  pass('А7: відмітка, скасування, повторна відмітка одним дотиком');

  await shot(p, '2-taimer');
  await p.evaluate(() => { window.beeps = 0; });
  assert.ok(await p.evaluate(() => document.querySelector('#timer .big').offsetHeight) < 80);
  await p.clock.runFor(50000); assert.equal(await p.evaluate(() => window.beeps), 0);
  await p.clock.runFor(10300);
  assert.equal(await p.getAttribute('#timer', 'class'), 'ready');
  assert.equal(await p.evaluate(() => window.beeps), 2);
  await p.clock.runFor(30000);
  assert.equal(await p.evaluate(() => window.beeps), 5);
  assert.equal(await p.isVisible('#timer'), false);
  pass('П4: сигнали на 60-й і 90-й секунді, зміна кольору');

  await p.click('[data-act=edit][data-ex="floor-press"][data-i="0"]');
  await p.click('[data-act=nudge][data-k=w][data-n="1"]'); await p.fill('#e-r', '9'); await layout(p, 'редактор'); await shot(p, '3-redaktor');
  await p.click('[data-act=edit-save]');
  assert.match(await p.textContent('[data-act=edit][data-ex="floor-press"][data-i="0"]'), /6 кг × 9/);
  await p.click('[data-act=edit][data-ex="floor-press"][data-i="0"]'); await p.fill('#e-w', '50'); await p.click('[data-act=edit-save]');
  assert.ok(await p.isVisible('#e-w')); await p.click('#sheet [data-act=close]');
  await p.fill('[data-in=note]', '<img src=x onerror=alert(1)> важко'); 
  await p.click('[data-f="m-floor-press-0"]');
  await p.clock.runFor(10000);
  await p.reload(); await p.waitForSelector('h1');
  assert.match(await p.textContent('#timer .big'), /00:(50|4\d)/);
  assert.equal(await p.inputValue('[data-in=note]'), '<img src=x onerror=alert(1)> важко');
  assert.equal(await p.getAttribute('[data-f="m-floor-press-0"]', 'aria-pressed'), 'true');
  assert.match(await p.textContent('[data-act=edit][data-ex="floor-press"][data-i="0"]'), /6 кг × 9/);
  pass('А8: після закриття все на місці, таймер теж');

  await p.click('[data-act=hold][data-ex=plank][data-i="0"]');
  await p.clock.runFor(35500);
  assert.equal(await p.getAttribute('[data-f="m-plank-0"]', 'aria-pressed'), 'true');
  for (const b of await p.locator('.chk[aria-pressed=false]').all()) void b;
  while (await p.locator('.chk[aria-pressed=false]').count()) await p.locator('.chk[aria-pressed=false]').first().click();
  await p.locator('[data-act=finish]').click();
  assert.match(await p.textContent('#view'), /Виконано 10 з 10/);
  assert.match(await p.textContent('section.card >> nth=0'), /Можна додати вагу або повторення/);
  assert.equal((await saved(p)).log['2026-12-22'].sets['goblet-squat'][0].w, 5);
  pass('В6, В9, А9: таймер планки, завершення, підказка без зміни ваги');
  await p.clock.setSystemTime(new Date('2026-12-23T01:00:00+02:00')); await p.clock.runFor(31000);
  assert.equal(await h1(p), 'Силове A');
  await p.clock.setSystemTime(new Date('2026-12-23T03:01:00+02:00')); await p.clock.runFor(31000);
  assert.equal(await h1(p), 'Легке кардіо');
  pass('П5: день змінюється о 03:00 і при відкритому додатку');
  await p.context().close();
});
parts.push(async () => { // Кардіо
  const p = await open('2026-12-23T20:00:00', base({ log: { '2026-12-22': day(1, 8) } }));
  assert.equal(await h1(p), 'Легке кардіо'); await layout(p, 'кардіо');
  await p.click('[data-f="main+"]'); await p.click('[data-act=cardio]'); await shot(p, '4-kardio');
  await p.clock.runFor(300500);
  assert.equal(await p.getAttribute('[data-f="s-warm"]', 'aria-pressed'), 'true');
  // «Блокування екрана»: час минає, а таймери сторінки стоять.
  await p.evaluate(() => { window.beeps = 0; });
  await p.clock.setSystemTime(new Date('2026-12-23T20:15:00+02:00')); await p.clock.runFor(250);
  assert.match(await p.textContent('#timer .big'), /^(06:0\d|05:5\d)$/);
  await p.click('[data-act=t-pause]'); await p.clock.runFor(60000); assert.match(await p.textContent('#timer .big'), /^(06:0\d|05:5\d)$/);
  await p.click('[data-act=t-pause]'); await p.click('[data-act=t-skip]'); await p.clock.runFor(300500);
  const st = (await saved(p)).log['2026-12-23'].stages;
  assert.deepEqual(st, { warm: true, cool: true });
  pass('А10, А11 (імітація): етапи, пауза, пропуск етапу, час після «блокування»');
  await p.context().close();
});
parts.push(async () => { // Інтервали
  const log = { '2026-12-22': day(1, 8), '2026-12-23': day(1, 8), '2026-12-24': day(3, 8) };
  log['2026-12-23'] = { pd: 2, sets: {}, stages: { warm: true, main: true, cool: true }, note: '', finished: true };
  log['2026-12-24'] = { pd: 3, sets: { 'hammer-curl': [{ w: 8, r: 12, ok: true }] }, stages: {}, note: '', finished: false };
  const p = await open('2026-12-26T20:00:00', base({ log }));
  assert.equal(await h1(p), 'Інтервали + кор'); await p.click('[data-act=cardio]');
  await p.clock.runFor(300500); assert.equal(await p.getAttribute('#timer', 'class'), 'fast'); await shot(p, '5-intervaly');
  await p.clock.runFor(60000); assert.equal(await p.getAttribute('#timer', 'class'), 'slow');
  await p.clock.runFor((14 * 60 + 5 * 60) * 1000 + 1000);
  assert.deepEqual((await saved(p)).log['2026-12-26'].stages, { warm: true, main: true, cool: true });
  assert.equal(await p.locator('[data-f^="m-"]').count(), 4);
  pass('В7: інтервали перемикаються самі, етапи зараховано, кор 2 + 2 підходи');
  await p.click('[data-k=week]'); await layout(p, 'тиждень'); await shot(p, '6-tyzhden', true);
  const t = await p.textContent('#view');
  for (const s of ['Виконано', 'Частково', 'Відпочинок']) assert.ok(t.includes(s), s);
  await p.click('[data-d="2026-12-27"]'); assert.equal(await p.locator('.chk:not([disabled])').count(), 0); assert.ok(!(await p.locator('[data-in=note]').count()));
  await p.click('[data-k=week]'); await p.click('[data-d="2026-12-24"]'); await p.locator('.chk[aria-pressed=false]').first().click();
  assert.equal(await p.isVisible('#timer'), false);
  assert.equal(Object.values((await saved(p)).log['2026-12-24'].sets).flat().filter(s => s?.ok).length, 2);
  pass('В11, В12, А20: позначки тижня, майбутнє лише переглядається, минуле виправляється');
  await p.click('[data-k=progress]'); await layout(p, 'прогрес');
  const t2 = await p.textContent('.weeks'); assert.match(t2, /21\.12–27\.124/);
  await p.context().close();
});
parts.push(async () => { // Пропуск і перерва
  const p = await open('2026-12-25T20:00:00', base({ log: { '2026-12-22': day(1, 8), '2026-12-23': { pd: 2, sets: {}, stages: { warm: true }, note: '', finished: false } } }));
  assert.equal(await h1(p), 'Силове B'); await p.click('[data-k=week]');
  assert.match(await p.textContent('[data-d="2026-12-24"]'), /Пропущено/); await shot(p, '7-propusk', true);
  pass('А4 на екрані: тренування перенесено');
  await p.context().close();
  const q = await open('2027-01-07T20:00:00', base({ log: { '2026-12-22': day(1, 8), '2026-12-30': { ...day(1, 8), pd: 8 } } }));
  await layout(q, 'перерва'); await shot(q, '8-pererva');
  await q.click('[data-act=resume].main'); assert.match(await q.textContent('.top'), /Тиждень 1/);
  await q.click('[data-act=resume-undo]'); await q.click('[data-act=resume]:not(.main)'); assert.match(await q.textContent('.top'), /Тиждень 2/);
  assert.equal(Object.keys((await saved(q)).log).length, 2);
  await q.click('[data-k=week]'); assert.ok(await q.locator('details').count());
  pass('А6 на екрані: вибір після перерви, історія ціла');
  await q.context().close();
});
parts.push(async () => { // Вага тіла, копія, CSV, налаштування
  const p = await open('2027-01-12T20:00:00', base({ start: '2027-01-12', body: { '2026-12-29': 82, '2027-01-05': 81.2 } }));
  await p.click('[data-k=progress]'); await p.fill('#kg', '80,5'); await p.click('[data-act=body]');
  await p.fill('[data-in=goal]', '78'); await p.locator('[data-in=goal]').blur();
  assert.deepEqual(await p.locator('#c-body [data-v]').evaluateAll(a => a.map(x => +x.dataset.v)), [82, 81.2, 80.5]);
  const ys = await p.locator('#c-body [data-v]').evaluateAll(a => a.map(x => +x.getAttribute('cy')));
  assert.ok(ys[0] < ys[1] && ys[1] < ys[2]); assert.equal(await p.locator('#c-body [data-goal="78"]').count(), 1);
  await layout(p, 'вага'); await p.clock.runFor(4000); await shot(p, '9-vaha');
  pass('А19: графік ваги тіла й ціль');
  await p.click('[data-k=settings]'); await layout(p, 'налаштування');
  const box = await p.locator('#view select, #view .card input:not([type=file])').evaluateAll(a => a.map(x => { const r = x.getBoundingClientRect(); return [r.left, r.width, r.height].join(); }));
  assert.equal(box.length, 3); assert.equal(new Set(box).size, 1, box.join(' | ')); await shot(p, '10-nalashtuvannya', true);
  await p.selectOption('[data-in=step]', '0.5'); await p.fill('[data-in=max]', '14,5'); await p.locator('[data-in=max]').blur();
  await p.fill('[data-in=start]', '2027-01-11'); await p.locator('[data-in=start]').blur();
  assert.equal((await saved(p)).start, '2027-01-11');
  await p.fill('[data-in=start]', '2027-01-12'); await p.locator('[data-in=start]').blur();
  await p.click('[data-k=today]'); await p.click('[data-act=edit][data-i="0"]'); await p.click('[data-act=nudge][data-k=w][data-n="1"]');
  assert.equal(await p.inputValue('#e-w'), '5,5'); await p.fill('#e-w', '14,5'); await p.click('[data-act=nudge][data-k=w][data-n="1"]');
  assert.equal(await p.inputValue('#e-w'), '14,5'); await p.click('[data-act=edit-save]');
  await p.locator('.chk').nth(0).click(); await p.locator('.chk').nth(1).click();
  assert.match(await p.textContent('section.card >> nth=0'), /Вага вже максимальна/);
  await p.click('[data-k=settings]'); assert.ok(await p.isDisabled('[data-in=start]'));
  pass('А23: крок, максимум, дата старту');

  const get = async sel => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); return d.path(); };
  const file = await get('[data-act=backup]'), was = await saved(p);
  assert.match(await readFile(await get('[data-act=csv]'), 'utf8'), /12\.01\.2027;Підхід;1;Силове A;.*14,5;12/);
  const copy = path.join(os.tmpdir(), 'trenuvannya-test.json'), broken = path.join(os.tmpdir(), 'trenuvannya-bad.json');
  await writeFile(copy, await readFile(file)); await writeFile(broken, '{"app":"trenuvannya-vdoma"');
  await p.click('[data-k=progress]'); await p.fill('#kg', '70'); await p.click('[data-act=body]'); await p.click('[data-k=settings]');
  const changed = await saved(p); assert.notDeepEqual(changed, was);
  await p.setInputFiles('#file', broken); await p.waitForSelector('#sheet >> text=не відновлено'); await p.click('[data-act=yes]');
  assert.deepEqual(await saved(p), changed);
  await p.setInputFiles('#file', copy); await p.waitForSelector('#sheet >> text=буде замінено'); await shot(p, '11-vidnovlennya');
  assert.deepEqual(await saved(p), changed);
  await p.click('[data-act=yes]'); assert.deepEqual(await saved(p), was);
  await p.click('[data-act=unrestore]'); await p.click('[data-act=yes]'); assert.deepEqual(await saved(p), changed);
  pass('А13, А14, А15: копія, поганий файл, попередження, відновлення, CSV');
  await p.context().close();
});
parts.push(async () => { // Пошкоджена пам'ять
  const p = await open('2026-12-22T20:00:00', 'не об\'єкт');
  assert.match(await p.textContent('#view'), /пошкоджено/);
  assert.ok(await p.evaluate(() => Object.keys(localStorage).some(k => k.includes(':broken-'))));
  pass('З3: пошкоджені дані не стираються мовчки');
  await p.context().close();
});
parts.push(async () => { // Масштаб: жест двома пальцями й подвійний дотик
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); await p.goto(URL0); await p.waitForSelector('h1');
  const cdp = await ctx.newCDPSession(p), scale = () => p.evaluate(() => visualViewport.scale);
  await cdp.send('Input.synthesizePinchGesture', { x: 180, y: 300, scaleFactor: 2 });
  assert.equal(await scale(), 1);
  await cdp.send('Input.synthesizeTapGesture', { x: 100, y: 120, tapCount: 2 }); await p.waitForTimeout(400);
  assert.equal(await scale(), 1);
  await cdp.send('Input.synthesizeScrollGesture', { x: 180, y: 400, yDistance: -300 });
  assert.ok(await p.evaluate(() => scrollY) > 100);
  pass('Масштаб не змінюється жестами, прокручування працює');
  await ctx.close();
});
parts.push(async () => { // Вибір іншого тренування
  const p = await open('2026-12-22T21:00:00', base({ log: { '2026-12-22': { ...day(1, 8), note: 'тест' } }, body: { '2026-12-22': 80 } }));
  await p.click('[data-act=pick]'); await layout(p, 'вибір'); await shot(p, '12-vybir');
  await p.click('[data-act=pick-set][data-pd="2"]'); await p.click('#sheet [data-act=close]');
  assert.equal(await h1(p), 'Силове A'); assert.equal((await saved(p)).log['2026-12-22'].sets['goblet-squat'].length, 2);
  await p.click('[data-act=pick]'); await p.click('[data-act=pick-set][data-pd="2"]'); await p.click('[data-act=yes]');
  assert.equal(await h1(p), 'Легке кардіо'); await shot(p, '13-kardio-sohodni');
  for (const k of ['warm', 'main', 'cool']) await p.click(`[data-f="s-${k}"]`);
  await p.click('[data-act=finish]'); await p.reload(); await p.waitForSelector('h1');
  assert.equal(await h1(p), 'Легке кардіо'); assert.match(await p.textContent('#view'), /Виконано 3 з 3/);
  const s = await saved(p); assert.equal(s.log['2026-12-22'].note, 'тест'); assert.equal(s.body['2026-12-22'], 80);
  await p.click('[data-k=week]');
  const names = await p.locator('.day').evaluateAll(a => a.map(x => x.dataset.d.slice(5) + ' ' + x.querySelector('b').textContent));
  assert.deepEqual(names, ['12-22 Легке кардіо', '12-23 Силове B', '12-24 Відпочинок: ходьба + розтяжка', '12-25 Інтервали + кор', '12-26 Силове C', '12-27 Відпочинок']);
  await p.click('[data-f="seg+"]'); assert.match(await p.locator('.day').first().textContent(), /28\.12\s*Силове A/);
  // Забули записати ввечері: виправляємо вчорашній день уранці.
  const q = await open('2026-12-23T09:00:00', base());
  await q.click('[data-k=week]'); await q.click('[data-d="2026-12-22"]'); await q.click('[data-act=pick]'); await q.click('[data-act=pick-set][data-pd="2"]');
  assert.equal(await h1(q), 'Легке кардіо'); await q.click('[data-f="s-main"]'); await q.click('[data-k=today]');
  assert.equal(await h1(q), 'Силове B');
  await p.context().close(); await q.context().close();
  pass('Вибір тренування: сьогодні й учора, попередження, подальший розклад');
});
parts.push(async () => { // Налаштування завжди під рукою
  const p = await open();
  for (const tab of ['today', 'week', 'progress']) {
    await p.click(`#tabs [data-k=${tab}]`);
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    if (tab === 'today') { assert.ok(await p.evaluate(() => scrollY) > 500); await shot(p, '14-zakripleno'); }
    const y = (await p.locator('[data-f=gear]').boundingBox()).y;
    assert.ok(y >= 0 && y < 20, tab + ' ' + y);
    await p.click('[data-f=gear]'); assert.equal(await h1(p), 'Налаштування'); assert.equal(await p.evaluate(() => scrollY), 0);
  }
  await p.context().close();
  pass('Іконка налаштувань закріплена вгорі на всіх екранах');
});
parts.push(async () => { // Іконки та схема
  const p = await open();
  await p.click('[data-act=scheme]'); await layout(p, 'схема'); await shot(p, '15-skhema');
  await p.waitForFunction(() => [...document.querySelectorAll('#sheet video')].every(v => v.src.startsWith('blob:')));
  await p.waitForFunction(() => [...document.querySelectorAll('#sheet video')].every(v => !v.paused && v.currentTime > .7));
  const v1 = p.locator('#sheet video').first(), paused = () => v1.evaluate(v => v.paused && v.parentNode.classList.contains('paused'));
  await v1.click(); await p.waitForTimeout(100); assert.equal(await paused(), true);
  await v1.click(); await p.waitForTimeout(100); assert.equal(await paused(), false);
  assert.equal(await p.locator('#sheet video[autoplay][muted][loop][playsinline]').count(), 3); await shot(p, '15-skhema');
  await p.locator('#sheet > div').evaluate(e => { e.scrollTop = 9999; }); await shot(p, '15-skhema-2');
  await p.locator('#sheet [data-act=close]').first().click(); await p.click('[data-k=week]'); await layout(p, 'іконки'); await shot(p, '16-ikonky', true);
  const icons = await p.locator('.day .ico').evaluateAll(a => a.map(x => x.innerHTML));
  assert.equal(icons.length, 7); assert.equal(new Set(icons).size, 7);
  await p.context().close();
  pass('Н1, Н2: сім різних іконок, схема в трьох ракурсах');
});
parts.push(async () => { // Швидкість у кардіо
  const old = { pd: 2, sets: {}, stages: { warm: true, main: true, cool: true }, note: 'Швидкість основної частини - 6.5', finished: true };
  const p = await open('2026-12-29T20:00:00', base({ anchors: { '2026-12-22': 2, '2026-12-29': 9 }, log: { '2026-12-22': old } }));
  const sp = async d => (await saved(p)).log[d]?.speed;
  assert.equal(await h1(p), 'Легке кардіо'); await layout(p, 'швидкість');
  assert.equal(await p.locator('text=Минулого разу').count(), 0);
  // Старий запис: дописуємо швидкість у минулий день, решта не змінюється.
  await p.click('[data-k=week]'); await p.click('[data-f="seg-"]'); await p.click('[data-d="2026-12-22"]');
  await p.fill('#speed', '6,5'); assert.equal(await sp('2026-12-22'), 6.5);
  await p.click('[data-f=finish]'); await p.click('[data-f=finish]'); // дотик одразу після набору спрацьовує
  assert.deepEqual((await saved(p)).log['2026-12-22'], { ...old, speed: 6.5 });
  await p.click('[data-k=today]'); assert.match(await p.textContent('section.card'), /Минулого разу, 22\.12: 6,5 км\/год/);
  assert.equal(await sp('2026-12-29'), undefined);
  await p.click('[data-f="speed+"]'); assert.equal(await sp('2026-12-29'), 6.5);
  await p.click('[data-f="speed+"]'); assert.equal(await sp('2026-12-29'), 6.6); await p.click('[data-f="speed-"]');
  await p.fill('#speed', '99'); await p.locator('#speed').blur(); assert.match(await p.textContent('#toast'), /від 1 до 30/); assert.equal(await p.inputValue('#speed'), '6,5');
  await p.fill('#speed', ''); assert.equal(await sp('2026-12-29'), undefined);
  await p.fill('#speed', '6.8'); await p.click('[data-f="s-main"]'); assert.equal((await saved(p)).log['2026-12-29'].stages.main, true);
  await p.reload(); await p.waitForSelector('h1'); assert.equal(await p.inputValue('#speed'), '6,8');
  await p.locator('#speed').scrollIntoViewIfNeeded(); await layout(p, 'швидкість'); await shot(p, '18-shvydkist', true);
  await p.click('[data-k=progress]'); await layout(p, 'швидкість, графік');
  assert.deepEqual(await p.locator('#c-easy circle[data-v]').evaluateAll(a => a.map(x => x.dataset.v)), ['6.5', '6.8']); assert.equal(await p.locator('#c-intervals').count(), 0);
  await shot(p, '19-shvydkist-hrafik', true);
  await p.context().close();
  pass('В25: швидкість записується, підставляється з минулого разу, є графік');
});
parts.push(async () => { // Схеми всіх вправ: відкриваються, грають, розміри правильні
  const seen = new Set();
  for (const n of [1, 3, 5, 6]) { // номер дня програми; попередні дні вже закрито
    const at = k => `2026-12-${21 + k}`, log = {};
    for (let k = 1; k < n; k++) if (k !== 4) log[at(k)] = { ...day(k, 8), stages: { warm: true, main: true, cool: true }, finished: true };
    const p = await open(at(n) + 'T20:00:00', base({ log }));
    for (const b of await p.locator('[data-act=scheme]').all()) {
      const id = await b.getAttribute('data-ex'); if (seen.has(id)) continue; seen.add(id);
      await b.click(); await layout(p, id);
      await p.waitForFunction(() => { const a = [...document.querySelectorAll('#sheet video')]; return a.length === 3 && a.every(v => !v.paused && v.currentTime > .3); });
      const bad = await p.locator('#sheet video').evaluateAll(a => a.filter(v => v.videoWidth !== +v.getAttribute('width') || v.videoHeight !== +v.getAttribute('height')
        || Math.abs(v.clientWidth / v.clientHeight - v.videoWidth / v.videoHeight) > .02).map(v => v.dataset.src));
      assert.deepEqual(bad, [], id); await shot(p, '17-' + id);
      await p.locator('#sheet [data-act=close]').first().click();
    }
    await p.context().close();
  }
  assert.equal(seen.size, 15);
  pass('Н3, Н4: схеми всіх 15 вправ відкриваються й рухаються');
});
await Promise.all(parts.map(f => f())); // незалежні частини йдуть одночасно, у різних вікнах
{ // Без інтернету й оновлення: окремо, бо тут вимикається сервер
  const p = await open(undefined, base({ body: { '2026-12-22': 80 } }), { sw: true });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const before = await saved(p);
  down = true;
  await p.reload(); await p.waitForSelector('#tabs button'); assert.ok(await h1(p));
  assert.ok(await p.evaluate(async () => (await Promise.all(['webp', 'mp4'].map(t => fetch('schemes/dead-bug-front.' + t)))).every(r => r.ok)));
  await p.click('[data-act=scheme]'); await p.waitForFunction(() => [...document.querySelectorAll('#sheet video')].every(v => v.currentTime > .5));
  pass('А16: додаток відкривається без мережі');
  down = false;
  await p.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
  await p.reload(); await p.waitForSelector('#tabs button'); await p.waitForTimeout(300);
  down = true; await p.reload(); await p.waitForSelector('#tabs button');
  assert.deepEqual(await saved(p), before); down = false;
  pass('Офлайн-файли відновлюються, якщо їх видалив інший додаток');
  swVersion = '9.9.9';
  await p.evaluate(() => caches.open('water-chuzhyi'));
  await p.reload(); await p.waitForFunction(async () => (await caches.keys()).join() === 'water-chuzhyi,trenuvannya-vdoma-9.9.9');
  await p.reload(); await p.waitForSelector('#tabs button'); assert.deepEqual(await saved(p), before);
  pass('А17: оновлення не чіпає історію та чужі додатки');
}
await browser.close(); server.close();
assert.deepEqual(errors, []);
console.log(`Браузер: пройдено ${passed}, помилок на сторінці 0`);
