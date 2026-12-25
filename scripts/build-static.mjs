import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pages, bookTitle } from '../js/data/pages.js';
import { sources, stages } from '../js/data/history.js';
import { diagramFor } from '../js/diagrams.js';
import { decisionMarkup, quizMarkup } from '../js/interactions.js';
import { esc, refs } from '../js/utils.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const head=title=>`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description" content="六章互动绘本：史料核验、四渡赤水路线示意、决策教学模拟与理解测试。"><link rel="icon" href="data:,"><link rel="stylesheet" href="css/book.css"><link rel="stylesheet" href="css/upgrade.css"></head>`;
const body=pages.map((p,i)=>`<section class="page" id="p${p.id}" data-page-id="${p.id}" aria-labelledby="title-${p.id}">
 <div class="page__visual">${diagramFor(p.id)}<noscript><p>本章地图阶段：${p.stage?stages[p.stage-1].name:'四渡概览'}。启用 JavaScript 可切换路线与查看地点；核心历史内容无需脚本即可阅读。</p></noscript></div>
 <div class="page__text"><p class="page__index"><b>0${p.id} / 06</b><span>· ${p.label}</span></p><h2 class="page__title" id="title-${p.id}" tabindex="-1">${p.title}</h2><div class="page__body">${p.body.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
 ${p.details.map(d=>`<details class="reading-detail"><summary>${d.title}</summary><p>${esc(d.text)}</p></details>`).join('')}
 <details class="reading-detail soldier"><summary>战士视角 · 艺术化叙事</summary><p class="art-label">以下为虚构合成视角，不是真实日记或引文。</p><p>${esc(p.soldier)}</p></details>
 ${refs(p.refs)}<div data-enhanced hidden>${p.decision!==undefined?decisionMarkup(p.decision):''}${p.id===6?quizMarkup():''}</div>
 <nav class="pagenav" aria-label="章节翻页" data-enhanced hidden><button type="button" data-nav="prev" ${i===0?'disabled':''}>上一章</button><button type="button" data-nav="next" ${i===5?'disabled':''}>下一章</button><span class="pagenav__pos">${p.id} / 6</span></nav></div></section>`).join('\n');
const index=`${head(bookTitle)}<body>
<a class="skip" href="#book">跳到绘本正文</a>
<header class="masthead"><div class="masthead__brand"><span class="masthead__seal" aria-hidden="true">渡</span><div><p class="masthead__kicker">互动数字绘本 · 六章 · 1935</p><h1 class="masthead__title">${bookTitle}</h1></div></div><div class="masthead__aside"><p class="masthead__note">读懂转向，也看见行军的人。</p></div></header>
<section class="reader-tools" aria-label="阅读工具" data-enhanced hidden><nav aria-label="章节目录"><strong>章节目录</strong><div class="chapter-nav">${pages.map(p=>`<button type="button" data-chapter="${p.id}">${p.id}. ${['开场','一渡','二渡','三渡','四渡','回望与测试'][p.id-1]}</button>`).join('')}</div></nav><div class="tool-bottom"><div><p id="reading-status" class="reading-status"></p><button id="continue-reading" type="button" hidden>继续阅读</button></div><a href="sources.html">史料出处与地图说明</a><div class="speech-controls" role="group" aria-label="本章语音朗读"><button type="button" data-speech="start">朗读</button><button type="button" data-speech="pause" disabled>暂停</button><button type="button" data-speech="resume" disabled>继续</button><button type="button" data-speech="stop" disabled>停止</button></div></div><p id="speech-status" role="status" aria-live="polite"></p></section>
<p id="chapter-announcement" class="sr-only" role="status" aria-live="polite"></p>
<main class="book" id="book"><noscript><div class="nojs-note"><p>当前为无脚本阅读模式。六章正文全部展开，详细内容仍可点击阅读。</p><nav aria-label="无脚本目录">${pages.map(p=>`<a href="#p${p.id}">${p.id}. ${p.label}</a>`).join(' · ')} · <a href="sources.html">史料出处</a></nav></div></noscript>${body}</main>
<footer class="footer"><p>Tab 移动焦点 · Enter / 空格操作按钮 · 正文区域可用左右方向键翻章</p><p>路线为历史示意，战士视角为艺术化叙事，决策题为教学模拟。<a href="sources.html">查阅史料</a></p></footer><script type="module" src="js/book.js"></script></body></html>`;
const sourcePage=`${head('史料出处 · 四渡赤水')}<body><main class="sources-page"><a href="index.html">返回绘本（可继续上次阅读）</a><h1>史料出处与地图说明</h1><p>本书保留六章结构，依下列党史与纪念馆资料编写教学摘要。核验日期：2026年12月25日。可点击每条标题查看原文；正文的编号直接跳到这里。</p><h2>日期与渡口对照</h2><div class="source-table"><table><thead><tr><th>阶段</th><th>1935年</th><th>主要渡口</th><th>方向</th></tr></thead><tbody>${stages.map(s=>`<tr><th>${s.name}</th><td>${s.date}</td><td>${s.ports}</td><td>${s.direction}</td></tr>`).join('')}</tbody></table></div><p>日期口径：二渡常用2月18—21日表示整个行动阶段；部分资料着重记18、19日主力过河。三渡有资料只记开始日3月16日，本书采用16—17日范围。各部先后不同，不推定所有部队同时渡完。</p><p>四渡之后，3月31日军委下令迅速南渡乌江。本书以这一明确节点叙述，不将乌江渡河误计为第五次渡赤水，也不把红九军团在北岸的活动写成与主力完全一致。</p>
<h2>怎样理解这张地图</h2><p>地图是历史路线示意图，不是导航图或军事测绘复原图。以主要地点的相对方位与史料记载的渡河次序为依据：川南在赤水河西侧，扎西在西南方向；土城、元厚在茅台以北；娄山关在遵义以北，南渡乌江区域在遵义以南。</p><p>河道经过简化；为保证标签可读，点位间距经过调整。路线连接代表区域间的战略机动，不宣称某军团经过两点间的全部山路。图中乌江节点是区域标识，不冒充一个名叫“乌江”的渡口。太平渡、二郎滩均对应二渡与四渡；茅台对应三渡。未有足够依据的精细线路不予绘制。</p>
<h2>原始参考链接</h2>${sources.map(s=>`<article id="${s.id}"><h3>[${s.id.slice(1)}] <a href="${s.url}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></h3><p class="source-date">${s.publisher} · ${s.date}</p><p>${esc(s.use)}</p></article>`).join('')}
<h2>史实、回忆与艺术叙事</h2><p>亲历记有助于理解行军经验；具体日程优先与党史综述、命令等互相核对。不同来源在兵力、伤亡或精确时刻上可能存在差异，本书不采用未经进一步确认的数字。</p><p>“战士视角”为艺术化合成叙事，不对应真实个人、不冒充回忆录。“如果你是指挥员”为教学模拟，选项分析表达条件与风险，不声称未发生的选项会产生确定历史结果。</p><p>原版两张插页的行军主题合并入章节展开阅读，仍为六章。原项目文件与原版保存于交付备份及 Git 历史。</p><a href="index.html">返回绘本</a></main></body></html>`;
await writeFile(path.join(root,'index.html'),index,'utf8');
await writeFile(path.join(root,'sources.html'),sourcePage,'utf8');
console.log('Built index.html and sources.html: 6 chapters, 4 map stages, 2 decisions, 5 quiz questions.');
