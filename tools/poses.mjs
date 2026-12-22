// Пози вправ: початок і кінець руху.
const mirror = (x, y, z) => [[x, y, z], [x, y, -z]];
const both = o => [0, 1].map(i => Object.fromEntries(Object.entries(o).map(([k, [x, y, z]]) => [k, [x, y, i ? -z : z]])));
const goblet = (hip, chest, feetZ, bell, kneeOut) => ({
  hip, chest, look: [1, -0.05, 0],
  feet: both({ ankle: [0, 8, feetZ], toe: [1, 0, 0.27] }), knees: mirror(1, 0, kneeOut),
  hands: both({ wrist: [bell[0] - 5.5, bell[1] + 2, 6.5], dir: [0.75, 0.55, -0.5], palm: [0, 0.8, -0.6] }), thumb: [-1, 1], elbows: mirror(0.1, -1, 0.12), curl: 0.35,
  bells: [{ c: bell, u: [0, 1, 0] }],
});
export const POSES = {
  'goblet-squat': [goblet([-1, 92, 0], [0, 146, 0], 15, [20.5, 129, 0], 0.27), goblet([-22, 47, 0], [6, 93, 0], 16, [27, 77, 0], 0.5)],
};
// Ракурси: кут повороту камери (0 — збоку, 90 — спереду) і нахил.
export const VIEWS = { side: [0, 3], angle: [48, 12], front: [90, 4] };
