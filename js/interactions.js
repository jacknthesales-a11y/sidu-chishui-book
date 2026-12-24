/* v1.02 · 六个可探索的互动：只用 SVG 路径、CSS 与原生 JS。
   不加载模型、不调用任何外部接口；每一步都由读者自己点出来。 */

import { IMG, CELL } from './assets.js';

const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduce = () => mq.matches;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const setHidden = (el, hide) => {
  if (el) el.hidden = hide;
};
const setText = (el, text) => {
  if (el) el.textContent = text;
};

/* 所有播放器登记在这里：翻页时统一停下，避免旧页面的动画继续跑 */
const live = new Set();
export function stopAll() {
  live.forEach((d) => d.pause());
}

/* 一条路线的播放器：沿线画出来 + 红旗沿线移动 + 过河时一次水波。
   可暂停、可继续，可恢复到本页初始状态。 */
class Draw {
  constructor(path, { flag = null, ripple = null, ms = 1600, onDone = null } = {}) {
    live.add(this);
    this.path = path;
    this.flag = flag;
    this.ripple = ripple;
    this.ms = ms;
    this.onDone = onDone;
    this.t = 0;
    this.raf = 0;
    this.on = false;
    this.waved = false;
    this.L = 0;
  }
  prep() {
    this.L = this.path.getTotalLength();
    this.path.style.strokeDasharray = `${this.L} ${this.L}`;
    this.path.style.strokeDashoffset = `${this.L}`;
    this.path.classList.add('is-live');
    if (this.flag) {
      this.flag.classList.add('is-on');
      this.place(0);
    }
  }
  place(t) {
    if (!this.flag) return;
    const pt = this.path.getPointAtLength(this.L * t);
    this.flag.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
  }
  wave() {
    if (!this.ripple) return;
    this.ripple.classList.add('is-on');
    window.setTimeout(() => this.ripple.classList.remove('is-on'), 1300);
  }
  paint() {
    this.path.style.strokeDashoffset = `${this.L * (1 - this.t)}`;
    this.place(this.t);
    if (!this.waved && this.t >= 0.44) {
      this.waved = true;
      this.wave();
    }
  }
  go() {
    this.on = true;
    this.t0 = performance.now() - this.t * this.ms;
    const step = (now) => {
      if (!this.on) return;
      this.t = Math.min(1, (now - this.t0) / this.ms);
      this.paint();
      if (this.t < 1) this.raf = requestAnimationFrame(step);
      else this.done();
    };
    this.raf = requestAnimationFrame(step);
  }
  start() {
    this.prep();
    this.t = 0;
    if (reduce()) {
      this.t = 0.999;
      this.paint();
      this.done();
      return;
    }
    this.go();
  }
  resume() {
    if (this.on || this.t >= 1) return;
    if (reduce()) {
      this.t = 0.999;
      this.paint();
      this.done();
      return;
    }
    this.go();
  }
  pause() {
    if (!this.on) return false;
    this.on = false;
    cancelAnimationFrame(this.raf);
    return true;
  }
  done() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.t = 1;
    this.path.style.strokeDashoffset = '0';
    this.place(1);
    if (!this.waved) {
      this.waved = true;
      this.wave();
    }
    this.path.classList.remove('is-drawing');
    this.path.classList.add('is-done');
    if (this.onDone) this.onDone();
  }
  reset() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.t = 0;
    this.waved = false;
    this.path.classList.remove('is-live', 'is-drawing', 'is-done');
    this.path.style.strokeDasharray = '';
    this.path.style.strokeDashoffset = '';
    if (this.flag) this.flag.classList.remove('is-on');
    if (this.ripple) this.ripple.classList.remove('is-on');
  }
}

/* 键盘点击：把 g 元素做成像按钮一样可用 */
function clickable(el, fn) {
  if (!el) return;
  el.addEventListener('click', fn);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      fn(e);
    }
  });
}

