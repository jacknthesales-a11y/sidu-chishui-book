/* 绘本主控：渲染六页、翻页、把互动与 AI 接起来。
   阅读顺序固定为 1→6，用户操作不会改变历史事实，只改变“看哪一部分”。 */

import { pages } from './data/pages.js';
import { diagramFor } from './diagrams.js';
import { interactions } from './interactions.js';
import { initAI } from './ai.js';

const bookEl = document.getElementById('book');
const leaveHooks = new Map();
let aiApi = null;
let current = 0;

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ESC_MAP[c]);
}

/* ---------------- 视觉区 ---------------- */

function visualMarkup(page) {
  const v = page.visual;
  if (v.kind === 'diagram') {
    return `<div class="diagram-wrap">${diagramFor(page.id)}</div>`;
  }
  if (v.kind === 'map') {
    return `
      <div class="image-frame">
        <img src="${v.src}" alt="${esc(v.alt)}" loading="eager">
      </div>
      <div class="inset" data-inset hidden>
        <button class="inset__close" type="button" data-close-inset aria-label="收起方向小图">×</button>
        ${diagramFor(1)}
      </div>
      <p class="figure-caption">${esc(v.caption)}</p>`;
  }
  return `
    <div class="image-frame image-frame--zoom">
      <img src="${v.src}" alt="${esc(v.alt)}" loading="eager">
    </div>
    <p class="figure-caption">${esc(v.caption)}</p>`;
}

/* ---------------- AI 区 ---------------- */

function askMarkup(page) {
  const isAnswerPage = page.ask.kind === 'answer';
  const compose = isAnswerPage
    ? ''
    : `<div class="ask__compose" data-ai-compose>
         <p class="ask__q">
           <span>推荐问题</span>
           <button class="chip" type="button" data-ai-action="reco">${esc(page.ask.question)}</button>
         </p>
         <form class="ask__form" data-ai-form>
           <input type="text" maxlength="80" placeholder="${esc(page.ask.placeholder || '也可以问别的…')}" data-ai-input aria-label="向绘本讲解员提问">
           <button class="btn btn--small" type="submit">提问</button>
         </form>
       </div>`;

  const lead = isAnswerPage
    ? '模型会在本机读你写下的回答，给出一段不超过100字的回应，不打分。'
    : '讲解由 Qwen3-0.6B 在你的浏览器里运行，不用账号、不用密钥。首次使用要下载模型，之后缓存在本机。';

  return `
    <section class="ask" data-ai-panel data-page="${page.id}" data-ai-state="off">
      <div class="ask__head">
        <h3>问问AI</h3>
        <span class="ask__badge" data-ai-badge>未启动</span>
      </div>

      <div class="blk blk--start">
        <p class="ask__lead">${lead}</p>
        <button class="btn btn--small" type="button" data-ai-action="start">开启AI讲解</button>
      </div>

      <div class="blk blk--setup">
        <ul class="checks" data-ai-checks><li data-level="warn">正在检查运行环境…</li></ul>
        <p class="ask__warn" data-ai-setup-note hidden></p>
        <div class="ask__actions">
          <button class="btn btn--small" type="button" data-ai-action="confirm">开始下载并加载</button>
          <button class="btn btn--small btn--quiet" type="button" data-ai-action="cpu" hidden>改用 CPU 模式</button>
          <button class="btn btn--small btn--quiet" type="button" data-ai-action="back">先不加载</button>
        </div>
      </div>

      <div class="blk blk--loading">
        <p class="ask__status" data-ai-status>正在准备…</p>
        <div class="bar"><span data-ai-bar></span></div>
        <p class="ask__meta" data-ai-meta></p>
        <button class="btn btn--small btn--quiet" type="button" data-ai-action="cancel">取消加载</button>
      </div>

      <div class="blk blk--ready">
        <p class="ask__lead">模型已就绪：回答由本机的 Qwen3-0.6B 生成，标注为“AI辅助讲解”。</p>
      </div>

      <div class="blk blk--error">
        <p class="ask__error" data-ai-error></p>
        <div class="ask__actions">
          <button class="btn btn--small" type="button" data-ai-action="retry">重试</button>
          <button class="btn btn--small btn--quiet" type="button" data-ai-action="preset">看${esc(page.ask.presetLabel || '预设讲解')}</button>
        </div>
      </div>

      ${compose}

      <div class="answer" data-ai-answer hidden>
        <p class="answer__tag" data-ai-answer-tag></p>
        <p class="answer__text" data-ai-answer-text></p>
        <p class="answer__meta" data-ai-answer-meta></p>
      </div>

      <div class="preset" data-ai-preset hidden>
        <p class="preset__tag" data-ai-preset-tag></p>
        <p class="preset__text" data-ai-preset-text></p>
      </div>
    </section>`;
}

