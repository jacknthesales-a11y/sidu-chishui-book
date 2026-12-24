/* v1.02 · 可探索的路线图（纯 SVG，无外部资源、无动画库）
   固定：上北；赤水河纵贯画面；红=红军，蓝=敌军。
   路线是美术化的弯曲示意，不代表真实行军轨迹、距离或渡口位置。 */

import { IMG, CELL, SHEET } from './assets.js';

const RIVER_D =
  'M402 -10 C366 56 438 102 404 166 C372 228 440 262 406 326 C374 390 438 426 404 488 C396 510 400 520 398 528';

/* 四次渡河的方向固定为 西 / 东 / 西 / 东；坐标只是示意 */
export const ROUTES = {
  1: [[470, 404], [432, 414], [400, 406], [366, 420], [326, 412], [280, 398], [240, 390], [214, 396]],
  2: [[300, 302], [344, 292], [400, 306], [452, 292], [500, 282], [556, 290], [604, 296]],
  3: [[470, 210], [434, 220], [402, 208], [364, 220], [326, 208], [282, 192], [240, 198], [216, 202]],
  4: [[300, 130], [344, 120], [402, 134], [458, 120], [514, 112], [566, 118], [608, 124]],
};

/* 每次渡河与河道相交的位置，用来说明“就是在这里过的河” */
export const CROSS_POINT = { 1: [400, 406], 2: [400, 306], 3: [402, 208], 4: [402, 134] };

const DIR = { 1: '西', 2: '东', 3: '西', 4: '东' };
const CROSS_NAME = { 1: '一渡', 2: '二渡', 3: '三渡', 4: '四渡' };

