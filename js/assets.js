/* v1.02 · 图片地址的唯一出口。
   本地预览用仓库内的 assets/ 文件；发布到 GitHub Pages 时（托管方无法上传二进制），
   自动改用用户上传素材的公开直链，页面本身仍是同一套代码与坐标系。 */

const host = location.hostname;
const isLocal =
  location.protocol === 'file:' ||
  host === '' ||
  host === 'localhost' ||
  host === '127.0.0.1' ||
  host === '[::1]' ||
  /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(host);

const CDN = {
  map: 'https://aka.doubaocdn.com/s/y33A2CbFZA',
  sheet: 'https://aka.doubaocdn.com/s/QC1XT1YGDq',
  bridge: 'https://aka.doubaocdn.com/s/HopMVVxDgQ',
  ridge: 'https://aka.doubaocdn.com/s/ftGY2hV8Ke',
  river: 'https://aka.doubaocdn.com/s/V1ozUXjzVv',
};

export const IMG = {
  map: isLocal ? 'assets/map-base.svg' : CDN.map,
  sheet: isLocal ? 'assets/sheet.png' : CDN.sheet,
  bridge: isLocal ? 'assets/scene-bridge.svg' : CDN.bridge,
  ridge: isLocal ? 'assets/scene-ridge.svg' : CDN.ridge,
  river: isLocal ? 'assets/river-crossing.svg' : CDN.river,
};

/* 素材板：3 列 × 2 行，每格只取自己那块（裁切坐标基于原图 1536×1024） */
export const SHEET = { w: 1536, h: 1024 };
export const CELL = {
  flagRed: [128, 54, 332, 410],
  flagBlue: [644, 56, 320, 410],
  node: [1076, 64, 380, 388],
  tagRed: [32, 618, 450, 280],
  tagBlue: [542, 620, 454, 280],
  bookmark: [1200, 568, 148, 384],
};

document.documentElement.style.setProperty('--sheet-img', `url("${IMG.sheet}")`);

/* 供 pages.js 取插页与照片地址（它在模块初始化时读取） */
globalThis.__BOOK_IMAGES__ = { bridge: IMG.bridge, ridge: IMG.ridge, river: IMG.river };
