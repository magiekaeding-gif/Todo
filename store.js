/**
 * store.js: the saved state of the app, with validation.
 * Everything lives in localStorage under one key. Whatever is loaded (or imported from a backup) is cleaned first,
 * so damaged data can never break the app.
 */
import {uid,validDay} from './lib.js';

export const KEY='todo-v1';
// Colors offered when adding more (the user can pick any color with the color picker afterwards)
export const PRESETS=['#ff8a3d','#b07cff','#5ad4ff','#ff7ab8','#c8ff4d','#ffffff'];
export const defaults=()=>({
  order:'due',   // 'due' | 'color' | 'manual'
  colors:[{id:'red',hex:'#ff2e36'},{id:'blue',hex:'#4a6bff'},{id:'green',hex:'#7fe08a'},{id:'yellow',hex:'#ffd23f'}],
  tasks:[],      // open tasks, newest first
  done:[],       // completed tasks with everything they had, newest first
  notify:{on:false,n:3}   // pinned notification with the top n tasks (a setting of this device, not part of the backup)
});

const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const int=(v,min,max)=>{const n=Math.round(+v);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):0};

export function cleanTask(t,colorIds,isDone){
  if(!t||typeof t!=='object')return null;
  const o={
    id:str(t.id,30)||uid(),
    title:str(t.title,120)||'Untitled',
    note:str(t.note,2000),
    color:colorIds.has(t.color)?t.color:'',
    due:validDay(t.due)?t.due:'',
    created:int(t.created,0,8.64e15),
    repeat:int(t.repeat,0,365),
    subs:(Array.isArray(t.subs)?t.subs:[]).slice(0,100).map(s=>s&&typeof s==='object'?{id:str(s.id,30)||uid(),title:str(s.title,120),done:!!s.done}:null).filter(Boolean)
  };
  if(isDone){o.doneAt=int(t.doneAt,0,8.64e15);if(t.nextId)o.nextId=str(t.nextId,30)}   // nextId: the copy a repeating task created when it was completed
  return o;
}
export function sanitize(raw){
  const D=defaults();
  if(!raw||typeof raw!=='object')return D;
  if(Array.isArray(raw.colors)){
    const seen=new Set();
    D.colors=raw.colors.slice(0,24).map(c=>{
      if(!c||typeof c.hex!=='string'||!/^#[0-9a-f]{6}$/i.test(c.hex))return null;
      let id=str(c.id,20)||uid();if(seen.has(id))id=uid();seen.add(id);
      return {id,hex:c.hex.toLowerCase()};
    }).filter(Boolean);
  }
  const ids=new Set(D.colors.map(c=>c.id));
  D.order=['due','color','manual'].includes(raw.order)?raw.order:'due';
  const list=(a,d)=>(Array.isArray(a)?a:[]).slice(0,3000).map(t=>cleanTask(t,ids,d)).filter(Boolean);
  D.tasks=list(raw.tasks,false);D.done=list(raw.done,true);
  D.notify={on:!!(raw.notify&&raw.notify.on),n:[3,4,5].includes(+(raw.notify&&raw.notify.n))?+raw.notify.n:3};
  return D;
}
export function load(storage){try{return sanitize(JSON.parse(storage.getItem(KEY)))}catch{return defaults()}}
export function save(storage,S){try{storage.setItem(KEY,JSON.stringify(S))}catch{}}
