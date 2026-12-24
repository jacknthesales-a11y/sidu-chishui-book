/* 绘本之外，AI 讲解是本项目唯一的“联网动作”：
   模型在浏览器本地跑（Transformers.js + WebGPU），不调用任何付费 API，不需要密钥。
   这里只做三件事：管理 Worker 生命周期、拼装每次提问的最小上下文、渲染结果状态。 */

import { pages, FACT_SUMMARY } from './data/pages.js';
import { ANSWER_RULES, ANSWER_FOLLOWUP, ANSWER_LIMIT } from './data/prompt.js';

const MODEL_ID = 'onnx-community/Qwen3-0.6B-ONNX';
const MODEL_FILE = 'onnx/model_q4f16.onnx';
const WORKER_URL = 'js/worker/ai-worker.js';

const ai = {
  phase: 'off', // off | setup | loading | ready | error
  worker: null,
  device: 'webgpu',
  dtype: 'q4f16',
  progress: null,
  downloaded: 0,
  error: '',
  loadingText: '',
  answers: new Map(), // pageId -> { text, kind, meta }
  busy: false,
  streamingPage: null,
  loadMs: 0,
  tps: 0,
  compat: null,
  sizeBytes: null,
};

let rafPending = false;

/* ---------------- DOM ---------------- */

function panels() {
  return Array.from(document.querySelectorAll('[data-ai-panel]'));
}

