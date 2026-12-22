// The whole journey, as data. One unit of time is one "beat" of scroll.
export const LENGTH = 32.4;

// When each chapter's words are on screen, where its nav link lands, and when each
// numbered step inside it becomes the current one.
export const CHAPTERS = [
  { id: 'intro',      from: -1,   to: .9,   at: 0 },
  { id: 'about',      from: 2.0,  to: 4.1,  at: 3.3 },
  { id: 'delivery',   from: 4.7,  to: 10.2, at: 5.35, steps: [0, 5.75, 6.6, 7.45, 8.3, 9.15] },
  { id: 'automation', from: 11.3, to: 13.6, at: 12.8 },
  { id: 'telemetry',  from: 14.3, to: 18.0, at: 15.7, steps: [0, 16.5] },
  { id: 'vision',     from: 18.6, to: 23.0, at: 20.5, steps: [0, 20.8, 21.7], side: 'right' },
  { id: 'scripting',  from: 23.5, to: 24.7, at: 24.1 },
  { id: 'experience', from: 25.2, to: 28.0, at: 27.6 },
  { id: 'contact',    from: 31.7, to: 99,   at: LENGTH },
];
CHAPTERS.find((c) => c.id === 'automation').side = 'right';

// Places the scroll settles. `hold` ones also catch a scroll that is passing through.
export const STOPS = [
  { t: 0 }, { t: 3.3, hold: true },
  { t: 5.35, hold: true }, { t: 6.2 }, { t: 7.05, hold: true }, { t: 7.9 }, { t: 8.75 }, { t: 9.6, hold: true },
  { t: 12.8, hold: true }, { t: 15.7, hold: true }, { t: 17.3, hold: true },
  { t: 20.5, hold: true }, { t: 21.35 }, { t: 22.6, hold: true },
  { t: 24.1, hold: true }, { t: 27.6, hold: true }, { t: 31.05, hold: true }, { t: LENGTH },
];

// Camera: t, a point to look from, the point to look at, and the width and height that
// must fit in the part of the screen the words leave free. The distance is worked out
// from that, so every shot is framed for every screen. Last: whose words are on screen.
export const CAMERA = [
  [0,    [13, 19, 27],     [0, 0, 0],         25,   13,  'intro'],
  [1.3,  [5, 15, 22],      [0, 0, .5],        22,   12,  null],
  [2.5,  [-8, 12, 20],     [0, .2, -.4],      17,   10.5, 'about'],
  [4.0,  [-5, 13, 17],     [.4, .2, -.6],     15,   10.5, 'about'],
  [4.8,  [-3, 5.5, 14],    [0, 3, 0],         6.7,  7,   'delivery'],
  [9.7,  [3, 5.8, 14],     [0, 3.2, 0],       6.7,  7.2, 'delivery'],
  [10.7, [4, 9, 11],       [0, .4, -.4],      9,    7,   null],
  [11.7, [-5, 12, 9],      [-8, .4, -2.7],    9.6,  8.2, 'automation'],
  [13.4, [-10, 12, 10],    [-8, .5, -2.8],    9.4,  8.2, 'automation'],
  [14.4, [15, 7, 16],      [8, 1.6, 3.6],     11,   7,   'telemetry'],
  [15.7, [9.6, 4.6, 19],   [7.8, 2.9, 3.4],   8.4,  6.8, 'telemetry'],
  [17.8, [6.2, 4.4, 19],   [7.8, 2.7, 3.4],   8.4,  6.4, 'telemetry'],
  [18.7, [-2, 9, 14],      [-8, 1.1, 4.4],    6,    5,   'vision'],
  [19.6, [-8, 9, 8],     [-8, 1, 4.4],      3.4,  3.4, 'vision'],
  [20.3, [-8, 8, 5],       [-8, .9, 4.4],     1.72, 1.72, 'vision'],
  [21.4, [-8, 8, 8.1],     [-8, 1, 4.4],      1.8,  1.8, 'vision'],
  [22.4, [-7.4, 5.4, 16],  [-8, 3.1, 3.4],    7.6,  5.6, 'vision'],
  [22.9, [-7, 5.4, 16],    [-8, 3.1, 3.4],    7.6,  5.6, 'vision'],
  [23.7, [-1.4, 4.6, 15.4], [.6, 1.6, 5.2],   5.8,  3.8, 'scripting'],
  [24.6, [1.8, 3.9, 15],   [.6, 1.6, 5.2],    5.7,  3.7, 'scripting'],
  [25.5, [4, 11, 9],       [7.55, .7, -4.4],  8.6,  5.6, 'experience'],
  [27.7, [9, 10, 9],       [7.55, .8, -4.4],  8.4,  5.4, 'experience'],
  [28.9, [20, 23, 32],     [0, .5, 0],        31,   21,  null],
  [30.1, [9, 16, 40],      [0, 8.6, -2],      32,   29,  null],
  [31.0, [0, 12, 32],      [0, 10.8, -11.5],  30,   23,  null],
  [31.6, [0, 11.6, 32],    [0, 11.2, -11.7],  24,   15,  null],
  [32.4, [0, 11.4, 32],    [0, 11.2, -11.7],  9,    6,   null],
];

// Studio light level: 1 is the bright studio, 0 is lights out.
export const LIGHT = [[0, 1], [10.4, 1], [11.0, 0], [24.8, 0], [25.4, 1], [LENGTH, 1]];
