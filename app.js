/**
 * app.js: the user interface and behavior of Todo.
 *
 * Screens: the main list (with quick add at the bottom), a task page (new / open / done) that also holds the note and
 * the subtasks, and the settings page. Everything is saved in localStorage after every change (store.js).
 *
 * Deleting, completing and clearing can all be undone from the message bar: before such a change the whole state is
 * copied, and "Undo" puts the copy back.
 *
 * Files: lib.js (dates, order, backup format), store.js (saved state), swipe.js (gestures), icons.js (dotted icons).
 */
import {uid,esc,dayKey,addDays,daysLeft,dueLabel,dueSentence,shortDate,sortTasks,pack,unpack,notificationText,nextRepeat} from './lib.js';
import {load,save,sanitize,PRESETS} from './store.js';
import {makeSwipe} from './swipe.js';
import {ic} from './icons.js';

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const el={list:$('#list'),qopts:$('#qopts'),qIn:$('#qIn'),qBtn:$('#qBtn'),dock:$('#dock'),toast:$('#toast'),task:$('#pg-task'),settings:$('#pg-settings'),file:$('#fileIn'),date:$('#dateIn')};

let S=load(localStorage);
let doneOpen=false,qa={color:'',due:''},view=null,subSwipe=null,dateFor=null,today=dayKey();
const persist=()=>{save(localStorage,S);scheduleNote()};
const stack=[];

/* ---------- small helpers ---------- */
const findOpen=id=>S.tasks.find(t=>t.id===id), findDone=id=>S.done.find(t=>t.id===id);
const hexOf=id=>S.colors.find(c=>c.id===id)?.hex||'';
const dotHtml=c=>hexOf(c)?`<i class="dot" style="background:${hexOf(c)}"></i>`:'<i class="dot ring"></i>';
const dueFor=k=>k==='today'?today:k==='tomorrow'?addDays(today,1):addDays(today,7);
const PRESET_DUE=['today','tomorrow','week'],DUE_TEXT={today:'Today',tomorrow:'Tomorrow',week:'+1 week'};
const REPEAT_CHIPS=[[0,'Off'],[1,'1d'],[7,'7d'],[30,'30d']];   // plus a free number field

let tt;
function toast(msg,act){
  el.toast.innerHTML=`<span>${esc(msg)}</span>`+(act?`<button class="r" id="tAct"><b>${esc(act.label)}</b></button>`:'');
  el.toast.hidden=false;
  if(act)$('#tAct').onclick=()=>{act.fn();el.toast.hidden=true};
  clearTimeout(tt);tt=setTimeout(()=>el.toast.hidden=true,act?6000:2600);
}
// Run a change that can be undone: the whole state is copied first.
function undoable(msg,fn){
  const copy=JSON.stringify(S);
  fn();persist();renderAll();
  toast(msg,{label:'Undo',fn:()=>{S=sanitize(JSON.parse(copy));persist();renderAll();if(stack.includes('settings'))renderSettings();if(stack.includes('task'))closePage()}});
}

/* ---------- actions on tasks ---------- */
// Completing a repeating task also creates its next copy (see nextRepeat in lib.js).
function completeTask(id){
  const t=findOpen(id);if(!t)return;
  const nx=nextRepeat(t,dayKey(),uid(),Date.now());
  undoable(nx?`${t.title} completed. It comes back in ${t.repeat===1?'1 day':t.repeat+' days'}.`:`${t.title} completed.`,()=>{
    S.tasks=S.tasks.filter(x=>x.id!==id);
    S.done.unshift({...t,doneAt:Date.now(),...(nx?{nextId:nx.id}:{})});
    if(nx)S.tasks.unshift(nx);
  });
}
// Opening a done task again also removes the copy its repeat had created, so there are never two of the same task.
function restoreTask(id){
  const t=findDone(id);if(!t)return;
  const dup=t.nextId&&findOpen(t.nextId);
  undoable(dup?`${t.title} is open again. The next repeat was removed.`:`${t.title} is open again.`,()=>{
    S.done=S.done.filter(x=>x.id!==id);
    if(dup)S.tasks=S.tasks.filter(x=>x.id!==dup.id);
    const {doneAt,nextId,...rest}=t;S.tasks.unshift(rest);
  });
}
function deleteTask(id){
  const t=findOpen(id)||findDone(id);if(!t)return;
  undoable(`${t.title} deleted.`,()=>{S.tasks=S.tasks.filter(x=>x.id!==id);S.done=S.done.filter(x=>x.id!==id)});
}
const swipeRight=id=>findDone(id)?restoreTask(id):completeTask(id);

