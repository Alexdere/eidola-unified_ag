import { Body, Unit, Value, hash } from '../../core/src/index.js';
import { POLYGLOT_WORKER } from './polyglot-worker.js';

export const LANGS = {
  jssafe: { label:'JavaScript · sandboxed worker (pure, zero globals)', lang:'js/sandbox-1', sample:'return (i) => ({ out: (i.a || 0) * 2 })' },
  js: { label:'JavaScript · page host (reviewed code)', lang:'js', sample:'return (i, ctx) => ({ out: (i.a || 0) })' },
  python: { label:'Python · Pyodide 0.27.7 · restricted worker', lang:'python/pyodide-0.27.7/json-1', sample:'def main(i):\n    return {"out": [x * x for x in range(1, 6)]}' },
  ruby: { label:'Ruby · ruby.wasm 2.8.1 · restricted worker', lang:'ruby/3.4-wasm-wasi-2.8.1/json-1', sample:'{"out" => (i["a"] || []).map { |x| x * 2 }}' },
} as const;
export type Language = keyof typeof LANGS;
export const languageOf = (b: Body | null): Language | null => b?.['@']==='host/1' ? (Object.keys(LANGS) as Language[]).find(k=>LANGS[k].lang===b.lang) ?? null : null;
export const isPoly = (b: Body | null) => { const l=languageOf(b); return l==='jssafe'||l==='python'||l==='ruby'; };

