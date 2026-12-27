// Creator view #1: the Chrome extension builder (v0.5).
//
// An extension is a handful of files and a manifest. Here each file is a box whose CONFIG is the
// file (path, role, text) — so a file's text is content, and editing it moves the graph hash.
// The manifest box has one port per architecture slot (background, content, popup, options,
// extra); the wires into it ARE the architecture you see. A check box reads the manifest and the
// files and flags APIs used without a permission, fetches without host access, and files the
// manifest or a page points at that do not exist. The bundle box turns it all into the folder,
// and the export box is an effect: pressing the export button hands the folder to the head,
// which zips it and downloads it (a door/effect output — the zip is not hidden state).
//
// None of these units is in the core and none of them touches an older unit: new source text,
// new ids.
import { Store, Value, container, graph, pane, port, wire } from "../../core/src/index.js";
import { Authored, putLib, unitOf } from "./library.js";

const U = (id: string, name: string, cls: Authored["cls"], ports: Authored["ports"], powers: string[], src: string, note: string): Authored =>
  ({ id, name, group: "chrome-ext", cls, ports, powers, src, note });

export const CX_UNITS: Authored[] = [
  U("cxfile", "extension file", "pure", [["file", "out", "any"]], [],
    `return (i, ctx) => {
  const c = ctx.config && typeof ctx.config === 'object' && !Array.isArray(ctx.config) ? ctx.config : {};
  if (typeof c.path !== 'string' || !c.path) return {};
  const f = { path: c.path, role: typeof c.role === 'string' ? c.role : 'file', text: typeof c.text === 'string' ? c.text : '' };
  if (Array.isArray(c.matches)) f.matches = c.matches;
  return { file: f };
}`, "One file of the extension. Its config IS the file — path, role and text — so editing the text is a content edit (focus mode opens it large)."),
  U("cxfiles", "files (join)", "pure", [["a", "in", "any"], ["b", "in", "any"], ["c", "in", "any"], ["d", "in", "any"], ["files", "out", "list"]], [],
    `return (i) => {
  const out = [];
  for (const k of ['a', 'b', 'c', 'd']) {
    const v = i[k]; if (v === undefined || v === null) continue;
    for (const f of (Array.isArray(v) ? v : [v])) if (f && typeof f === 'object' && typeof f.path === 'string') out.push(f);
  }
  return { files: out };
}`, "Joins up to four files (or lists of files) into one list — what a sub-chip such as the popup hands upward."),
  U("cxmanifest", "manifest.json", "pure", [["background", "in", "any"], ["content", "in", "any"], ["popup", "in", "any"], ["options", "in", "any"], ["extra", "in", "any"], ["manifest", "out", "any"], ["files", "out", "list"]], [],
    `return (i, ctx) => {
  const base = ctx.config && typeof ctx.config === 'object' && !Array.isArray(ctx.config) ? ctx.config : {};
  const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
  const files = [], seen = {};
  for (const k of ['background', 'content', 'popup', 'options', 'extra'])
    for (const f of list(i[k])) if (f && typeof f.path === 'string' && !seen[f.path]) { seen[f.path] = 1; files.push(f); }
  const m = { manifest_version: 3, name: base.name || 'untitled extension', version: base.version || '0.1.0' };
  if (base.description) m.description = base.description;
  const bg = list(i.background).find((f) => /\\.js$/.test(f.path));
  if (bg) m.background = { service_worker: bg.path };
  const cs = list(i.content).filter((f) => /\\.(js|css)$/.test(f.path));
  if (cs.length) {
    const withM = cs.find((f) => Array.isArray(f.matches));
    const entry = { matches: withM ? withM.matches : ['<all_urls>'], js: cs.filter((f) => /\\.js$/.test(f.path)).map((f) => f.path) };
    const css = cs.filter((f) => /\\.css$/.test(f.path)).map((f) => f.path);
    if (css.length) entry.css = css;
    m.content_scripts = [entry];
  }
  const pop = list(i.popup).find((f) => /\\.html$/.test(f.path));
  if (pop) m.action = { default_popup: pop.path };
  const opt = list(i.options).find((f) => /\\.html$/.test(f.path));
  if (opt) m.options_page = opt.path;
  if (Array.isArray(base.permissions) && base.permissions.length) m.permissions = base.permissions;
  if (Array.isArray(base.host_permissions) && base.host_permissions.length) m.host_permissions = base.host_permissions;
  return { manifest: m, files };
}`, "The manifest: its config holds what you declare (name, version, permissions, host access); each port is a slot of the extension's architecture, and what is wired in fills it."),
  U("cxcheck", "check", "pure", [["manifest", "in", "any"], ["files", "in", "list"], ["report", "out", "any"]], [],
    `return (i) => {
  const m = i.manifest, files = Array.isArray(i.files) ? i.files : [];
  if (!m || typeof m !== 'object') return {};
  const problems = [];
  const P = (level, what, msg) => problems.push({ level, what, msg });
  const have = {}; for (const f of files) have[f.path] = f;
  const perms = Array.isArray(m.permissions) ? m.permissions : [];
  const hosts = Array.isArray(m.host_permissions) ? m.host_permissions : [];
  if (m.manifest_version !== 3) P('error', 'manifest', 'manifest_version must be 3');
  if (!/^\\d+(\\.\\d+){0,3}$/.test(String(m.version))) P('error', 'manifest', 'version must be 1 to 4 dot-separated numbers');
  const need = (p, by) => { if (p && !have[p]) P('error', by, by + ' points at ' + p + ', which is not among the files'); };
  if (m.background) need(m.background.service_worker, 'background');
  for (const c of m.content_scripts || []) { for (const p of c.js || []) need(p, 'content_scripts'); for (const p of c.css || []) need(p, 'content_scripts'); }
  if (m.action) need(m.action.default_popup, 'action.default_popup');
  need(m.options_page, 'options_page');
  const API = { storage: 'storage', alarms: 'alarms', contextMenus: 'contextMenus', notifications: 'notifications', scripting: 'scripting', cookies: 'cookies', history: 'history', bookmarks: 'bookmarks', downloads: 'downloads', webRequest: 'webRequest', declarativeNetRequest: 'declarativeNetRequest', sidePanel: 'sidePanel', identity: 'identity', tabGroups: 'tabGroups', offscreen: 'offscreen' };
  const used = {};
  for (const f of files) {
    const t = typeof f.text === 'string' ? f.text : '';
    if (/\\.html$/.test(f.path)) {
      for (const mm of t.matchAll(/<script[^>]*\\ssrc=["']([^"']+)["']/gi)) need(mm[1], f.path);
      for (const mm of t.matchAll(/<link[^>]*\\shref=["']([^"':]+)["']/gi)) need(mm[1], f.path);
      if (/<script(?![^>]*\\ssrc=)[^>]*>\\s*\\S/i.test(t)) P('error', f.path, 'inline <script> is blocked by the extension content security policy — move it into a .js file');
    }
    if (!/\\.(js|html)$/.test(f.path)) continue;
    for (const mm of t.matchAll(/chrome\\.([A-Za-z]+)/g)) if (API[mm[1]]) (used[API[mm[1]]] = used[API[mm[1]]] || []).push(f.path);
    for (const mm of t.matchAll(/fetch\\(\\s*["'\`](https?:\\/\\/[^\\/"'\`]+)/g)) {
      const origin = mm[1];
      const ok = hosts.some((h) => h === '<all_urls>' || h.replace(/\\*$/, '').startsWith(origin) || (h.startsWith('*://') && origin.endsWith(h.slice(4).replace(/\\/.*$/, '').replace(/^\\*\\./, ''))) || h === origin + '/*');
      if (!ok && f.role !== 'content') P('error', f.path, 'fetches ' + origin + ' but host_permissions does not cover it');
    }
  }
  for (const p of Object.keys(used)) if (!perms.includes(p)) P('error', used[p][0], 'uses chrome.' + p + ' but "' + p + '" is not in permissions');
  for (const p of perms) if (Object.values(API).includes(p) && !used[p]) P('warn', 'manifest', '"' + p + '" is declared but no file uses chrome.' + p);
  return { report: { '@': 'check/1', ok: !problems.some((x) => x.level === 'error'), problems, files: files.length } };
}`, "Reads the manifest and every file: APIs used without their permission, fetches without host access, files the manifest or a page points at that are missing, inline scripts the extension CSP would block. Red when something is wrong."),
  U("cxbundle", "bundle (the folder)", "pure", [["manifest", "in", "any"], ["files", "in", "list"], ["bundle", "out", "any"]], [],
    `return (i) => {
  const m = i.manifest; if (!m || typeof m !== 'object') return {};
  const out = { 'manifest.json': JSON.stringify(m, null, 2) + '\\n' };
  for (const f of Array.isArray(i.files) ? i.files : []) if (f && typeof f.path === 'string' && f.path !== 'manifest.json') out[f.path] = typeof f.text === 'string' ? f.text : '';
  const slug = String(m.name || 'extension').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'extension';
  return { bundle: { '@': 'bundle/1', name: slug, files: out } };
}`, "The extension folder as one value: manifest.json plus every file, by path. Nothing is written anywhere until the export box acts."),
  U("cxexport", "export (zip)", "effect", [["bundle", "in", "any"], ["go", "in", "num"]], ["world"],
    `return {
  act: (i, ctx) => {
    if (i.go === undefined || !i.bundle || typeof i.bundle !== 'object') return;
    ctx.world({ '@': 'download/1', name: String(i.bundle.name || 'extension') + '.zip', files: i.bundle.files });
  }
}`, "An effect: when its go port is pressed it hands the folder to the head, which zips it and downloads it. Load the unzipped folder in chrome://extensions → Load unpacked."),
];

