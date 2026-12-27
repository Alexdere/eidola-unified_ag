// Real WASM runtimes from local mirrors of pinned CDN assets. No fake execution.
import {boot} from './audit-lib.mjs';
import http from 'node:http';
import fs from 'node:fs';
const root=process.env.RUNTIME_CACHE || '/workspace/runtime-cache';
if(!fs.existsSync(root+'/py/pyodide.asm.wasm')||!fs.existsSync(root+'/ruby/ruby+stdlib.wasm'))throw Error('Cache pinned runtimes first: python3 tools/cache-polyglot-runtimes.py <dir>, then set RUNTIME_CACHE=<dir>');
const srv=http.createServer((q,s)=>{const f=root+decodeURIComponent(q.url.split('?')[0]);s.setHeader('access-control-allow-origin','*');s.setHeader('content-type',f.endsWith('.wasm')?'application/wasm':f.endsWith('.js')?'application/javascript':'application/octet-stream');if(fs.existsSync(f))fs.createReadStream(f).pipe(s);else{s.statusCode=404;s.end('missing')}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}`;
const h=await boot('dist/eidola-base-v0.5-dev.html');const {page,cmd,E}=h;
page.on('console',m=>{if(process.env.DEBUG)console.log('browser',m.type(),m.text())});
await h.fresh();if(await E(()=>window.eidola.running))await cmd('run');
await E(b=>{const r=window.eidolaRuntimes;r.assets={python:b+'/py/',rubyGlue:b+'/ruby/browser.umd.js',rubyWasm:b+'/ruby/ruby+stdlib.wasm'}},base);
await cmd('kit');
const author=async(lang,src,name,inputShape,outputShape)=>{
 await page.click('#kitbar [data-prime="script"]');await page.waitForTimeout(150);
 await page.selectOption('#a-lang',lang);await page.waitForTimeout(150);
 await page.selectOption('[data-pi="0"][data-f="shape"]',inputShape);
 await page.selectOption('[data-pi="1"][data-f="shape"]',outputShape);
 await page.fill('#a-src',src);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/author-${lang}.png`});
 const o=await E(()=>window.eidola.focus);
 await page.click('#author [data-run="1"]');await page.waitForTimeout(200);
 const err=await page.locator('#a-err').count()?await page.locator('#a-err').textContent():null;if(err)throw Error('author '+err);
 await cmd(`name ${o} ${name}`);return o;
};
const py=await author('python','def main(i):\n    n = int(i.get("a", 5))\n    return {"out": [x * x for x in range(1, n + 1)]}','squares','num','list');
await cmd('lit squares.a 5');
const rb=await author('ruby','{"out" => "Doubled squares: " + (i["a"] || []).map { |x| x * 2 }.join(", ")}','double','list','str');
await cmd('squares > double.a');await cmd('show');await cmd('double > show1.x');
let n=0,fails=0;const ok=(c,s)=>{n++;if(!c)fails++;console.log(c?'ok':'XX',s)};
const monitor=setInterval(async()=>{try{console.log('waiting',await E(()=>window.eidolaRuntimes.status()),await page.locator('#echo').textContent())}catch{}},4000);
try{
 await page.waitForFunction(()=>window.eidola.outValue('show1')==='Doubled squares: 2, 8, 18, 32, 50',{},{timeout:30000});
 ok(true,'real Python → real Ruby → display');
}catch(e){console.log('STATUS',await E(()=>window.eidolaRuntimes.status()),await page.locator('#echo').textContent());ok(false,e.message)}
clearInterval(monitor);
if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/polyglot-demo.png`});
console.log('OUT',await E(()=>window.eidola.outValue('show1')),'RUNTIMES',await E(()=>window.eidolaRuntimes.status()));
// A changed input must recompute both workers in the same logical tick, never a stale partial output.
await cmd('lit squares.a 3');
try{await page.waitForFunction(()=>window.eidola.outValue('show1')==='Doubled squares: 2, 8, 18',{},{timeout:15000});ok(true,'changed input recomputes pipeline');}catch{ok(false,'changed input recomputes pipeline')}
// Memo is not identity: same unit inputs remain repeatable after transport reset.
await E(()=>window.eidolaRuntimes.clear());await cmd('lit squares.a 4');
try{await page.waitForFunction(()=>window.eidola.outValue('show1')==='Doubled squares: 2, 8, 18, 32',{},{timeout:30000});ok(true,'reset runtimes then recompute');}catch{ok(false,'reset runtimes then recompute')}
// Launch the same assembly using the HOME button in the bare open field (no kit).
await h.fresh();await page.click('#emptyhint [data-base="polyglot"]');
await page.waitForFunction(()=>window.eidola.outValue('show1')==='Doubled squares: 2, 8, 18, 32, 50',{},{timeout:30000});
ok(true,'home demo builds an editable polyglot assembly in the bare field');
await page.waitForTimeout(500);
if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/polyglot-open-field.png`});
// A delay downstream must append only on committed logical ticks, never on scratch attempts.
await cmd('num 5');await cmd('number1 > python1.a');await cmd('stats');await cmd('python1 > stats1.xs');await cmd('total');await cmd('stats1.sum > total1.x');
const mark=await E(()=>{const e=window.eidola,m=e.graph.panes.total1.mem;const x={clock:e.clockT,rows:e.store.persist.readMem(m).length};e.srcValues.number1=6;e.safeTick();return {...x,clockNow:e.clockT,rowsNow:e.store.persist.readMem(m).length}});
ok(mark.clock===mark.clockNow&&mark.rows===mark.rowsNow,'uncached worker call commits neither clock nor delay memory while waiting');
await page.waitForFunction(()=>window.eidola.outValue('show1')==='Doubled squares: 2, 8, 18, 32, 50, 72',{},{timeout:30000});
const committed=await E(()=>{const e=window.eidola;return {clock:e.clockT,rows:e.store.persist.readMem(e.graph.panes.total1.mem).length}});
ok(committed.clock>mark.clock&&committed.clock-mark.clock===committed.rows-mark.rows,'delay memory appends exactly once per committed logical tick');
// Call host directly for policy tests; these are real interpreters, not fake workers.
const evaluate=async(lang,src)=>E(async({lang,src})=>{
 const e=window.eidola,orig=Object.values(e.graph.panes).map(p=>e.store.unit(p.unit)).find(u=>u.body?.lang.startsWith(lang+'/'));
 const u=JSON.parse(JSON.stringify(orig));u.body.src=src;
 for(let k=0;k<4;k++)try{return {out:window.eidolaRuntimes.cook(u,{},null)}}catch(err){if(err.ready)await err.ready;else return {error:err.message}}
 return {error:'never settled'};
},{lang,src});
const badPython=await evaluate('python','import time\ndef main(i):\n    return {"out": time.time()}');
ok(/forbidden syntax Import/.test(badPython.error),'Python clock/import access refused');
const badRuby=await evaluate('ruby','{"out" => Time.now.to_s}');
ok(/forbidden token Time/.test(badRuby.error),'Ruby clock/constants refused');
const implicitRuby=await evaluate('ruby','{"out" => rand}');
ok(/forbidden method rand/.test(implicitRuby.error),'Ruby implicit randomness refused');
const badPort=await evaluate('python','def main(i):\n    return {"secret": 1}');
ok(/undeclared output/.test(badPort.error),'undeclared outputs refused');
const nonfinite=await evaluate('python','def main(i):\n    return {"out": float("nan")}');
ok(/range|JSON|compliant|nan/i.test(nonfinite.error),'nonfinite JSON refused');
const bigInt=await evaluate('python','def main(i):\n    return {"out": 9007199254740993}');
ok(/safe integers/.test(bigInt.error),'integers outside JSON/core safe range refused');
// Keep a record for the write-up / reproducibility; output of the main pipeline was real.
console.log('policy results',JSON.stringify({badPython,badRuby,implicitRuby,badPort,nonfinite,bigInt}));
console.log(`${n-fails}/${n} real runtime checks`);
await h.close();srv.close();process.exitCode=fails?1:0;