function panelOf(pageId) {
  return document.querySelector(`[data-ai-panel][data-page="${pageId}"]`);
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function fmtMB(bytes) {
  if (!bytes) return '0 MB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function stateLabel() {
  switch (ai.phase) {
    case 'setup':
      return '等待确认';
    case 'loading':
      return '正在加载模型';
    case 'ready':
      return '已就绪 · 本地推理';
    case 'error':
      return 'AI 暂不可用';
    default:
      return '未启动';
  }
}

function refreshChip() {
  const chip = document.getElementById('ai-chip');
  if (!chip) return;
  const map = {
    off: 'AI 讲解未启动',
    setup: 'AI 讲解待确认',
    loading: 'AI 正在加载模型',
    ready: 'AI 已就绪 · 本地推理',
    error: 'AI 暂不可用',
  };
  chip.textContent = map[ai.phase] || map.off;
  chip.dataset.state = ai.phase;
}

function renderAnswer(panel, pageId) {
  const box = panel.querySelector('[data-ai-answer]');
  const record = ai.answers.get(pageId);
  if (!box) return;
  if (!record || (!record.text && !record.pending)) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const tag = panel.querySelector('[data-ai-answer-tag]');
  const text = panel.querySelector('[data-ai-answer-text]');
  const meta = panel.querySelector('[data-ai-answer-meta]');
  tag.textContent = record.kind === 'ai' ? 'AI辅助讲解 · 本机模型生成' : '预设讲解 · 人工撰写，非模型生成';
  text.textContent = record.text || (record.pending ? '模型正在生成…' : '');
  if (meta) {
    meta.textContent = record.kind === 'ai' && record.meta ? record.meta : '';
  }
}

function renderPreset(panel, pageId) {
  const box = panel.querySelector('[data-ai-preset]');
  if (!box) return;
  const page = pages[pageId - 1];
  const visible = ai.presetOpen.has(pageId) || ai.phase === 'error';
  box.hidden = !visible;
  if (!visible) return;
  const tag = box.querySelector('[data-ai-preset-tag]');
  const text = box.querySelector('[data-ai-preset-text]');
  const label = page.ask.presetLabel || '预设讲解';
  tag.textContent = `${label} · 人工撰写，不是模型生成`;
  text.textContent = page.ask.preset;
}

function renderChecks(panel) {
  const list = panel.querySelector('[data-ai-checks]');
  const warn = panel.querySelector('[data-ai-setup-note]');
  if (!list) return;
  const c = ai.compat;
  if (!c) {
    list.innerHTML = '<li data-level="warn">正在检查运行环境…</li>';
    return;
  }
  const rows = [];
  rows.push(
    c.webgpu.ok
      ? '<li data-level="ok">浏览器支持 WebGPU，可以在显卡上跑模型</li>'
      : `<li data-level="block">${esc(c.webgpu.reason)}</li>`
  );
  rows.push(
    c.secure
      ? '<li data-level="ok">当前是安全上下文，可以加载模型</li>'
      : '<li data-level="block">当前不是安全上下文：请用 http://localhost 访问，不要直接双击 HTML 文件</li>'
  );
  rows.push(
    `<li data-level="ok">模型：Qwen3-0.6B（${
      ai.device === 'webgpu' ? 'q4f16 量化，WebGPU' : 'q4 量化，CPU 模式'
    }）${
      ai.sizeBytes ? '，约 ' + fmtMB(ai.sizeBytes) : '，实际大小以下载进度为准'
    }</li>`
  );
  list.innerHTML = rows.join('');

  const blocked = !c.webgpu.ok || !c.secure;
  if (warn) {
    if (!c.webgpu.ok) {
      warn.hidden = false;
      warn.textContent =
        '这台设备没有可用的 WebGPU，默认方式无法加载。可以改用较慢的 CPU 模式（会下载另一份量化文件），或在 Chrome / Edge 113+ 打开。';
    } else if (!c.secure) {
      warn.hidden = false;
      warn.textContent = '请先用本地服务器打开本项目（见 README），file:// 打开无法加载模型。';
    } else {
      warn.hidden = true;
      warn.textContent = '';
    }
  }

  const canRun = c.webgpu.ok && c.secure;
  const confirm = panel.querySelector('[data-ai-action="confirm"]');
  if (confirm) confirm.disabled = !canRun;
  const cpu = panel.querySelector('[data-ai-action="cpu"]');
  if (cpu) cpu.hidden = c.webgpu.ok || !c.secure;
}

function renderPanel(panel) {
  const pageId = Number(panel.dataset.page);
  const state = ai.phase === 'off' ? 'off' : ai.phase;
  panel.dataset.aiState = state;
  const badge = panel.querySelector('[data-ai-badge]');
  if (badge) badge.textContent = stateLabel();

  if (state === 'setup') renderChecks(panel);

  if (state === 'loading') {
    const status = panel.querySelector('[data-ai-status]');
    const bar = panel.querySelector('[data-ai-bar]');
    const meta = panel.querySelector('[data-ai-meta]');
    if (status) status.textContent = ai.loadingText || '正在加载模型…';
    const p = ai.progress;
    if (bar) bar.style.width = p ? Math.min(100, p.pct).toFixed(1) + '%' : '0%';
    if (meta) {
      meta.textContent = p
        ? `${p.file || ''} · ${fmtMB(p.loaded)} / ${fmtMB(p.total)}`
        : '下载完成前请保持页面打开，可随时取消。';
    }
  }

  if (state === 'error') {
    const err = panel.querySelector('[data-ai-error]');
    if (err) {
      err.textContent = `AI 暂不可用：${ai.error}。绘本正文、方向示意和预设讲解仍然可以正常使用。`;
    }
  }

  renderAnswer(panel, pageId);
  renderPreset(panel, pageId);
}

function refresh() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    panels().forEach(renderPanel);
    refreshChip();
  });
}

/* ---------------- 环境检查 ---------------- */

async function checkCompat() {
  const result = { secure: window.isSecureContext, webgpu: { ok: false, reason: '' } };
  if (!result.secure) {
    result.webgpu.reason = '页面不是安全上下文，WebGPU 无法启用';
  } else if (!('gpu' in navigator) || !navigator.gpu) {
    result.webgpu.reason = '这个浏览器没有提供 WebGPU 接口（Safari 与部分旧版浏览器不支持）';
  } else {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) result.webgpu.ok = true;
      else result.webgpu.reason = '浏览器有 WebGPU 接口，但没有可用的显卡适配器';
    } catch (e) {
      result.webgpu.reason = '请求 WebGPU 失败：' + (e && e.message ? e.message : String(e));
    }
  }
  return result;
}