export const CX_STARTER = {
  manifest: { name: "Eidola hello", version: "0.1.0", description: "Made on an Eidola field", permissions: ["storage"], host_permissions: [] as string[] },
  background: { path: "background.js", role: "background", text: `// the service worker: it runs when the extension is installed or an event wakes it
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ greeting: "hello from the field" });
});
` },
  content: { path: "content.js", role: "content", matches: ["http://*/*", "https://*/*"], text: `// runs inside every page that matches; it can read and change the page
document.documentElement.dataset.eidola = "content script ran";
` },
  popupHtml: { path: "popup.html", role: "popup", text: `<!doctype html>
<meta charset="utf-8">
<body style="font:14px system-ui,sans-serif;padding:12px 16px;min-width:240px">
  <h3 style="margin:0 0 6px">Eidola</h3>
  <p id="msg">…</p>
  <script src="popup.js"></script>
</body>
` },
  popupJs: { path: "popup.js", role: "popup", text: `chrome.storage.local.get("greeting").then(({ greeting }) => {
  document.getElementById("msg").textContent = greeting || "no greeting yet";
});
` },
  options: { path: "options.html", role: "options", text: `<!doctype html>
<meta charset="utf-8">
<body style="font:14px system-ui,sans-serif;padding:16px">
  <h2>Options</h2>
  <p>Nothing to set yet.</p>
</body>
` },
};