/* ---------- main list ---------- */
function rowHtml(t,isDone){
  const n=daysLeft(t.due,today);
  const right=isDone?shortDate(t.doneAt):dueLabel(n);
  const late=!isDone&&n!=null&&n<0?' r':'';
  const cnt=t.subs.length?`<span class="cnt">${t.subs.filter(s=>s.done).length}/${t.subs.length}</span>`:'';
  const rp=t.repeat?`<span class="rp" title="Repeats ${t.repeat} days after completion">${ic('repeat',14,'i')}</span>`:'';
  const nm=esc(t.title);
  return `<div class="item${isDone?' done':''}" data-id="${esc(t.id)}">`
    +`<button class="rv l" data-act="r" aria-label="${isDone?'Open again':'Complete'}: ${nm}"><span class="ci">${ic(isDone?'plus':'check',26)}</span></button>`
    +`<button class="rv r" data-act="l" aria-label="Delete: ${nm}"><span class="ci">${ic('x',26)}</span></button>`
    +`<button class="row" data-open="${esc(t.id)}">${dotHtml(t.color)}<span class="t">${nm}</span>${rp}${cnt}<b class="d due${late}">${right}</b></button></div>`;
}
function renderList(){
  const open=sortTasks(S.tasks,S.order,S.colors,today);
  let h=open.map(t=>rowHtml(t,false)).join('');
  if(!open.length)h=`<div class="empty"><span class="d">${S.done.length?'All done':'Nothing yet'}</span><span>${S.done.length?'Nothing left to do.':'Add your first task below.'}</span></div>`;
  if(S.done.length){
    h+=`<div class="sec"><button id="doneBtn" aria-expanded="${doneOpen}">Done (${S.done.length}) ${ic('chev',18)}</button>${doneOpen?'<button id="clearDone">Clear done</button>':''}</div>`;
    if(doneOpen)h+=S.done.map(t=>rowHtml(t,true)).join('');
  }
  el.list.innerHTML=h;
}
const renderAll=()=>{today=dayKey();renderList()};

makeSwipe(el.list,{
  onRight:swipeRight,onLeft:deleteTask,
  canReorder:()=>S.order==='manual',
  onReorder:(from,to)=>{
    to=Math.min(to,S.tasks.length-1);if(from>=S.tasks.length||from===to)return;
    const [m]=S.tasks.splice(from,1);S.tasks.splice(to,0,m);persist();renderList();
  }
});
el.list.addEventListener('click',e=>{
  const rv=e.target.closest('.rv');
  if(rv){const id=rv.closest('.item').dataset.id;rv.dataset.act==='r'?swipeRight(id):deleteTask(id);return}
  const op=e.target.closest('[data-open]');if(op){openTask(op.dataset.open);return}
  if(e.target.closest('#doneBtn')){doneOpen=!doneOpen;renderList();return}
  if(e.target.closest('#clearDone'))undoable('Done list cleared.',()=>{S.done=[]});
});

