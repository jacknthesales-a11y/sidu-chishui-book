import { pages } from './data/pages.js';
import { bindMap } from './diagrams.js';
import { bindInteractions } from './interactions.js';
import { bindSpeech } from './speech.js';
const book=document.querySelector('#book'),sections=[...book.querySelectorAll('.page')];
const storageKey='sidu-chishui-reading-v2';
let current=0,saved=null,storageOK=true;
try{const raw=JSON.parse(localStorage.getItem(storageKey)||'null');if(raw&&Number.isInteger(raw.chapter)&&raw.chapter>=1&&raw.chapter<=6)saved=raw.chapter;}catch{storageOK=false;}
const maps=sections.map((s,i)=>bindMap(s.querySelector('.map-panel'),pages[i].stage));
bindInteractions();
const speech=bindSpeech(()=>{
 const root=sections[current],page=pages[current];
 return page.title+'。'+page.body.join('。')+[...root.querySelectorAll('.reading-detail[open]')].map(x=>x.textContent).join('。');
});
const progress=document.querySelector('#reading-status'),continueBtn=document.querySelector('#continue-reading');
function status(){progress.textContent=storageOK?'第 '+(current+1)+' / 6 章 · 阅读位置自动保存在本机':'第 '+(current+1)+' / 6 章 · 浏览器禁止本地存储，本次仍可阅读';}
function goto(index,{save=true,focus=true,hash=true}={}){
 if(!Number.isInteger(index)||index<0||index>=pages.length)return;
 maps.forEach(m=>m.stop());speech.stop('切换章节后，可点击朗读。');current=index;
 sections.forEach((s,i)=>{s.hidden=i!==index;s.classList.toggle('is-active',i===index);});
 maps[index].reset();
 document.querySelectorAll('[data-chapter]').forEach(b=>{
  const active=+b.dataset.chapter===index+1;
  if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
 if(save){try{localStorage.setItem(storageKey,JSON.stringify({chapter:index+1,updatedAt:new Date().toISOString()}));saved=index+1;storageOK=true;}catch{storageOK=false;}}
 if(hash){try{history.replaceState(null,'','#p'+(index+1));}catch{/* 静态文件限制下仍可阅读 */}}
 if(saved){continueBtn.hidden=false;continueBtn.textContent='继续阅读 · 第 '+saved+' 章';}
 status();
 document.querySelector('#chapter-announcement').textContent='第 '+(index+1)+' 章：'+pages[index].title;
 if(focus){sections[index].querySelector('h2').focus({preventScroll:true});book.scrollIntoView({behavior:'auto',block:'start'});}
}
document.querySelectorAll('[data-chapter]').forEach(b=>b.addEventListener('click',()=>goto(+b.dataset.chapter-1)));
document.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click',()=>goto(current+(b.dataset.nav==='next'?1:-1))));
continueBtn.addEventListener('click',()=>{if(saved)goto(saved-1);});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,button,a,summary,[role=button],[role=region],[contenteditable=true]'))return;
 if(e.key==='ArrowRight'&&current<5){e.preventDefault();goto(current+1);}
 if(e.key==='ArrowLeft'&&current>0){e.preventDefault();goto(current-1);}
});
function hashIndex(){const m=/^#p([1-6])$/.exec(location.hash);if(m)return +m[1]-1;if(location.hash==='#ps1')return 1;if(location.hash==='#ps2')return 2;return null;}
window.addEventListener('hashchange',()=>{const i=hashIndex();if(i!==null)goto(i,{hash:false});});
window.addEventListener('pagehide',()=>maps.forEach(m=>m.stop()));
document.addEventListener('visibilitychange',()=>{if(document.hidden)maps.forEach(m=>m.stop());});
document.documentElement.classList.add('js');
document.querySelectorAll('[data-enhanced]').forEach(x=>x.hidden=false);
goto(hashIndex()??0,{save:hashIndex()!==null,focus:false});
