// Unit tests for dates, sorting, the backup format and the saved-state validation. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {daysLeft,dueLabel,addDays,dayKey,sortTasks,pack,unpack,dueSentence,validDay,notificationText,dueShort,nextRepeat} from '../lib.js';
import {sanitize,defaults} from '../store.js';

const T='2026-12-12';
test('daysLeft and dueLabel',()=>{
  assert.equal(daysLeft('2026-12-15',T),3);assert.equal(daysLeft(T,T),0);assert.equal(daysLeft('2026-12-10',T),-2);assert.equal(daysLeft('',T),null);
  assert.equal(dueLabel(3),'3d');assert.equal(dueLabel(0),'today');assert.equal(dueLabel(-2),'−2d');assert.equal(dueLabel(null),'');assert.equal(dueLabel(250),'99+d');
});
test('day arithmetic is not affected by month ends or leap years',()=>{
  assert.equal(addDays('2026-12-31',1),'2027-01-01');assert.equal(addDays('2028-02-28',1),'2028-02-29');assert.equal(addDays('2026-03-01',-1),'2026-02-28');
  assert.equal(daysLeft('2027-01-01','2026-12-31'),1);assert.equal(dayKey(new Date(2026,0,5)),'2026-01-05');
});
test('dueSentence',()=>{
  assert.match(dueSentence('2026-12-19',T),/due in 7 days/);assert.match(dueSentence(T,T),/due today/);assert.match(dueSentence('2026-12-11',T),/1 day overdue/);
});
const col=[{id:'r',hex:'#ff0000'},{id:'b',hex:'#0000ff'}];
const mk=(title,due='',color='')=>({id:title,title,due,color,note:'',subs:[],created:0});
test('sort by due date: overdue first, then soonest, no date last, stable',()=>{
  const l=[mk('none'),mk('later','2026-12-20'),mk('today',T),mk('late','2026-12-01'),mk('soon','2026-12-13'),mk('none2')];
  assert.deepEqual(sortTasks(l,'due',col,T).map(t=>t.title),['late','today','soon','later','none','none2']);
});
test('sort by color follows the color order, then due date',()=>{
  const l=[mk('a','2026-12-20','b'),mk('b','2026-12-13','r'),mk('c','','r'),mk('d','2026-12-14','b'),mk('e','2026-12-13')];
  assert.deepEqual(sortTasks(l,'color',col,T).map(t=>t.title),['b','c','d','a','e']);
  assert.deepEqual(sortTasks(l,'color',[col[1],col[0]],T).map(t=>t.title),['d','a','b','c','e']);
});
test('manual order is kept as stored',()=>{
  const l=[mk('x','2026-12-30'),mk('y','2026-12-01')];assert.deepEqual(sortTasks(l,'manual',col,T).map(t=>t.title),['x','y']);
});
test('backup roundtrip keeps every field and subtask',()=>{
  const S=sanitize({order:'color',colors:[{id:'r',hex:'#FF2E36'},{id:'x',hex:'#4a6bff'}],
    tasks:[{id:'1',title:'Call dentist',note:'Ask about the invoice',color:'x',due:'2026-12-19',created:1765500000000,subs:[{id:'s',title:'Find card',done:true},{id:'t',title:'Write questions',done:false}]},{id:'2',title:'Plain'}],
    done:[{id:'3',title:'Done one',note:'n',color:'r',due:'2026-12-01',created:1765400000000,doneAt:1765600000000,subs:[{id:'u',title:'sub',done:true}]}]});
  const back=sanitize(unpack(JSON.parse(JSON.stringify(pack(S)))));
  assert.equal(back.order,'color');assert.deepEqual(back.colors.map(c=>c.hex),['#ff2e36','#4a6bff']);
  assert.equal(back.tasks[0].title,'Call dentist');assert.equal(back.tasks[0].note,'Ask about the invoice');assert.equal(back.tasks[0].due,'2026-12-19');
  assert.equal(back.tasks[0].color,back.colors[1].id);assert.deepEqual(back.tasks[0].subs.map(s=>[s.title,s.done]),[['Find card',true],['Write questions',false]]);
  assert.equal(back.tasks[1].title,'Plain');assert.equal(back.tasks[1].due,'');assert.equal(back.tasks[1].color,'');
  assert.equal(back.done[0].doneAt,Math.round(1765600000000/6e4)*6e4);assert.equal(back.done[0].subs[0].done,true);assert.equal(back.done[0].color,back.colors[0].id);
});
test('a plain task takes almost no space in a backup',()=>{
  const S=defaults();S.tasks=[{id:'1',title:'Buy milk',note:'',color:'',due:'',created:0,subs:[]}];
  assert.equal(JSON.stringify(pack(S).t[0]),'["Buy milk"]');
});
test('backups are small, especially compressed',()=>{
  const S=defaults();
  for(let i=0;i<200;i++)S.tasks.push({id:'t'+i,title:'Task number '+i+' for school',note:'Some notes about this task, nothing special.',color:'red',due:'2026-12-'+String(10+i%20),created:1765500000000+i*60000,subs:[{id:'a',title:'First step',done:i%2===0},{id:'b',title:'Second step',done:false}]});
  const json=JSON.stringify(pack(sanitize(S))),gz=zlib.gzipSync(json).length,full=JSON.stringify(S).length;
  assert.ok(json.length<full*0.6,`${json.length} vs ${full}`);assert.ok(gz<json.length*0.35,`gzip ${gz} of ${json.length}`);
});
test('unpack rejects something that is not a backup',()=>{
  assert.throws(()=>unpack({hello:1}));assert.throws(()=>unpack(null));assert.throws(()=>unpack({v:2,c:[],t:[]}));
});
test('sanitize survives garbage and unknown colors',()=>{
  for(const bad of [null,'x',5,[],{tasks:'no'}]){const s=sanitize(bad);assert.ok(Array.isArray(s.tasks)&&s.colors.length===4&&s.order==='due')}
  const s=sanitize({colors:[{id:'a',hex:'nope'},{id:'b',hex:'#123ABC'}],order:'weird',tasks:[{title:'t'.repeat(500),color:'gone',due:'31-12-2026',subs:[null,{title:'ok'}]},null]});
  assert.equal(s.colors.length,1);assert.equal(s.colors[0].hex,'#123abc');assert.equal(s.order,'due');
  assert.equal(s.tasks.length,1);assert.equal(s.tasks[0].title.length,120);assert.equal(s.tasks[0].color,'');assert.equal(s.tasks[0].due,'');assert.equal(s.tasks[0].subs.length,1);
  assert.equal(validDay('2026-02-30'),false);assert.equal(validDay('2028-02-29'),true);
});

