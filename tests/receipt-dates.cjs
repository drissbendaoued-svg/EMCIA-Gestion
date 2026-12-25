const assert=require('node:assert/strict');
const src=require('fs').readFileSync(__dirname+'/../emcia.html','utf8');
const fn=n=>{
 const i=src.indexOf("function "+n+"(");
 assert.ok(i>=0);
 return src.slice(i,src.indexOf("\nfunction ",i+1));
};
const db={e:[
 {id:1,sid:1,gid:1,start:'2026-10-10'},
 {id:2,sid:1,gid:2,start:'2026-10-31'},
 {id:3,sid:1,gid:3,start:'2026-10-15',billingMode:'session'},
 {id:4,sid:1,gid:1,start:'2027-04-05'}
]},by=(a,id)=>a.find(x=>x.id===id);
const dates=eval(['emciaEnrollmentMonth','emciaBillingEnrollment','emciaValidDate','emciaMonthEnd','emciaMonthlyDate','emciaReceiptDates'].map(fn).join('\n')+'\nemciaReceiptDates');
const check=(gid,...months)=>dates({sid:1,gid,date:'2026-11-25'},'monthly',months.map(month=>({month})));
assert.deepEqual(check(1,'2026-12'),{registration:'2026-10-10',due:'2026-12-10'});
assert.equal(check(1,'2026-12','2026-11').due,'2026-11-10 / 2026-12-10');
assert.equal(check(2,'2027-02','2028-02').due,'2027-02-28 / 2028-02-29');
assert.equal(check(1,'2027-05').due,'2027-05-05');
assert.equal(check(9,'2026-12').due,'—');
assert.deepEqual(dates({eid:3,date:'2026-12-01'},'session',[]),{registration:'2026-10-15',due:'—'});