/* Catmull-Rom 转三次贝塞尔：让路线是平滑的曲线，而不是几条平行的直箭头 */
function smooth(pts) {
  const p = [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [x0, y0] = p[i - 1];
    const [x1, y1] = p[i];
    const [x2, y2] = p[i + 1];
    const [x3, y3] = p[i + 2];
    const c1x = x1 + (x2 - x0) / 6;
    const c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6;
    const c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${x2} ${y2}`;
  }
  return d;
}

function contours() {
  let out = '';
  for (let i = 0; i < 11; i++) {
    const y = 26 + i * 48;
    const a = 9 + (i % 3) * 7;
    out += `<path d="M-20 ${y} C 110 ${y - a} 190 ${y + a} 300 ${y - 3} S 520 ${y + a} 780 ${y - a}" />`;
  }
  return `<g class="d-contours" aria-hidden="true">${out}</g>`;
}

function route(p, n, cls = 'route--red', extra = '') {
  return `<path id="${p}-route-${n}" class="route ${cls}" d="${smooth(ROUTES[n])}" fill="none" ${extra}></path>`;
}

function startNode(p, n, label = '红军起点') {
  const [x, y] = ROUTES[n][0];
  return `<g class="mk mk--start" id="${p}-start" data-node="start" tabindex="0" role="button"
      aria-label="${label}，点击查看这次怎样渡河" transform="translate(${x} ${y})">
      <circle class="halo" r="9"></circle>
      <circle class="halo halo--2" r="9"></circle>
      <circle class="hit" r="18"></circle>
      <circle class="dot" r="5"></circle>
      <text class="mk-label" x="0" y="-16" text-anchor="middle">红军</text>
    </g>`;
}

function endNode(p, n) {
  const pts = ROUTES[n];
  const [x, y] = pts[pts.length - 1];
  const anchor = x < 400 ? 'end' : 'start';
  const dx = x < 400 ? -14 : 14;
  return `<g class="mk mk--end" id="${p}-end" data-node="end" tabindex="0" role="button"
      aria-label="到达点，点击查看这一步的目的" transform="translate(${x} ${y})">
      <circle class="hit" r="18"></circle>
      <circle class="ring" r="10"></circle>
      <circle class="dot" r="4"></circle>
      <text class="mk-label" x="${dx}" y="4" text-anchor="${anchor}">到达</text>
    </g>`;
}

function flagMarkup(p) {
  return `<g class="flag" id="${p}-flag" aria-hidden="true">
      <path class="flag-pole" d="M0 2 V-26"></path>
      <path class="flag-sail" d="M0 -26 L17 -20.5 L0 -15 Z"></path>
      <circle class="flag-foot" cx="0" cy="2" r="2.4"></circle>
    </g>`;
}

function ripple(p, n) {
  const [x, y] = CROSS_POINT[n];
  return `<g class="ripple" id="${p}-ripple" transform="translate(${x} ${y})" aria-hidden="true">
      <circle r="5"></circle><circle r="5"></circle><circle r="5"></circle>
    </g>`;
}

function bm(id, x, y, label = '敌军') {
  return `<g class="bm" id="${id}" style="transform:translate(${x}px,${y}px)">
      <rect x="-18" y="-10" width="36" height="20" rx="3"></rect>
      <text y="4" text-anchor="middle">${label}</text>
    </g>`;
}

function trail(id, from, to, curve = 0.18) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + (y2 - y1 === 0 ? 0 : 0) + (x2 > x1 ? -1 : 1) * curve * Math.abs(x2 - x1);
  return `<path id="${id}" class="trail" d="M${x1} ${y1} Q${mx.toFixed(0)} ${my.toFixed(0)} ${x2} ${y2}" fill="none"></path>`;
}

/* 第 1 页：四个编号 + 四条可高亮的方向示意 */
function page1() {
  const badges = [1, 2, 3, 4]
    .map((n) => {
      const [x, y] = ROUTES[n][0];
      const bx = x + (n % 2 ? -78 : 0);
      const by = y - (n === 1 ? 34 : 30);
      return `<g class="badge" id="p1-badge-${n}" data-cross="${n}" tabindex="0" role="button"
          aria-label="${CROSS_NAME[n]}，向${DIR[n]}，点击高亮这条方向"
          transform="translate(${bx} ${by})">
          <circle r="13"></circle>
          <text y="5" text-anchor="middle">${n}</text>
        </g>
        <text class="badge-dir" id="p1-dir-${n}" x="${bx + 18}" y="${by + 5}">${DIR[n]}</text>`;
    })
    .join('');

  return [1, 2, 3, 4].map((n) => route('p1', n, 'route--peek')).join('') + badges;
}

/* 第 2 页：原计划北渡长江 + 四周敌军靠拢 + 一渡向西 */
function page2() {
  return `
    <g class="plan" id="p2-plan">
      <path class="plan-line" d="M470 404 C452 300 404 214 390 74"></path>
      <polygon class="plan-tip" points="390,62 382,80 398,80"></polygon>
      <text class="plan-label" x="400" y="58">原计划：北渡长江</text>
    </g>
    <g class="blue-group" id="p2-blue">
      ${bm('p2-bm1', 106, 128)}
      ${bm('p2-bm2', 690, 158)}
      ${bm('p2-bm3', 96, 306)}
      ${bm('p2-bm4', 682, 452)}
      ${trail('p2-t1', [140, 146], [232, 182])}
      ${trail('p2-t2', [654, 172], [560, 210])}
      ${trail('p2-t3', [130, 320], [222, 352])}
      ${trail('p2-t4', [646, 432], [552, 400])}
    </g>
    ${route('p2', 1)}`;
}

/* 第 3 页：敌军主力向西移动，黔北相对空虚；二渡向东 */
function page3() {
  return `
    ${route('p3', 1, 'route--ghost')}
    <g class="blue-group" id="p3-blue">
      ${bm('p3-bm1', 630, 132)}
      ${bm('p3-bm2', 646, 250)}
      ${bm('p3-bm3', 618, 356)}
      ${trail('p3-t1', [612, 126], [486, 96])}
      ${trail('p3-t2', [628, 244], [500, 214])}
      ${trail('p3-t3', [600, 350], [472, 320])}
    </g>
    ${route('p3', 2)}`;
}

/* 第 4 页（示意版）：敌军自东面包围靠拢 → 三渡向西 → 敌军向西集中 → 态势变化 */
function page4() {
  return `
    ${route('p4', 1, 'route--ghost')}
    ${route('p4', 2, 'route--ghost')}
    <g class="blue-group" id="p4-blue">
      ${bm('p4-bm1', 700, 150)}
      ${bm('p4-bm2', 706, 258)}
      ${bm('p4-bm3', 698, 360)}
      ${trail('p4-t1', [676, 152], [420, 150])}
      ${trail('p4-t2', [682, 258], [424, 262])}
      ${trail('p4-t3', [674, 358], [414, 364])}
    </g>
    <ellipse class="zone" id="p4-zone" cx="356" cy="258" rx="188" ry="148"></ellipse>
    ${route('p4', 3)}`;
}

/* 第 5 页：前三渡为浅色虚线，四渡向东 */
function page5() {
  return `
    ${route('p5', 1, 'route--ghost')}
    ${route('p5', 2, 'route--ghost')}
    ${route('p5', 3, 'route--ghost')}
    ${route('p5', 4)}`;
}

const EXTRAS = { 1: page1, 2: page2, 3: page3, 4: page4, 5: page5 };

/* ---------- 三渡页：接入地图底图与素材，坐标与底图完全一致 ---------- */
const MAP_W = 1672;
const MAP_H = 941;

/* 素材板是一整张透明图：每面旗、每个节点都从自己那一格里裁出来，
   不把整张素材板当背景。裁切与摆放都在 1672×941 这套坐标系里完成。 */
const clips = new Map();

function clipDefs() {
  let out = '';
  for (const [id, [, , w, h]] of clips) {
    out += `<clipPath id="${id}"><rect x="0" y="0" width="${w}" height="${h}"></rect></clipPath>`;
  }
  return `<defs>${out}</defs>`;
}

function mark(key, x, y, w, h, cls = '') {
  const [cx, cy, cw, ch] = CELL[key];
  const id = `mc-${key}-${Math.round(w)}x${Math.round(h)}`;
  clips.set(id, [0, 0, w, h]);
  const sx = w / cw;
  const sy = h / ch;
  return `<g${cls ? ` class="${cls}"` : ''} transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" clip-path="url(#${id})">
      <image href="${IMG.sheet}" x="${(-cx * sx).toFixed(2)}" y="${(-cy * sy).toFixed(2)}"
        width="${(SHEET.w * sx).toFixed(2)}" height="${(SHEET.h * sy).toFixed(2)}"></image>
    </g>`;
}

/* 同一坐标系（1672×941）下的示意路线：只表示方向与相对位置，不是真实行军轨迹 */
export const MAP_ROUTES = {
  1: [[1104, 540], [1010, 552], [930, 562], [852, 566], [780, 572], [700, 566], [620, 576], [560, 570]],
  2: [[560, 660], [640, 668], [720, 674], [800, 682], [880, 690], [960, 684], [1046, 690]],
  3: [[1012, 430], [952, 420], [898, 424], [848, 432], [796, 448], [744, 456], [700, 442], [650, 450], [600, 442], [556, 452]],
  4: [[560, 300], [640, 294], [700, 306], [762, 300], [830, 292], [900, 300], [962, 292]],
};

const MAP_CROSS = { 1: [818, 568], 2: [818, 682], 3: [848, 432], 4: [762, 300] };

function mapRoute(p, n, cls = 'route--red') {
  return `<path id="${p}-route-${n}" class="route ${cls}" d="${smooth(MAP_ROUTES[n])}" fill="none"></path>`;
}

/* 素材板上的旗：旗杆底端落在坐标点上，随路线移动 */
function mapFlag(id, which) {
  const h = which === 'blue' ? 108 : 118;
  const w = which === 'blue' ? 94 : 97;
  const ox = which === 'blue' ? -0.05 : -0.08;
  return `<g class="flag" id="${id}" aria-hidden="true">
      ${mark(which === 'blue' ? 'flagBlue' : 'flagRed', w * ox, -h * 0.97, w, h)}
    </g>`;
}

function mapNode(id, x, y, { label, cls = 'mk--start', aria, labelDy = -62 }) {
  const isStart = cls === 'mk--start';
  return `<g class="mk ${cls}" id="${id}" data-node="${isStart ? 'start' : 'end'}" tabindex="0" role="button"
      aria-label="${aria}" transform="translate(${x} ${y})">
      ${isStart ? '<circle class="halo" r="34"></circle><circle class="halo halo--2" r="34"></circle>' : ''}
      ${mark('node', -42, -43, 84, 86, 'node-img')}
      <circle class="hit" r="56"></circle>
      <text class="mk-label" x="0" y="${labelDy}" text-anchor="middle">${label}</text>
    </g>`;
}

function mapRipple(id, n) {
  const [x, y] = MAP_CROSS[n];
  return `<g class="ripple" id="${id}" transform="translate(${x} ${y})" aria-hidden="true">
      <circle r="12"></circle><circle r="12"></circle><circle r="12"></circle>
    </g>`;
}

function enemyFlag(id, x, y) {
  return `<g class="bm" id="${id}" style="transform:translate(${x}px,${y}px)">
      ${mark('flagBlue', -20, -60, 50, 60)}
      <text y="24" text-anchor="middle">敌军</text>
    </g>`;
}

function page4Map() {
  const [sx, sy] = MAP_ROUTES[3][0];
  const line = MAP_ROUTES[3];
  const [ex, ey] = line[line.length - 1];

  return `<svg class="diagram diagram--map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="group"
    aria-label="三渡赤水方向示意：红军由东岸向西渡过赤水河进入川南，敌军随后向西集中">
  <title>三渡赤水方向示意（方向示意，非精确地理图）</title>
  <defs>
    <marker id="arw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" fill="#a6342a"></path>
    </marker>
    <clipPath id="p4clip"><rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" rx="10"></rect></clipPath>
  </defs>

  <g clip-path="url(#p4clip)">
    <image class="d-map" href="${IMG.map}" x="0" y="0" width="${MAP_W}" height="${MAP_H}"></image>
  </g>
  <rect class="d-map-frame" x="1.5" y="1.5" width="${MAP_W - 3}" height="${MAP_H - 3}" rx="10"></rect>

  <text class="d-river-name d-river-name--v" x="884" y="176">赤水河</text>
  <text class="d-bank" x="756" y="866" text-anchor="end">西岸</text>
  <text class="d-bank" x="820" y="866">东岸</text>

  <g class="d-north" aria-hidden="true" transform="translate(288 168)">
    <path d="M0 8 V-46"></path>
    <polygon points="0,-62 -10,-44 10,-44"></polygon>
    <text x="0" y="34" text-anchor="middle">北</text>
  </g>

  ${mapRoute('p4', 1, 'route--ghost')}
  ${mapRoute('p4', 2, 'route--ghost')}

  <ellipse class="zone" id="p4-zone" cx="790" cy="470" rx="330" ry="245"></ellipse>

  <g class="blue-group" id="p4-blue">
    ${enemyFlag('p4-bm1', 1300, 240)}
    ${enemyFlag('p4-bm2', 1345, 458)}
    ${enemyFlag('p4-bm3', 1292, 676)}
    ${trail('p4-t1', [1288, 246], [700, 300])}
    ${trail('p4-t2', [1332, 462], [772, 566])}
    ${trail('p4-t3', [1280, 672], [700, 690])}
  </g>

  ${mapRoute('p4', 3)}

  ${mapNode('p4-start', sx, sy, { label: '红军起点', aria: '红军起点，点击查看这次怎样渡河' })}
  ${mapNode('p4-end', ex, ey, { label: '到达', cls: 'mk--end', labelDy: 58, aria: '到达点，点击查看这一步的目的' })}
  ${mapFlag('p4-flag', 'red')}
  ${mapRipple('p4-ripple', 3)}

  <g class="d-legend" aria-hidden="true">
    <rect class="d-legend-bg" x="44" y="778" width="326" height="128" rx="4" opacity=".88"></rect>
    ${mark('flagRed', 64, 790, 32, 39)}
    <text x="110" y="818">红军</text>
    ${mark('flagBlue', 64, 850, 31, 39)}
    <text x="110" y="878">敌军</text>
  </g>
  <text class="d-note" x="1604" y="882" text-anchor="end">方向示意 · 非精确地理图</text>
  ${clipDefs()}
</svg>`;
}

const CUR = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 };

function compass() {
  return `<g class="d-north" aria-hidden="true">
      <path d="M56 112 V70"></path>
      <polygon points="56,60 49,74 63,74"></polygon>
      <text x="56" y="130" text-anchor="middle">北</text>
    </g>`;
}

function legend() {
  return `<g class="d-legend" aria-hidden="true">
      <g class="lg lg--red" transform="translate(26 456)">
        <path d="M0 0 H30"></path><polygon points="40,0 29,-4.5 29,4.5"></polygon>
        <text x="48" y="5">红军</text>
      </g>
      <g class="lg lg--blue" transform="translate(26 482)">
        <path d="M0 0 H30"></path><polygon points="40,0 29,-4.5 29,4.5"></polygon>
        <text x="48" y="5">敌军</text>
      </g>
    </g>
    <text class="d-note" x="740" y="492" text-anchor="end">方向示意 · 非精确地理图</text>`;
}

export function diagramFor(pageId) {
  if (pageId === 4) return page4Map();
  const p = 'p' + pageId;
  const n = CUR[pageId] || 1;
  const label =
    pageId === 1
      ? '四渡赤水方向示意图：赤水河纵贯画面，四次渡河的方向依次为西、东、西、东'
      : `四渡赤水方向示意：本页为${CROSS_NAME[n]}，向${DIR[n]}；红色为红军，蓝色为敌军`;

  const extras = (EXTRAS[pageId] || (() => ''))();
  const live =
    pageId === 1
      ? ''
      : `${ripple(p, n)}${startNode(p, n)}${endNode(p, n)}${flagMarkup(p)}`;

  return `<svg class="diagram" viewBox="0 0 760 520" role="group" aria-label="${label}">
    <title>${label}</title>
    <defs>
      <marker id="arw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#a6342a"></path>
      </marker>
    </defs>
    <rect class="d-paper" x="0.5" y="0.5" width="759" height="519" rx="8"></rect>
    ${contours()}
    <path class="d-river-band" d="${RIVER_D}"></path>
    <path class="d-river" d="${RIVER_D}"></path>
    <path class="d-river-core" d="${RIVER_D}"></path>
    <text class="d-river-name" x="402" y="505" text-anchor="middle">赤水河</text>
    <text class="d-bank" x="356" y="62" text-anchor="end">西岸</text>
    <text class="d-bank" x="450" y="62">东岸</text>
    ${compass()}
    ${extras}
    ${live}
    ${legend()}
  </svg>`;
}