/* ---------------- 一页 ---------------- */

function pageMarkup(page, index) {
  const total = pages.length;
  const interaction = interactions[page.interaction.kind];
  const extra =
    page.footerActions && page.footerActions.length
      ? `<div class="pagenav__extra">
           <button type="button" data-footer="replay">回看四次渡河</button>
           <button type="button" data-footer="restart">重新阅读</button>
         </div>`
      : '';

  return `
    <section class="page${index === 0 ? ' is-active' : ''}" id="page-${page.id}" data-page-id="${page.id}" aria-label="第 ${page.id} 页：${esc(page.title)}">
      <div class="page__visual">${visualMarkup(page)}</div>
      <div class="page__text">
        <p class="page__index"><b>${String(page.id).padStart(2, '0')}</b><span>/ ${String(total).padStart(2, '0')}</span><span>· ${esc(page.label)}</span></p>
        <h2 class="page__title">${esc(page.title)}</h2>
        <div class="page__body">${page.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
        <div class="interaction" data-interaction>${interaction.markup()}</div>
        ${askMarkup(page)}
        <div class="pagenav">
          <button type="button" data-nav="prev" ${index === 0 ? 'disabled' : ''}>上一页</button>
          <button type="button" data-nav="next" ${index === total - 1 ? 'disabled' : ''}>下一页</button>
          <span class="pagenav__pos">${String(page.id).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
          ${extra}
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
    askAI: (id, q) => (aiApi ? aiApi.ask(id, q) : false),
    aiReady: () => (aiApi ? aiApi.ready() : false),
    showPreset: (id) => aiApi && aiApi.showPreset(id),
  };
}

function goto(index, opts = {}) {
  const next = Math.max(0, Math.min(pages.length - 1, index));
  const prevId = pages[current].id;
  if (leaveHooks.has(prevId)) leaveHooks.get(prevId).forEach((fn) => fn());

  current = next;
  document.querySelectorAll('.page').forEach((el, i) => {
    el.classList.toggle('is-active', i === next);
  });
  if (history.replaceState) {
    history.replaceState(null, '', '#p' + pages[next].id);
  }

  if (opts.scroll !== false) {
    const top = bookEl.getBoundingClientRect().top + window.scrollY - 12;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  }
}

/* ---------------- 启动 ---------------- */

bookEl.innerHTML = pages.map(pageMarkup).join('');

aiApi = initAI();

pages.forEach((page) => {
  const pageEl = document.getElementById('page-' + page.id);
  if (!pageEl) return;
  interactions[page.interaction.kind].bind(pageEl, pageCtx(page.id));

  pageEl.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      goto(current + (btn.dataset.nav === 'next' ? 1 : -1));
    });
  });

  pageEl.querySelectorAll('[data-footer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.footer;
      goto(0);
      const observe = document.querySelector('#page-1 [data-act="observe"]');
      if (action === 'replay' && observe) observe.click();
      if (action === 'restart') {
        const inset = document.querySelector('#page-1 [data-inset]');
        if (inset) inset.hidden = true;
        const visual = document.querySelector('#page-1 .page__visual');
        if (visual) visual.classList.remove('is-observing');
      }
    });
  });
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
  const m = /^#p(\d+)$/.exec(location.hash);
  if (!m) return 0;
  const idx = pages.findIndex((p) => p.id === Number(m[1]));
  return idx < 0 ? 0 : idx;
}

window.addEventListener('hashchange', () => goto(hashIndex(), { scroll: false }));

if (location.hash) goto(hashIndex(), { scroll: false });
