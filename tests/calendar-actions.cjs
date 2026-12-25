const assert=require('node:assert/strict'),src=require('fs').readFileSync(__dirname+'/../emcia.html','utf8');
const fn=n=>{const i=src.indexOf('function '+n+'(');assert.ok(i>=0,n);return src.slice(i,src.indexOf('\nfunction ',i+1))};
const db={sch:[{id:'weekly',day:'الجمعة',gid:'g',start:'17:00',end:'18:00',rid:'r',active:true}],att:[],at2:[],tatt:[],g:[{id:'g',n:'French',tid:'t'}],t:[{id:'t',n:'أنوار'}],rooms:[{id:'r',n:'2'}],e:[{sid:'kid',gid:'g'}]},by=(a,id)=>a.find(x=>x.id===id),today=()=>'2026-12-18',emciaLocalDay=today,emciaEnrollmentDate=()=>true,save=()=>{},emciaScheduleLearners=()=>db.e,emciaRole=()=>'secretary',window={EMCIA_I18N:{accountDisplayName:'Test'}};
let id=0;const uid=()=>String(++id),shift=(s,n)=>new Date(Date.parse(s)+86400000*n).toISOString().slice(0,10);
const base=['ecLocked','ecMinutes','ecExtensionPanel','ecExtend','emciaOccurs','emciaValidDate','overlap','scheduleConflict','teacherSessionRecord','dayAr','ecPartner','ecRecorded','ecAudit','ecPlan','ecApply','ecMarkTeacher','emciaScheduledCount','emciaSaveTimedAttendance'].map(fn).join('\n');
eval(base+`
const s=db.sch[0],plan=(d,to,end=d,makeup=false)=>ecPlan(s,d,to,'18:30','19:30','r',end,makeup,shift);
assert.throws(()=>plan('2026-12-11','2026-12-19'));
const count=d=>emciaScheduledCount('g',d,d);
ecApply(s,plan('2026-12-25','2026-12-26','2027-01-01'),false);
assert.deepEqual(['2026-12-18','2026-12-25','2026-12-26','2027-01-01','2027-01-02','2027-01-08'].map(count),[1,0,1,0,1,1]);
assert.equal(s.calendarLog[0].by,'Test');
assert.throws(()=>plan('2027-01-08','2026-12-26'));
ecApply(s,plan('2027-01-08','2026-12-18','2027-01-08',true),true);
const m=ecPartner(s,'2027-01-08');
assert.equal(db.tatt.length,0);
assert.throws(()=>plan('2027-01-08','2027-01-09','2027-01-08',true));
ecMarkTeacher(m,m.sessionDate,'present');
assert.equal(teacherSessionRecord(s.id,'2027-01-08').makeupDate,'2026-12-18');
assert.equal(teacherSessionRecord(m.id,m.sessionDate).status,'madeup');
ecMarkTeacher(s,'2026-12-11','absent');
ecApply(s,plan('2026-12-11','2027-01-03','2026-12-11',true),true);
assert.equal(ecPartner(s,'2026-12-11').sessionDate,'2027-01-03');
assert.equal(count('2027-01-03'),0);
console.log('PASS past protection, date range, conflicts, advance and late makeup, audit, counts');`);
if(process.env.TEST_DOM){
 const {JSDOM}=require('jsdom');
 const {window:w}=new JSDOM('<div id="ecRoot"></div>');
 w.HTMLDialogElement.prototype.showModal=function(){};
 w.HTMLDialogElement.prototype.close=function(){};
 const LANG='ar',esc=x=>x||'',tr=x=>x,innerWidth=1366,objName=o=>o.n,sessionAttendanceStatus=()=>({marked:0,n:1,label:'OK'}),emciaRecordsForSchedule=()=>[],name=()=>'Student',confirm=()=>true,alert=m=>{throw Error(m)};
 const root=w.document.querySelector('#ecRoot'),click=k=>root.querySelector(k).click();
 eval(base+'\n'+fn('ecActions')+'\n'+fn('emciaAgenda')+';emciaAgenda(root)');
 click('[data-event="0"]');click('[data-roll]');root.querySelector('[data-teacher-status]').value='present';click('[data-present]');click('[data-save]');
 assert.equal(db.at2[0].status,'present');
 assert.equal(db.at2.length,1);
 click('[data-step="1"]');
 const btn=root.querySelector('[data-event]'),cell=root.querySelector('[data-drop="2026-12-27"]');
 root.ondragstart({target:btn,dataTransfer:{setData(){}}});root.ondrop({target:cell,preventDefault(){}});
 assert.equal(root.querySelector('[name=target]').value,'2026-12-27');
 root.querySelector('form').onsubmit({preventDefault(){}});
 assert.equal(db.sch[1].sessionDate,'2026-12-27');
 console.log('PASS calendar attendance and drop confirmation');
}
{
 const s={id:'slot',gid:'g',start:'15:00',end:'16:30',day:'الجمعة',active:true};
 db.sch=[s];db.e=[{sid:'a'},{sid:'b'}];
 const dates=['2026-11-27','2026-12-04','2026-12-11','2026-12-18'];
 db.tatt=dates.map((date,i)=>({id:'r'+i,sid:s.id,date,status:i?'present':'absent'}));
 const sessionAttendanceStatus=()=>({marked:2,n:2,done:true}),emciaRecordsForSchedule=()=>db.e.map(e=>({...e,status:'present'}));
 eval(base+`
 const add=(day,n,ids=['a','b'],origin=dates[0])=>ecExtend(s,origin,s,day,n,ids);
 const balance=()=>ecMinutes(s,dates[0]);
 assert.throws(()=>add(dates[1],0));
 assert.throws(()=>add(dates[1],30,['z']));
 add(dates[1],30,['a']);assert.equal(balance().left(),60);
 assert.throws(()=>add(dates[1],30));
 assert.throws(()=>add(dates[2],61));
 add(dates[2],30);add(dates[3],30);
 assert.equal(balance().left(),0);assert.equal(balance().left('a'),0);assert.equal(balance().left('b'),30);
 assert.equal(s.end,'16:30');assert.equal(db.tatt[0].status,'absent');
 assert.throws(()=>add(dates[3],30,['a'],'2026-12-25'));
 s.extensions.pop();add(dates[3],30,['a'],'2026-12-25');
 assert.equal(ecMinutes(s,'2026-12-25').left(),60);
 console.log('PASS 90 minutes, learner balances, duplicate guard, advance and correction');
 `);
}
if(process.env.TEST_DOM){
 const {JSDOM}=require('jsdom'),doc=new JSDOM('<dialog></dialog>').window.document;
 const box=doc.querySelector('dialog'),s=db.sch[0],name=(a,id)=>id,esc=String,confirm=()=>true,alert=m=>{throw Error(m)};
 const sessionAttendanceStatus=()=>({done:true,n:2,marked:2}),emciaRecordsForSchedule=()=>db.e.map(e=>({...e,status:'present'}));
 s.extensions=[];
 eval(base+`
 const open=()=>ecExtensionPanel(box,s,'2026-12-18',ar=>ar,()=>{});
 open();assert.equal(box.querySelectorAll('input:checked').length,2);
 box.querySelector('[data-credit]').click();assert.equal(s.extensions[0].minutes,30);
 box.innerHTML='';open();box.querySelector('[data-undo-ext]').click();assert.equal(s.extensions.length,0);
 console.log('PASS extension form and undo');
 `);
}