/* ---------- quick add (the field in the dock) ---------- */
function renderQopts(){
  const colors=`<button class="sw${!qa.color?' sel':''}" data-qc="" aria-label="No color"><i class="dot ring"></i></button>`
    +S.colors.map(c=>`<button class="sw${qa.color===c.id?' sel':''}" data-qc="${esc(c.id)}" aria-label="Color ${c.hex}"><i class="dot" style="background:${c.hex}"></i></button>`).join('');
  const preset=PRESET_DUE.map(k=>`<button class="k chip${qa.due===dueFor(k)?' on':''}" data-qd="${k}">${DUE_TEXT[k]}</button>`).join('');
  const custom=qa.due&&!PRESET_DUE.some(k=>dueFor(k)===qa.due);
  el.qopts.innerHTML=`<div class="orow"><span class="l">Color</span>${colors}</div>`
    +`<div class="orow"><span class="l">Due</span>${preset}<button class="k chip${custom?' on':''}" data-qd="date">${custom?shortDate(Date.parse(qa.due+'T12:00:00')):'Date'}</button><button class="k chip" id="qMore">Details</button></div>`;
}
function syncDock(){
  const has=el.qIn.value.trim().length>0;
  el.qBtn.innerHTML=ic(has?'plus':'cfg',28);
  el.qBtn.classList.toggle('on',has);
  el.qBtn.setAttribute('aria-label',has?'Add task':'Settings');
}
function addQuick(){
  const title=el.qIn.value.trim();if(!title)return;
  S.tasks.unshift({id:uid(),title,note:'',color:qa.color,due:qa.due,created:Date.now(),subs:[]});
  persist();el.qIn.value='';qa={color:'',due:''};renderQopts();syncDock();renderAll();toast(`Added: ${title}`);
}
el.qIn.addEventListener('input',syncDock);
el.qIn.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addQuick()}});
el.qBtn.onclick=()=>el.qIn.value.trim()?addQuick():openPage('settings');
el.qIn.addEventListener('focus',()=>{renderQopts();el.qopts.hidden=false});   // only when the field itself gets focus, so a tap on a chip is never lost
el.dock.addEventListener('focusout',()=>setTimeout(()=>{
  if(!el.dock.contains(document.activeElement)&&!el.qIn.value.trim()&&!qa.color&&!qa.due)el.qopts.hidden=true;
},80));
el.qopts.addEventListener('click',e=>{
  const c=e.target.closest('[data-qc]'),d=e.target.closest('[data-qd]');
  if(c){qa.color=c.dataset.qc;renderQopts()}
  else if(d){
    if(d.dataset.qd==='date'){dateFor='q';el.date.value=qa.due||today;pickDate()}
    else{const v=dueFor(d.dataset.qd);qa.due=qa.due===v?'':v;renderQopts()}
  }else if(e.target.closest('#qMore')){
    const draft={title:el.qIn.value.trim(),color:qa.color,due:qa.due};
    el.qIn.value='';qa={color:'',due:''};renderQopts();syncDock();el.qopts.hidden=true;openNew(draft);
  }
});
const pickDate=()=>{try{el.date.showPicker()}catch{el.date.click()}};
el.date.addEventListener('change',()=>{
  const v=el.date.value;if(!v)return;
  if(dateFor==='q'){qa.due=v;renderQopts()}
  else if(view){cur().due=v;saveCur();refreshDue()}
});

/* ---------- task page ---------- */
const cur=()=>view.mode==='new'?view.draft:(findOpen(view.id)||findDone(view.id));
const saveCur=()=>{if(view&&view.mode!=='new')persist()};
function openTask(id){view={mode:findDone(id)?'done':'open',id};openPage('task')}
function openNew(draft){view={mode:'new',draft:{id:uid(),title:'',note:'',color:'',due:'',created:Date.now(),subs:[],...draft}};openPage('task')}

function subRow(s,ro){
  const dis=ro?'disabled':'';
  return `<div class="item sub${s.done?' done':''}" data-id="${esc(s.id)}">`
    +`<button class="rv l" data-act="r" aria-label="${s.done?'Mark as not done':'Mark as done'}" ${dis}><span class="ci">${ic('check',26)}</span></button>`
    +`<button class="rv r" data-act="l" aria-label="Delete subtask" ${dis}><span class="ci">${ic('x',26)}</span></button>`
    +`<div class="row"><button class="dotb" data-tog="${esc(s.id)}" aria-label="${s.done?'Mark as not done':'Mark as done'}" ${dis}><i class="dot${s.done?'':' ring'}"></i></button>`
    +`<input value="${esc(s.title)}" data-sid="${esc(s.id)}" maxlength="120" aria-label="Subtask" ${dis}></div></div>`;
}
// a ring of dots that lights up while a hold button is pressed
const ring2=(n,r,sz)=>{let s=`<svg class="ring2" viewBox="0 0 ${sz} ${sz}" aria-hidden="true">`;for(let i=0;i<n;i++){const a=i/n*2*Math.PI-Math.PI/2;s+=`<circle class="rd" style="--i:${i}" cx="${(sz/2+r*Math.cos(a)).toFixed(1)}" cy="${(sz/2+r*Math.sin(a)).toFixed(1)}" r="1.6"/>`}return s+'</svg>'};