async function probeModelSize() {
  ai.sizeBytes = null;
  try {
    const res = await fetch(`https://huggingface.co/${MODEL_ID}/resolve/main/${MODEL_FILE}`, {
      method: 'HEAD',
    });
    const len = res.headers.get('content-length');
    if (len) ai.sizeBytes = Number(len);
  } catch (e) {
    /* 取不到大小就不显示数字，不猜 */
  }
}

/* ---------------- Worker ---------------- */

function spawnWorker() {
  const worker = new Worker(WORKER_URL, { type: 'module' });
  worker.addEventListener('message', (e) => handleWorkerMessage(e.data || {}));
  worker.addEventListener('error', (e) => {
    ai.error = e.message ? e.message : '脚本加载失败，请确认通过本地服务器打开，并检查 vendor/ 目录是否完整';
    ai.phase = 'error';
    refresh();
  });
  return worker;
}

function handleWorkerMessage(msg) {
  switch (msg.status) {
    case 'loading':
      ai.loadingText = msg.text || '正在加载模型…';
      refresh();
      break;
    case 'progress': {
      const p = msg.progress || {};
      if (p.status === 'progress' && p.total) {
        ai.progress = {
          file: p.file || '',
          loaded: p.loaded || 0,
          total: p.total,
          pct: p.progress || 0,
        };
        refresh();
      } else if (p.status === 'done' && p.file) {
        ai.loadingText = `已下载 ${p.file}，继续初始化…`;
        refresh();
      }
      break;
    }
    case 'ready':
      ai.phase = 'ready';
      ai.loadMs = msg.ms || 0;
      ai.loadingText = '';
      ai.progress = null;
      refresh();
      break;
    case 'token': {
      const pageId = ai.streamingPage;
      if (!pageId) break;
      const rec = ai.answers.get(pageId);
      if (!rec) break;
      rec.text += msg.text || '';
      const panel = panelOf(pageId);
      if (panel) renderAnswer(panel, pageId);
      break;
    }
    case 'done': {
      const pageId = ai.streamingPage;
      ai.busy = false;
      ai.streamingPage = null;
      if (!pageId) break;
      const rec = ai.answers.get(pageId) || { kind: 'ai', text: '' };
      rec.pending = false;
      rec.kind = 'ai';
      rec.text = finishAnswer(msg.text || rec.text || '');
      rec.meta = buildMeta(msg);
      ai.answers.set(pageId, rec);
      const panel = panelOf(pageId);
      if (panel) renderAnswer(panel, pageId);
      break;
    }
    case 'error':
      ai.busy = false;
      if (ai.phase === 'loading') {
        ai.phase = 'error';
        ai.error = msg.message || '未知错误';
      } else {
        const pageId = ai.streamingPage;
        ai.streamingPage = null;
        if (pageId) {
          ai.answers.set(pageId, {
            kind: 'ai',
            text: '这次回答没有完成：' + (msg.message || '未知错误') + '。可以重试，或看下面的预设讲解。',
            meta: '',
          });
        }
      }
      refresh();
      break;
    default:
      break;
  }
}

function buildMeta(msg) {
  const bits = ['本机模型推理'];
  if (msg.ms) bits.push(`用时 ${(msg.ms / 1000).toFixed(1)} 秒`);
  if (msg.ms && msg.chars) {
    const tps = msg.chars / (msg.ms / 1000);
    if (isFinite(tps) && tps > 0) bits.push(`约 ${tps.toFixed(1)} 字/秒`);
  }
  return bits.join(' · ');
}

/* 只做清理，不改变内容判定 */
function finishAnswer(text) {
  let s = String(text || '').trim();
  s = s.replace(/^[\s\S]*?<\/think>/i, '').trim(); // 万一出现思考块，只留答案
  s = s.replace(/^["“”']+|["“”']+$/g, '').trim();
  s = s.replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^\s*[-*·]\s*/gm, '');
  s = s.replace(/\s*\n+\s*/g, ' ').trim();
  if (s.length > ANSWER_LIMIT) {
    const cut = s.slice(0, ANSWER_LIMIT);
    const stop = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('？'), cut.lastIndexOf('！'));
    s = stop > 40 ? cut.slice(0, stop + 1) : cut + '…';
  }
  return s;
}