/* 信息纸签：点节点展开，再点或点空白收起 */
function makeTag(pageEl, svg) {
  const wrap = $('.diagram-wrap', pageEl);
  if (!wrap) return null;
  const tag = document.createElement('div');
  tag.className = 'tag';
  tag.hidden = true;
  const [tcx, tcy, tcw, tch] = CELL.tagRed;
  tag.innerHTML =
    `<svg class="tag__bg" viewBox="${tcx} ${tcy} ${tcw} ${tch}" preserveAspectRatio="none" aria-hidden="true">` +
    `<image href="${IMG.sheet}" x="0" y="0" width="1536" height="1024"></image></svg>` +
    '<p class="tag__text"></p><button class="tag__close" type="button" aria-label="关闭这条说明">×</button>';
  wrap.appendChild(tag);

  const close = () => {
    tag.hidden = true;
    tag.classList.remove('is-in');
  };
  const closeBtn = $('.tag__close', tag);
  if (closeBtn) closeBtn.addEventListener('click', close);
  wrap.addEventListener('click', (e) => {
    if (!e.target.closest('.tag') && !e.target.closest('[data-node]')) close();
  });

  return {
    open(anchorEl, text) {
      const tr = anchorEl.getAttribute('transform') || '';
      const m = /translate\(([-\d.]+)[ ,]([-\d.]+)\)/.exec(tr);
      if (!m || !svg || !svg.getScreenCTM) return;
      /* 用节点的画布坐标换算到屏幕，再折成相对容器百分比：任何 viewBox 比例都对得上 */
      const pt = svg.createSVGPoint();
      pt.x = Number(m[1]);
      pt.y = Number(m[2]);
      const onScreen = pt.matrixTransform(svg.getScreenCTM());
      const box = wrap.getBoundingClientRect();
      tag.style.left = `${((onScreen.x - box.left) / box.width) * 100}%`;
      tag.style.top = `${((onScreen.y - box.top) / box.height) * 100}%`;
      setText($('.tag__text', tag), text);
      tag.hidden = false;
      tag.classList.add('is-in');
    },
    close,
  };
}

function svgOf(pageEl) {
  return $('.diagram', pageEl);
}

function routeOf(svg, p, n) {
  return svg ? $(`#${p}-route-${n}`, svg) : null;
}