function renderTaskPage(){
  const t=cur(),ro=view.mode==='done',dis=ro?'disabled':'';
  const title={new:'New task',open:'Task',done:'Done'}[view.mode];
  const colors=`<button class="sw${!t.color?' sel':''}" data-c="" aria-label="No color" ${dis}><i class="dot ring"></i></button>`
    +S.colors.map(c=>`<button class="sw${t.color===c.id?' sel':''}" data-c="${esc(c.id)}" aria-label="Color ${c.hex}" ${dis}><i class="dot" style="background:${c.hex}"></i></button>`).join('');
  const meta=ro?`Completed ${new Date(t.doneAt).toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}`
    :view.mode==='open'?`Added ${shortDate(t.created)}`:'';
  const actions=view.mode==='new'?`<button class="k chip on" id="aAdd"><b>Add task</b></button>`
    :`<button class="k chip" id="${ro?'aRestore':'aDone'}">${ic(ro?'plus':'check')}${ro?'Open again':'Complete'}</button>`
      +`<button class="k hb" id="aDel" aria-label="Delete, hold for 1.5 seconds">${ring2(24,23,56)}${ic('x',24)}</button>`;
  el.task.innerHTML=`<header class="ph"><button class="k z m" id="tBack" aria-label="Back">${ic('back')}</button><h1 class="d">${title}</h1></header>`
    +(meta?`<p class="l">${esc(meta)}</p>`:'')
    +`<input class="k big" id="dTitle" value="${esc(t.title)}" placeholder="Title" maxlength="120" aria-label="Title" ${dis}>`
    +`<div class="frow" id="dColors"><span class="l">Color</span>${colors}</div>`
    +`<div><div class="frow"><span class="l">Due</span>${PRESET_DUE.map(k=>`<button class="k chip" data-d="${k}" ${dis}>${DUE_TEXT[k]}</button>`).join('')}<button class="k chip" data-d="date" ${dis}>Date</button></div><p class="l" id="dLine" style="padding:6px 0 0 48px"></p></div>`
    +`<div><div class="frow"><span class="l">Repeat</span>${REPEAT_CHIPS.map(([v,l])=>`<button class="k chip" data-r="${v}" aria-label="${v?'Repeat every '+v+(v===1?' day':' days')+' after completion':'Do not repeat'}" ${dis}>${l}</button>`).join('')}<input class="k chip" id="dRep" type="number" inputmode="numeric" min="1" max="365" placeholder="days" aria-label="Repeat every this many days after completion" style="width:74px;text-align:center" ${dis}></div><p class="l" id="rLine" style="padding:6px 0 0 48px"></p></div>`
    +`<textarea class="k ta" id="dNote" placeholder="Note" maxlength="2000" aria-label="Note" ${dis}>${esc(t.note)}</textarea>`
    +`<div><p class="l">Subtasks</p><div id="dSubs"></div></div>`
    +(ro?'':`<input class="k fld" id="sAdd" placeholder="Add a subtask" aria-label="Add a subtask" maxlength="120" autocomplete="off" enterkeyhint="done">`)
    +`<div class="acts">${actions}</div>`;
  renderSubs();refreshDue();refreshRepeat();
  subSwipe?.destroy();
  subSwipe=makeSwipe($('#dSubs'),{
    canRight:()=>view.mode!=='done',canLeft:()=>view.mode!=='done',
    onRight:id=>toggleSub(id),onLeft:id=>removeSub(id)
  });
  wireHold($('#aDel'),1500,()=>{const id=view.id;deleteTask(id);closePage()});
}
function renderSubs(){$('#dSubs').innerHTML=cur().subs.map(s=>subRow(s,view.mode==='done')).join('')}
// update the highlighted due chip and the sentence under it
function refreshDue(){
  const t=cur();
  PRESET_DUE.forEach(k=>$(`[data-d="${k}"]`,el.task)?.classList.toggle('on',t.due===dueFor(k)));
  $('[data-d="date"]',el.task)?.classList.toggle('on',!!t.due&&!PRESET_DUE.some(k=>dueFor(k)===t.due));
  $('#dLine').innerHTML=t.due?`${esc(dueSentence(t.due,today))}${view.mode==='done'?'':' <button class="l" data-d="clear" style="text-decoration:underline;min-height:44px;padding:0 8px">Clear</button>'}`:'No due date';
}
// highlight the chosen repeat interval and say in words what it means
function refreshRepeat(keepInput){
  const t=cur();
  $$('[data-r]',el.task).forEach(b=>b.classList.toggle('on',+b.dataset.r===t.repeat));
  const custom=t.repeat&&![1,7,30].includes(t.repeat),inp=$('#dRep',el.task);
  if(inp){if(!keepInput)inp.value=custom?t.repeat:'';inp.classList.toggle('on',!!custom)}
  $('#rLine').textContent=t.repeat?`Comes back ${t.repeat===1?'1 day':t.repeat+' days'} after you complete it.`:'Does not repeat.';
}
function toggleSub(id){const s=cur().subs.find(x=>x.id===id);if(!s)return;s.done=!s.done;saveCur();renderSubs()}
function removeSub(id){
  const t=cur(),i=t.subs.findIndex(x=>x.id===id);if(i<0)return;
  const [s]=t.subs.splice(i,1);saveCur();renderSubs();
  toast('Subtask deleted.',{label:'Undo',fn:()=>{t.subs.splice(i,0,s);saveCur();if(view&&cur()===t)renderSubs()}});
}
el.task.addEventListener('input',e=>{
  if(!view)return;const t=cur();if(!t)return;
  if(e.target.id==='dTitle'){t.title=e.target.value;saveCur()}
  else if(e.target.id==='dNote'){t.note=e.target.value;saveCur()}
  else if(e.target.id==='dRep'){const n=parseInt(e.target.value,10);if(n>=1&&n<=365){t.repeat=n;saveCur();refreshRepeat(true)}}
  else if(e.target.dataset.sid){const s=t.subs.find(x=>x.id===e.target.dataset.sid);if(s){s.title=e.target.value;saveCur()}}
});
el.task.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!view)return;
  if(e.target.id==='sAdd'){
    e.preventDefault();const v=e.target.value.trim();if(!v)return;
    cur().subs.push({id:uid(),title:v,done:false});e.target.value='';saveCur();renderSubs();
  }else if(e.target.id==='dTitle'||e.target.dataset.sid){e.preventDefault();e.target.blur()}
});
el.task.addEventListener('click',e=>{
  if(!view)return;const t=cur();if(!t)return;
  const rv=e.target.closest('.rv'),tog=e.target.closest('[data-tog]'),c=e.target.closest('[data-c]'),d=e.target.closest('[data-d]'),rpt=e.target.closest('[data-r]');
  if(rv){const id=rv.closest('.item').dataset.id;rv.dataset.act==='r'?toggleSub(id):removeSub(id)}
  else if(tog)toggleSub(tog.dataset.tog);
  else if(c){t.color=c.dataset.c;saveCur();$$('#dColors .sw',el.task).forEach(b=>b.classList.toggle('sel',b===c))}
  else if(rpt){t.repeat=+rpt.dataset.r;saveCur();refreshRepeat()}
  else if(d){
    const k=d.dataset.d;
    if(k==='date'){dateFor='t';el.date.value=t.due||today;pickDate()}
    else if(k==='clear'){t.due='';saveCur();refreshDue()}
    else{const v=dueFor(k);t.due=t.due===v?'':v;saveCur();refreshDue()}
  }
  else if(e.target.closest('#tBack'))closePage();
  else if(e.target.closest('#aAdd')){if(!t.title.trim())return toast('Give the task a title first.');closePage()}
  else if(e.target.closest('#aDone')){const id=view.id;completeTask(id);closePage()}
  else if(e.target.closest('#aRestore')){const id=view.id;restoreTask(id);closePage()}
});

