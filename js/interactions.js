/* 六个核心互动：只呈现“方向与顺序”，不设置改变历史的选择题。 */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function $(root, sel) {
  return root.querySelector(sel);
}

function setOn(root, id, cls = 'is-on') {
  const el = root.querySelector('#' + id);
  if (el) el.classList.add(cls);
}

function clearOn(root, ids, cls = 'is-on') {
  ids.forEach((id) => {
    const el = root.querySelector('#' + id);
    if (el) el.classList.remove(cls);
  });
}

/* 简单的时间轴：可暂停、可继续、可重播 */
class Runner {
  constructor(steps, onDone) {
    this.steps = steps;
    this.onDone = onDone;
    this.i = 0;
    this.timer = null;
    this.running = false;
  }
  start() {
    this.stop();
    this.i = 0;
    this.running = true;
    this.tick();
  }
  tick() {
    if (!this.running) return;
    if (this.i >= this.steps.length) {
      this.running = false;
      if (this.onDone) this.onDone();
      return;
    }
    const idx = this.i;
    const step = this.steps[idx];
    const wait = reduceMotion ? 40 : step.delay;
    this.timer = setTimeout(() => {
      if (!this.running) return;
      step.run();
      this.i = idx + 1;
      this.tick();
    }, wait);
  }
  pause() {
    this.running = false;
    clearTimeout(this.timer);
  }
  resume() {
    if (this.running) return;
    this.running = true;
    this.tick();
  }
  stop() {
    this.running = false;
    clearTimeout(this.timer);
  }
}

