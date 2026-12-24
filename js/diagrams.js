/* 程序绘制的方向示意图（纯 SVG，不依赖任何新图片）
   统一朝上为北、河流自上而下、左下角图例固定：
   红色 = 红军 · 蓝色 = 国民党军 · 右下角注明“方向示意 · 非精确地理图”。
   只表达“向西 / 向东 / 由哪里靠拢”的方向关系，不标注未核实的渡口与城市位置。 */

const RIVER_D =
  'M392 2 C356 64 428 108 398 170 C368 232 432 268 402 332 C372 396 434 430 404 494 C394 514 398 522 396 530';

/* 地图纸上的等高线纹理 */
function contours() {
  let out = '';
  for (let i = 0; i < 11; i++) {
    const y = 26 + i * 48;
    const a = 9 + (i % 3) * 7;
    out += `<path d="M-20 ${y} C 110 ${y - a} 190 ${y + a} 300 ${y - 3} S 520 ${y + a} 780 ${y - a}" />`;
  }
  return `<g class="d-contours" aria-hidden="true">${out}</g>`;
}

/* 箭头尖 */
function tip(x, y, angle, s = 8.5) {
  const rad = (angle * Math.PI) / 180;
  const rot = (dx, dy) =>
    `${(x + dx * Math.cos(rad) - dy * Math.sin(rad)).toFixed(1)},${(
      y + dx * Math.sin(rad) + dy * Math.cos(rad)
    ).toFixed(1)}`;
  return `${x.toFixed(1)},${y.toFixed(1)} ${rot(-15, -s)} ${rot(-15, s)}`;
}

/* 一条箭头：from → to，bow 控制弧度方向与大小 */
function arrow({ id, from, to, bow = 0.12, color = 'red', badge, dirLabel, ghost = false }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / len) * bow * len;
  const cy = my + (dx / len) * bow * len;
  const angle = (Math.atan2(y2 - cy, x2 - cx) * 180) / Math.PI;
  const d = `M${x1} ${y1} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}`;

  const cls = ['arrow', `arrow--${color}`, ghost ? 'is-ghost' : ''].filter(Boolean).join(' ');
  const badgeSvg =
    badge && !ghost
      ? `<g class="arrow-badge" transform="translate(${badge.x} ${badge.y})">
           <circle r="14"></circle><text y="5">${badge.label}</text>
         </g>${
           dirLabel
             ? `<text class="arrow-dir" x="${badge.x + 27}" y="${badge.y + 5}">${dirLabel}</text>`
             : ''
         }`
      : '';

  return `<g class="${cls}" id="${id}">
      <path class="arrow-line" d="${d}" pathLength="100"></path>
      <polygon class="arrow-tip" points="${tip(x2, y2, angle)}"></polygon>
      ${badgeSvg}
    </g>`;
}

/* 原计划线（第 2 页） */
const PLAN = `
  <g class="plan" id="p2-plan">
    <path class="plan-line" d="M394 178 L386 64"></path>
    <polygon class="plan-tip" points="386,52 378,70 394,70"></polygon>
    <text class="plan-label" x="404" y="74">原计划：北渡长江</text>
  </g>`;

const NORTH = `
  <g class="d-north" aria-hidden="true">
    <path d="M56 112 V70"></path>
    <polygon points="56,60 49,74 63,74"></polygon>
    <text x="56" y="130" text-anchor="middle">北</text>
  </g>`;

const LEGEND = `
  <g class="d-legend" transform="translate(22 414)">
    <rect class="d-legend-bg" x="0" y="0" width="206" height="76" rx="8"></rect>
    <g class="lg lg--red" transform="translate(16 25)">
      <path d="M0 0 H32"></path><polygon points="44,0 31,-5.5 31,5.5"></polygon>
      <text x="52" y="5">红军</text>
    </g>
    <g class="lg lg--blue" transform="translate(16 54)">
      <path d="M0 0 H32"></path><polygon points="44,0 31,-5.5 31,5.5"></polygon>
      <text x="52" y="5">国民党军</text>
    </g>
  </g>
  <text class="d-note" x="740" y="486" text-anchor="end">方向示意 · 非精确地理图</text>`;

/* 四次渡河的固定位置：①西 ②东 ③西 ④东
   同一朝向、同一图例；箭头只表达“向东 / 向西”，不代表真实距离与渡口位置 */
const CROSS = {
  1: { from: [470, 400], to: [218, 396], badge: { x: 470, y: 374, label: '1' } },
  2: { from: [322, 300], to: [600, 296], badge: { x: 306, y: 274, label: '2' } },
  3: { from: [470, 206], to: [216, 202], badge: { x: 470, y: 232, label: '3' } },
  4: { from: [320, 128], to: [606, 124], badge: { x: 320, y: 102, label: '4' } },
};

