/**
 * lib.js: pure helpers (no DOM, no storage), so they can be unit-tested with Node.
 * Dates, the "due in x days" label, sorting, and the compact backup format.
 */
export const pad=n=>String(n).padStart(2,'0');
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- dates ---------- */
// Dates are stored as local calendar days, "YYYY-MM-DD". Day arithmetic goes through UTC so daylight saving never shifts it.
export const dayKey=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const ms=k=>{const [y,m,d]=k.split('-').map(Number);return Date.UTC(y,m-1,d)};
const keyOf=t=>`${t.getUTCFullYear()}-${pad(t.getUTCMonth()+1)}-${pad(t.getUTCDate())}`;
export const validDay=k=>{if(typeof k!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(k))return false;const t=new Date(ms(k));return !Number.isNaN(+t)&&keyOf(t)===k}; // rejects 2026-02-30
export const daysBetween=(a,b)=>Math.round((ms(b)-ms(a))/864e5);
// Days from today until `due` (negative = overdue), or null when there is no due date.
export const daysLeft=(due,today=dayKey())=>validDay(due)?daysBetween(today,due):null;
export const addDays=(key,n)=>keyOf(new Date(ms(key)+n*864e5));
// The label on the right of a task: "3d", "today", "−2d" (overdue). Nothing for no due date.
export function dueLabel(n){
  if(n==null)return '';
  if(n===0)return 'today';
  const a=Math.abs(n),s=a>99?'99+':String(a);
  return (n<0?'−':'')+s+'d';
}
export const longDate=k=>new Date(ms(k)).toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
export const shortDate=t=>new Date(t).toLocaleDateString('en',{day:'numeric',month:'short'});
// Dec 20-style text for places where "3d" would go stale (the notification is not redrawn at midnight)
export const dueShort=key=>new Date(ms(key)).toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'});
export function dueSentence(key,today=dayKey()){
  const n=daysLeft(key,today),s=Math.abs(n),pl=s===1?'':'s';
  return `${longDate(key)} · ${n===0?'due today':n>0?`due in ${s} day${pl}`:`${s} day${pl} overdue`}`;
}

/* ---------- order ---------- */
// "due":    overdue first (most overdue at the top), then today, then the soonest; tasks without a date last.
// "color":  by the order of the colors in the settings, tasks without a color last; inside a color by due date.
// "manual": exactly as the list is stored (newest on top unless the user dragged it elsewhere).
// The sort is stable, so equal tasks keep their stored order.
export function sortTasks(tasks,order,colors,today=dayKey()){
  if(order==='manual')return tasks.slice();
  const idx=new Map(colors.map((c,i)=>[c.id,i]));
  const due=t=>{const n=daysLeft(t.due,today);return n==null?Infinity:n};
  const col=t=>idx.has(t.color)?idx.get(t.color):Infinity;
  const cmp=(x,y)=>x===y?0:x<y?-1:1;
  return tasks.map((t,i)=>[t,i]).sort((a,b)=>
    (order==='color'?cmp(col(a[0]),col(b[0])):0)||cmp(due(a[0]),due(b[0]))||a[1]-b[1]).map(x=>x[0]);
}

/* ---------- backup format ---------- */
// A backup is a small JSON structure (then gzip-compressed by the app). Short keys, hex colors without "#",
// days as numbers, minutes instead of milliseconds, and trailing empty fields of a task are left out.
//   { v:1, o:0|1|2 (due|color|manual), c:["ff2e36",...], t:[task,...], d:[task,...] }
//   task = [title, note, colorIndex(-1 none), dueDay(0 none), createdMin, doneMin, [[subTitle] or [subTitle,1],...], repeatDays]
const ORDERS=['due','color','manual'];
export function pack(S){
  const ci=new Map(S.colors.map((c,i)=>[c.id,i]));
  const day=k=>validDay(k)?Math.round(ms(k)/864e5):0;
  const one=t=>{
    const a=[t.title,t.note||'',ci.has(t.color)?ci.get(t.color):-1,day(t.due),Math.round((t.created||0)/6e4),Math.round((t.doneAt||0)/6e4),(t.subs||[]).map(s=>s.done?[s.title,1]:[s.title]),t.repeat||0];
    const dflt=['','',-1,0,0,0,[],0];
    while(a.length>1&&JSON.stringify(a[a.length-1])===JSON.stringify(dflt[a.length-1]))a.pop();
    return a;
  };
  return {v:1,o:Math.max(0,ORDERS.indexOf(S.order)),c:S.colors.map(c=>c.hex.replace('#','').toLowerCase()),t:S.tasks.map(one),d:S.done.map(one)};
}
// Inverse of pack(). Returns a plain object; store.sanitize() cleans it afterwards.
export function unpack(p){
  if(!p||p.v!==1||!Array.isArray(p.c)||!Array.isArray(p.t))throw new Error('not a Todo backup');
  const colors=p.c.map((h,i)=>({id:'k'+i,hex:'#'+h}));
  const one=(a,isDone)=>({id:uid(),title:a[0],note:a[1]||'',color:a[2]>=0&&colors[a[2]]?colors[a[2]].id:'',due:a[3]?keyOf(new Date(a[3]*864e5)):'',
    created:(a[4]||0)*6e4,repeat:a[7]||0,...(isDone?{doneAt:(a[5]||0)*6e4}:{}),subs:(a[6]||[]).map(s=>({id:uid(),title:s[0],done:!!s[1]}))});
  return {colors,order:ORDERS[p.o]||'due',tasks:p.t.map(a=>one(a,false)),done:(p.d||[]).map(a=>one(a,true))};
}

/* ---------- pinned notification ---------- */
// Title and body of the notification that lists the top tasks (already in list order). Dates are written out
// ("Dec 20") instead of "3d", because the notification is only redrawn when the app is used.
export function notificationText(tasks,n,today=dayKey()){
  const body=tasks.slice(0,n).map(t=>{
    const d=daysLeft(t.due,today);
    return `• ${t.title}${t.due?` (${dueShort(t.due)}${d<0?', late':''})`:''}`;
  }).join('\n');
  return {title:`Todo · ${tasks.length} open`,body};
}

/* ---------- repeating tasks ---------- */
// A task with repeat = N comes back N days after the day it was COMPLETED (not after its old due date), so finishing a
// weekly task a day late still gives a full week. The new copy has fresh, unticked subtasks. Returns null when the
// task does not repeat.
export function nextRepeat(t,today,id,now){
  if(!(t.repeat>0))return null;
  return {id,title:t.title,note:t.note||'',color:t.color||'',due:addDays(today,t.repeat),created:now,repeat:t.repeat,
    subs:(t.subs||[]).map(s=>({id:uid(),title:s.title,done:false}))};
}