// Delete needs a press of 1.5 seconds: the ring of dots fills while you hold and turns fully red when it is ready.
// The delete happens when you let go (so the page never disappears under your finger). Letting go early only shows a hint.
function wireHold(b,ms,cb){
  if(!b)return;let timer=null,armed=false;
  const stop=()=>{clearTimeout(timer);timer=null;armed=false;b.classList.remove('holding','armed')};
  const start=()=>{stop();b.classList.add('holding');timer=setTimeout(()=>{timer=null;armed=true;b.classList.add('armed');try{navigator.vibrate?.(20)}catch{}},ms)};
  const release=()=>{
    if(armed){stop();cb()}
    else{if(timer)toast('Hold the button to delete.');stop()}
  };
  b.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();start()});
  b.addEventListener('pointerup',release);
  b.addEventListener('keyup',release);
  ['pointerleave','pointercancel','blur'].forEach(ev=>b.addEventListener(ev,stop));
  b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();start()}});
  b.addEventListener('contextmenu',e=>e.preventDefault());
}

/* ---------- pinned notification ---------- */
// An optional notification with the top tasks. A web app cannot run in the background, so it is redrawn whenever the
// app is used (any change, opening the app, a new day), and tapping it opens the app. Android lets the user swipe it
// away; it comes back the next time the app is used.
const NOTE_TAG='todo-pinned';
let noteTimer;
const scheduleNote=()=>{clearTimeout(noteTimer);noteTimer=setTimeout(updateNote,400)};
async function updateNote(){
  if(!('serviceWorker' in navigator)||!('Notification' in window))return;
  try{
    const reg=await navigator.serviceWorker.ready;
    const old=await reg.getNotifications({tag:NOTE_TAG});
    const open=sortTasks(S.tasks,S.order,S.colors,today);
    if(!S.notify.on||Notification.permission!=='granted'||!open.length){old.forEach(n=>n.close());return}
    const {title,body}=notificationText(open,S.notify.n,today);
    await reg.showNotification(title,{body,tag:NOTE_TAG,silent:true,renotify:false,requireInteraction:true,icon:'icons/icon-192.png'});
  }catch{}
}
async function setNote(on){
  if(on&&'Notification' in window&&Notification.permission==='default')await Notification.requestPermission();
  if(on&&(!('Notification' in window)||Notification.permission!=='granted')){
    S.notify.on=false;persist();renderSettings();
    return toast(Notification.permission==='denied'?'Notifications are blocked. Allow them in the browser\'s site settings.':'Notifications are not available here.');
  }
  S.notify.on=on;persist();renderSettings();
}

