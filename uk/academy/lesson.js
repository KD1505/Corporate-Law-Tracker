/* Answers and marks stay in this browser. Nothing is sent anywhere. */
(()=>{const KEY="clt-academy-lessons-v1";
const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch{return {}}};
const write=(id,patch)=>{try{const all=read(),now=all[id]&&typeof all[id]==="object"?all[id]:{};all[id]={...now,...patch};localStorage.setItem(KEY,JSON.stringify(all));return true}catch{return false}};
for(const card of document.querySelectorAll("[data-lesson-card]")){const s=read()[card.dataset.lessonCard],total=Number(s?.of),done=Array.isArray(s?.marks)?s.marks.length:0;if(s&&(s.answer||done))card.querySelector(".lesson-progress").textContent=" · "+(done&&total?"You marked "+done+" of "+total:"Answer started")}
const root=document.querySelector("[data-lesson]");if(!root)return;
const id=root.dataset.lesson,saved=read()[id]||{},box=document.getElementById("lesson-answer"),status=document.getElementById("lesson-status");
const count=t=>(t.trim().match(/\S+/g)||[]).length;
const say=(n,ok)=>{status.textContent=n+(n===1?" word":" words")+(ok===undefined?". Saved only in this browser.":ok?". Saved in this browser.":". Not saved: this browser is blocking storage. Copy your answer before you leave.")};
box.closest("[hidden]").hidden=false;box.value=typeof saved.answer==="string"?saved.answer:"";say(count(box.value));
let timer,pending=false;const save=()=>{clearTimeout(timer);if(!pending)return;pending=false;say(count(box.value),write(id,{answer:box.value}))};
box.addEventListener("input",()=>{pending=true;clearTimeout(timer);timer=setTimeout(save,400)});addEventListener("pagehide",save);
const marks=[...document.querySelectorAll(".lesson-marks input")],score=document.getElementById("lesson-score"),show=()=>{const n=marks.filter(m=>m.checked).length;score.textContent=n?n+" of "+marks.length+(n===marks.length?". All covered.":". Look again at the points you missed."):""};
if(Array.isArray(saved.marks))for(const m of marks)m.checked=saved.marks.includes(m.value);show();
for(const m of marks)m.addEventListener("change",()=>{write(id,{marks:marks.filter(x=>x.checked).map(x=>x.value),of:marks.length});show()});
for(const form of document.querySelectorAll(".lesson-quiz")){form.querySelector("button").hidden=false;form.addEventListener("submit",e=>{e.preventDefault();const pick=form.querySelector("input:checked"),out=form.querySelector(".lesson-result");if(!pick){out.textContent="Choose an answer first.";return}const right=pick.value===form.dataset.answer;out.textContent=right?"Correct.":"Not quite. The answer is below.";form.querySelector("details").open=true})}
})();
