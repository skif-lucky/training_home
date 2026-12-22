// Іконки тренувань і перелік схем технік.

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

/* ---------- Схеми: зображення з папки schemes, їх малює tools/render.cjs ---------- */
export const SCHEMES = new Set(['goblet-squat']);
export const VIEWS = [['side', 'Збоку'], ['angle', 'Під кутом'], ['front', 'Спереду']];
