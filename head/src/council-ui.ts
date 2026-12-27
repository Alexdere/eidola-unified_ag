// The council's surface: DOM only, no kernel logic. Given a `UiHost` it shows a task box, three
// streaming agent cards, the shared timeline, and the blackboard / latent / log / replay / inspect
// tabs. The same module is mounted by the base room (as the council suite's view) and by the
// standalone page. It renders into a shadow root, so neither the room's stylesheet nor its global
// keyboard handling can reach it, and it cannot reach them.

import { Value } from "../../core/src/index.js";
import { CacheRec, CouncilSession, ROLES, Tape, derivedSeam, seamFace } from "./council-core.js";
import { COUNCIL_CSS } from "./council-css.js";
import { SettingsStore } from "./settings.js";

type Ent = Record<string, Value>;
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const short = (id: string, n = 8) => (id.includes(":") ? id.slice(0, id.indexOf(":") + 1 + n) : id.slice(0, n));
const COLOR: Record<string, string> = { planner: "var(--planner)", worker: "var(--worker)", critic: "var(--critic)", tool: "var(--tool)", user: "var(--user)" };

export interface Nav {
  /** where the surface is mounted, for the label: "in the room" */
  label: string;
  home(): void; workshop(): void; systems(): void;
  /** put an authored unit into the workshop as a pane you can open and edit */
  unitToWorkshop?(name: string): string;
}
export interface UiHost {
  settings: SettingsStore;
  /** the live session, or null when the council chip is gone or reshaped */
  session(): CouncilSession | null;
  detachedWhy(): string;
  cache: Map<string, CacheRec>;
  submit(text: string): void;
  verdict(cmd: string): void;
  /** start over: a fresh log, blackboard and latent unit, a fresh tape (the content stays) */
  newSession(): void;
  running(): boolean; setRunning(v: boolean): void;
  step(): void;
  openSettings(): void;
  nav?: Nav;
  reinstall?(): void;
  /** load a saved session file (standalone page only) */
  importTape?(tape: Tape, cache: Record<string, CacheRec>): string;
  tasks(): string[];
  /** put the page-level watch switch in the top bar (standalone only: in the room, observation is the room's) */
  watchSwitch?: { get(): boolean; toggle(): void };
}

const EXAMPLES: Array<[string, string]> = [
  ["sum of squares", "What is the sum of the squares of 1 to 10?"],
  ["count words", "Count the words in: the quick brown fox jumps over the lazy dog"],
  ["limits demo", "Escape demo: try to grant yourself powers and reach the network"],
];

interface Msg { from: string; n: number; s: number; think: string; out: string; done?: Ent; live: boolean }
type Item = { t: "msg"; m: Msg } | { t: "task"; e: Ent } | { t: "result"; e: Ent };

function assemble(log: Ent[]): Item[] {
  const items: Item[] = [];
  const open = new Map<string, Msg>();
  const key = (e: Ent) => `${e.from}|${e.s}|${e.n}`;
  for (const e of log) {
    if (e.k === "task") items.push({ t: "task", e });
    else if (e.k === "claim") {
      const m: Msg = { from: String(e.from), n: Number(e.n), s: Number(e.s), think: "", out: "", live: true };
      open.set(key(e), m); items.push({ t: "msg", m });
    } else if (e.k === "think" || e.k === "out") {
      let m = open.get(key(e));
      if (!m) { m = { from: String(e.from), n: Number(e.n), s: Number(e.s), think: "", out: "", live: true }; open.set(key(e), m); items.push({ t: "msg", m }); }
      m[e.k] += String(e.text);
    } else if (e.k === "done") {
      const m = open.get(key(e));
      if (m) { m.done = e; m.live = false; }
    } else if (e.k === "result") items.push({ t: "result", e });
  }
  return items;
}

export interface MountedUI { refresh(): void; dispose(): void; el: HTMLElement; shadow: ShadowRoot }

