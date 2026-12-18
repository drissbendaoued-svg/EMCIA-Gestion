const assert=require("node:assert/strict"),src=require("fs").readFileSync(__dirname+"/../emcia.html","utf8");
const fn=n=>{const i=src.indexOf("function "+n+"(");assert.ok(i>=0);return src.slice(i,src.indexOf("\nfunction ",i+1))};
const db={g:["A","B","C","D"].map((id,i)=>({id,n:id,active:true,tid:i===3?"other":"same",level:i,subject:id})),rooms:[{id:"r",cap:2,n:"Room"}],sch:[],e:["A","B","C"].map(gid=>({gid,sid:gid}))};
const fields={},$=k=>fields[k]??={},by=(a,id)=>a.find(x=>x.id===id),today=()=>"2026-12-18",emciaEnrollmentDate=()=>true,save=()=>{},schedule=()=>{},window={EMCIA_I18N:{accountDisplayName:"Secretary"}},LANG="ar",tr=x=>x;
let seq=0,selected=[],problems=[],allow=true,summary="";
const uid=()=>String(++seq),alert=m=>problems.push(m),confirm=m=>{summary=m;return allow};
$("#scShared").querySelectorAll=()=>selected.map(value=>({value}));
function add(day,gid,extras=[],start="10:00",room="r"){
 selected=extras;
 for(const [key,value] of Object.entries({scStartDate:"2026-12-01",scG:gid,scD:day,scS:start,scE:"11:30",scR:room,scType:"official"}))$("#"+key).value=value;
 api.addSchedule();
}
const api=eval(["emciaValidDate","sharedText","sameClassSlot","sharedPeers","addSharedClass","addSchedule","scheduleConflict","overlap","ecAudit"].map(fn).join("\n")+"\n;({addSchedule,sharedPeers})");
add("Mon","A",["B"]);add("Wed","A");add("Wed","B");add("Fri","B");
assert.equal(db.sch.length,5);
assert.equal(db.sch.filter(s=>s.gid==="A").length,2);
assert.equal(db.sch.filter(s=>s.gid==="B").length,3);
assert.equal(api.sharedPeers(db.sch[0]).length,2);
assert.equal(api.sharedPeers(db.sch[2]).length,2);
assert.equal(api.sharedPeers(db.sch[4]).length,1);
assert.equal(new Set(db.sch.map(s=>s.id)).size,5);
assert.equal(problems.length,0);
add("Mon","D");add("Mon","C",[],"10:30");add("Mon","C",[],"10:00","other");add("Mon","B");add("Tue","A",["D"]);
assert.equal(problems.length,5);assert.equal(db.sch.length,5);
allow=false;add("Mon","C");assert.equal(db.sch.length,5);assert.match(summary,/3 \/ 2/);
allow=true;add("Mon","C");assert.equal(api.sharedPeers(db.sch[0]).length,3);
console.log("PASS shared slots, separate class, existing slot, capacity, cancellation, duplicates and conflicts");