export const cxUnit = (id: string): Authored => CX_UNITS.find((a) => a.id === id)!;

/** the popup as a sub-chip: two file boxes and a join, exposed as one `files` port */
export function popupChip(store: Store, html: Value = CX_STARTER.popupHtml as unknown as Value, js: Value = CX_STARTER.popupJs as unknown as Value): string {
  const f = putLib(store, cxUnit("cxfile")), j = putLib(store, cxUnit("cxfiles"));
  const g = graph({ html: pane(f, { config: html }), js: pane(f, { config: js }), join: pane(j) },
    [wire(["html", "file"], ["join", "a"]), wire(["js", "file"], ["join", "b"]), wire(["join", "files"], ["@out", "files"])]);
  return store.putUnit(container([port("files", "out", "list")], g));
}

/** what the creator view's library wing offers: units, and file presets that are the same unit with a starting config */
export interface CxItem { id: string; name: string; note: string; cls: string; lib?: string; config?: Value; chip?: "popup" }
export const CX_WING: CxItem[] = [
  { id: "background", name: "background worker", note: "a service worker file (background.js)", cls: "pure", lib: "cxfile", config: CX_STARTER.background as unknown as Value },
  { id: "content", name: "content script", note: "a script that runs in matching pages (content.js)", cls: "pure", lib: "cxfile", config: CX_STARTER.content as unknown as Value },
  { id: "popup", name: "popup (chip)", note: "popup.html + popup.js as one sub-chip", cls: "container", chip: "popup" },
  { id: "options", name: "options page", note: "options.html", cls: "pure", lib: "cxfile", config: CX_STARTER.options as unknown as Value },
  { id: "file", name: "any file", note: "a file box: path, role, text", cls: "pure", lib: "cxfile", config: { path: "extra.js", role: "file", text: "" } },
  ...CX_UNITS.filter((a) => a.id !== "cxfile").map((a) => ({ id: a.id, name: a.name, note: a.note, cls: a.cls, lib: a.id })),
];

export { unitOf };
