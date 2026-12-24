# 四渡赤水 · 互动数字绘本

六页横版数字绘本，回答一个问题：为什么要四次渡过同一条河？

- 每页一个核心互动：依次观察四次渡河、切换两个方案、发现空隙、看双方移动、看后续行动、写下自己的回答。
- 方向示意图为统一 SVG 体系，只表达“方向与顺序”，不是精确地理图。
- “问问 AI” 在浏览器本地跑 `Qwen3-0.6B`（Transformers.js + WebGPU），不调任何付费 API，不需要密钥；模型加载失败时降级为**明确标注的预设讲解**，不会把预设回答伪装成模型生成。

## 直接看

- 临时分享链接（无需设置）：`https://raw.githack.com/jacknthesales-a11y/sidu-chishui-book/main/index.html`
- 正式地址（需在 Settings → Pages 里把 Source 设为 `main` / root）：`https://jacknthesales-a11y.github.io/sidu-chishui-book/`

AI 讲解需要安全上下文（https 或 http://localhost）且浏览器支持 WebGPU（Chrome / Edge 113+）。首次启用会下载量化模型，体积以下载进度条为准。

## 本地运行

```bash
node server.mjs      # 默认 http://localhost:5173/
```

零依赖，不需要 npm install。不要直接双击 `index.html`：`file://` 不是安全上下文，模型无法加载。

## 文件结构

```
index.html            页面骨架
css/book.css          全部样式
js/book.js            渲染、翻页、深链接
js/diagrams.js        六页统一的方向示意图（SVG）
js/interactions.js    六个核心互动
js/ai.js              AI 讲解面板状态机
js/worker/ai-worker.js  Web Worker：加载模型、流式生成
js/data/pages.js      六页文案与互动配置
js/data/prompt.js     回答规则与字数上限
js/data/images.js     两张参考图的地址（远程直链）
assets/               两张参考图（本地版）
vendor/               本地运行的 Transformers.js 与 wasm（本地版）
server.mjs            零依赖静态服务器
```

> 这个仓库是“纯文本部署版”：两张参考图走远程直链，运行库在本地缺失时自动回退到 jsDelivr 上的同一版本，因此仓库里不含二进制文件。

## 说明

- 文案与方向示意只陈述公开史实层面的行动顺序，不标注未核实的渡口与城市坐标。
- 模型输出的内容以“AI辅助讲解 · 本机模型生成”标注，预设讲解以“人工撰写，不是模型生成”标注，两者不混用。
- 依赖与许可证见 `LICENSES.md`：Transformers.js 3.7.1（Apache-2.0）、onnxruntime-web（MIT）、Qwen3-0.6B（Apache-2.0）。
