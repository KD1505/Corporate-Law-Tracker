"use strict";(()=>{
/* Email sign-up, confirmation and choices. These pages exist only while email is open. */
const $=id=>document.getElementById(id),say=t=>{$("email-status").textContent=t};
const send=async body=>{let r,x;try{r=await fetch("/api/email",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});x=await r.json()}catch{throw Error("We could not reach the site. Check your connection and try again.")}if(!r.ok)throw Error(x.error||"Something went wrong. Please try again.");return x};
const once=async(button,work)=>{button.disabled=true;say("One moment…");try{await work()}catch(e){say(e.message)}finally{button.disabled=false}};
/* The code after the # is private: take it out of the address bar and history. */
const code=location.hash.slice(1);if(code)history.replaceState(null,"",location.pathname);
const here=()=>{try{return Object.keys(window.CLTResearch.read()).map(k=>k.startsWith("firm:")?"firm."+k.slice(5):"deal."+k)}catch{return[]}};
function wire(form,saved){const list=saved||here(),note=$("email-follows"),firms=$("email-firms"),picked=v=>[...form.querySelectorAll("[name=choices]:checked")].some(x=>x.value===v);
 const show=()=>{firms.hidden=!picked("testing");note.hidden=!picked("alerts");note.replaceChildren();const n=list.length;note.append(n?`Alerts will cover the ${n===1?"1 deal or firm":n+" deals and firms"} on your list. `:"Your list is empty, so there is nothing to alert you about yet. ");const a=document.createElement("a");a.href="/uk/following.html";a.textContent=n?"See or change your list":"Follow a deal or firm first";note.append(a)};
 form.addEventListener("change",e=>{if(e.target.name==="choices")show()});show();form.hidden=false;
 return()=>({choices:[...form.querySelectorAll("[name=choices]:checked")].map(x=>x.value),follows:list,firms:[...$("email-firm").selectedOptions].map(o=>o.value)})}
function signup(form){const read=wire(form);form.onsubmit=e=>{e.preventDefault();const email=form.email.value.trim();
 if(!read().choices.length){say("Choose at least one kind of email.");form.querySelector("[name=choices]").focus();return}if(!email||!form.email.checkValidity()){say("Enter an email address, for example name@example.com.");form.email.focus();return}
 once(form.querySelector("[type=submit]"),async()=>{await send({do:"subscribe",email,website:form.website.value,...read()});form.hidden=true;say("Check your inbox and press the link we sent. It works for 48 hours. If it is not there, look in your junk folder.")})}}
function confirm(box){if(!code){say("This page opens from the link in our email. If the link did not work, please sign up again.");return}box.hidden=false;const b=box.querySelector("button");b.onclick=()=>once(b,async()=>{const x=await send({do:"confirm",token:code});box.hidden=true;say("Done. Your emails are on. ");const a=document.createElement("a");a.href="/uk/email/manage.html#"+x.manage;a.textContent="Change your choices";$("email-status").append(a)})}
async function manage(form){if(!code){say("Open this page from the link at the bottom of any of our emails.");return}const stop=$("email-stop"),b=stop.querySelector("button");stop.hidden=false;
 b.onclick=()=>once(b,async()=>{await send({do:"stop",token:code});form.hidden=stop.hidden=true;say("Done. You will get no more emails and we have deleted your details.")});
 say("One moment…");let x;try{x=await send({do:"choices",token:code})}catch(e){say(e.message);return}say("");$("email-who").textContent="Emails to "+x.email;
 for(const i of form.querySelectorAll("[name=choices]"))i.checked=x.choices.includes(i.value);for(const o of $("email-firm").options)o.selected=x.firms.includes(o.value);
 /* This browser's list may be newer than the one saved with the address. */
 const mine=here(),same=[...mine].sort().join()===[...x.follows].sort().join();let read=wire(form,x.follows);
 if(mine.length&&!same){const c=document.createElement("label");c.className="email-choice";const i=document.createElement("input");i.type="checkbox";const s=document.createElement("span");s.textContent=`Use the list in this browser instead (${mine.length===1?"1 item":mine.length+" items"})`;c.append(i,s);$("email-follows").after(c);const old=read;read=()=>({...old(),...(i.checked?{follows:mine}:{})})}
 form.onsubmit=e=>{e.preventDefault();once(form.querySelector("[type=submit]"),async()=>{await send({do:"save",token:code,...read()});say("Saved.")})}}
document.addEventListener("DOMContentLoaded",()=>{if($("email-signup"))signup($("email-signup"));if($("email-confirm"))confirm($("email-confirm"));if($("email-manage"))manage($("email-manage"))});
})();
