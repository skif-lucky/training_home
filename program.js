// Програма тренувань. Джерело: таблиця «Програма тренувань вдома на тиждень», стан на 21.12.2026.
// sets: [тижні 1–2, з тижня 3]. top: верхня межа повторень (або секунд, якщо time).
// rest: [перший сигнал, другий сигнал] у секундах. weight: чи потрібна гантель. sides: назва сторони.

const LIB = 'https://www.nasm.org/resource-center/exercise-library/';
const ARMS = 'https://www.nasm.org/resource-center/blog/training/9-of-the-best-arm-sculpting-exercises-to-tone-and-strengthen';
const SQUAT_ALT = 'https://www.nasm.org/resource-center/blog/squat-alternatives';
const QUAD_ROW = 'https://blog.nasm.org/group-fitness/minimal-equipment-workouts';
const LONG = [60, 90];
const SHORT = [60];

const oneArmRow = {
  id: 'one-arm-row', name: 'Тяга гантелі однією рукою з упору на коліно й руку (quadruped row)',
  sets: [2, 3], reps: '10', top: 10, sides: 'руку', weight: true, rest: LONG,
  links: [['NASM, розділ Unilateral Quadruped Row', QUAD_ROW]],
};
const plank = {
  id: 'plank', name: 'Планка', sets: [2, 3], reps: '30 с', top: 30, time: true, rest: SHORT,
  links: [['NASM', LIB + 'plank']],
};
const deadBug = {
  id: 'dead-bug', name: '«Мертвий жук» (dead bug)', sets: [2, 3], reps: '10', top: 10, sides: 'бік', rest: SHORT,
  links: [['NASM', LIB + 'dead-bug']],
};

const A = [
  { id: 'goblet-squat', name: 'Присідання з гантеллю біля грудей (goblet squat)', sets: [2, 3], reps: '10–12', top: 12, weight: true, rest: LONG,
    links: [['NASM', LIB + 'goblet-squat']] },
  { id: 'floor-press', name: 'Жим гантелей лежачи на підлозі (floor press)', sets: [2, 3], reps: '10', top: 10, weight: true, rest: LONG,
    links: [['NASM, там на лаві', LIB + 'single-arm-dumbbell-chest-press']] },
  oneArmRow,
  { id: 'romanian-deadlift', name: 'Румунська тяга з гантелями', sets: [2, 3], reps: '10', top: 10, weight: true, rest: LONG,
    links: [['NASM', LIB + 'dumbbell-romanian-deadlift']] },
  plank,
];

const B = [
  { id: 'reverse-lunge', name: 'Випади назад з гантелями (reverse lunge)', sets: [2, 3], reps: '10', top: 10, sides: 'ногу', weight: true, rest: LONG,
    links: [['NASM, розділ Reverse Lunges', SQUAT_ALT]] },
  { id: 'squat-to-press', name: 'Присідання з жимом гантелей над головою (squat to press)', sets: [2, 3], reps: '10', top: 10, weight: true, rest: LONG,
    links: [['NASM, PDF, Set 1', 'https://www.nasm.org/content/dam/nasm/docs/nasmlibraries/pdf/supersets-lift-weight-to-lose-weight.pdf']] },
  { id: 'bent-over-row', name: 'Тяга двох гантелей в нахилі (bent-over row)', sets: [2, 3], reps: '10', top: 10, weight: true, rest: LONG,
    links: [['NASM, там зі штангою', 'https://blog.nasm.org/three-awesome-row-exercise-variations'], ['поза як у румунській тязі', LIB + 'dumbbell-romanian-deadlift']] },
  { id: 'hammer-curl', name: 'Молоткові згинання рук на біцепс (hammer curl)', sets: [2, 2], reps: '12', top: 12, weight: true, rest: SHORT,
    links: [['NASM, розділ Hammer Curls', ARMS]] },
  { id: 'triceps-extension', name: 'Розгинання рук на трицепс лежачи на килимку', sets: [2, 2], reps: '12', top: 12, weight: true, rest: SHORT,
    links: [['NASM, розділ Bench Dumbbell Triceps Extension, там на лаві', ARMS]] },
  { id: 'side-plank', name: 'Бічна планка (спочатку з колін, потім з ніг)', sets: [2, 2], reps: '20 с', top: 20, time: true, sides: 'бік', rest: SHORT,
    links: [['NASM', LIB + 'side-plank']] },
];