/* ---------- settings ---------- */
const ORDER_TEXT={due:'Most urgent first. Overdue tasks are on top.',color:'Grouped by the order of your colors below, then by due date.',manual:'Newest first. Press and hold a task, then drag it.'};
function renderSettings(){
  const rows=S.colors.map((c,i)=>`<div class="k crow" data-i="${i}"><label class="cs" style="background:${c.hex}"><input type="color" value="${c.hex}" aria-label="Change color ${i+1}"></label><span class="hex">${c.hex}</span>`
    +`<button class="z" data-mv="-1" aria-label="Move up" ${i===0?'disabled':''}>${ic('up',22)}</button><button class="z" data-mv="1" aria-label="Move down" ${i===S.colors.length-1?'disabled':''}>${ic('down',22)}</button><button class="z r" data-rm aria-label="Remove color">${ic('x',22)}</button></div>`).join('');
  el.settings.innerHTML=`<header class="ph"><button class="k z m" id="sBack" aria-label="Back">${ic('back')}</button><h1 class="d">Settings</h1></header>`
    +`<div class="k card"><p class="l">Order</p><div class="seg">${[['due','Due date'],['color','Color'],['manual','Manual']].map(([v,l])=>`<button class="k chip${S.order===v?' on':''}" data-o="${v}">${l}</button>`).join('')}</div><p class="l">${ORDER_TEXT[S.order]}</p></div>`
    +`<div class="k card"><p class="l">Pinned notification</p><div class="seg">${[[true,'On'],[false,'Off']].map(([v,l])=>`<button class="k chip${S.notify.on===v?' on':''}" data-note="${v}">${l}</button>`).join('')}</div><div class="seg">${[3,4,5].map(n=>`<button class="k chip${S.notify.n===n?' on':''}" data-nn="${n}">${n} tasks</button>`).join('')}</div><p class="l">Shows your top tasks in the notification shade. It is updated whenever you use the app, and tapping it opens the app.</p></div>`
    +`<div class="k card"><p class="l">Colors. Tap a color to change it. The order here is used when sorting by color.</p>${rows}<button class="k btn" id="addColor">${ic('plus')} Add color</button></div>`
    +`<div class="k card"><p class="l">Backup</p><div class="seg"><button class="k chip" id="exp">Export</button><button class="k chip" id="imp">Import</button></div><p class="l">Everything is stored only on this device. ${S.tasks.length} open, ${S.done.length} done. Export saves a small file you can keep.</p></div>`;
}
el.settings.addEventListener('click',e=>{
  const o=e.target.closest('[data-o]'),mv=e.target.closest('[data-mv]'),rm=e.target.closest('[data-rm]'),nt=e.target.closest('[data-note]'),nn=e.target.closest('[data-nn]');
  if(nt)setNote(nt.dataset.note==='true');
  else if(nn){S.notify.n=+nn.dataset.nn;persist();renderSettings()}
  else if(o){S.order=o.dataset.o;persist();renderSettings();renderList()}
  else if(mv){
    const i=+mv.closest('.crow').dataset.i,j=i+ +mv.dataset.mv;
    if(j>=0&&j<S.colors.length){[S.colors[i],S.colors[j]]=[S.colors[j],S.colors[i]];persist();renderSettings();renderList()}
  }else if(rm){
    const i=+rm.closest('.crow').dataset.i,id=S.colors[i].id;
    undoable('Color removed.',()=>{S.colors.splice(i,1);[...S.tasks,...S.done].forEach(t=>{if(t.color===id)t.color=''})});renderSettings();
  }else if(e.target.closest('#addColor')){
    if(S.colors.length>=24)return toast('That is enough colors.');
    const used=new Set(S.colors.map(c=>c.hex));
    S.colors.push({id:'c'+uid(),hex:PRESETS.find(h=>!used.has(h))||'#ff8a3d'});persist();renderSettings();
  }else if(e.target.closest('#exp'))exportBackup();
  else if(e.target.closest('#imp'))el.file.click();
  else if(e.target.closest('#sBack'))closePage();
});
// a new color from the picker is applied live
el.settings.addEventListener('input',e=>{
  if(e.target.type!=='color')return;
  const row=e.target.closest('.crow'),c=S.colors[+row.dataset.i];
  c.hex=e.target.value.toLowerCase();row.querySelector('.cs').style.background=c.hex;row.querySelector('.hex').textContent=c.hex;persist();renderList();
});

