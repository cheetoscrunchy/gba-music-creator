'use strict';
// Iconos y título dibujados a píxel: cada # es un cuadradito.
const ICONS = {
  play: `
............
...##.......
...####.....
...######...
...########.
...#########
...#########
...########.
...######...
...####.....
...##.......
............`,
  stop: `
............
............
..########..
..########..
..########..
..########..
..########..
..########..
..########..
..########..
............
............`,
  home: `
............
.....##.....
....####....
...######...
..########..
.##########.
..########..
..###..###..
..###..###..
..###..###..
..###..###..
............`,
  undo: `
............
...#........
..##........
.########...
.#########..
..##....###.
...#.....##.
.........##.
........###.
..########..
..#######...
............`,
  more: `
............
............
............
............
............
.##..##..##.
.##..##..##.
............
............
............
............
............`,
  edit: `
............
....#######.
....#######.
....##...##.
....##...##.
....##...##.
....##...##.
..####.####.
.#####.####.
.####..###..
............
............`,
  song: `
............
............
............
###.####.###
###.####.###
###.####.###
###.####.###
###.####.###
###.####.###
............
............
............`,
  sound: `
............
..#...#...#.
..#...#...#.
.###..#...#.
.###..#..###
..#...#..###
..#...#...#.
..#..###..#.
..#..###..#.
..#...#...#.
..#...#...#.
............`,
  speaker: `
............
......#.....
.....##..#..
....###...#.
.######.#.#.
.######.#.#.
.######.#.#.
.######.#.#.
....###...#.
.....##..#..
......#.....
............`,
  muted: `
............
......#.....
.....##.....
....###.....
.######.#.#.
.######.#.#.
.######..#..
.######.#.#.
....###.#.#.
.....##.....
......#.....
............`,
  save: `
############
#..######..#
#..######..#
#..######..#
#..........#
#..........#
#.########.#
#.#......#.#
#.#......#.#
#.#......#.#
############
............`,
};
const GLYPHS = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.#### #.... #.... #.... #.... #.... .####',
  E: '##### #.... #.... ####. #.... #.... #####',
  G: '.###. #...# #.... #.### #...# #...# .###.',
  I: '### .#. .#. .#. .#. .#. ###',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  ' ': '.. .. .. .. .. .. ..',
};

function pixelPath(rows, dx = 0, dy = 0) {
  let d = '';
  rows.forEach((row, y) => {
    for (const m of row.matchAll(/#+/g)) d += `M${m.index + dx} ${y + dy}h${m[0].length}v1h-${m[0].length}z`;
  });
  return d;
}
function pixelSvg(w, h, paths) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  for (const [d, fill] of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    p.style.fill = fill;
    svg.append(p);
  }
  return svg;
}
// Texto pixelado con sombra; un color por letra (se repiten si faltan)
function pixelText(text, colors, scale) {
  let x = 0;
  const paths = [];
  [...text].forEach((ch, i) => {
    const rows = GLYPHS[ch].split(' ');
    paths.push([pixelPath(rows, x + 1, 1), '#0d0b16'], [pixelPath(rows, x, 0), colors[i % colors.length]]);
    x += rows[0].length + 1;
  });
  const svg = pixelSvg(x, 8, paths);
  svg.style.width = `${x * scale}px`;
  svg.style.height = `${8 * scale}px`;
  return svg;
}

const pixelIcon = (name) => pixelSvg(12, 12, [[pixelPath(ICONS[name].trim().split('\n')), 'currentColor']]);

for (const i of document.querySelectorAll('[data-icon]')) {
  const flip = i.dataset.icon === 'redo';
  let rows = ICONS[flip ? 'undo' : i.dataset.icon].trim().split('\n');
  if (flip) rows = rows.map((r) => [...r].reverse().join(''));
  i.append(pixelSvg(12, 12, [[pixelPath(rows), 'currentColor']]));
}
document.getElementById('logo').append(
  pixelText('GBA', ['var(--c0)', 'var(--c1)', 'var(--c2)'], 10),
  pixelText('MUSIC CREATOR', ['var(--accent)'], 4),
);
