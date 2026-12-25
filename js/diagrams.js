import { stages, places } from './data/history.js';
import { esc, refs } from './utils.js';
export function diagramFor(id) {
 return `<section class="map-panel" aria-label="交互历史地图">
 <div class="map-heading"><h3>跟着时间，看清转向</h3><span>1935年</span></div>
 <div class="stage-tabs" role="group" aria-label="四次渡河时间轴">
 <button type="button" data-stage="0">全程概览</button>
 ${stages.map(s=>`<button type="button" data-stage="${s.id}"><b>${s.name}</b><span>${s.date} · ${s.direction}</span></button>`).join('')}
 </div>
 <p class="map-help">点击地点查看事件。小屏可横向滑动地图，也可使用下方地点按钮。</p>
 <div class="map-scroll" tabindex="0" role="region" aria-label="历史路线示意图，可横向滚动">
 <svg class="history-map" viewBox="0 0 700 520" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="赤水河两岸历史路线示意图">
 <title>历史路线示意图：上北下南，左西右东，不按比例</title>
 <defs><marker id="arrow-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#a6342a"/></marker></defs>
 <rect x="1" y="1" width="698" height="518" rx="6" fill="#f6eddb" stroke="#cdb795"/>
 <g class="map-terrain" aria-hidden="true"><path d="M40 120l45-45 40 45m-40 0l50-55 55 55M500 130l40-40 50 40m-50 0l50-55 50 55M60 410l40-40 55 40m-20 0l50-65 60 65" /></g>
 <text x="35" y="40" class="region-label">川滇黔边机动区域</text>
 <text x="615" y="40">北 ↑</text><text x="40" y="490" class="region-label">西</text><text x="650" y="490" class="region-label">东</text>
 <path class="river" d="M220 15 Q255 40 292 65 Q325 80 335 110 Q315 140 345 180 Q350 205 365 232 Q380 260 400 312 Q350 350 350 400"/>
 <text x="260" y="350" class="river-label">赤水河</text>
 <path class="river" d="M340 455 Q410 400 470 430 T660 412"/>
 <text x="580" y="455" class="river-label">乌江</text>
 <g class="routes">${stages.map(s=>`<g data-route="${s.id}">${s.paths.map(d=>`<path d="${d}" marker-end="url(#arrow-${id})"/>`).join('')}</g>`).join('')}</g>
 ${places.map(p=>`<g class="map-place" data-place="${p.id}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="${esc(p.name)}，查看历史事件"><circle class="hit-area" r="23"/><circle class="place-dot" r="7"/><text x="${p.dx}" y="${p.dy}">${esc(p.name)}</text></g>`).join('')}
 <text x="395" y="507" class="map-small">四渡后继续南下（示意）</text>
 </svg></div>
 <p class="map-disclaimer"><strong>历史路线示意图</strong>：依史料调整方位与渡口对应关系；河道简化、距离不按比例，连线不代表各部队精确行军路线。实线为所选阶段，虚线为此前阶段。</p>
 <div class="map-controls"><label><input type="checkbox" data-previous> 显示此前路线</label><button type="button" data-play>完整回放</button><button type="button" data-reset>地图重置</button></div>
 <div class="stage-info" aria-live="polite" aria-atomic="true"></div>
 <details class="place-directory"><summary>地点目录（可用键盘选择）</summary><div class="place-buttons">${places.map(p=>`<button type="button" data-place="${p.id}">${esc(p.name)}</button>`).join('')}</div></details>
 <div class="place-info" role="status" aria-live="polite">选一个地点，了解这里发生了什么。</div>
 </section>`;
}
export function bindMap(root, initial) {
 let stage=initial, timer=null, running=false;
 const play=root.querySelector('[data-play]'), previous=root.querySelector('[data-previous]');
 const info=root.querySelector('.stage-info'), placeInfo=root.querySelector('.place-info');
 function render() {
  root.dataset.stage=stage;
  root.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed', String(+b.dataset.stage===stage)));
  root.querySelectorAll('[data-route]').forEach(g=>{
   const n=+g.dataset.route;
   g.hidden=!(stage===0 || n===stage || (previous.checked && n<stage));
   g.style.display=g.hidden?'none':'';
   g.classList.toggle('past-route',stage!==0 && n<stage);
  });
  const s=stages.find(s=>s.id===stage);
  root.querySelectorAll('.map-place').forEach(g=>g.classList.toggle('is-relevant',!!s?.points.includes(g.dataset.place)));
  info.innerHTML=s?`<h4>${s.name} · ${s.date} · ${s.direction}</h4><p><b>渡口：</b>${s.ports}</p><p>${s.summary}</p><p class="route-text">${s.route}</p>${refs(s.sources)}`:
   '<h4>四渡概览</h4><p>一渡向西，二渡向东，三渡向西，四渡向东。选择时间轴查看每次的渡口、背景与结果。</p>';
 }
 function stop() {clearInterval(timer);timer=null;running=false;play.textContent='完整回放';play.setAttribute('aria-pressed','false');}
 function reset() {stop();stage=initial;previous.checked=false;placeInfo.textContent='选一个地点，了解这里发生了什么。';root.querySelectorAll('[data-place]').forEach(g=>g.classList.remove('is-selected'));root.querySelector('.map-scroll').scrollLeft=0;render();}
 root.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>{stop();stage=+b.dataset.stage;render();}));
 previous.addEventListener('change',render);
 play.addEventListener('click',()=>{
  if(running){stop();return;}
  stop();running=true;stage=1;previous.checked=true;render();play.textContent='停止回放';play.setAttribute('aria-pressed','true');
  timer=setInterval(()=>{if(stage===4){stop();info.insertAdjacentHTML('beforeend','<p class="replay-done">四次渡河回放完成。</p>');return;}stage++;render();},3000);
 });
 root.querySelector('[data-reset]').addEventListener('click',reset);
 root.querySelectorAll('[data-place]').forEach(el=>{
  const select=()=>{const p=places.find(p=>p.id===el.dataset.place);root.querySelectorAll('[data-place]').forEach(g=>g.classList.toggle('is-selected',g.dataset.place===p.id));placeInfo.innerHTML='<h4>'+esc(p.name)+'</h4><p>'+esc(p.event)+'</p>'+refs(p.refs);};
  el.addEventListener('click',select);
  if(el.tagName.toLowerCase()==='g')el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});
 });
 render();
 return {stop,reset};
}
