// Об'ємна модель тіла для схем. Осі: x — вперед, y — вгору, z — убік (праворуч). Одиниці: сантиметри.
export const V = {
  add: (a, b) => a.map((x, i) => x + b[i]), sub: (a, b) => a.map((x, i) => x - b[i]), mul: (a, k) => a.map(x => x * k),
  dot: (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), len: a => Math.hypot(...a),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => V.mul(a, 1 / (V.len(a) || 1)), mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
};
// Згин ліктя або коліна: довжини кісток не змінюються, pole показує, куди дивиться суглоб.
export function bend(a, b, l1, l2, pole) {
  const d = V.sub(b, a), L = Math.min(V.len(d), l1 + l2 - 0.05), n = V.norm(d);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const side = V.norm(V.sub(pole, V.mul(n, V.dot(pole, n))));
  return V.add(V.add(a, V.mul(n, x)), V.mul(side, h));
}
const f = x => { const s = (+x).toFixed(3); return s.includes('.') ? s : s + '.'; };
const v3 = a => `vec3(${a.map(f).join()})`;
const cone = (a, b, r1, r2) => `rc(p,${v3(a)},${v3(b)},${f(r1)},${f(r2)})`;
// Еліпсоїд у власних осях: u — вздовж (довжина), w — уперед, решта — убік.
const ell = (c, u, w, r) => { u = V.norm(u); w = V.norm(V.sub(w, V.mul(u, V.dot(u, w)))); const s = V.cross(w, u); return `el(p-${v3(c)},${v3(u)},${v3(w)},${v3(s)},${v3(r)})`; };
const cyl = (c, u, h, r) => `cy(p-${v3(c)},${v3(V.norm(u))},${f(h)},${f(r)})`;

