import fs from 'node:fs';
import {boot} from './audit-lib.mjs';
const shots=process.env.SHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
const h=await boot(process.env.PAGE || 'dist/eidola-base-v0.5-dev.html');
const {cmd,E,page}=h;
await h.fresh(); if(await E(()=>window.eidola.running)) await cmd('run');
await cmd('const'); await cmd('inspect const1'); await page.fill('#i-cfg','[1,2,3,4,5,6,7,8]'); await page.press('#i-cfg','Enter'); await page.keyboard.press('Escape'); await cmd('lens const1 rows'); await cmd('num 7'); await cmd('stats');
await cmd('const1 > stats1.xs');
const rects=()=>E(()=>Object.fromEntries([...document.querySelectorAll('.pane')].map(e=>[e.dataset.occ,{w:e.offsetWidth,h:e.offsetHeight}])));
const before=await rects(); console.log('start',before); if(shots)await page.screenshot({path:`${shots}/resize-${process.env.BEFORE?'before':'after'}.png`});
for(let n=0;n<8;n++){await cmd('inspect number1'); console.log(n,await rects());}
if(shots)await page.screenshot({path:`${shots}/resize-${process.env.BEFORE?'before':'after'}-clicks.png`});
const after=await rects();
if(process.env.AUDIT_OUT)fs.writeFileSync(process.env.AUDIT_OUT,JSON.stringify({before,after},null,2));
if (!process.env.BEFORE && JSON.stringify(before)!==JSON.stringify(after)) throw Error('pane sizes drifted');
if (!process.env.BEFORE) {
  const hash=await E(()=>window.eidola.levels[0].engine.graphHash());
  for(let n=0;n<12;n++) {
    await page.locator('[data-occ="number1"] .hd').click();
    await cmd(n%2?'library':'inspect stats1'); await page.keyboard.press('Escape');
    await E(()=>{window.eidola.render(); window.eidola.refresh()});
    if(JSON.stringify(before)!==JSON.stringify(await rects())) throw Error('unrelated clicks changed sizes');
  }
  if(hash!==await E(()=>window.eidola.levels[0].engine.graphHash())) throw Error('presentation changed hash');
  await cmd('inspect const1');await page.fill('#i-cfg',JSON.stringify(Array.from({length:30},(_,i)=>i)));await page.press('#i-cfg','Enter');await page.waitForTimeout(100);
  const tall=await rects();if(tall.const1.h<=before.const1.h||tall.number1.h!==before.number1.h)throw Error('own content did not fit independently');
  await page.fill('#i-cfg','[1]');await page.press('#i-cfg','Enter');await page.waitForTimeout(100);
  const short=await rects();if(short.const1.h>=tall.const1.h||short.number1.h!==before.number1.h)throw Error('own content did not shrink independently');
  await E(()=>{const e=window.eidola,m=e.pv('stats1'); m.fixed=true;m.h=140;e.render()});
  await cmd('step');
  if((await rects()).stats1.h!==140) throw Error('manual size ignored');
  console.log('resize: 12 click/render/refresh cycles stable; own-content grows/shrinks independently; manual size stable; presentation hash unchanged');
}
await h.close();
