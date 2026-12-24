/* 模型推理跑在 Web Worker 里，避免下载和生成阻塞翻页。
   运行库优先用本地 vendor/（离线、内网也能跑）；
   如果没有 vendor/（例如只上传了源码的静态托管），退回 jsDelivr 上的同一版本。 */

const LIB_VERSION = '3.7.1';
const LOCAL_LIB = new URL('../../vendor/transformers.min.js', import.meta.url).href;
const CDN_LIB = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${LIB_VERSION}/dist/transformers.min.js`;

let lib;
let libSource = 'local';
try {
  lib = await import(LOCAL_LIB);
} catch (e) {
  libSource = 'cdn';
  lib = await import(CDN_LIB);
}

const { env, AutoTokenizer, AutoModelForCausalLM, TextStreamer } = lib;

const MODEL_ID = 'onnx-community/Qwen3-0.6B-ONNX';

env.allowLocalModels = false;
env.useBrowserCache = true;

/* ONNX Runtime 的 wasm 默认走运行库自带的 CDN 路径。
   本地有 vendor/ 时就改指本地，避免再取一遍。 */
async function resolveWasmPaths() {
  if (libSource !== 'local') return;
  try {
    const localWasm = new URL('../../vendor/ort-wasm-simd-threaded.jsep.wasm', import.meta.url).href;
    const head = await fetch(localWasm, { method: 'HEAD', cache: 'no-store' });
    if (head.ok) {
      env.backends.onnx.wasm.wasmPaths = new URL('../../vendor/', import.meta.url).href;
    }
  } catch (e) {
    /* 保持默认路径，真正加载失败会在界面上报出来 */
  }
}

let tokenizer = null;
let model = null;

function post(message) {
  self.postMessage(message);
}

async function detectWebGPU() {
  if (!('gpu' in navigator) || !navigator.gpu) {
    return { ok: false, reason: '这个环境没有 WebGPU 接口。' };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return { ok: false, reason: '没有拿到可用的显卡适配器。' };
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e && e.message ? e.message : String(e) };
  }
}

async function load(options = {}) {
  const device = options.device || 'webgpu';
  const dtype = options.dtype || 'q4f16';
  const t0 = performance.now();
  await resolveWasmPaths();

  if (!tokenizer) {
    post({ status: 'loading', phase: 'tokenizer', text: '正在加载分词器…' });
    tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID, {
      progress_callback: (p) => post({ status: 'progress', progress: p }),
    });
  }

  post({
    status: 'loading',
    phase: 'model',
    text: '正在下载并初始化模型（首次使用需要下载，之后会从浏览器缓存读取）…',
  });

  model = await AutoModelForCausalLM.from_pretrained(MODEL_ID, {
    dtype,
    device,
    progress_callback: (p) => post({ status: 'progress', progress: p }),
  });

  post({ status: 'loading', phase: 'warmup', text: '正在编译着色器并预热模型…' });
  const warm = tokenizer('你好');
  await model.generate({ ...warm, max_new_tokens: 1 });

  post({ status: 'ready', device, dtype, ms: Math.round(performance.now() - t0) });
}

async function generate(data = {}) {
  if (!tokenizer || !model) {
    post({ status: 'error', message: '模型还没加载完成。' });
    return;
  }
  const messages = data.messages || [];
  const maxNewTokens = data.maxNewTokens || 170;

  const inputs = tokenizer.apply_chat_template(messages, {
    add_generation_prompt: true,
    return_dict: true,
    enable_thinking: false, // 关闭思考模式，只要简短答案
  });

  const promptLen = inputs.input_ids.dims[1];
  let chars = 0;
  const t0 = performance.now();

  const streamer = new TextStreamer(tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (text) => {
      chars += (text || '').length;
      post({ status: 'token', text });
    },
  });

  const out = await model.generate({
    ...inputs,
    max_new_tokens: maxNewTokens,
    do_sample: false,
    repetition_penalty: 1.08,
    streamer,
    return_dict_in_generate: true,
  });

  const newTokens = out.sequences.slice(null, [promptLen, null]);
  const text = (tokenizer.batch_decode(newTokens, { skip_special_tokens: true }) || [''])[0];

  post({
    status: 'done',
    text,
    chars: text.length,
    ms: Math.round(performance.now() - t0),
  });
}

self.addEventListener('message', async (event) => {
  const { type, data } = event.data || {};
  try {
    switch (type) {
      case 'check':
        post({ status: 'check', ...(await detectWebGPU()) });
        break;
      case 'load':
        await load(data);
        break;
      case 'generate':
        await generate(data);
        break;
      default:
        break;
    }
  } catch (err) {
    post({
      status: 'error',
      message: err && err.message ? err.message : String(err),
    });
  }
});