const THIGH = 42, SHANK = 42, UPPER = 29, FORE = 25;
/* pose: hip (центр таза), chest (точка між плечима), feet [{ankle, toe}], hands [{wrist, dir}], knees/elbows — напрямки суглобів, look — напрямок погляду */
export function body(pose) {
  const g = { skin: [], shirt: [], shorts: [], shoe: [], hair: [], dark: [], metal: [], plate: [] };
  const up = V.norm(V.sub(pose.chest, pose.hip)), side = [0, 0, 1], fwd = V.norm(V.cross(up, side));
  const at = (y, x, z = 0) => V.add(V.add(V.add(pose.hip, V.mul(up, y)), V.mul(fwd, x)), V.mul(side, z));
  const T = V.len(V.sub(pose.chest, pose.hip)) / 54; // масштаб хребта
  // тулуб
  g.shorts.push([ell(at(3, -1), up, fwd, [11, 10.5, 16]), 5], [ell(at(-3, -4.8, 7.5), up, fwd, [9.5, 8.4, 8.2]), 5], [ell(at(-3, -4.8, -7.5), up, fwd, [9.5, 8.4, 8.2]), 5]);
  g.shirt.push([ell(at(16 * T, 0.5), up, fwd, [14, 9.6, 14]), 6], [ell(at(35 * T, 0), up, fwd, [19, 11.5, 16]), 6],
    [ell(at(42 * T, 5.5, 7.5), up, fwd, [8, 6, 8.5]), 4], [ell(at(42 * T, 5.5, -7.5), up, fwd, [8, 6, 8.5]), 4],
    [ell(at(38 * T, -4, 9), up, fwd, [14, 7, 8]), 5], [ell(at(38 * T, -4, -9), up, fwd, [14, 7, 8]), 5],
    [cone(at(52 * T, -1, 13), at(56 * T, -1.5, 4), 4.4, 4.4), 5], [cone(at(52 * T, -1, -13), at(56 * T, -1.5, -4), 5, 4.5), 5]);
  // шия й голова
  const look = V.norm(pose.look || [1, 0, 0]), hu = V.norm(V.sub([0, 1, 0], V.mul(look, look[1])));
  const nb = at(56 * T, -0.5), hc = V.add(V.add(nb, V.mul(V.norm(V.add(up, [0, 1.3, 0])), 17)), V.mul(look, 2.5));
  const hp = (y, x, z = 0) => V.add(V.add(V.add(hc, V.mul(hu, y)), V.mul(look, x)), [0, 0, z]);
  g.skin.push([cone(nb, hp(-6, -2), 6.2, 5.6), 3], [ell(hp(1.5, -0.8), hu, look, [10.6, 9.8, 7.7]), 3], [ell(hp(-5.5, 3), hu, look, [6.6, 5.8, 5.8]), 3],
    [cone(hp(1.6, 8.4), hp(-2.2, 10.3), 0.8, 1.35), 1.2], [ell(hp(-5.8, 8), hu, look, [0.9, 1.1, 2.3]), 0.9],
    [ell(hp(-0.5, -1, 7.8), hu, look, [3, 1.9, 0.9]), 0.6], [ell(hp(-0.5, -1, -7.8), hu, look, [3, 1.9, 0.9]), 0.6]);
  g.hair.push([ell(hp(4.6, -2.3), hu, look, [9, 9.8, 8.4]), 1.5], [ell(hp(-0.5, -5.5), hu, look, [8, 5.6, 7.4]), 2]);
  for (const s of [1, -1]) {
    g.dark.push([ell(hp(1, 8.35, 3 * s), hu, look, [0.75, 0.7, 1.05]), 0.1]);
    g.hair.push([cone(hp(3.3, 8.5, 1.7 * s), hp(3.2, 7.6, 4.7 * s), 0.42, 0.35), 0.2]);
  }
  [0, 1].forEach(i => {
    const s = i ? -1 : 1;
    // нога
    const hip = at(-1, 0, 9 * s), { ankle, toe } = pose.feet[i], tdir = V.norm([toe[0], 0, toe[2]]);
    const knee = bend(hip, ankle, THIGH, SHANK, pose.knees?.[i] || toe);
    const th = V.norm(V.sub(knee, hip)), sh = V.norm(V.sub(ankle, knee));
    let front = V.sub(V.mul(tdir, 1), V.mul(th, V.dot(tdir, th))); if (V.len(front) < 0.25) front = V.sub([0, 1, 0], V.mul(th, th[1])); front = V.norm(front);
    if (th[1] > -0.8) front = V.norm(V.sub([0, 1, 0], V.mul(th, th[1])));
    const sf = V.norm(V.sub(tdir, V.mul(sh, V.dot(tdir, sh))));
    const on = (a, d, k, n, o) => V.add(V.add(a, V.mul(d, k)), V.mul(n, o));
    g.shorts.push([cone(hip, on(hip, th, 25, front, 0.5), 9.8, 8.9), 5]);
    g.skin.push([cone(on(hip, th, 10, front, 0), knee, 8, 5.6), 3], [ell(on(hip, th, 24, front, 2.2), th, front, [15, 6.2, 7]), 3], [ell(on(hip, th, 25, front, -2.4), th, front, [13, 5.2, 6]), 3],
      [ell(on(knee, sf, 1.6, sf, 0), sh, sf, [4.6, 4.4, 4.6]), 2],
      [cone(knee, ankle, 5, 3.4), 3], [ell(on(knee, sh, 13, sf, -2.6), sh, sf, [11, 4.8, 5.4]), 3]);
    // взуття
    const heel = V.add(ankle, V.add(V.mul(tdir, -4), [0, -3.6, 0])), ball = V.add(ankle, V.add(V.mul(tdir, 11), [0, -4.6, 0])), tip = V.add(ankle, V.add(V.mul(tdir, 16.5), [0, -5, 0]));
    g.shoe.push([cone(V.add(ankle, [0, 0.5, 0]), heel, 4.6, 4.2), 3], [cone(V.add(ankle, V.mul(tdir, 2)), ball, 4.3, 3.7), 3], [cone(ball, tip, 3.8, 2.9), 2], [cone(heel, ball, 4, 3.7), 2]);
    // рука
    const sho = at(49 * T, 0, 17.6 * s), { wrist, dir, palm } = pose.hands[i];
    const elbow = bend(sho, wrist, UPPER, FORE, pose.elbows[i]);
    const ua = V.norm(V.sub(elbow, sho)), fa = V.norm(V.sub(wrist, elbow));
    const bi = V.norm(V.sub(fa, V.mul(ua, V.dot(fa, ua))));
    g.shirt.push([ell(on(sho, ua, 1.5, bi, 0), ua, bi, [8, 6.4, 6]), 4], [cone(sho, on(sho, ua, 13, bi, 0), 5.8, 5.6), 4]);
    g.skin.push([cone(on(sho, ua, 8, bi, 0), elbow, 4.7, 3.9), 2], [ell(on(sho, ua, 17, bi, 1.6), ua, bi, [8.5, 4, 4.1]), 2], [ell(on(sho, ua, 16, bi, -1.6), ua, bi, [9.5, 4, 4.2]), 2],
      [cone(elbow, wrist, 4, 2.6), 2], [ell(on(elbow, fa, 7.5, bi, 0), fa, bi, [8.5, 4.5, 4.3]), 2]);
    // кисть: долоня, чотири пальці й великий
    const hd = V.norm(dir), pn = V.norm(V.sub(palm, V.mul(hd, V.dot(palm, hd)))), hs = V.cross(hd, pn);
    const h = (l, n, w) => V.add(V.add(V.add(wrist, V.mul(hd, l)), V.mul(pn, n)), V.mul(hs, w));
    g.skin.push([ell(h(4.5, 0, 0), hd, pn, [5.4, 1.9, 4.1]), 1.6]);
    const c = pose.curl ?? 0.6;
    for (const w of [-3, -1, 1, 3]) {
      const a = h(8, 0.2, w), b = h(8 + 3.6 * (1 - c * 0.5), 0.2 + 3.6 * c, w * 0.95), e = h(8 + 4.4 * (1 - c), 0.5 + 6 * c, w * 0.9);
      g.skin.push([cone(a, b, 1.05, 0.95), 0.5], [cone(b, e, 0.95, 0.8), 0.4]);
    }
    const tw = pose.thumb?.[i] ?? 1;
    g.skin.push([cone(h(2, 0.4, 2.8 * tw), h(5.5, 2, 5 * tw), 1.4, 1.1), 1], [cone(h(5.5, 2, 5 * tw), h(8, 3.2, 4.6 * tw), 1.1, 0.9), 0.5]);
  });
  for (const { c, u } of pose.bells || []) {
    const d = V.norm(u);
    g.metal.push([cyl(c, d, 17.5, 1.5), 0.1]);
    for (const s of [1, -1]) {
      g.plate.push([cyl(V.add(c, V.mul(d, 10.5 * s)), d, 1.7, 8.2), 0.1], [cyl(V.add(c, V.mul(d, 14 * s)), d, 1.5, 7), 0.1]);
      g.metal.push([cyl(V.add(c, V.mul(d, 16.3 * s)), d, 0.9, 2.9), 0.1]);
    }
  }
  return g;
}
export function glsl(g) {
  const names = Object.keys(g).filter(k => g[k].length);
  const all = Object.keys(g);
  return names.map(k => `float g_${k}(vec3 p){float d=1e5;${g[k].map(([e, s]) => `d=sm(d,${e},${f(s)});`).join('')}return d;}`).join('\n') +
    `\nvec2 body(vec3 p){vec2 r=vec2(1e5,0.);float d;${names.map(k => `d=g_${k}(p);if(d<r.x)r=vec2(d,${all.indexOf(k)}.);`).join('')}return r;}`;
}
