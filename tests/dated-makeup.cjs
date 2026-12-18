const assert=require('node:assert/strict'),src=require('fs').readFileSync(__dirname+'/../emcia.html','utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const db={sch:[],g:[],e:[],rooms:[]},inputs={},$=key=>inputs[key]??={reportValidity(){},classList:{toggle(){}}};
const uid=()=>String(db.sch.length),by=()=>null,save=()=>{},schedule=()=>{},alert=()=>{};
for(const [key,value] of Object.entries({scStartDate:'2026-12-21',scG:'g',scR:'r',scType:'makeup',scS:'10:00',scE:'11:00',scD:'الاثنين'}))$('#'+key).value=value;
eval(take('function emciaOccurs(','function emciaScheduledCount(')+take('function dayAr(','\n')+take('function emciaValidDate(','\n}')+'}\n'+take('function overlap(','\n')+take('function scheduleConflict(','function sessionTypeLabel(')+take('function onSessionTypeChange(','function editableScheduleOptions(')+take('function addSchedule(','function editSchedule(')+
take('function emciaTimedAttendancePanel(',' const flexible=')+'return sessions.length;}'+`
onSessionTypeChange();assert.equal($('#scDateBox').hidden,false);
addSchedule();assert.equal(db.sch.length,0);
$('#scDate').value='2026-12-17';addSchedule();addSchedule();
assert.equal(db.sch.length,1);assert.equal(db.sch[0].day,'الخميس');
assert.equal(emciaTimedAttendancePanel('2026-12-17','g'),1);
assert.equal(emciaTimedAttendancePanel('2026-12-24','g'),0);
$('#scDate').value='2026-12-24';addSchedule();assert.equal(db.sch.length,2);
$('#scType').value='official';onSessionTypeChange();addSchedule();
assert.equal($('#scDateBox').hidden,true);assert.equal(emciaTimedAttendancePanel('2026-12-14','g'),0);assert.equal(emciaTimedAttendancePanel('2026-12-21','g'),1);
assert.equal(emciaTimedAttendancePanel('2026-12-28','g'),1);`);
console.log('PASS dated makeup');