const C = [
  { id: 'front-squat', name: 'Присідання з гантелями на плечах (dumbbell front squat)', sets: [2, 3], reps: '12', top: 12, weight: true, rest: LONG,
    links: [['NASM', LIB + 'dumbbell-front-squat']] },
  { id: 'push-up', name: 'Віджимання (з упором рук на підвищення, якщо важко)', sets: [2, 3], reps: 'скільки зможу з чистою технікою', top: null, rest: LONG,
    links: [['NASM', LIB + 'push-up'], ['з підвищення', LIB + 'incline-push-up']] },
  oneArmRow,
  { id: 'floor-bridge', name: 'Ягодичний місток із гантеллю на стегнах (floor bridge)', sets: [2, 3], reps: '12', top: 12, weight: true, rest: SHORT,
    links: [['NASM', LIB + 'floor-bridge'], ['варіант з гантеллю', SQUAT_ALT]] },
  deadBug,
];

// Кор після інтервалів: підходів у таблиці немає, прийнято припущення П2 зі SPEC.md.
const CORE = [{ ...deadBug, sets: [2, 2] }, { ...plank, sets: [2, 2] }];

// Кардіо: [тижні 1–2, 3–4, 5+]. main — хвилини [від, до]; n — кількість інтервалів [від, до].
const EASY = [
  { main: [15, 20], text: 'Швидка ходьба, 5–6,5 км/год, нахил 0–2%', aim: 'Можна вільно розмовляти' },
  { main: [20, 30], text: 'Можна додати нахил 3–5% або короткі пробіжки', aim: 'Можна говорити короткими фразами' },
  { main: [25, 30], text: 'Поступово збільшувати нахил або швидкість', aim: 'Усього 30–40 хв із розминкою та заминкою' },
];
const INTERVALS = [
  { n: [5, 5], fast: 60, slow: 120, text: 'Швидко — біг або дуже швидка ходьба; нахил 2%', aim: 'Швидко ≈ 7–8 із 10, повільно — відновлення' },
  { n: [6, 8], fast: 60, slow: 120, text: '1 хв швидко + 2 хв повільно; нахил 2%', aim: 'Швидко ≈ 7–8 із 10' },
  { n: [8, 8], fast: 60, slow: 90, text: '1 хв швидко + 90 с повільно, або трохи більша швидкість чи нахил', aim: 'Після інтервалів 5 хв кору' },
];

// Сім днів програми по порядку. День 1 припав на вівторок 22.12.2026.
export const DAYS = [
  { id: 'A', kind: 'strength', name: 'Силове A', load: 'Середнє', dur: '45 хв', exercises: A },
  { id: 'easy', kind: 'cardio', name: 'Легке кардіо', load: 'Низьке', stages: EASY },
  { id: 'B', kind: 'strength', name: 'Силове B', load: 'Середнє', dur: '45 хв', exercises: B },
  { id: 'walk', kind: 'rest', name: 'Відпочинок: ходьба + розтяжка', load: 'Дуже легке', dur: '20–30 хв', text: 'Легка ходьба без нахилу, потім розтяжка на килимку.' },
  { id: 'intervals', kind: 'cardio', name: 'Інтервали + кор', load: 'Високе', stages: INTERVALS, exercises: CORE },
  { id: 'C', kind: 'strength', name: 'Силове C', load: 'Середнє–високе', dur: '45 хв', exercises: C },
  { id: 'rest', kind: 'rest', name: 'Відпочинок', load: 'Дуже легке', dur: '20–30 хв', text: 'Прогулянка, мобільність або повний відпочинок.' },
];

export const START = '2026-12-22';
export const MIN_WEIGHT = 5;
