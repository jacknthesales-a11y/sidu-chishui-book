import { esc, refs } from './utils.js';
export const decisions=[
 {question:'土城战斗没有迅速取胜，敌军援兵仍在赶来。如果你是指挥员，怎样处理？',options:['继续正面强攻，直到攻下阵地','撤出战斗，组织西渡赤水','原地等待，暂不改变部署'],analysis:['强攻可能继续消耗兵力，且给敌援军合围留下时间。勇敢不等于忽略敌情变化。','这一思路与历史选择相符：通过撤出接触、分路渡河保存力量，重新寻找机动空间。','等待可以暂缓疲劳，却不能阻止敌军集中；在当时条件下，会增加被拖住的危险。'],actual:'历史实际选择：撤出土城战斗，1月29日从土城、猿猴等处西渡。原因是原定战斗目标未能实现，必须及时摆脱不利局面。',refs:['s2','s6']},
 {question:'北进受阻，敌军主力正在向西集中，黔北相对薄弱。如果你是指挥员，怎样争取机会？',options:['不论敌情，继续按原计划北进','长期停在扎西，等待敌人离开','迅速回师黔北，寻找局部战机'],analysis:['坚持目标需要判断实现条件，沿江堵截已使原计划难以立即执行。','长时间停留可能让敌军围堵进一步完成；休整本身无法保证安全。','这一思路与历史行动相符：趁敌人重新部署之前东返，但还须打通娄山关等险要通道。'],actual:'历史实际选择：回师东进，2月18—21日二渡赤水，随后攻取桐梓、娄山关和遵义一带。原因是抓住敌军部署变化，争取局部优势。',refs:['s3','s4','s5']}
];
export const questions=[
 {q:'一渡赤水前，为什么要撤出土城战斗？',options:['战斗未达预期，敌军增援使继续作战不利','已经完成所有战略目标','只为了减少行军距离'],answer:0,explain:'土城战斗陷入被动，撤出接触并西渡，是为了保存力量、摆脱眼前追击。',refs:['s2','s6']},
 {q:'二渡赤水与哪组日期、渡口对应？',options:['1月29日，茅台','2月18—21日，太平渡、二郎滩等','3月16—17日，乌江'],answer:1,explain:'二渡是2月18—21日向东渡过赤水河，主要渡口包括太平渡、二郎滩。茅台对应三渡。',refs:['s5']},
 {q:'娄山关的地形为什么影响战斗？',options:['地势平坦，所有方向都一样','山高路窄，制高点有利于控制通道','关口在乌江南岸'],answer:1,explain:'关口控制桐梓通向遵义的道路。红军用正面攻击与两翼迂回争夺高地，突破守军防御。',refs:['s4']},
 {q:'三渡、四渡的先后方向是什么？',options:['两次都向东','先向东，后向西','先由茅台向西，再由太平渡、二郎滩等向东'],answer:2,explain:'3月16—17日三渡向西；3月21—22日四渡向东。两次转向与调动敌军、利用时间差有关。',refs:['s1','s5']},
 {q:'四渡后为什么还要迅速南渡乌江？',options:['继续摆脱追堵，争取南下机动空间','因为乌江就是赤水河的另一个名字','为了原地等待敌军集中'],answer:0,explain:'四渡没有结束全部围堵。主力需要抢在追兵压近前渡江；南渡后继续向贵阳、云南方向机动。',refs:['s1']}
];
export function decisionMarkup(n) {
 const d=decisions[n];
 return `<section class="decision interaction" data-decision="${n}" aria-label="指挥员决策教学模拟"><p class="eyebrow">如果你是指挥员 · 教学模拟</p><h3>${d.question}</h3><p>依据当时条件选一个方案，再看分析。选项不会改变历史。</p><div class="choice-list">${d.options.map((o,i)=>`<button type="button" data-choice="${i}" aria-pressed="false">${esc(o)}</button>`).join('')}</div><div class="decision-feedback" role="status" aria-live="polite"></div></section>`;
}
export function quizMarkup(){
 return `<section class="quiz" aria-labelledby="quiz-title"><h3 id="quiz-title">理解测试 · 5题</h3><p>选择后即时判断；可更改选择或重新作答。</p><form id="quiz-form">${questions.map((q,n)=>`<fieldset><legend>${n+1}. ${q.q}</legend>${q.options.map((o,i)=>`<label class="quiz-option"><input type="radio" name="q${n}" value="${i}"> <span>${esc(o)}</span></label>`).join('')}<div id="feedback-${n}" class="quiz-feedback" role="status" aria-live="polite"></div></fieldset>`).join('')}<p id="quiz-score" role="status" aria-live="polite">已答 0 / 5 · 答对 0 / 5</p><button type="reset">重新作答</button></form></section>`;
}
export function bindInteractions(){
 document.querySelectorAll('[data-decision]').forEach(root=>{
  const d=decisions[+root.dataset.decision];
  root.querySelectorAll('[data-choice]').forEach(b=>b.addEventListener('click',()=>{
   root.querySelectorAll('[data-choice]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
   root.querySelector('.decision-feedback').innerHTML='<p><b>方案分析：</b>'+d.analysis[+b.dataset.choice]+'</p><p>'+d.actual+'</p>'+refs(d.refs);
  }));
 });
 const form=document.querySelector('#quiz-form'), score=document.querySelector('#quiz-score');
 if(!form)return;
 const answers=new Map();
 form.addEventListener('change',e=>{
  if(!e.target.matches('input[type=radio]'))return;
  const n=Number(e.target.name.slice(1)),v=+e.target.value,q=questions[n],ok=v===q.answer;
  answers.set(n,v);
  const feedback=document.querySelector('#feedback-'+n);
  feedback.innerHTML='<p><strong>'+(ok?'回答正确':'再想一想')+'</strong> · 正确答案：'+esc(q.options[q.answer])+'</p><p>'+q.explain+'</p>'+refs(q.refs);
  score.textContent='已答 '+answers.size+' / 5 · 答对 '+[...answers].filter(([i,a])=>questions[i].answer===a).length+' / 5';
 });
 form.addEventListener('reset',()=>{answers.clear();document.querySelectorAll('.quiz-feedback').forEach(x=>x.textContent='');score.textContent='已答 0 / 5 · 答对 0 / 5';});
}