export class PendingEvaluation extends Error { constructor(public ready:Promise<void>) {super('loading / running language worker — tick not committed');} }
export function validatePoly(unit:Unit): void {
  if(unit.cls!=='pure'||unit.powers.length) throw Error('Worker boxes (js-safe/Python/Ruby) are pure only, with no powers. Use doors for novelty.');
  if(unit.body?.['@']!=='host/1'||!isPoly(unit.body)) throw Error('unsupported or unpinned language runtime');
  if(unit.body.src.length>8000) throw Error('script exceeds 8000 characters');
  if(unit.ports.length>16) throw Error('at most 16 ports per worker box');
}
function jsonValue(v:unknown,depth=0):boolean {
  if(depth>32)return false;
  if(v===null||typeof v==='string'||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isFinite(v)&&(!Number.isInteger(v)||Number.isSafeInteger(v));
  if(Array.isArray(v))return v.length<10000&&v.every(x=>jsonValue(x,depth+1));
  return typeof v==='object'&&v!==null&&Object.values(v).every(x=>jsonValue(x,depth+1));
}
interface Job { promise:Promise<void>; output?:Record<string,Value>; error?:string }
interface Runner { close:(e:Error)=>void; worker:Worker; ready:Promise<void>; dead:boolean; requests:Map<number,{resolve:(s:string)=>void;reject:(e:Error)=>void}> }

/** Host-side transport/cache, NOT a language engine. Each immutable unit gets its own worker. */
export class PolyglotHost {
  private runners=new Map<string,Runner>();
  private jobs=new Map<string,Job>();
  private seq=0;
  states=new Map<string,string>();
  changed:()=>void=()=>{};
  // Test/local mirrors may change delivery only; pinned manifest/runtime versions do not change.
  assets={ python:'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/', rubyGlue:'https://cdn.jsdelivr.net/npm/@ruby/wasm-wasi@2.8.1/dist/browser.umd.js', rubyWasm:'https://cdn.jsdelivr.net/npm/@ruby/3.4-wasm-wasi@2.8.1/dist/ruby+stdlib.wasm' };
  status() {
    const counts = new Map<string, number>();
    for (const s of this.states.values()) counts.set(s, (counts.get(s) || 0) + 1);
    return [...counts.entries()].map(([s, n]) => n > 1 ? `${s} (×${n})` : s).join(' · ');
  }
  clear() {for(const r of this.runners.values())r.close(Error('runtime reset'));this.runners.clear();this.jobs.clear();this.states.clear();this.changed();}
  private state(id:string,s:string){this.states.set(id,s);this.changed();}
  private runner(unit:Unit,id:string):Runner {
    const old=this.runners.get(id); if(old&&!old.dead)return old;
    if(old){old.close(Error('replacing dead worker'));this.runners.delete(id);}
    if(this.runners.size>=4) {
      const idle=[...this.runners].find(([key,r])=>r.requests.size===0&&!String(this.states.get(key)).includes('loading'));
      if(!idle)throw Error('four language workers are busy; wait or reset runtimes');
      idle[1].close(Error('idle runtime evicted'));this.runners.delete(idle[0]);this.states.delete(idle[0]);
    }
    const lang=languageOf(unit.body)!;
    const url=URL.createObjectURL(new Blob([POLYGLOT_WORKER],{type:'text/javascript'}));
    const worker=new Worker(url); URL.revokeObjectURL(url);
    let readyResolve:()=>void,readyReject:(e:Error)=>void;
    const ready=new Promise<void>((res,rej)=>{readyResolve=res;readyReject=rej;});
    const r:Runner={worker,ready,dead:false,requests:new Map(),close:()=>{}}; this.runners.set(id,r);
    let timer:ReturnType<typeof setTimeout>;
    r.close=(e:Error)=>{clearTimeout(timer);r.dead=true;worker.terminate();readyReject(e);for(const q of r.requests.values())q.reject(e);r.requests.clear();};
    const die=(e:Error)=>{r.close(e);if(this.runners.get(id)===r)this.state(id,`${lang}: offline / error — ${e.message}`);};
    timer=setTimeout(()=>die(Error('runtime load timed out (90 s); check connection / retry')),90000);
    worker.onmessage=({data:m})=>{
      if(m.type==='ready'){clearTimeout(timer);this.state(id,`${lang}: ready`);readyResolve();return;}
      if(m.type==='error'&&m.id===undefined){clearTimeout(timer);die(Error(m.error));return;}
      const q=r.requests.get(m.id); if(!q)return;
      r.requests.delete(m.id);m.type==='result'?q.resolve(m.json):q.reject(Error(m.error));
    };
    worker.onerror=(e)=>{clearTimeout(timer);e.preventDefault();die(Error(e.message||'worker unavailable / offline'));};
    this.state(id,`${lang}: loading pinned runtime…`);
    worker.postMessage({type:'init',language:lang,base:this.assets.python,glue:this.assets.rubyGlue,wasm:this.assets.rubyWasm});
    return r;
  }
  cook(unit:Unit,inputs:Record<string,Value>,config:Value|undefined):Record<string,Value> {
    validatePoly(unit);
    const id=hash(unit as unknown as Value), body=unit.body as {src:string};
    // Pure calls have no config/clock/bridge. Config is still covered by the cache key.
    const key=hash({unit:id,inputs,config:config??null});
    const job=this.jobs.get(key);
    if(job?.error)throw Error(job.error);
    if(job?.output)return JSON.parse(JSON.stringify(job.output));
    if(job)throw new PendingEvaluation(job.promise);
    if(JSON.stringify(inputs).length>65536)throw Error('worker input exceeds 64 KiB');
    if(this.jobs.size>=256) {
      const settled=[...this.jobs].find(([,j])=>j.output!==undefined||j.error!==undefined);
      if(!settled)throw Error('language result queue is full; wait or reset runtimes');
      this.jobs.delete(settled[0]);
    }
    const r=this.runner(unit,id);
    const next:Job={promise:Promise.resolve()};
    next.promise=r.ready.then(()=>new Promise<string>((resolve,reject)=>{
      const n=++this.seq;
      const timer=setTimeout(()=>{r.worker.terminate();r.dead=true;r.requests.delete(n);reject(Error('pure call timed out (3 s)'));},3000);
      r.requests.set(n,{resolve:s=>{clearTimeout(timer);resolve(s)},reject:e=>{clearTimeout(timer);reject(e)}});
      const lName = languageOf(unit.body) === 'jssafe' ? 'js-safe' : languageOf(unit.body);
      this.state(id,`${lName}: running…`);
      r.worker.postMessage({type:'run',id:n,src:body.src,inputs:JSON.parse(JSON.stringify(inputs)),config:config===undefined?null:JSON.parse(JSON.stringify(config))});
    })).then(text=>{
      if(text.length>65536)throw Error('worker output exceeds 64 KiB');
      const out=JSON.parse(text);
      if(!out||typeof out!=='object'||Array.isArray(out)||!jsonValue(out))throw Error('return a JSON object of finite values (safe integers) keyed by output port');
      const outs=new Set(unit.ports.filter(p=>p.dir==='out').map(p=>p.name));
      if(Object.keys(out).some(k=>!outs.has(k)))throw Error('worker returned an undeclared output port');
      const lName = languageOf(unit.body) === 'jssafe' ? 'js-safe' : languageOf(unit.body);
      next.output=out;if(this.runners.get(id)===r)this.state(id,`${lName}: ready`);
    }).catch(e=>{const lName = languageOf(unit.body) === 'jssafe' ? 'js-safe' : languageOf(unit.body);next.error=String(e.message||e);if(this.runners.get(id)===r)this.state(id,`${lName}: error — ${next.error}`);});
    this.jobs.set(key,next);
    throw new PendingEvaluation(next.promise);
  }
}
export const POLYGLOT=new PolyglotHost();