function startLoading(device) {
  ai.device = device;
  ai.dtype = device === 'webgpu' ? 'q4f16' : 'q4';
  ai.phase = 'loading';
  ai.error = '';
  ai.progress = null;
  ai.loadingText = '正在准备模型运行环境…';
  ai.worker = spawnWorker();
  ai.worker.postMessage({ type: 'load', data: { device: ai.device, dtype: ai.dtype } });
  refresh();
}

function cancelLoading() {
  if (ai.worker) {
    ai.worker.terminate();
    ai.worker = null;
  }
  ai.phase = 'off';
  ai.progress = null;
  ai.loadingText = '';
  ai.busy = false;
  ai.streamingPage = null;
  refresh();
}

/* ---------------- 提问 ---------------- */

const SYSTEM_PROMPT = ANSWER_RULES;

function buildMessages(pageId, question) {
  const page = pages[pageId - 1];
  const body = page.body.join('\n');
  const isAnswerPage = page.ask.kind === 'answer';
  const user = [
    '【本页正文】',
    body,
    '',
    '【全书事实摘要】',
    FACT_SUMMARY,
    '',
    isAnswerPage ? '【读者回答】' : '【读者问题】',
    question,
    '',
    isAnswerPage ? ANSWER_FOLLOWUP : '请直接回答上面的读者问题。',
  ].join('\n');

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: user },
  ];
}

function ask(pageId, question) {
  if (ai.phase !== 'ready' || !ai.worker || ai.busy) return false;
  ai.busy = true;
  ai.streamingPage = pageId;
  ai.answers.set(pageId, { text: '', kind: 'ai', pending: true, meta: '' });
  const panel = panelOf(pageId);
  if (panel) renderAnswer(panel, pageId);
  ai.worker.postMessage({
    type: 'generate',
    data: { messages: buildMessages(pageId, question), maxNewTokens: 170 },
  });
  return true;
}

function showPreset(pageId) {
  ai.presetOpen.add(pageId);
  const panel = panelOf(pageId);
  if (panel) renderPreset(panel, pageId);
}

/* ---------------- 初始化 ---------------- */

export function initAI() {
  ai.presetOpen = new Set();

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ai-action]');
    if (!btn) return;
    const panel = btn.closest('[data-ai-panel]');
    const pageId = panel ? Number(panel.dataset.page) : null;
    const action = btn.dataset.aiAction;

    if (action === 'start') {
      ai.phase = 'setup';
      ai.compat = null;
      refresh();
      ai.compat = await checkCompat();
      refresh();
      probeModelSize().then(() => refresh());
      return;
    }

    if (action === 'back') {
      ai.phase = 'off';
      refresh();
      return;
    }

    if (action === 'confirm') {
      if (!ai.compat || !ai.compat.secure) return;
      startLoading('webgpu');
      return;
    }

    if (action === 'cpu') {
      startLoading('wasm');
      return;
    }

    if (action === 'cancel') {
      cancelLoading();
      return;
    }

    if (action === 'retry') {
      ai.phase = 'setup';
      ai.error = '';
      ai.compat = ai.compat || (await checkCompat());
      refresh();
      return;
    }

    if (action === 'preset') {
      showPreset(pageId);
      return;
    }

    if (action === 'reco') {
      const input = panel.querySelector('[data-ai-input]');
      const q = btn.textContent.trim();
      if (input) input.value = q;
      ask(pageId, q);
      return;
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-ai-form]');
    if (!form) return;
    e.preventDefault();
    const panel = form.closest('[data-ai-panel]');
    const pageId = Number(panel.dataset.page);
    const input = form.querySelector('[data-ai-input]');
    const value = input ? input.value.trim() : '';
    if (!value) return;
    if (!ask(pageId, value)) {
      const lead = panel.querySelector('.blk--ready .ask__lead');
      if (lead) lead.textContent = '模型正在回答上一个问题，稍等一下再问。';
    }
  });

  refresh();

  return {
    ready: () => ai.phase === 'ready',
    isBusy: () => ai.busy,
    ask,
    showPreset,
    state: () => ai.phase,
  };
}