export const interactions = {
  /* ---------------- 第 1 页 ---------------- */
  sequence: {
    markup: () => `
      <p class="interaction__label">核心互动</p>
      <button class="btn" data-act="observe" type="button">开始观察</button>
      <p class="interaction__note" data-note>点击后出现独立的方向小图，四次渡河箭头依次出现。</p>`,
    bind(pageEl, ctx) {
      const btn = $(pageEl, '[data-act="observe"]');
      const note = $(pageEl, '[data-note]');
      const visual = $(pageEl, '.page__visual');
      const inset = $(pageEl, '[data-inset]');
      const close = $(pageEl, '[data-close-inset]');
      const svg = $(pageEl, '[data-inset] .diagram');
      const ids = ['p1-c1', 'p1-c2', 'p1-c3', 'p1-c4'];

      const reset = () => {
        clearOn(svg, ids);
        note.textContent = '点击后出现独立的方向小图，四次渡河箭头依次出现。';
        note.classList.remove('is-done');
      };

      const runner = new Runner(
        ids.map((id) => ({ delay: 900, run: () => setOn(svg, id) })),
        () => {
          note.textContent = '除了红军的路线，还要看看周围的敌情。';
          note.classList.add('is-done');
          btn.textContent = '再看一次';
        }
      );

      btn.addEventListener('click', () => {
        reset();
        inset.hidden = false;
        inset.classList.remove('is-in');
        // 触发重排，保证动画重放
        void inset.offsetWidth;
        inset.classList.add('is-in');
        visual.classList.add('is-observing');
        if (reduceMotion) {
          ids.forEach((id) => setOn(svg, id));
          note.textContent = '除了红军的路线，还要看看周围的敌情。';
          note.classList.add('is-done');
          btn.textContent = '再看一次';
          return;
        }
        runner.start();
      });

      close.addEventListener('click', () => {
        runner.stop();
        inset.hidden = true;
        visual.classList.remove('is-observing');
      });

      ctx.onPageLeave(() => {
        runner.stop();
      });
    },
  },

  /* ---------------- 第 2 页 ---------------- */
  'plan-toggle': {
    markup: () => `
      <p class="interaction__label">核心互动 · 两个方案，一个结果</p>
      <div class="seg" role="group" aria-label="切换原先计划与情况变化后的行动">
        <button class="seg__btn is-on" data-plan="before" type="button">原先计划</button>
        <button class="seg__btn" data-plan="after" type="button">情况变化后</button>
      </div>
      <p class="interaction__note" data-plan-note>计划：北渡长江，寻找新的发展空间。</p>`,
    bind(pageEl) {
      const svg = $(pageEl, '.diagram');
      const note = $(pageEl, '[data-plan-note]');
      const btns = Array.from(pageEl.querySelectorAll('[data-plan]'));

      const show = (which) => {
        btns.forEach((b) => b.classList.toggle('is-on', b.dataset.plan === which));
        if (which === 'before') {
          svg.querySelector('#p2-plan').classList.add('is-on');
          svg.querySelector('#p2-plan').classList.remove('is-dim');
          clearOn(svg, ['p2-c1']);
          ['p2-b1', 'p2-b2', 'p2-b3', 'p2-b4'].forEach((id) => setOn(svg, id));
          note.textContent = '计划：北渡长江，寻找新的发展空间。但敌军正在靠拢。';
        } else {
          svg.querySelector('#p2-plan').classList.add('is-dim');
          ['p2-b1', 'p2-b2', 'p2-b3', 'p2-b4'].forEach((id) => setOn(svg, id));
          setOn(svg, 'p2-c1');
          note.textContent = '土城一战敌情更复杂，增援还在赶来。红军撤出战斗，西渡赤水河，先争取机动空间。';
        }
        note.classList.toggle('is-done', which === 'after');
      };

      btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.plan)));
      show('before');
    },
  },

  /* ---------------- 第 3 页 ---------------- */
  chance: {
    markup: () => `
      <p class="interaction__label">核心互动 · 找到那个空隙</p>
      <p class="chance" data-chance>黔北相对空虚</p>
      <div>
        <button class="btn" data-act="find" type="button">发现机会</button>
      </div>
      <div class="events" data-events>
        <div class="event" data-ev="1"><span class="event__name">娄山关</span><span class="event__desc">攻占娄山关</span></div>
        <div class="event" data-ev="2"><span class="event__name">遵义</span><span class="event__desc">再占遵义</span></div>
      </div>
      <p class="interaction__note" data-note>先看到文字卡，再看东渡箭头，最后出现两张事件卡。</p>`,
    bind(pageEl) {
      const svg = $(pageEl, '.diagram');
      const btn = $(pageEl, '[data-act="find"]');
      const chance = $(pageEl, '[data-chance]');
      const events = Array.from(pageEl.querySelectorAll('[data-ev]'));
      const note = $(pageEl, '[data-note]');

      const reset = () => {
        chance.classList.remove('is-lit');
        events.forEach((e) => e.classList.remove('is-shown'));
        clearOn(svg, ['p3-c2']);
        ['p3-b1', 'p3-b2', 'p3-b3'].forEach((id) => setOn(svg, id));
        note.textContent = '先看到文字卡，再看东渡箭头，最后出现两张事件卡。';
        note.classList.remove('is-done');
      };

      const runner = new Runner(
        [
          { delay: 120, run: () => chance.classList.add('is-lit') },
          { delay: 900, run: () => setOn(svg, 'p3-c2') },
          { delay: 1500, run: () => events[0].classList.add('is-shown') },
          { delay: 420, run: () => events[1].classList.add('is-shown') },
        ],
        () => {
          note.textContent = '敌军主力向西移动，黔北空虚；红军回师东渡，抓住的就是这个空隙。';
          note.classList.add('is-done');
          btn.textContent = '再看一次';
        }
      );

      btn.addEventListener('click', () => {
        reset();
        if (reduceMotion) {
          chance.classList.add('is-lit');
          setOn(svg, 'p3-c2');
          events.forEach((e) => e.classList.add('is-shown'));
          note.textContent = '敌军主力向西移动，黔北空虚；红军回师东渡，抓住的就是这个空隙。';
          note.classList.add('is-done');
          return;
        }
        runner.start();
      });

      reset();
    },
  },

  /* ---------------- 第 4 页 ---------------- */
  'both-move': {
    markup: () => `
      <p class="interaction__label">核心互动 · 双方各走一步</p>
      <div class="ask__actions">
        <button class="btn" data-act="play" type="button">观察双方移动</button>
        <button class="btn btn--quiet" data-act="pause" type="button" disabled>暂停</button>
        <button class="btn btn--quiet" data-act="replay" type="button" disabled>重播</button>
      </div>
      <p class="interaction__note" data-note>先看红军机动，再看敌军怎样跟着调整。</p>`,
    bind(pageEl) {
      const svg = $(pageEl, '.diagram');
      const play = $(pageEl, '[data-act="play"]');
      const pause = $(pageEl, '[data-act="pause"]');
      const replay = $(pageEl, '[data-act="replay"]');
      const note = $(pageEl, '[data-note]');

      const redIds = ['p4-c3'];
      const blueAll = ['p4-b1', 'p4-b2', 'p4-b3', 'p4-b4', 'p4-b5', 'p4-b6'];

      const reset = () => {
        clearOn(svg, [...redIds, ...blueAll]);
        ['p4-b1', 'p4-b2', 'p4-b3'].forEach((id) => {
          const el = svg.querySelector('#' + id);
          if (el) el.classList.remove('is-dim');
        });
        note.textContent = '先看红军机动，再看敌军怎样跟着调整。';
        note.classList.remove('is-done');
        pause.disabled = true;
        pause.textContent = '暂停';
      };

      const runner = new Runner(
        [
          { delay: 60, run: () => {
              ['p4-b1', 'p4-b2', 'p4-b3'].forEach((id) => setOn(svg, id));
              note.textContent = '敌军的包围正在靠拢。';
            } },
          { delay: 1100, run: () => {
              setOn(svg, 'p4-c3');
              note.textContent = '红军第三次西渡赤水河，进入川南，并摆出准备北渡长江的姿态。';
            } },
          { delay: 1700, run: () => {
              ['p4-b1', 'p4-b2', 'p4-b3'].forEach((id) => {
                const el = svg.querySelector('#' + id);
                if (el) el.classList.add('is-dim');
              });
              ['p4-b4', 'p4-b5'].forEach((id) => setOn(svg, id));
              note.textContent = '敌军向赤水河以西调整部署（第一步）。';
            } },
          { delay: 1200, run: () => {
              setOn(svg, 'p4-b6');
              note.textContent = '继续向西集中（第二步）。原来的包围态势开始改变。';
            } },
        ],
        () => {
          note.classList.add('is-done');
          pause.disabled = true;
          pause.textContent = '暂停';
          play.textContent = '再看一次';
        }
      );

      play.addEventListener('click', () => {
        reset();
        pause.disabled = false;
        replay.disabled = false;
        if (reduceMotion) {
          ['p4-b1', 'p4-b2', 'p4-b3', 'p4-c3', 'p4-b4', 'p4-b5', 'p4-b6'].forEach((id) => setOn(svg, id));
          note.textContent = '红军西渡，敌军跟着向西集中。原来的包围态势开始改变。';
          note.classList.add('is-done');
          pause.disabled = true;
          return;
        }
        runner.start();
      });

      pause.addEventListener('click', () => {
        if (pause.textContent === '暂停') {
          runner.pause();
          pause.textContent = '继续';
          note.textContent = '已暂停。';
        } else {
          runner.resume();
          pause.textContent = '暂停';
          note.textContent = '继续播放双方移动……';
        }
      });

      replay.addEventListener('click', () => {
        reset();
        pause.disabled = false;
        pause.textContent = '暂停';
        runner.start();
      });

      reset();
    },
  },

  /* ---------------- 第 5 页 ---------------- */
  after: {
    markup: () => `
      <p class="interaction__label">核心互动 · 两次点击</p>
      <div class="ask__actions">
        <button class="btn" data-act="cross4" type="button">看第四次渡河</button>
        <button class="btn btn--quiet" data-act="next" type="button" disabled>看后续行动</button>
      </div>
      <ol class="timeline" data-timeline>
        <li class="tl-item" data-step="1">四渡赤水</li>
        <li class="tl-item" data-step="2">南渡乌江</li>
        <li class="tl-item" data-step="3">进逼贵阳</li>
        <li class="tl-item" data-step="4">转向云南</li>
      </ol>
      <p class="tl-note" data-tl-note hidden>这是行动顺序，不是等比例路线图。</p>
      <p class="interaction__note" data-note>先看箭头，再看后续行动的顺序。</p>`,
    bind(pageEl) {
      const svg = $(pageEl, '.diagram');
      const cross4 = $(pageEl, '[data-act="cross4"]');
      const next = $(pageEl, '[data-act="next"]');
      const items = Array.from(pageEl.querySelectorAll('.tl-item'));
      const tlNote = $(pageEl, '[data-tl-note]');
      const note = $(pageEl, '[data-note]');

      const reset = () => {
        clearOn(svg, ['p5-c4']);
        items.forEach((i) => i.classList.remove('is-shown'));
        tlNote.hidden = true;
        next.disabled = true;
        next.textContent = '看后续行动';
        cross4.textContent = '看第四次渡河';
        note.textContent = '先看箭头，再看后续行动的顺序。';
        note.classList.remove('is-done');
      };

      const timeline = new Runner(
        items.map((it) => ({ delay: 480, run: () => it.classList.add('is-shown') })),
        () => {
          tlNote.hidden = false;
          note.textContent = '渡河之后行动没有停：南渡乌江、进逼贵阳、转向云南。';
          note.classList.add('is-done');
        }
      );

      cross4.addEventListener('click', () => {
        reset();
        setOn(svg, 'p5-c4');
        note.textContent = '第四次渡过赤水河，重新向东。行动没有停在河岸。';
        next.disabled = false;
        cross4.textContent = '重看第四次渡河';
      });

      next.addEventListener('click', () => {
        items.forEach((i) => i.classList.remove('is-shown'));
        tlNote.hidden = true;
        next.textContent = '再看一次后续行动';
        timeline.start();
      });

      reset();
    },
  },

  /* ---------------- 第 6 页 ---------------- */
  answer: {
    markup: () => `
      <p class="interaction__label">核心互动 · 写下你的回答</p>
      <div class="ask__form ask__form--stack">
        <label for="p6-answer">现在，你会怎样回答：为什么要四次渡过同一条河？</label>
        <textarea id="p6-answer" rows="3" maxlength="200" placeholder="用一两句话写下你的回答……" data-answer-input></textarea>
        <button class="btn btn--small" data-act="submit" type="button">提交我的回答</button>
      </div>
      <p class="interaction__note" data-note>提交后，本机的 AI 讲解员会针对你的回答给出不超过100字的回应，不打分。</p>`,
    bind(pageEl, ctx) {
      const input = $(pageEl, '[data-answer-input]');
      const btn = $(pageEl, '[data-act="submit"]');
      const note = $(pageEl, '[data-note]');

      btn.addEventListener('click', () => {
        const text = input.value.trim();
        if (!text) {
          note.textContent = '先写一句你的想法，再提交。';
          input.focus();
          return;
        }
        if (!ctx.aiReady()) {
          ctx.showPreset(6);
          note.textContent = 'AI 讲解还没启动，下面是明确标注的参考总结，不是模型生成。';
          return;
        }
        note.textContent = '正在用本机模型回应你的回答……';
        ctx.askAI(6, text);
      });
    },
  },
};
