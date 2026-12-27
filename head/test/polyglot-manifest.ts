import {leaf,port,unitId,Store,graph,pane,dumpWorkspace,loadWorkspace} from '../../core/src/index.js';
import {LANGS,validatePoly,isPoly,languageOf} from '../src/polyglot.js';
import {derivedSeam} from '../src/seam.js';
let n=0;function ok(s:string,c:boolean){n++;if(!c)throw Error(s);console.log('ok',s)}
function refused(fn:()=>void){try{fn();return false}catch{return true}}
const py=leaf('pure',{'@':'host/1',lang:LANGS.python.lang,src:LANGS.python.sample},[port('a','in','num'),port('out','out','list')],[]);
validatePoly(py);ok('pinned Python manifest accepted',true);
ok('language identified from manifest',isPoly(py.body)&&languageOf(py.body)==='python');
const rb=leaf('pure',{'@':'host/1',lang:LANGS.ruby.lang,src:LANGS.ruby.sample},py.ports,[]);
validatePoly(rb);ok('pinned Ruby accepted',true);
ok('language changes content identity',unitId(py)!==unitId(rb));
ok('source changes content identity',unitId(py)!==unitId({...py,body:{'@':'host/1',lang:LANGS.python.lang,src:py.body!['@']==='host/1'?py.body.src+'\n# another body':''}}));
ok('unversioned runtime refused',refused(()=>validatePoly({...py,body:{'@':'host/1',lang:'python',src:''}})));
ok('powers refused',refused(()=>validatePoly({...py,powers:['world']})));
ok('source class refused',refused(()=>validatePoly({...py,cls:'source'})));
ok('effect class refused',refused(()=>validatePoly({...py,cls:'effect'})));
ok('oversize script refused',refused(()=>validatePoly({...py,body:{'@':'host/1',lang:LANGS.python.lang,src:' '.repeat(8001)}})));
ok('over 16 ports refused',refused(()=>validatePoly({...py,ports:Array.from({length:17},(_,i)=>port('p'+i,'out','any'))})));
const s=new Store();const id=s.putUnit(py);const root=graph({p:pane(id)},[]);const ws=dumpWorkspace(s,root);const s2=new Store();const restored=loadWorkspace(ws,s2);
ok('dump/load preserves exact language/source/ports hash',restored.root.panes.p.unit===id&&unitId(s2.unit(id))===id);
const seam=derivedSeam(s,id);ok('seam records pinned host runtime',seam.runtimes[0]===LANGS.python.lang);
ok('pure flag remains pure, not a novelty door',seam.pure&&seam.doors.length===0);
console.log(`polyglot manifest: ${n}/${n} checks`);