function crossing(n, { ghost = false, prefix = '', dirLabel } = {}) {
  const c = CROSS[n];
  return arrow({
    id: `${prefix}c${n}`,
    from: c.from,
    to: c.to,
    bow: 0.1,
    color: 'red',
    badge: c.badge,
    dirLabel,
    ghost,
  });
}

/* 各页的箭头组合 */
const LAYERS = {
  // 第 1 页：四次方向依次出现的小图
  1: () =>
    [
      crossing(1, { prefix: 'p1-', dirLabel: '西' }),
      crossing(2, { prefix: 'p1-', dirLabel: '东' }),
      crossing(3, { prefix: 'p1-', dirLabel: '西' }),
      crossing(4, { prefix: 'p1-', dirLabel: '东' }),
    ].join(''),

  // 第 2 页：原计划北进 → 敌情靠拢 → 一渡向西
  2: () =>
    PLAN +
    [
      arrow({ id: 'p2-b1', from: [76, 122], to: [198, 168], bow: -0.1, color: 'blue' }),
      arrow({ id: 'p2-b2', from: [706, 158], to: [584, 204], bow: -0.1, color: 'blue' }),
      arrow({ id: 'p2-b3', from: [66, 304], to: [188, 344], bow: 0.1, color: 'blue' }),
      arrow({ id: 'p2-b4', from: [694, 462], to: [572, 414], bow: 0.1, color: 'blue' }),
      crossing(1, { prefix: 'p2-' }),
    ].join(''),

  // 第 3 页：敌军主力向川黔边境移动，黔北相对空虚 → 二渡向东
  3: () =>
    [
      crossing(1, { ghost: true, prefix: 'p3-' }),
      arrow({ id: 'p3-b1', from: [614, 112], to: [432, 132], bow: -0.06, color: 'blue' }),
      arrow({ id: 'p3-b2', from: [652, 206], to: [452, 222], bow: -0.05, color: 'blue' }),
      arrow({ id: 'p3-b3', from: [604, 330], to: [444, 348], bow: 0.06, color: 'blue' }),
      crossing(2, { prefix: 'p3-' }),
    ].join(''),

  // 第 4 页：包围靠拢 → 三渡向西 → 敌军向西调整（两步）
  4: () =>
    [
      crossing(1, { ghost: true, prefix: 'p4-' }),
      crossing(2, { ghost: true, prefix: 'p4-' }),
      arrow({ id: 'p4-b1', from: [704, 140], to: [614, 148], bow: -0.05, color: 'blue' }),
      arrow({ id: 'p4-b2', from: [708, 247], to: [618, 255], bow: -0.04, color: 'blue' }),
      arrow({ id: 'p4-b3', from: [700, 352], to: [610, 360], bow: 0.05, color: 'blue' }),
      crossing(3, { prefix: 'p4-' }),
      arrow({ id: 'p4-b4', from: [572, 152], to: [306, 166], bow: -0.06, color: 'blue' }),
      arrow({ id: 'p4-b5', from: [574, 259], to: [308, 273], bow: -0.05, color: 'blue' }),
      arrow({ id: 'p4-b6', from: [568, 364], to: [302, 378], bow: 0.06, color: 'blue' }),
    ].join(''),

  // 第 5 页：四渡向东
  5: () =>
    [
      crossing(1, { ghost: true, prefix: 'p5-' }),
      crossing(2, { ghost: true, prefix: 'p5-' }),
      crossing(3, { ghost: true, prefix: 'p5-' }),
      crossing(4, { prefix: 'p5-' }),
    ].join(''),
};

export function diagramFor(pageId) {
  const layer = (LAYERS[pageId] || (() => ''))();
  const label =
    pageId === 1
      ? '四次渡河的方向示意：向西、向东、向西、向东'
      : '四渡赤水方向示意：红色为红军，蓝色为国民党军，方向示意非精确地理图';
  return `<svg class="diagram" viewBox="0 0 760 520" role="img" aria-label="${label}">
    <title>${label}</title>
    <rect class="d-paper" x="0.5" y="0.5" width="759" height="519" rx="8"></rect>
    ${contours()}
    <path class="d-river-band" d="${RIVER_D}"></path>
    <path class="d-river" d="${RIVER_D}"></path>
    <path class="d-river-core" d="${RIVER_D}"></path>
    ${NORTH}
    ${layer}
    ${LEGEND}
  </svg>`;
}