/* ---------- backup ---------- */
// The backup is the compact form from lib.js, gzip-compressed (where the browser can), so the file stays tiny.
async function exportBackup(){
  const json=JSON.stringify(pack(S));
  let blob=new Blob([json],{type:'application/json'}),name=`todo-${dayKey()}.json`;
  if(window.CompressionStream){
    blob=await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    name=`todo-${dayKey()}.todo`;
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast(`Saved ${name} (${blob.size<1024?blob.size+' bytes':Math.round(blob.size/102.4)/10+' KB'}).`);
}
el.file.addEventListener('change',async()=>{
  const f=el.file.files[0];el.file.value='';if(!f)return;
  try{
    const buf=new Uint8Array(await f.arrayBuffer());
    const text=buf[0]===0x1f&&buf[1]===0x8b?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(buf);
    const next=sanitize(unpack(JSON.parse(text)));next.notify=S.notify;
    undoable(`Imported ${next.tasks.length} open and ${next.done.length} done tasks.`,()=>{S=next});
    if(stack.includes('settings'))renderSettings();
  }catch{toast('That file is not a Todo backup.')}
});

/* ---------- pages (Android back button closes them) ---------- */
// while a page is open the message bar moves to the top, so it never covers the buttons at the bottom of the page
const setTb=()=>document.documentElement.classList.toggle('paged',stack.length>0);
function openPage(id){
  if(stack.includes(id))return;
  stack.push(id);const p=el[id];p.style.zIndex=20+stack.length;p.hidden=false;history.pushState({p:id},'');setTb();
  if(id==='task')renderTaskPage();if(id==='settings')renderSettings();
}
const closePage=()=>{if(stack.length)history.back()};
addEventListener('popstate',()=>{
  const id=stack.pop();
  if(id){
    el[id].hidden=true;
    if(id==='task'&&view){
      // leaving a new task keeps it if it has a title; an empty one is dropped
      if(view.mode==='new'&&view.draft.title.trim()){S.tasks.unshift({...view.draft,title:view.draft.title.trim()});persist();toast('Task added.')}
      view=null;subSwipe?.destroy();subSwipe=null;
    }
    renderAll();
  }
  setTb();
});
addEventListener('keydown',e=>{if(e.key==='Escape')closePage()});

/* ---------- start-up ---------- */
new ResizeObserver(()=>document.documentElement.style.setProperty('--dock',el.dock.offsetHeight+'px')).observe(el.dock);
syncDock();renderAll();
setInterval(()=>{if(dayKey()!==today){renderAll();scheduleNote()}},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleNote()});   // coming back to the app puts the notification back
scheduleNote();   // a new day: the "due in" numbers change
if('serviceWorker' in navigator){
  const had=!!navigator.serviceWorker.controller;
  addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
  // a new version took over: offer a reload instead of waiting for the next launch
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('Update ready.',{label:'Reload',fn:()=>location.reload()})});
}