export const interactions = {
  /* ---------------- 第 1 页：四次方向 ---------------- */
  sequence: {
    markup: () => `
      <p class="interaction__label">核心互动 · 两次向西，两次向东</p>
      <p class="step-note" data-note>点地图上的编号 ① — ④，看清每一次是向东还是向西。</p>
      <p class="step-text" data-summary hidden>一渡向西、二渡向东、三渡向西、四渡向东。</p>
      <div class="controls">
        <button class="btn btn--small" type="button" data-act="enter">进入这一页</button>
        <button class="btn btn--small btn--quiet" type="button" data-act="reset" hidden>重新看一次</button>
      </div>`,
    bind(pageEl, ctx) {
      const svg = svgOf(pageEl);
      const note = $('[data-note]', pageEl);
      const summary = $('[data-summary]', pageEl);
      const resetBtn = $('[data-act="reset"]', pageEl);
      const lit = new Set();
      const words = {
        1: '一渡向西：先摆脱眼前的不利局面。',
        2: '二渡向东：回师黔北，抓住对手部署里的空隙。',
        3: '三渡向西：进入川南，把对手的注意力牵到西面。',
        4: '四渡向东：抓住调动中的时间差，再次折返。',
      };

      function pick(n) {
        if (!n || lit.has(n)) return;
        lit.add(n);
        const r = $(`#p1-route-${n}`, svg);
        if (r) r.classList.add('is-lit');
        const b = $(`#p1-badge-${n}`, svg);
        if (b) b.classList.add('is-lit');
        setText(note, words[n]);
        setHidden(summary, lit.size < 4);
        setHidden(resetBtn, false);
      }

      $$('[data-cross]', svg).forEach((badge, i) => {
        clickable(badge, () => pick(Number(badge.dataset.cross)));
        badge.addEventListener('mouseenter', () => badge.classList.add('is-hover'));
        badge.addEventListener('mouseleave', () => badge.classList.remove('is-hover'));
        if (i === 0) badge.setAttribute('aria-describedby', 'p1-first');
      });

      clickable($('[data-act="enter"]', pageEl), () => ctx.goto && ctx.goto(1));
      clickable(resetBtn, () => {
        lit.clear();
        $$('.route--peek', svg).forEach((r) => r.classList.remove('is-lit'));
        $$('[data-cross]', svg).forEach((b) => b.classList.remove('is-lit'));
        setHidden(summary, true);
        setHidden(resetBtn, true);
        setText(note, '点地图上的编号 ① — ④，看清每一次是向东还是向西。');
      });
    },
  },

  /* ---------------- 第 2 页：计划为什么变了 ---------------- */
  'plan-toggle': {
    markup: () => `
      <p class="interaction__label">核心互动 · 计划为什么变了</p>
      <div class="seg" role="group" aria-label="切换原先计划与敌情变化后的行动">
        <button class="seg__btn is-on" data-plan="before" type="button" aria-pressed="true">原先计划</button>
        <button class="seg__btn" data-plan="after" type="button" aria-pressed="false">敌情变化后</button>
      </div>
      <p class="step-note" data-note>计划：北渡长江，寻找新的发展空间。</p>
      <div class="controls">
        <button class="btn btn--small btn--quiet" type="button" data-act="pause" hidden>暂停</button>
        <button class="btn btn--small btn--quiet" type="button" data-act="reset" hidden>重新播放</button>
      </div>`,
    bind(pageEl) {
      const svg = svgOf(pageEl);
      const note = $('[data-note]', pageEl);
      const btns = $$('[data-plan]', pageEl);
      const plan = $('#p2-plan', svg);
      const blue = $('#p2-blue', svg);
      const pauseBtn = $('[data-act="pause"]', pageEl);
      const resetBtn = $('[data-act="reset"]', pageEl);
      const endEl = $('#p2-end', svg);

      const draw = new Draw(routeOf(svg, 'p2', 1), {
        flag: $('#p2-flag', svg),
        ripple: $('#p2-ripple', svg),
        ms: 2000,
        onDone: () => {
          setHidden(pauseBtn, true);
          pauseBtn.textContent = '暂停';
          if (endEl) endEl.classList.add('is-ready');
          setHidden(resetBtn, false);
        },
      });

      function before() {
        draw.reset();
        if (endEl) endEl.classList.remove('is-ready');
        blue.classList.remove('is-shown');
        plan.classList.remove('is-dim');
        plan.classList.add('is-on');
        setHidden(pauseBtn, true);
        setHidden(resetBtn, true);
        setText(note, '计划：北渡长江，寻找新的发展空间。但敌军正在靠拢。');
      }

      function after() {
        draw.reset();
        if (endEl) endEl.classList.remove('is-ready');
        plan.classList.remove('is-on');
        plan.classList.add('is-dim');
        blue.classList.add('is-shown');
        setText(note, '土城一战敌情更复杂，增援还在赶来。红军撤出战斗，第一次渡过赤水河，先争取机动空间。');
        setHidden(pauseBtn, reduce());
        setHidden(resetBtn, false);
        draw.start();
        if (reduce()) setHidden(pauseBtn, true);
      }

      btns.forEach((b) =>
        clickable(b, () => {
          const which = b.dataset.plan;
          btns.forEach((x) => {
            const on = x === b;
            x.classList.toggle('is-on', on);
            x.setAttribute('aria-pressed', String(on));
          });
          if (which === 'before') before();
          else after();
        })
      );

      clickable(pauseBtn, () => {
        if (draw.on) {
          draw.pause();
          pauseBtn.textContent = '继续';
        } else {
          draw.resume();
          pauseBtn.textContent = '暂停';
        }
      });

      clickable(resetBtn, () => after());

      before();
    },
  },

  /* ---------------- 第 3 页：找到那个空隙 ---------------- */
  chance: {
    markup: () => `
      <p class="interaction__label">核心互动 · 找到那个空隙</p>
      <p class="chance" data-chance hidden>黔北相对空虚</p>
      <div class="steps">
        <button class="btn btn--small" type="button" data-act="find">寻找机会</button>
        <button class="btn btn--small" type="button" data-act="back" hidden>回师黔北</button>
      </div>
      <div class="events" data-events hidden>
        <button class="event" type="button" data-ev="1">
          <span class="event__name">娄山关</span><span class="event__desc">攻占娄山关</span>
          <span class="event__more" hidden>先夺关口，为再占遵义打开通道。</span>
        </button>
        <button class="event" type="button" data-ev="2">
          <span class="event__name">遵义</span><span class="event__desc">再占遵义</span>
          <span class="event__more" hidden>回到黔北，重新取得行动的主动权。</span>
        </button>
      </div>
      <p class="step-note" data-note>先看清敌情留下的空隙，再决定往哪儿走。</p>
      <div class="controls">
        <button class="btn btn--small btn--quiet" type="button" data-act="pause" hidden>暂停</button>
        <button class="btn btn--small btn--quiet" type="button" data-act="reset" hidden>重新播放</button>
      </div>`,
    bind(pageEl) {
      const svg = svgOf(pageEl);
      const chance = $('[data-chance]', pageEl);
      const findBtn = $('[data-act="find"]', pageEl);
      const backBtn = $('[data-act="back"]', pageEl);
      const note = $('[data-note]', pageEl);
      const events = $('[data-events]', pageEl);
      const pauseBtn = $('[data-act="pause"]', pageEl);
      const resetBtn = $('[data-act="reset"]', pageEl);
      const blue = $('#p3-blue', svg);
      const endEl = $('#p3-end', svg);

      const draw = new Draw(routeOf(svg, 'p3', 2), {
        flag: $('#p3-flag', svg),
        ripple: $('#p3-ripple', svg),
        ms: 2000,
        onDone: () => {
          setHidden(pauseBtn, true);
          if (endEl) endEl.classList.add('is-ready');
          setHidden(events, false);
          $$('.event', pageEl).forEach((card, i) => {
            if (reduce()) card.classList.add('is-shown');
            else window.setTimeout(() => card.classList.add('is-shown'), 120 + i * 160);
          });
          setText(note, '渡河之后，娄山关与遵义先后被拿下。回头路，走成了新的机会。');
          note.classList.add('is-done');
        },
      });

      clickable(findBtn, () => {
        chance.hidden = false;
        chance.classList.add('is-lit');
        blue.classList.add('is-shown');
        setText(note, '敌军主力向西移动，黔北相对空虚——这就是那个空隙。');
        setHidden(backBtn, false);
        findBtn.disabled = true;
        setHidden(resetBtn, false);
      });

      clickable(backBtn, () => {
        backBtn.disabled = true;
        setHidden(pauseBtn, reduce());
        setText(note, '红军突然回师，第二次渡过赤水河，重返贵州。');
        draw.start();
        if (reduce()) setHidden(pauseBtn, true);
      });

      clickable(pauseBtn, () => {
        if (draw.on) {
          draw.pause();
          pauseBtn.textContent = '继续';
        } else {
          draw.resume();
          pauseBtn.textContent = '暂停';
        }
      });

      clickable(resetBtn, () => {
        draw.reset();
        chance.classList.remove('is-lit');
        chance.hidden = true;
        blue.classList.remove('is-shown');
        events.hidden = true;
        if (endEl) endEl.classList.remove('is-ready');
        $$('.event', pageEl).forEach((c) => c.classList.remove('is-shown'));
        $$('.event__more', pageEl).forEach((m) => (m.hidden = true));
        findBtn.disabled = false;
        backBtn.disabled = false;
        setHidden(backBtn, true);
        setHidden(pauseBtn, true);
        setHidden(resetBtn, true);
        note.classList.remove('is-done');
        setText(note, '先看清敌情留下的空隙，再决定往哪儿走。');
      });

      $$('.event', pageEl).forEach((card) =>
        clickable(card, () => {
          const more = $('.event__more', card);
          if (more) more.hidden = !more.hidden;
          card.classList.toggle('is-open');
        })
      );
    },
  },

  /* ---------------- 第 4 页：红军先动，敌军跟随 ---------------- */
  'both-move': {
    markup: () => `
      <p class="interaction__label">核心互动 · 红军先动，敌军跟随</p>
      <p class="step-note" data-note>点击地图上的红军起点，看这一次怎样渡河。</p>
      <div class="steps">
        <button class="btn btn--small" type="button" data-act="blue" hidden>看看敌军如何移动</button>
        <button class="btn btn--small" type="button" data-act="change" hidden>发生了什么变化？</button>
      </div>
      <p class="step-text" data-step hidden></p>
      <div class="controls">
        <button class="btn btn--small btn--quiet" type="button" data-act="pause" hidden>暂停</button>
        <button class="btn btn--small btn--quiet" type="button" data-act="reset" hidden>重新播放</button>
      </div>`,
    bind(pageEl) {
      const svg = svgOf(pageEl);
      const note = $('[data-note]', pageEl);
      const stepText = $('[data-step]', pageEl);
      const blueBtn = $('[data-act="blue"]', pageEl);
      const changeBtn = $('[data-act="change"]', pageEl);
      const pauseBtn = $('[data-act="pause"]', pageEl);
      const resetBtn = $('[data-act="reset"]', pageEl);
      const startEl = $('#p4-start', svg);
      const endEl = $('#p4-end', svg);
      const zone = $('#p4-zone', svg);
      const blue = $('#p4-blue', svg);
      const bms = [1, 2, 3].map((i) => $(`#p4-bm${i}`, svg));
      const trails = [1, 2, 3].map((i) => $(`#p4-t${i}`, svg));
      const HOME = [[1300, 240], [1345, 458], [1292, 676]];
      const AWAY = [[700, 300], [772, 566], [700, 690]];
      const tag = makeTag(pageEl, svg);

      const draw = new Draw(routeOf(svg, 'p4', 3), {
        flag: $('#p4-flag', svg),
        ripple: $('#p4-ripple', svg),
        ms: 2400,
        onDone: () => {
          setHidden(pauseBtn, true);
          endEl.classList.add('is-ready');
          setHidden(stepText, false);
          setText(stepText, '红军第三次渡过赤水河，进入川南。');
          setHidden(blueBtn, false);
        },
      });

      function resetAll() {
        draw.reset();
        endEl.classList.remove('is-ready');
        zone.classList.remove('is-on');
        blue.classList.remove('is-shown');
        bms.forEach((m, i) => {
          if (!m) return;
          m.style.transform = `translate(${HOME[i][0]}px,${HOME[i][1]}px)`;
        });
        trails.forEach((t) => t && t.classList.remove('is-on'));
        tag && tag.close();
        setHidden(blueBtn, true);
        setHidden(changeBtn, true);
        setHidden(stepText, true);
        setHidden(pauseBtn, true);
        setHidden(resetBtn, true);
        pauseBtn.textContent = '暂停';
        setText(note, '点击地图上的红军起点，看这一次怎样渡河。');
      }

      clickable(startEl, () => {
        if (draw.on || draw.t > 0) return;
        setHidden(pauseBtn, reduce());
        setHidden(resetBtn, false);
        setText(note, '红军向西渡过赤水河，进入川南。');
        draw.start();
        if (reduce()) setHidden(pauseBtn, true);
      });

      clickable(endEl, () => {
        if (!endEl.classList.contains('is-ready')) return;
        tag.open(endEl, '进入川南，并摆出准备北渡长江的姿态——目的是把对手的注意力牵到西面。');
      });

      clickable(blueBtn, () => {
        blueBtn.disabled = true;
        setHidden(blueBtn, true);
        blue.classList.add('is-shown');
        trails.forEach((t) => t && t.classList.add('is-on'));
        bms.forEach((m, i) => {
          if (m) window.setTimeout(() => (m.style.transform = `translate(${AWAY[i][0]}px,${AWAY[i][1]}px)`), i * 160);
        });
        setText(stepText, '敌军随之调整部署，向赤水河以西集中。');
        setText(note, '这一次，是敌军跟着红军的动作在移动。');
        window.setTimeout(() => setHidden(changeBtn, false), reduce() ? 0 : 1200);
      });

      clickable(changeBtn, () => {
        changeBtn.disabled = true;
        zone.classList.add('is-on');
        setText(stepText, '双方的位置发生变化，原来的包围态势也开始改变。');
        setText(note, '包围圈被拉向西面，红军获得转身的余地。');
      });

      clickable(pauseBtn, () => {
        if (draw.on) {
          draw.pause();
          pauseBtn.textContent = '继续';
        } else {
          draw.resume();
          pauseBtn.textContent = '暂停';
        }
      });

      clickable(resetBtn, resetAll);
      resetAll();
    },
  },

  /* ---------------- 第 5 页：渡河之后 ---------------- */
  after: {
    markup: () => `
      <p class="interaction__label">核心互动 · 渡河之后</p>
      <p class="step-note" data-note>先看第四次渡河，再看后续行动的顺序。</p>
      <div class="steps">
        <button class="btn btn--small" type="button" data-act="cross4">播放第四次渡河</button>
        <button class="btn btn--small" type="button" data-act="next" hidden>展开后续行动</button>
      </div>
      <ol class="timeline" data-timeline>
        <li><button class="tl-item" type="button" data-step="1">四渡赤水</button></li>
        <li><button class="tl-item" type="button" data-step="2">南渡乌江</button></li>
        <li><button class="tl-item" type="button" data-step="3">进逼贵阳</button></li>
        <li><button class="tl-item" type="button" data-step="4">转向云南</button></li>
      </ol>
      <p class="tl-detail" data-tl-detail hidden></p>
      <p class="tl-note">这是行动顺序，不是等比例路线图。</p>
      <div class="controls">
        <button class="btn btn--small btn--quiet" type="button" data-act="pause" hidden>暂停</button>
        <button class="btn btn--small btn--quiet" type="button" data-act="reset" hidden>重新播放</button>
      </div>`,
    bind(pageEl) {
      const svg = svgOf(pageEl);
      const note = $('[data-note]', pageEl);
      const crossBtn = $('[data-act="cross4"]', pageEl);
      const nextBtn = $('[data-act="next"]', pageEl);
      const pauseBtn = $('[data-act="pause"]', pageEl);
      const resetBtn = $('[data-act="reset"]', pageEl);
      const items = $$('.tl-item', pageEl);
      const detail = $('[data-tl-detail]', pageEl);
      const startEl = $('#p5-start', svg);
      const endEl = $('#p5-end', svg);
      const notes = {
        1: '第四次渡赤水：抓住调动中的时间差。',
        2: '南渡乌江：把追兵留在北面。',
        3: '进逼贵阳：让对方不得不回援。',
        4: '转向云南：从新的方向继续前进。',
      };

      const draw = new Draw(routeOf(svg, 'p5', 4), {
        flag: $('#p5-flag', svg),
        ripple: $('#p5-ripple', svg),
        ms: 2200,
        onDone: () => {
          setHidden(pauseBtn, true);
          if (endEl) endEl.classList.add('is-ready');
          setText(note, '第四次渡过赤水河，重新向东。行动没有停在河岸。');
          note.classList.add('is-done');
          setHidden(nextBtn, false);
        },
      });

      function resetAll() {
        draw.reset();
        if (endEl) endEl.classList.remove('is-ready');
        items.forEach((it) => it.classList.remove('is-shown'));
        setHidden(nextBtn, true);
        setHidden(pauseBtn, true);
        setHidden(detail, true);
        setHidden(resetBtn, true);
        crossBtn.disabled = false;
        nextBtn.disabled = false;
        note.classList.remove('is-done');
        setText(note, '先看第四次渡河，再看后续行动的顺序。');
      }

      function play() {
        if (draw.on || draw.t > 0) return;
        crossBtn.disabled = true;
        setHidden(pauseBtn, reduce());
        setHidden(resetBtn, false);
        draw.start();
        if (reduce()) setHidden(pauseBtn, true);
      }

      clickable(crossBtn, play);
      clickable(startEl, play);

      clickable(nextBtn, () => {
        nextBtn.disabled = true;
        items.forEach((it, i) => {
          if (reduce()) it.classList.add('is-shown');
          else window.setTimeout(() => it.classList.add('is-shown'), i * 260);
        });
        setText(note, '渡河之后行动没有停：南渡乌江、进逼贵阳、转向云南。');
      });

      items.forEach((it) =>
        clickable(it, () => {
          if (!it.classList.contains('is-shown')) return;
          const n = it.dataset.step;
          setText(detail, notes[n]);
          setHidden(detail, false);
          items.forEach((x) => x.classList.toggle('is-active', x === it));
        })
      );

      clickable(pauseBtn, () => {
        if (draw.on) {
          draw.pause();
          pauseBtn.textContent = '继续';
        } else {
          draw.resume();
          pauseBtn.textContent = '暂停';
        }
      });

      clickable(resetBtn, resetAll);
    },
  },

  /* ---------------- 画面页：放大看细节 ---------------- */
  plate: {
    markup: () => `
      <p class="interaction__label">画面 · 放大看</p>
      <p class="step-note" data-note>点画面任意位置，可以放大看细节；再点一次回到全图。</p>`,
    bind(pageEl) {
      const frame = $('.image-frame--plate', pageEl);
      const note = $('[data-note]', pageEl);
      if (!frame) return;
      frame.setAttribute('aria-pressed', 'false');

      const toggle = () => {
        const on = frame.classList.toggle('is-zoom');
        frame.setAttribute('aria-pressed', String(on));
        setText(
          note,
          on
            ? '放大之后能看清细节：脚下的桥面、背上的行囊、队伍之间的间距。'
            : '点画面任意位置，可以放大看细节；再点一次回到全图。'
        );
      };

      frame.addEventListener('click', toggle);
      frame.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          toggle();
        }
      });
    },
  },

  /* ---------------- 第 6 页：看画面里的人 ---------------- */
  answer: {
    markup: () => `
      <p class="interaction__label">核心互动 · 看画面里的人</p>
      <div class="steps">
        <button class="btn btn--small" type="button" data-look="road">看看脚下的路</button>
        <button class="btn btn--small" type="button" data-look="line">看看渡河的队伍</button>
        <button class="btn btn--small btn--quiet" type="button" data-look="all" hidden>返回全图</button>
      </div>
      <p class="step-text" data-look-note hidden></p>`,
    bind(pageEl) {
      const frame = $('.image-frame', pageEl);
      const note = $('[data-look-note]', pageEl);
      const allBtn = $('[data-look="all"]', pageEl);
      const texts = {
        road:
          '画面下方：一条由板与浮筒拼成的通道贴着水面延伸，人踩在很窄的桥面上，一步一步往前。',
        line:
          '画面中部：队伍排成很长的队列，前后靠得很近，有人伸手扶着前面同伴的肩膀或背包。',
      };

      function look(which) {
        if (!frame) return;
        frame.classList.remove('is-look-road', 'is-look-line');
        if (which !== 'all') frame.classList.add('is-look-' + which);
        setHidden(note, which === 'all');
        setText(note, texts[which] || '');
        setHidden(allBtn, which === 'all');
        $$('[data-look]', pageEl).forEach((b) => {
          if (b.dataset.look !== 'all') b.disabled = b.dataset.look === which;
        });
      }

      $$('[data-look]', pageEl).forEach((b) => clickable(b, () => look(b.dataset.look)));
    },
  },
};
