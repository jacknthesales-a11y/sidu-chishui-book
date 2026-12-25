// 使用用户明确指定的浏览器原生 Web Speech API；不调用付费服务。
export function bindSpeech(getText){
 const bar=document.querySelector('.speech-controls'),status=document.querySelector('#speech-status');
 const start=bar.querySelector('[data-speech=start]'),pause=bar.querySelector('[data-speech=pause]'),resume=bar.querySelector('[data-speech=resume]'),end=bar.querySelector('[data-speech=stop]');
 const supported='speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
 let mode='idle',run=0,queue=[],index=0,utterance=null;
 function setMode(next,message){mode=next;start.disabled=!supported;pause.disabled=next!=='reading';resume.disabled=next!=='paused';end.disabled=next==='idle';status.textContent=message;}
 function stop(message='朗读已停止。'){run++;if(supported)window.speechSynthesis.cancel();queue=[];utterance=null;setMode('idle',message);}
 function speakNext(token){
  if(token!==run)return;
  if(index>=queue.length){setMode('idle','本章朗读完成。');return;}
  utterance=new SpeechSynthesisUtterance(queue[index]);utterance.lang='zh-CN';utterance.rate=0.92;
  const voice=window.speechSynthesis.getVoices().find(v=>/^zh[-_]CN/i.test(v.lang))||window.speechSynthesis.getVoices().find(v=>/^zh/i.test(v.lang));
  if(voice)utterance.voice=voice;
  utterance.onend=()=>{if(token!==run)return;index++;if(mode==='reading')speakNext(token);};
  utterance.onerror=e=>{if(token!==run)return;stop('朗读未完成：'+e.error+'。请检查系统中文语音或换用支持朗读的浏览器。');};
  window.speechSynthesis.speak(utterance);
 }
 if(!supported){setMode('idle','此浏览器不支持语音朗读，正文仍可正常阅读。');return {stop:()=>{}};}
 setMode('idle','使用设备语音；声音与可用性取决于系统中文语音。');
 start.addEventListener('click',()=>{stop();queue=getText().match(/[^。！？\n]+[。！？]?/g)||[];index=0;setMode('reading','正在朗读本章正文与已展开的详细内容。');speakNext(run);});
 pause.addEventListener('click',()=>{window.speechSynthesis.pause();setMode('paused','已暂停。');});
 resume.addEventListener('click',()=>{setMode('reading','继续朗读。');if(window.speechSynthesis.speaking||window.speechSynthesis.pending)window.speechSynthesis.resume();else speakNext(run);});
 end.addEventListener('click',()=>stop());
 window.addEventListener('pagehide',()=>stop());
 return {stop};
}
