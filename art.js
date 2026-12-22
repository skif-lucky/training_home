// Іконки тренувань і схеми технік. Усе намальовано кодом (SVG): чітко на будь-якому екрані й без інтернету.

/* ---------- Іконки днів ---------- */
const svg = inner => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const strength = letter => svg(`<path d="M11 8h10M8 3.5v9M11 5v6M21 5v6M24 3.5v9M5.5 6.5v3M26.5 6.5v3"/>${letter}`);
export const DAY_ICON = {
  A: strength('<path d="M11.5 28l4.5-11 4.5 11M13 24.5h6"/>'),
  B: strength('<path d="M12.5 17v11h4.2a3 3 0 0 0 0-6h-4.2h3.7a2.5 2.5 0 0 0 0-5z"/>'),
  C: strength('<path d="M20.5 19a5.3 5.5 0 1 0 0 7"/>'),
  // людина на доріжці з поручнем
  easy: svg('<circle cx="13" cy="5" r="2.4"/><path d="M13 10l-1 7 4 3 .5 5M12 17l-4 7M13 11l4 3.5M12.8 11l-4 4M3 28h23l3-17h-4"/>'),
  // людина йде
  walk: svg('<circle cx="17" cy="5" r="2.6"/><path d="M16.5 10.5l-1.5 8 5 4 1.5 6.5M15 18.5l-2.5 5.5-4.5 5M16.5 11l4.5 4 4 .5M16 11l-5 2.5-1.5 5"/>'),
  // швидко — повільно
  intervals: svg('<path d="M2.5 24h4V8h5v16h5V8h5v16h5V8h3"/>'),
  rest: svg('<path d="M26 19.5A11.5 11.5 0 1 1 13 5a9.2 9.2 0 0 0 13 14.5z"/>'),
};

/* ---------- Схеми: вигляд збоку, суглоби в одиницях «см від щиколотки» ---------- */
const S = 1.15, FLOOR = 212;
const at = (ox, [x, y]) => [Math.round((ox + x * S) * 10) / 10, Math.round((FLOOR - y * S) * 10) / 10];
const line = (pts, w, color) => `<polyline points="${pts.map(p => p.join()).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const BG = '#212327', BODY = '#d9d6cf', ARM = '#f3f1ec', ACT = '#ff6b4a', HELP = '#7fb2ff';

// Гантель вертикально: центр, половина довжини ручки.
const dumbbell = ([x, y]) => `<g fill="${ACT}" stroke="${BG}" stroke-width="1.5"><rect x="${x - 3}" y="${y - 14}" width="6" height="28"/><rect x="${x - 9}" y="${y - 19}" width="18" height="11" rx="3"/><rect x="${x - 9}" y="${y + 8}" width="18" height="11" rx="3"/></g>`;
function figure(ox, j) {
  const p = k => at(ox, j[k]);
  return line([at(ox, [-7, 3]), at(ox, [20, 3])], 9, BODY) + line([p('ankle'), p('knee')], 13, BODY) + line([p('knee'), p('hip')], 17, BODY) +
    line([p('hip'), p('shoulder')], 21, BODY) + line([p('shoulder'), p('head')], 9, BODY) +
    `<circle cx="${p('head')[0]}" cy="${p('head')[1]}" r="12.5" fill="${BODY}"/>` + dumbbell(p('load')) +
    line([p('shoulder'), p('elbow'), p('hand')], 13, BG) + line([p('shoulder'), p('elbow'), p('hand')], 8.5, ARM);
}
// Номер точки з виноскою до місця на тілі.
const mark = (n, [x, y], [tx, ty]) => `<path d="M${x} ${y}L${tx} ${ty}" stroke="${HELP}" stroke-width="1.5"/><circle cx="${tx}" cy="${ty}" r="2.5" fill="${HELP}"/><circle cx="${x}" cy="${y}" r="10" fill="${HELP}"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#0f1216">${n}</text>`;

const SQUAT_TOP = { ankle: [0, 7], knee: [2, 47], hip: [0, 89], shoulder: [3, 141], head: [6, 162], load: [27, 128], elbow: [9, 113], hand: [23, 136] };
const SQUAT_LOW = { ankle: [0, 7], knee: [20, 41.6], hip: [-22, 39], shoulder: [4, 84], head: [12, 104], load: [31, 73], elbow: [16, 57], hand: [27, 81] };

function squatScheme() {
  const a = 78, b = 252, hip0 = at(b, SQUAT_TOP.hip), hip1 = at(b, SQUAT_LOW.hip), heel = at(b, [-7, 1]);
  return `<svg viewBox="0 0 340 246" role="img" aria-label="Присідання з гантеллю, вигляд збоку: стоячи та внизу">
    <path d="M10 ${FLOOR + 3}H330" stroke="#747984" stroke-width="2"/>
    ${figure(a, SQUAT_TOP)}${figure(b, SQUAT_LOW)}
    <path d="M${hip0[0] - 34} ${hip0[1]}C${hip0[0] - 42} ${hip0[1] + 20} ${hip1[0] - 27} ${hip1[1] - 38} ${hip1[0] - 24} ${hip1[1] - 16}" fill="none" stroke="${ACT}" stroke-width="3" stroke-dasharray="6 5"/>
    <path d="M${hip1[0] - 32} ${hip1[1] - 24}l8 10 6-11" fill="none" stroke="${ACT}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${mark(1, [a + 68, 78], at(a, [36, 128]))}
    ${mark(2, [b - 20, 88], at(b, [-3, 73]))}
    ${mark(3, [b - 66, hip1[1] + 10], [hip1[0] - 9, hip1[1] + 3])}
    ${mark(4, [b + 62, 160], at(b, [25, 42]))}
    ${mark(5, [b - 46, 201], heel)}
    <g fill="#f3f1ec" font-size="15" font-weight="600" text-anchor="middle"><text x="${a + 8}" y="238">Початок</text><text x="${b + 4}" y="238">Внизу</text></g></svg>`;
}

export const SCHEMES = {
  'goblet-squat': {
    draw: squatScheme,
    start: 'Стопи на ширині від таза до плечей. Обидві долоні тримають верх гантелі.',
    points: ['Гантель вертикально біля грудей, лікті притиснуті.', 'Спина рівна, груди підняті.', 'Таз іде назад і вниз.',
      'Коліна рухаються в напрямку носків, не завалюються всередину.', 'П\'яти притиснуті до підлоги.'],
    depth: 'Глибина: стегна приблизно паралельні підлозі, але лише доки поперек не округлюється. Підіймайтеся, відштовхуючись п\'ятами.',
  },
};