test('pinned notification text lists the top tasks with written-out dates',()=>{
  const l=[mk('Late one','2026-12-10'),mk('Today',T),mk('Later','2026-12-20'),mk('No date'),mk('Fifth','2026-12-30')];
  const {title,body}=notificationText(l,3,T);
  assert.equal(title,'Todo · 5 open');
  assert.deepEqual(body.split('\n'),['• Late one (Dec 10, late)','• Today (Dec 12)','• Later (Dec 20)']);
  assert.equal(notificationText(l,5,T).body.split('\n')[3],'• No date');
  assert.equal(dueShort('2026-12-05'),'Dec 5');
});
test('notification setting is validated',()=>{
  assert.deepEqual(sanitize({notify:{on:true,n:5}}).notify,{on:true,n:5});
  assert.deepEqual(sanitize({notify:{on:1,n:9}}).notify,{on:true,n:3});
  assert.deepEqual(sanitize(null).notify,{on:false,n:3});
});

test('a repeating task comes back N days after COMPLETION, not after its old due date',()=>{
  const t={id:'1',title:'Water plants',note:'n',color:'r',due:'2026-12-05',repeat:7,subs:[{id:'a',title:'Balcony',done:true},{id:'b',title:'Kitchen',done:false}]};
  const nx=nextRepeat(t,'2026-12-12','new1',123);   // finished a week late
  assert.equal(nx.due,'2026-12-19');assert.equal(nx.id,'new1');assert.equal(nx.repeat,7);assert.equal(nx.created,123);
  assert.equal(nx.title,'Water plants');assert.equal(nx.note,'n');assert.equal(nx.color,'r');
  assert.deepEqual(nx.subs.map(s=>[s.title,s.done]),[['Balcony',false],['Kitchen',false]]);
  assert.notEqual(nx.subs[0].id,'a');
  assert.equal(t.subs[0].done,true);                 // the original keeps its state
  assert.equal(nextRepeat({...t,repeat:0},'2026-12-12','x',1),null);
  assert.equal(nextRepeat({...t,repeat:undefined},'2026-12-12','x',1),null);
  assert.equal(nextRepeat({...t,repeat:1},'2026-12-31','x',1).due,'2027-01-01');
});
test('repeat survives the backup and the saved-state validation',()=>{
  const S=sanitize({tasks:[{id:'1',title:'A',repeat:14},{id:'2',title:'B'}],done:[{id:'3',title:'C',repeat:3,nextId:'1',doneAt:1765600000000}]});
  assert.equal(S.tasks[0].repeat,14);assert.equal(S.tasks[1].repeat,0);assert.equal(S.done[0].nextId,'1');
  const back=sanitize(unpack(JSON.parse(JSON.stringify(pack(S)))));
  assert.equal(back.tasks[0].repeat,14);assert.equal(back.tasks[1].repeat,0);assert.equal(back.done[0].repeat,3);
  assert.equal(JSON.stringify(pack(S).t[1]),'["B"]');            // no repeat: nothing extra in the file
  assert.equal(sanitize({tasks:[{title:'x',repeat:9999}]}).tasks[0].repeat,365);
  assert.equal(sanitize({tasks:[{title:'x',repeat:-4}]}).tasks[0].repeat,0);
});