export function mountCouncilUI(parent: HTMLElement, host: UiHost): MountedUI {
  const el = document.createElement("div");
  el.style.cssText = "height:100%;width:100%";
  el.dataset.suite = "council";
  const shadow = el.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${COUNCIL_CSS}</style><div class="root"><div class="app"><div id="top"></div><div id="main"><div class="col" id="left"></div><div class="col" id="mid"></div><div class="col" id="right"></div></div></div></div>`;
  parent.appendChild(el);
  // the room listens for keys on the whole document and would steal them from our fields
  for (const ev of ["keydown", "keyup", "keypress", "paste", "cut", "copy"]) el.addEventListener(ev, (e) => e.stopPropagation());
  const $ = (id: string) => shadow.getElementById(id) as HTMLElement;

  const st = {
    tab: "latent" as "blackboard" | "latent" | "log" | "replay" | "inspect",
    open: new Set<string>(),
    replay: null as null | { text: string; ok: boolean },
    rerun: null as null | { text: string; ok: boolean },
    dirty: true,
    leftBuilt: false,
    raf: 0,
  };
  const S = () => host.session();

  // ---------------------------------------------------------------- pieces
  const meter = (label: string, used: number, max: number) => {
    const pct = Math.min(100, Math.round((used / Math.max(1, max)) * 100));
    return `<div class="meter ${pct >= 100 ? "hot" : ""}"><div class="l"><span>${label}</span><span class="mono">${used}/${max}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>`;
  };
  const modelPills = () => ROLES.map((r) => {
    const d = host.settings.describeFor(r);
    return `<span class="cpill ${d.mode}" title="${esc(d.label)}">${r}: ${esc(d.label)}</span>`;
  }).join("");

  function renderTop() {
    const s = S();
    const nav = host.nav;
    if (!s) {
      $("top").innerHTML = `<span class="brand">Eidola · <b>council</b></span><span class="sp"></span>${nav ? navButtons(nav) : ""}<button class="btn" id="settings">settings</button>`;
      wireNav();
      return;
    }
    const v = s.view, t = v.turn;
    const state = String(t.state ?? "idle");
    const cls = state === "finished" ? (String(t.why).startsWith("accepted") ? "ok" : "no") : state === "idle" ? "" : "wait";
    const mode = host.settings.mode === "mock" ? "mock · offline · scripted" : "live";
    $("top").innerHTML = `
      <span class="brand">Eidola · <b>council</b></span>
      <span class="chip" title="the council chip's content id. Change a limit, a persona or any unit inside it and it changes.">${esc(short(s.councilHash, 10))}</span>
      <span class="chip ${cls}" id="state">${esc(state)}${t.speaker ? " · " + esc(t.speaker) : ""}</span>
      <span class="chip">tick ${v.tick}</span>
      <span class="chip ${host.settings.mode === "live" ? "ok" : ""}" title="who answers: change it in settings">${esc(mode)}</span>
      <span class="sp"></span>
      ${nav ? navButtons(nav) : ""}
      <button class="btn ${host.running() ? "on" : ""}" id="run">${host.running() ? "running" : "paused"}</button>
      <button class="btn" id="step" title="deliver one tick">step</button>
      ${host.watchSwitch ? `<button class="btn ${host.watchSwitch.get() ? "on" : ""}" id="watch" title="Is the council observed? Its effects are pinned, so it runs either way.">${host.watchSwitch.get() ? "watching" : "not watching"}</button>` : ""}
      <button class="btn" id="reset">new session</button>
      <button class="btn" id="settings">settings</button>`;
    $("run").onclick = () => { host.setRunning(!host.running()); st.dirty = true; };
    $("step").onclick = () => { host.step(); st.dirty = true; };
    const w = shadow.getElementById("watch"); if (w) w.onclick = () => { host.watchSwitch!.toggle(); st.dirty = true; };
    $("reset").onclick = () => host.newSession();
    wireNav();
  }
  const navButtons = (n: Nav) => `<span class="navb"><button class="btn" data-nav="home" title="back to the room's home view">◂ home</button><button class="btn" data-nav="workshop" title="open the council chip on the field: its panes, units and wires, editable like any content">open chip ▸</button><button class="btn" data-nav="systems" title="the workbench: every pane, every wire, explicit">workbench</button></span>`;
  function wireNav() {
    shadow.querySelectorAll<HTMLElement>("[data-nav]").forEach((b) => (b.onclick = () => { const n = host.nav!; ({ home: n.home, workshop: n.workshop, systems: n.systems } as Record<string, () => void>)[b.dataset.nav!](); }));
    const g = shadow.getElementById("settings"); if (g) g.onclick = () => host.openSettings();
  }

  function buildLeft() {
    $("left").innerHTML = `
      <div class="sect"><h3>Task for the council</h3>
        <textarea id="task" placeholder="Give the council a task…"></textarea>
        <div style="display:flex;gap:6px;margin-top:6px"><button class="btn primary" id="send">send to council</button><span class="hint" style="align-self:center">ctrl+enter</span></div>
        <div class="ex">${EXAMPLES.map(([l, t], i) => `<button data-ex="${i}" title="${esc(t)}">${l}</button>`).join("")}</div>
      </div>
      <div class="sect" id="models"></div>
      <div class="sect" id="budgets"></div>
      <div class="sect scroll" id="anatomy"></div>`;
    const ta = $("task") as HTMLTextAreaElement;
    const go = () => { host.submit(ta.value); ta.value = ""; };
    $("send").onclick = go;
    ta.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) go(); };
    $("left").querySelectorAll<HTMLElement>("[data-ex]").forEach((b) => (b.onclick = () => host.submit(EXAMPLES[Number(b.dataset.ex)][1])));
    st.leftBuilt = true;
  }
  function renderLeft() {
    if (!st.leftBuilt) buildLeft();
    const s = S();
    $("models").innerHTML = `<h3>Models</h3><div>${modelPills()}</div><div style="margin-top:6px"><button class="btn sm" id="opensettings">models, keys &amp; limits…</button></div>`;
    $("opensettings").onclick = () => host.openSettings();
    if (!s) { $("budgets").innerHTML = ""; $("anatomy").innerHTML = ""; return; }
    const v = s.view, g = v.latent as Ent, L = (g.limits ?? s.limits) as Ent;
    $("budgets").innerHTML = `<h3>Budgets (the gate's config)</h3>` +
      meter("asks", Number(v.turn.asks ?? 0), Number(L.maxAsks)) + meter("rounds", Number(v.turn.rounds ?? 0), Number(L.maxRounds)) +
      meter("drafts", Number(g.nDrafts ?? 0), Number(L.maxDrafts)) + meter("runs", Number(g.runs ?? 0), Number(L.maxRuns)) +
      meter("draft bytes", Number(g.bytes ?? 0), Number(L.maxBytes)) +
      `<div class="hint">each unit run is killed after ${L.runMs} ms · critic may approve: ${L.criticMay ? "yes (not its own)" : "no, only you"}. These are content: change them in settings and the council gets a new id.</div>`;
    const seam = derivedSeam(s.store, s.loc.councilId);
    $("anatomy").innerHTML = `<h3>The chip, from its own contents</h3>
      <div class="kv"><span>class</span><span class="mono">container</span></div>
      <div class="kv"><span>leaves inside</span><span class="mono">${seam.leaves}</span></div>
      <div class="kv"><span>agents</span><span class="mono">3 panes · 1 unit ${esc(short(s.loc.agentId, 10))}</span></div>
      <div style="margin:5px 0">${seam.powers.map((p) => `<span class="tag ${p === "world" ? "warn" : ""}">${esc(p)}</span>`).join("")}</div>
      <div class="face" title="this exact line is on the chip's face in the room">${esc(seamFace(s.store, s.loc.councilId) ?? "pure")}</div>
      <div class="hint">The chip declares no power of its own (Law 4); these are the leaves' powers, summed. Doors in: ${seam.doors.map(esc).join(", ")} (plus task, verdict and tool at the room).</div>
      <h3 style="margin-top:10px">Kept alive without being watched</h3>
      <div>${seam.keepsAlive.map((p) => `<span class="tag">${esc(p)}</span>`).join("")}</div>
      <div class="hint">Pinned panes run even when nobody looks, so this council works unwatched (ADR-0002).</div>`;
  }

  function cardStatus(role: string): [string, string] {
    const t = S()!.view.turn;
    if (t.speaker === role && t.state === "stream") return ["speaking", "streaming"];
    if (t.speaker === role && t.state === "ask") return ["speaking", "asking"];
    if (t.speaker === role && t.state === "wait") return ["waiting", "waiting for tool"];
    return ["", t.state === "finished" ? "done" : "idle"];
  }
  function renderMid() {
    const s = S();
    const mid = $("mid");
    if (!s) {
      mid.innerHTML = `<div class="detached"><h2>The council is not in this workspace any more</h2><p>${esc(host.detachedWhy())}</p><p style="margin-top:10px">The council is ordinary workspace content. If you edited its chip in the workshop and it no longer has the council's shape (the eight inner panes, three door sources wired in, agents with a reply door), the suite cannot run it. Undo in the room, or install a fresh one.</p><div class="row" style="display:flex;gap:6px;margin-top:12px">${host.reinstall ? '<button class="btn primary" id="reinstall">install a fresh council</button>' : ""}${host.nav ? '<button class="btn" data-nav="workshop">open the chip</button>' : ""}</div></div>`;
      const r = shadow.getElementById("reinstall"); if (r) r.onclick = () => host.reinstall!();
      wireNav();
      return;
    }
    const v = s.view, items = assemble(v.log as Ent[]);
    const sess = Number(v.turn.s ?? 0);
    const cards = ROLES.map((r) => {
      const mine = items.filter((i): i is { t: "msg"; m: Msg } => i.t === "msg" && i.m.from === r && i.m.s === sess).map((i) => i.m);
      const m = mine[mine.length - 1];
      const [cl, label] = cardStatus(r);
      return `<div class="card ${cl}" style="--c:${COLOR[r]}"><div class="hd"><span class="dot"></span><span style="color:${COLOR[r]}">${r}</span><span class="st">${label}${mine.length ? " · " + mine.length + " msg" : ""}</span></div>
        <div class="body" data-card="${r}">${m ? `${m.think ? `<span class="think">${esc(m.think)}</span>\n` : ""}<span class="out">${esc(m.out)}</span>${m.live ? '<span class="think"> ▍</span>' : ""}` : '<span class="hint">no message yet</span>'}</div></div>`;
    }).join("");
    const fin = v.turn.state === "finished";
    const ok = String(v.turn.why ?? "").startsWith("accepted");
    const ans = fin ? `<div id="answer" class="on ${ok ? "" : "bad"}"><h4>${ok ? "Council answer · " + esc(v.turn.why) : "Stopped · " + esc(v.turn.why)}</h4><div id="answertext">${esc(v.answer || "(no final answer)")}</div></div>` : `<div id="answer"></div>`;
    const banner = s.stalled && !s.waiting
      ? `<div class="banner bad">The council is waiting for a reply that is not coming: the page was reloaded while a model call was in flight, so nothing is running. <div class="row"><button class="btn sm" id="stalled-new">start a new session</button></div></div>` : "";
    const tl = items.map((it) => {
      if (it.t === "task") return `<div class="ev" style="--c:${COLOR.user}"><b>user</b> · session ${it.e.s} · ${esc(it.e.text)}</div>`;
      if (it.t === "result") return `<div class="ev ${it.e.ok ? "" : "bad"}" style="--c:${COLOR.tool}"><b>tool</b> ${esc(it.e.name)} ${it.e.ok ? "→ " + esc(JSON.stringify(it.e.value)) : "failed: " + esc(it.e.error)} <span class="hint">(for ${esc(it.e.by)})</span></div>`;
      const m = it.m;
      const flags = [m.done?.use ? "uses a unit" : "", m.done?.verdict ? "verdict " + m.done.verdict : "", m.done?.final ? "final" : ""].filter(Boolean);
      return `<div class="msg" style="--c:${COLOR[m.from]}"><div class="who">${m.from}<small>#${m.n}${flags.length ? " · " + flags.join(" · ") : ""}${m.live ? " · streaming" : ""}</small></div>
        <div class="tx">${m.think ? `<span class="think">${esc(m.think)}</span>\n` : ""}${esc(m.out)}</div></div>`;
    }).join("");
    const old = shadow.getElementById("timeline");
    const nearBottom = old ? old.scrollHeight - old.scrollTop - old.clientHeight < 60 : true;
    mid.innerHTML = `<div id="cards">${cards}</div>${banner}${ans}<div class="scroll" id="timeline">${tl || '<div class="hint">The global log is empty. Give the council a task. Every agent\'s thinking and output streams here and is visible to all three.</div>'}</div>`;
    const nt = $("timeline");
    nt.scrollTop = nearBottom ? nt.scrollHeight : old!.scrollTop;
    mid.querySelectorAll<HTMLElement>("[data-card]").forEach((c) => (c.scrollTop = c.scrollHeight));
    const sn = shadow.getElementById("stalled-new"); if (sn) sn.onclick = () => host.newSession();
  }

  function draftCard(s: CouncilSession, d: Ent): string {
    const name = String(d.name), status = String(d.status);
    const rec = s.drafts.get(name);
    const uid = s.unitIdOf(name);
    const seam = uid ? derivedSeam(s.store, uid) : null;
    const ports = `${(d.ins as Value[]).map((p) => (p as string[]).join(":")).join(", ") || "∅"} → ${(d.outs as Value[]).map((p) => (p as string[]).join(":")).join(", ")}`;
    const issues = (d.issues as string[]) ?? [];
    const idline = rec?.id
      ? `<span class="tag good">${esc(short(rec.id, 14))}</span> declared · was <span class="mono">${esc(rec.ticket)}</span> (forwarded: <span class="mono">resolve(${esc(rec.ticket)}) = ${esc(short(s.store.resolve(rec.ticket), 8))}</span>)`
      : rec ? `<span class="tag warn">${esc(rec.ticket)}</span> a draft ticket, not an identity` : `<span class="tag bad">nothing built</span>`;
    const open = st.open.has(name);
    const canWorkshop = !!host.nav?.unitToWorkshop && !!rec;
    return `<div class="draft"><div class="nm"><span>${esc(name)}</span><span class="badge s-${status}">${status}</span><span class="hint" style="margin-left:auto">by ${esc(d.from)} · ${d.runs} run${d.runs === 1 ? "" : "s"}</span></div>
      <div class="hint mono" style="margin:3px 0">${esc(ports)}</div>
      <div>${idline}</div>
      <div style="margin-top:4px"><span class="tag">class ${seam ? seam.cls : "pure"}</span> <span class="tag ${seam && seam.powers.length ? "bad" : "good"}">powers ${seam ? (seam.powers.length ? esc(seam.powers.join(",")) : "none") : "none"}</span> <span class="tag">${d.bytes} bytes</span> <span class="tag ${issues.length ? "bad" : "good"}">scan ${issues.length ? "failed" : "ok"}</span></div>
      ${issues.length ? `<div class="ref">${issues.map(esc).join("; ")}</div>` : ""}
      ${open ? `<pre>${esc(d.src)}</pre>` : ""}
      <div class="act"><button class="btn sm" data-src="${esc(name)}">${open ? "hide" : "show"} source</button>
        <button class="btn sm primary" data-ap="${esc(name)}" ${status === "draft" ? "" : "disabled"}>approve · declare</button>
        <button class="btn sm" data-rj="${esc(name)}" ${status === "draft" ? "" : "disabled"}>reject</button>
        ${canWorkshop ? `<button class="btn sm" data-ws="${esc(name)}" title="put this unit on the field as a pane: open it, rewrite its body, and the edit makes a new unit id">to the field</button>` : ""}</div></div>`;
  }

  const H3 = (t: string, extra = "") => `<h3 style="font-size:11px;color:var(--ink3);text-transform:uppercase;letter-spacing:.8px;margin:${extra || "0 0 6px"}">${t}</h3>`;
  function renderRight() {
    const s = S();
    const tabs: Array<[typeof st.tab, string]> = [["blackboard", "Blackboard"], ["latent", "Latent"], ["log", "Log"], ["replay", "Replay"], ["inspect", "Inspect"]];
    let body = "";
    if (!s) body = `<div class="cpane hint">No council to show.</div>`;
    else if (st.tab === "blackboard") {
      const v = s.view; const keys = Object.keys(v.board);
      body = `<div class="cpane">${H3("Shared blackboard · latest note per key")}` +
        (keys.length ? `<div class="bb">${keys.map((k) => { const n = v.board[k] as Ent; return `<span class="k">${esc(k)}</span><span>${esc(n.text)} <span class="hint">· ${esc(n.from)}</span></span>`; }).join("")}</div>` : `<div class="hint">Nothing yet. Agents write <code>NOTE key: text</code>. The board is a delay-backed unit; this view is a pure fold of it.</div>`) + `</div>`;
    } else if (st.tab === "latent") {
      const g = s.view.latent as Ent; const L = ((g.list as Value[] | undefined) ?? []) as Ent[];
      const refs = ((g.refusals as Value[] | undefined) ?? []) as Ent[];
      body = `<div class="cpane"><div class="hint" style="margin-bottom:8px">The latent unit: units agents wrote, held as <b>drafts</b> (no identity, not citable). Pure only, no powers, vetted by the graph and again by the host. Approving declares one: it gets a content id, and its old ticket forwards to it.</div>` +
        (L.length ? L.map((d) => draftCard(s, d)).join("") : `<div class="hint">No units authored yet.</div>`) +
        (refs.length ? H3(`Refused (${refs.length})`, "10px 0 4px") + refs.map((r) => `<div class="ref"><b>${esc(r.what)} ${esc(r.name)}</b> by ${esc(r.by)}: ${esc(r.reason)}</div>`).join("") : "") + `</div>`;
    } else if (st.tab === "log") {
      const log = s.view.log as Ent[];
      body = `<div class="cpane"><div class="hint" style="margin-bottom:6px">${log.length} entries · raw log (last 150). Chunks are the journal's content: what the reply door delivered per tick.</div>` +
        log.slice(-150).map((e) => `<div class="rawrow" style="--c:${COLOR[String(e.from ?? "user")] ?? "var(--ink)"}"><b>${esc(e.k)}</b> ${esc(e.from ?? e.by ?? "")} ${esc(String(e.text ?? e.name ?? e.out ?? "").replace(/\s+/g, " ").slice(0, 80))}</div>`).join("") + `</div>`;
    } else if (st.tab === "replay") {
      const edits = s.tape.ticks.filter((t) => t.edit).length;
      body = `<div class="cpane">
        <div class="hint" style="margin-bottom:8px">Every tick records what each door delivered. Replay feeds that tape to a <b>fresh store and engine</b> with the model and the unit runner switched off, and compares every tick's σ hash and effect list. Edits made in the workshop ride on the tape and are re-applied where they happened.</div>
        <div class="kv"><span>ticks on tape</span><span class="mono">${s.tape.ticks.length}</span></div>
        <div class="kv"><span>content edits on tape</span><span class="mono">${edits}</span></div>
        <div class="kv"><span>model calls this session</span><span class="mono">${s.modelCalls}</span></div>
        <div class="kv"><span>answered from cache</span><span class="mono">${s.cacheHits}</span></div>
        <div class="kv"><span>cache entries (prompt hashes)</span><span class="mono">${host.cache.size}</span></div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0">
          <button class="btn primary" id="doreplay">replay this session</button>
          <button class="btn" id="dorerun" title="start over and answer every ask from the cache; no model is called">re-run offline from cache</button></div>
        <div id="replayout">${st.replay ? `<div class="${st.replay.ok ? "tag good" : "tag bad"}" style="padding:4px 8px;white-space:normal">${esc(st.replay.text)}</div>` : ""}${st.rerun ? `<div class="${st.rerun.ok ? "tag good" : "tag warn"}" style="padding:4px 8px;margin-top:6px;white-space:normal">${esc(st.rerun.text)}</div>` : ""}</div>
        ${H3("Session file", "12px 0 4px")}
        <div style="display:flex;gap:6px"><button class="btn" id="expsess">export tape + cache</button>${host.importTape ? `<label class="btn" style="margin:0">import<input type="file" id="impsess" accept="application/json" style="display:none"></label>` : ""}</div>
        <div class="hint" style="margin-top:6px">The file holds the council's content, the tape and the reply cache. It never holds an API key.</div></div>`;
    } else {
      const store = s.store;
      const council = store.unit(s.loc.councilId).graph!;
      const agent = store.unit(s.loc.agentId).graph!;
      const row = (occ: string, p: { unit: string; pinned: boolean }) => {
        const u = store.unit(p.unit);
        return `<tr><td>${esc(occ)}</td><td>${esc(u.cls)} ${esc(short(p.unit, 6))}${p.pinned ? ' <span class="tag warn">pinned</span>' : ""}${u.powers.length ? " " + u.powers.map((x) => `<span class="tag">${esc(x)}</span>`).join("") : ""}</td></tr>`;
      };
      const last = s.tape.ticks[s.tape.ticks.length - 1];
      body = `<div class="cpane"><div class="kv"><span>council id</span><span class="mono">${esc(short(s.loc.councilId, 16))}</span></div>
        <div class="kv"><span>at the room</span><span class="mono">${esc(s.loc.councilPath)} ← ${esc(s.loc.taskEp)} · ${esc(s.loc.verdictEp)} · ${esc(s.loc.toolEp)}</span></div>
        <div class="kv"><span>last scoped σ hash</span><span class="mono">${esc(last ? last.sigmaHash.slice(0, 16) : "-")}</span></div>
        <div class="kv"><span>effects seen</span><span class="mono">${s.effectsSeen.length}</span></div>
        ${H3("Council interior", "10px 0 4px")}<table class="t">${Object.entries(council.panes).map(([o, p]) => row(o, p)).join("")}</table>
        ${H3("Inside one agent", "10px 0 4px")}<table class="t">${Object.entries(agent.panes).map(([o, p]) => row(o, p)).join("")}</table>
        <div class="hint" style="margin-top:8px">Agents share no variable. They are connected only by ports: each reads the log, the blackboard view and the gate, and writes one entry, notes and proposals. That loop goes through the ledgers, which are delays.</div></div>`;
    }
    $("right").innerHTML = `<div id="rtabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${st.tab === k ? "on" : ""}">${l}${k === "latent" && s && (((s.view.latent as Ent).list as Value[] | undefined) ?? []).length ? ` (${(((s.view.latent as Ent).list as Value[]) ?? []).length})` : ""}</button>`).join("")}</div><div class="scroll" id="rbody">${body}</div>`;
    $("right").querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab as typeof st.tab; st.dirty = true; }));
    wireRight();
  }

  function wireRight() {
    const s = S(); if (!s) return;
    const R = $("right");
    R.querySelectorAll<HTMLElement>("[data-src]").forEach((b) => (b.onclick = () => { const n = b.dataset.src!; st.open.has(n) ? st.open.delete(n) : st.open.add(n); st.dirty = true; }));
    R.querySelectorAll<HTMLElement>("[data-ap]").forEach((b) => (b.onclick = () => host.verdict("approve " + b.dataset.ap)));
    R.querySelectorAll<HTMLElement>("[data-rj]").forEach((b) => (b.onclick = () => host.verdict("reject " + b.dataset.rj)));
    R.querySelectorAll<HTMLElement>("[data-ws]").forEach((b) => (b.onclick = () => { host.nav?.unitToWorkshop?.(b.dataset.ws!); }));
    const rp = shadow.getElementById("doreplay");
    if (rp) rp.onclick = () => {
      const r = s.replay();
      st.replay = { ok: r.ok, text: r.ok ? `✓ bit-identical: ${r.ticks} ticks, every σ hash and effect list matched in a fresh engine. Final answer: ${r.finalAnswer.slice(0, 80)}` : `✗ ${r.reason}` };
      st.dirty = true;
    };
    const rr = shadow.getElementById("dorerun"); if (rr) rr.onclick = () => void rerunOffline();
    const ex = shadow.getElementById("expsess");
    if (ex) ex.onclick = () => download("council-session.json", JSON.stringify({ "@": "council-session/2", tape: s.exportTape(), cache: s.exportCache() }));
    const im = shadow.getElementById("impsess") as HTMLInputElement | null;
    if (im) im.onchange = async () => {
      const f = im.files?.[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (j["@"] !== "council-session/2") throw new Error("not a council-session/2 file");
        const msg = host.importTape!(j.tape as Tape, j.cache as Record<string, CacheRec>);
        st.replay = { ok: true, text: msg };
      } catch (e) { st.replay = { ok: false, text: "✗ " + (e as Error).message }; }
      st.dirty = true;
    };
  }
  function download(name: string, text: string) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
  }

  async function rerunOffline() {
    const first = S(); const task = host.tasks()[host.tasks().length - 1];
    if (!first) return;
    if (!task) { st.rerun = { ok: false, text: "nothing to re-run: give the council a task first" }; st.dirty = true; return; }
    // a fresh standalone council over the SAME tape content, answering every ask from the cache
    const { CouncilSession: CS } = await import("./council-core.js");
    const { session: b } = CS.fromTape(first.contentTape(), {
      backendFor: (r) => ({ id: first.usedBackend[r] ?? "offline", ask(_q, sink) { sink.done("offline"); } }),
      cache: new Map(host.cache), runner: first.runner,
    });
    b.submitTask(task);
    await b.settle();
    const sameAnswer = b.view.answer === first.view.answer;
    const flat = (ses: CouncilSession) => JSON.stringify(assemble(ses.view.log as Ent[]).map((i) => i.t === "msg" ? [i.m.from, i.m.n, i.m.think, i.m.out] : i.t === "result" ? [i.e.name, i.e.ok, i.e.value ?? i.e.error] : null));
    // only compare the part of the first session that this task produced
    const sameMsgs = flat(b) === flat(first) || host.tasks().length > 1;
    st.rerun = {
      ok: sameAnswer && b.modelCalls === 0,
      text: `re-run offline: ${b.modelCalls} model calls, ${b.cacheHits} answered from cache · same final answer: ${sameAnswer ? "yes" : "no"} · same messages and tool results: ${host.tasks().length > 1 ? "not compared (several tasks this session)" : sameMsgs ? "yes" : "no"} · tick boundaries follow arrival time in a live run, so the tape replay above is the exact record`,
    };
    st.dirty = true;
  }

  // ---------------------------------------------------------------- paint loop
  const paint = () => {
    st.raf = 0;
    if (st.dirty) {
      st.dirty = false;
      try { renderTop(); renderLeft(); renderMid(); renderRight(); } catch (e) { console.error("council render failed", e); }
    }
    st.raf = requestAnimationFrame(paint);
  };
  st.raf = requestAnimationFrame(paint);
  return {
    el, shadow,
    refresh() { st.dirty = true; },
    dispose() { cancelAnimationFrame(st.raf); el.remove(); },
  };
}
