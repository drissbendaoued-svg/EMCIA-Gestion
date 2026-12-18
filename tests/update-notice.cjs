const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../emcia.html','utf8');
const code=src.match(/\(function emciaUpdateNotice\(\)[\s\S]*?\}\)\(\);/)[0];
const {window}=new JSDOM('<meta name="emcia-release" content="2026.12.18.1"><button id="emcia-release"></button>'+src.match(/<div id="releaseNotice".*<\/div>/)[0]);
const document=window.document,store=new Map([['emcia-last-release','2026.12.17.1']]),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
let version="2026.12.18.1",target="",safe=false,auto;
window.emciaUpdateSafe=()=>safe;
vm.runInNewContext(code,{document,window,sessionStorage:storage,localStorage:storage,URL,AbortController,confirm:()=>true,location:{href:'https://example.org/emcia.html?v=old',replace:x=>target=x},setTimeout(){},setInterval(f){auto=f},clearTimeout(){},fetch:async()=>({ok:true,text:async()=>'<meta name="emcia-release" content="'+version+'">'})});
const panel=document.querySelector('#releaseNotice'),check=document.querySelector('#emcia-release').onclick,apply=panel.querySelector('button');
(async()=>{
 assert.match(panel.textContent,/تم تحديث/);
 await check();assert.match(panel.textContent,/التطبيق محدّث/);
 version='2026.12.18.10';await check();assert.equal(apply.hidden,false);
 apply.click();assert.equal(target,'');assert.match(panel.textContent,/المزامنة/);
 safe=true;apply.click();assert.equal(target,'https://example.org/emcia.html?v=2026.12.18.10');
 version='bad';await check();assert.match(panel.textContent,/تعذر/);
 console.log('PASS release checks, saved version, sync guard, update and errors');
})();
