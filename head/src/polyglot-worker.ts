// A classic worker, embedded in the single-file page. Only init + JSON requests cross its boundary.
// Restricted authoring is defence in depth, NOT a hostile-code security boundary (see ADR-0012).
export const POLYGLOT_WORKER = String.raw`
let runtime, language;
const nativePost = self.postMessage.bind(self);
const nativeImport = self.importScripts.bind(self);
const nativeFetch = self.fetch.bind(self);
const nativeFn = Function;
const send = (x) => nativePost(x);
const JS_SHADOW = ['window','self','document','globalThis','fetch','XMLHttpRequest','WebSocket','EventSource','Worker','SharedWorker','importScripts','process','require','localStorage','sessionStorage','indexedDB','caches','setTimeout','setInterval','setImmediate','queueMicrotask','Date','performance','crypto','navigator','location','postMessage','Reflect','Proxy','Atomics','SharedArrayBuffer','WebAssembly','Function'];
const SAFE_MATH = Object.freeze(Object.fromEntries(Object.getOwnPropertyNames(Math).filter((k) => k !== 'random').map((k) => [k, Math[k]])));
function sealBrowser() {
  for (const k of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','Worker','SharedWorker','indexedDB','caches']) {
    try { Object.defineProperty(self,k,{value:()=>{throw Error('no network or workers during a pure call')},writable:false,configurable:false}); } catch {}
  }
  try { Math.random=()=>{throw Error('no randomness in a pure call')}; } catch {}
  if (language === 'jssafe') {
    try { Object.defineProperty(self,'eval',{value:()=>{throw Error('eval is forbidden in a pure call')},writable:false,configurable:false}); } catch {}
    for (const p of [nativeFn.prototype, Object.getPrototypeOf(async function(){}), Object.getPrototypeOf(function*(){}), Object.getPrototypeOf(async function*(){})]) {
      try { Object.defineProperty(p,'constructor',{value:undefined,writable:false,configurable:false}); } catch {}
    }
  }
}
self.onmessage = async ({data:m}) => {
  try {
    if(m.type==='init') {
      language=m.language;
      if(language==='jssafe') {
        sealBrowser(); send({type:'ready'}); return;
      } else if(language==='python') {
        nativeImport(m.base+'pyodide.js');
        runtime=await loadPyodide({indexURL:m.base,jsglobals:Object.freeze({}),stdout:()=>{},stderr:()=>{}});
        runtime.runPython('import ast, json');
      } else {
        nativeImport(m.glue);
        const bytes=await (await nativeFetch(m.wasm)).arrayBuffer();
        const result=await self['ruby-wasm-wasi'].DefaultRubyVM(await WebAssembly.compile(bytes));
        runtime=result.vm;
        runtime.eval('require "json"; require "ripper"');
      }
      sealBrowser(); send({type:'ready'}); return;
    }
    if(m.type!=='run') throw Error('unknown worker request');
    let text;
    if(language==='jssafe') {
      const rawSrc = String(m.src || '').trim();
      const head = rawSrc.replace(/^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*/g, '');
      const wrapped = /^return\s*(?:\(|function\b|[A-Za-z_$][\w$]*\s*=>)/.test(head)
        ? '"use strict";\nconst __f = (function(){ ' + rawSrc + '\n })();\nif (typeof __f !== "function") throw Error("pure JS must return a function");\nreturn function(i, ctx){ return __f(i, ctx) || {}; };'
        : '"use strict";\nreturn function(i, ctx){\n' + rawSrc + '\n};';
      const fn = nativeFn(...JS_SHADOW, 'Math', wrapped)(...JS_SHADOW.map(() => undefined), SAFE_MATH);
      const inp = JSON.parse(JSON.stringify(m.inputs));
      const ctx = Object.freeze({ config: m.config === undefined ? null : JSON.parse(JSON.stringify(m.config)) });
      let ans = fn(inp, ctx);
      if (typeof ans === 'function') ans = ans(inp, ctx);
      text = JSON.stringify(ans === undefined ? {} : ans);
    } else if(language==='python') {
      runtime.globals.set('_eid_src',m.src);
      runtime.globals.set('_eid_json',JSON.stringify(m.inputs));
      text=runtime.runPython(
        "_tree = ast.parse(_eid_src)\n"+
        "_blocked = {'Import','ImportFrom','Global','Nonlocal','ClassDef','With','AsyncWith','AsyncFunctionDef','Await','Yield','YieldFrom','Delete','Try','Raise'}\n"+
        "for _node in ast.walk(_tree):\n"+
        "    if type(_node).__name__ in _blocked: raise ValueError('pure Python: forbidden syntax '+type(_node).__name__)\n"+
        "    if isinstance(_node, ast.Attribute) and _node.attr.startswith('_'): raise ValueError('private attributes forbidden')\n"+
        "    if isinstance(_node, ast.Name) and _node.id.startswith('_'): raise ValueError('private names forbidden')\n"+
        "    if isinstance(_node, ast.FunctionDef) and (_node.decorator_list or _node.returns): raise ValueError('decorators and annotations forbidden')\n"+
        "_safe = {k:getattr(__import__('builtins'),k) for k in ['abs','all','any','bool','dict','enumerate','filter','float','int','len','list','map','max','min','range','reversed','round','set','sorted','str','sum','tuple','zip']}\n"+
        "_env = {'__builtins__':_safe}\n"+
        "exec(compile(_tree,'<eidola-python>','exec'),_env)\n"+
        "_answer = _env['main'](json.loads(_eid_json))\n"+
        "json.dumps(_answer,allow_nan=False,separators=(',',':'))"
      );
    } else {
      const src=JSON.stringify(m.src), inp=JSON.stringify(JSON.stringify(m.inputs));
      text=runtime.eval(
        'src = '+src+'; input_json = '+inp+'; '+
        'tokens = Ripper.lex(src); '+
        'allowed = %w[map select reject sum join length size empty? first last reverse sort uniq flatten compact round abs min max to_s to_i to_f upcase downcase strip split gsub key? fetch values keys include? reduce]; '+
        'locals = tokens.select { |t| t[1] == :on_ident }.map { |t| t[2] }; '+
        'tokens.each_with_index do |t,n|; kind=t[1]; word=t[2]; '+
        'raise "pure Ruby: forbidden token #{word}" if [:on_const,:on_gvar,:on_ivar,:on_cvar,:on_backtick,:on_embexpr_beg].include?(kind); '+
        'raise "pure Ruby: forbidden keyword #{word}" if kind == :on_kw && !%w[do end if else elsif unless then true false nil and or not].include?(word); '+
        'raise "pure Ruby: forbidden operator" if kind == :on_op && %w[::].include?(word); '+
        'raise "pure Ruby: forbidden method #{word}" if %w[send public_send __send__ eval instance_eval class_eval module_eval instance_exec method methods singleton_class class define_singleton_method require load autoload open syscall system exec spawn fork exit abort rand srand sleep puts print warn binding loop catch throw tap then yield_self display object_id hash inspect frozen? freeze].include?(word); '+
        'if kind == :on_ident; prev=tokens[0...n].reverse.find { |x| ![:on_sp,:on_ignored_nl,:on_nl].include?(x[1]) }; '+
        'raise "pure Ruby: method not allowed #{word}" if prev && prev[1] == :on_period && !allowed.include?(word); end; end; '+
        'tree = Ripper.sexp("->(i) {"+src+"\\n}"); raise "invalid Ruby syntax" unless tree; '+
        'check = lambda do |node|; if node.is_a?(Array); '+
        'raise "pure Ruby: unsupported syntax #{node[0]}" if [:command,:command_call,:fcall,:vcall,:const_ref,:const_path_ref,:top_const_ref,:def,:defs,:module,:class,:alias,:undef,:xstring_literal,:symbol_literal,:dyna_symbol,:regexp_literal,:string_embexpr,:BEGIN,:END].include?(node[0]); '+
        'raise "pure Ruby: method not allowed" if node[0] == :call && !allowed.include?(node[3][1]); '+
        'node.each { |child| check.call(child) }; end; end; check.call(tree); '+
        'JSON.generate(eval("proc { |i| "+src+"\\n }.call(JSON.parse(input_json))", binding, "<eidola-ruby>"))'
      ).toString();
    }
    send({type:'result',id:m.id,json:String(text)});
  } catch(e) { send({type:'error',id:m.id,error:(String(e.message||e).split('\n').filter(x=>/Error:|Exception:/.test(x)).pop() || String(e.message||e).split('\n')[0]).slice(0,300)}); }
};
`;
