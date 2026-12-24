/* 绘本主控（v1.02）：渲染六页、翻页、把地图与互动接起来。
   阅读顺序固定 1→6；读者只决定“看哪一部分”，不改变历史事实。 */

import './assets.js';
import { pages } from './data/pages.js';
import { diagramFor } from './diagrams.js';
import { interactions, stopAll } from './interactions.js';

const bookEl = document.getElementById('book');
const leaveHooks = new Map();
let current = 0;

/* 每页只突出少量关键词，其余正文用常规字重 */
const KEYWORDS = {
  2: ['北渡长江'],
  3: ['空隙'],
  4: ['包围态势'],
  5: ['时间差'],
  6: ['主动权'],
};

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function withKeywords(text, pageId) {
  const words = KEYWORDS[pageId] || [];
  let html = esc(text);
  words.forEach((w) => {
    const safe = esc(w);
    if (html.includes(safe) && !html.includes(`<b class="kw">${safe}</b>`)) {
      html = html.replace(safe, `<b class="kw">${safe}</b>`);
    }
  });
  return html;
}

/* ---------------- 视觉区 ---------------- */

function visualMarkup(page) {
  const v = page.visual;
  if (v.kind === 'plate') {
    return `<div class="image-frame image-frame--plate" tabindex="0" role="button" aria-label="画面：点击可放大查看细节，再点一次回到全图">
        <img src="${v.src}" alt="${esc(v.alt)}" loading="eager">
      </div>
      <p class="figure-caption">${esc(v.caption)}</p>`;
  }
  if (v.kind === 'diagram') {
    const tools =
      page.id >= 3
        ? `<div class="map-tools">
             <button class="switch" type="button" data-ghost-toggle aria-pressed="false">显示此前路线</button>
           </div>`
        : '';
    return `<div class="diagram-wrap">${diagramFor(page.id)}</div>${tools}`;
  }
  return `
    <div class="image-frame image-frame--zoom">
      <img src="${v.src}" alt="${esc(v.alt)}" loading="eager">
    </div>
    <p class="figure-caption">${esc(v.caption)}</p>`;
}

/* ---------------- 一页 ---------------- */

function pageMarkup(page, index) {
  const total = pages.length;
  const interaction = interactions[page.interaction.kind];
  const num = page.plate ? '画面' : String(page.id).padStart(2, '0');
  const totalTxt = String(total).padStart(2, '0');
  const chapterTxt = String(pages.filter((p) => !p.plate).length).padStart(2, '0');
  const posTxt = String(index + 1).padStart(2, '0');

  return `
    <section class="page${index === 0 ? ' is-active' : ''}${page.plate ? ' page--plate' : ''}" id="page-${page.id}" data-page-id="${page.id}" aria-label="第 ${index + 1} 页，共 ${total} 页：${esc(page.title)}">
      <div class="page__visual">${visualMarkup(page)}</div>
      <div class="page__text">
        <p class="page__index"><b>${num}</b>${page.plate ? '' : `<span>/ ${chapterTxt}</span>`}<span>· ${esc(page.label)}</span></p>
        <h2 class="page__title">${esc(page.title)}</h2>
        <div class="page__body">${page.body.map((p) => `<p>${withKeywords(p, page.id)}</p>`).join('')}</div>
        <div class="interaction" data-interaction>${interaction.markup()}</div>
        <div class="pagenav">
          <button type="button" data-nav="prev" ${index === 0 ? 'disabled' : ''}>上一页</button>
          <button type="button" data-nav="next" ${index === total - 1 ? 'disabled' : ''}>下一页</button>
          <span class="pagenav__pos">${posTxt} / ${totalTxt}</span>
        </div>
      </div>
    </section>`;
}

/* ---------------- 翻页 ---------------- */

function pageCtx(pageId) {
  return {
    onPageLeave(fn) {
      if (!leaveHooks.has(pageId)) leaveHooks.set(pageId, []);
      leaveHooks.get(pageId).push(fn);
    },
    goto(index) {
      goto(index);
    },
  };
}

function goto(index, opts = {}) {
  const next = Math.max(0, Math.min(pages.length - 1, index));
  const prevId = pages[current].id;
  stopAll();
  if (leaveHooks.has(prevId)) leaveHooks.get(prevId).forEach((fn) => fn());

  current = next;
  document.querySelectorAll('.page').forEach((el, i) => {
    el.classList.toggle('is-active', i === next);
  });
  if (history.replaceState) history.replaceState(null, '', '#p' + pages[next].id);

  if (opts.scroll !== false) {
    const top = bookEl.getBoundingClientRect().top + window.scrollY - 12;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  }
}

/* ---------------- 启动 ---------------- */

bookEl.innerHTML = pages.map(pageMarkup).join('');

pages.forEach((page) => {
  const pageEl = document.getElementById('page-' + page.id);
  if (!pageEl) return;
  interactions[page.interaction.kind].bind(pageEl, pageCtx(page.id));

  pageEl.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      goto(current + (btn.dataset.nav === 'next' ? 1 : -1));
    });
  });

  const ghostToggle = pageEl.querySelector('[data-ghost-toggle]');
  const svg = pageEl.querySelector('.diagram');
  if (ghostToggle && svg) {
    ghostToggle.addEventListener('click', () => {
      const on = !svg.classList.contains('show-ghost');
      svg.classList.toggle('show-ghost', on);
      ghostToggle.setAttribute('aria-pressed', String(on));
      ghostToggle.textContent = on ? '隐藏此前路线' : '显示此前路线';
    });
  }
});

document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    goto(current + 1);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    goto(current - 1);
  }
});

/* 支持 #p3 这样的深链接：便于分享与检查某一页 */
function hashIndex() {
  const m = /^#p?([\w-]+)$/.exec(location.hash);
  if (!m) return 0;
  const key = m[1];
  const idx = pages.findIndex((p) => String(p.id) === key);
  return idx < 0 ? 0 : idx;
}

window.addEventListener('hashchange', () => goto(hashIndex(), { scroll: false }));

if (location.hash) goto(hashIndex(), { scroll: false });
