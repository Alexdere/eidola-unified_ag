#!/usr/bin/env python3
"""Download pinned public runtimes for the REAL browser tests. No credentials or user code.
Usage: python3 head/tools/cache-polyglot-runtimes.py /tmp/eidola-runtimes
Then: cd head && RUNTIME_CACHE=/tmp/eidola-runtimes npm run test:polyglot
"""
import concurrent.futures, hashlib, json, pathlib, sys, urllib.request
out = pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/workspace/runtime-cache')
manifest = json.loads((pathlib.Path(__file__).resolve().parents[2]/'docs/v0.4/runtime-assets.json').read_text())
urls = {
 'py/': 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/',
 'ruby/browser.umd.js': 'https://cdn.jsdelivr.net/npm/@ruby/wasm-wasi@2.8.1/dist/browser.umd.js',
 'ruby/ruby+stdlib.wasm': 'https://cdn.jsdelivr.net/npm/@ruby/3.4-wasm-wasi@2.8.1/dist/ruby+stdlib.wasm',
}
def get(row):
 name=row['file']; p=out/name; p.parent.mkdir(parents=True,exist_ok=True)
 if p.exists() and hashlib.sha256(p.read_bytes()).hexdigest()==row['sha256']:
  print('verified cached',name,flush=True);return
 url=urls['py/']+name[3:] if name.startswith('py/') else urls[name]
 with urllib.request.urlopen(url,timeout=120) as response: data=response.read()
 if hashlib.sha256(data).hexdigest()!=row['sha256']: raise ValueError('SHA256 mismatch: '+name)
 p.write_bytes(data); print('verified download',name,len(data),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool: list(pool.map(get,manifest['files']))
