// @ts-nocheck
// Hermione + NTDB Bag Suite (`◈ bag`) — Non-neural associative self-learning database inside Eidola (_ag)
import { Surface, esc } from "./kit-lib.js";
import { BAG } from "./bag-store.js";

const BAG_CSS = `
.main{flex-direction:row}
.left{width:360px;flex:0 0 auto;padding:14px 16px;border-right:1px solid var(--edge);background:var(--bg1);overflow:auto;display:flex;flex-direction:column;gap:12px}
.mid{flex:1;min-width:0;padding:16px 20px;overflow:auto;display:flex;flex-direction:column;gap:14px}
.bag-card{border:1px solid var(--edge);border-radius:10px;padding:11px 13px;background:rgba(30,27,24,.72)}
.bag-card h4{margin:0 0 7px;font:600 11px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--ink3);display:flex;align-items:center;justify-content:space-between}
.tier-pill{font:600 10.5px var(--mono);padding:2px 8px;border-radius:999px;border:1px solid var(--edge)}
.tier-pill.disk{color:#6ee7b7;border-color:rgba(110,231,183,.45);background:rgba(16,185,129,.12)}
.tier-pill.idb{color:#fde68a;border-color:rgba(251,191,36,.45);background:rgba(251,191,36,.10)}
.dropzone{border:1.5px dashed rgba(251,191,36,.4);border-radius:10px;padding:12px;text-align:center;background:rgba(251,191,36,.04);cursor:pointer;transition:border-color .15s,background .15s}
.dropzone:hover,.dropzone.over{border-color:var(--amber);background:rgba(251,191,36,.10)}
.bag-in,.bag-ta{width:100%;background:#181513;border:1px solid var(--edge);border-radius:8px;color:var(--ink);font:12px var(--mono);padding:7px 9px;outline:none}
.bag-in:focus,.bag-ta:focus{border-color:var(--amber)}
.bag-ta{min-height:74px;resize:vertical;font-family:var(--sans);line-height:1.45}
.hit{border:1px solid var(--edge);border-radius:9px;padding:9px 11px;background:rgba(38,34,31,.68);margin-bottom:7px}
.hit-hd{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:4px;font:11.5px var(--mono)}
.src-tag{font:700 10px var(--mono);padding:1px 6px;border-radius:5px}
.src-tag.both{color:#6ee7b7;background:rgba(16,185,129,.15);border:1px solid rgba(110,231,183,.4)}
.src-tag.clerk{color:#93c5fd;background:rgba(59,130,246,.15);border:1px solid rgba(147,197,253,.4)}
.src-tag.cortex{color:#f9a8d4;background:rgba(236,72,153,.15);border:1px solid rgba(249,168,212,.45)}
.pres-tag{font:10px var(--mono);padding:0 6px;border-radius:999px;border:1px solid var(--edge);color:var(--ink3)}
.pres-tag.vaulted{color:#c4b5fd;border-color:rgba(196,181,253,.4)}
.hit-prev{font:12.5px/1.5 var(--sans);color:var(--ink2)}
.tower-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:9px}
.tower{border:1px solid rgba(251,191,36,.32);border-radius:9px;padding:9px 11px;background:rgba(251,191,36,.05)}
.tower b{font:600 12px var(--mono);color:var(--amber)}
.chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.chip{font:10.5px var(--mono);padding:2px 7px;border-radius:999px;border:1px solid var(--edge);background:rgba(0,0,0,.22);color:var(--ink2);cursor:pointer}
.chip:hover{border-color:var(--amber);color:var(--amber)}
.ans-box{background:#161311;border:1px solid rgba(251,191,36,.35);border-radius:9px;padding:10px 12px;font:12px/1.55 var(--mono);color:var(--ink);white-space:pre-wrap}
.kv-row{display:flex;gap:12px;flex-wrap:wrap;font:11.5px var(--mono);color:var(--ink2)}
.kv-row span b{color:var(--amber)}
`;

const STARTER_DOCS = [
  {
    name: "boat-log.md",
    text: "Harbor Log — Bergen Fjord:\nChecked the canvas mainsail, brass compass, and bilge pump before dawn. Docked beside the wooden pier in calm swell.",
  },
  {
    name: "marina-invoice.csv",
    text: "item,cost_nok,category,notes\nMooring berth B12,1850,harbor,winter slip Bergen\nCanvas sail patch,620,rigging,mainsail seam repair\nBrass compass oil,190,navigation,binnacle refill",
  },
  {
    name: "contacts.json",
    text: JSON.stringify({
      harbor_master: { name: "Astrid Lind", vhf_channel: 12, port: "Bergen Bryggen" },
      sailmaker: { name: "Olav Holm", specialty: "canvas mainsail & storm jib" },
    }, null, 2),
  },
  {
    name: "synth-patch-notes.md",
    text: "Modular Synth Patch 07:\nLow-pass ladder filter cutoff modulated by slow LFO sine wave at 0.35 Hz, warm tape saturation on reverb tail.",
  },
  {
    name: "dsp-coeffs.json",
    text: JSON.stringify({
      filter: "4-pole ladder lowpass",
      resonance: 0.72,
      lfo_hz: 0.35,
      reverb_decay_s: 3.8,
    }, null, 2),
  },
];

class BagSurface extends Surface {
  suiteId = "bag";
  css = BAG_CSS;
  st = null;
  lastSearch = { q: "", results: [], outcome: null, tier: "browser-idb" };
  lastAsk = { q: "", text: "", intent: "" };
  msg = "";

  status() {
    return { ok: true, why: "" };
  }

  build(root) {
    root.innerHTML = `<div class="top">
      <h2>◈ Hermione · NTDB Bag <small style="font-weight:400;color:var(--ink3);font-size:12px">Clerk FTS + Learned Intron Cortex</small></h2>
      <span id="tier-pill" class="tier-pill idb">probing…</span>
      <span class="stat" id="bag-stat"></span>
      <span class="sp"></span>
      <button id="b-rig" class="pri" title="Install live wired Hermione Bag panes onto the Free Field">+ Place Bag Rig on Field</button>
      <button id="b-probe" title="Re-check local Hermione Python companion on /eidola/bag">↻ Sync Tier</button>
      <button id="b-home">⌂ Home</button>
      <button id="b-field">◇ Field</button>
    </div>
    <div class="main">
      <div class="left">
        <div class="bag-card">
          <h4>1. Drop Anything In <small>schema-free Ledger</small></h4>
          <div class="dropzone" id="dz">
            <div style="font:600 12.5px var(--sans);color:var(--amber)">⇣ Drop files here or click to pick</div>
            <div style="font:11px var(--mono);color:var(--ink3);margin-top:3px">.md · .txt · .csv · .json · .html · code</div>
            <input type="file" id="dz-in" multiple style="display:none"/>
          </div>
          <div style="margin-top:9px;display:flex;gap:6px">
            <input class="bag-in" id="n-name" placeholder="filename (same name = revision!)" value="note.md" style="flex:1"/>
            <input class="bag-in" id="n-vault" placeholder="vault_id (optional)" style="width:128px" title="Tag external vault/drive ID (Iteration 1b)"/>
          </div>
          <textarea class="bag-ta" id="n-text" style="margin-top:6px" placeholder="Write or paste a note, snippet, CSV, or JSON… Re-saving the same filename links parent_id and inherits learned intron weights!"></textarea>
          <div class="row" style="margin-top:7px;justify-content:space-between">
            <button class="sm pri" id="b-drop">+ Drop into Bag</button>
            <button class="sm" id="b-seed" title="Load 5 cross-format files (boat-log.md, marina-invoice.csv, contacts.json, synth-patch, dsp.json)">★ Seed Demo Corpus</button>
          </div>
        </div>

        <div class="bag-card">
          <h4>2. Metabolism &amp; NTDB <small>compacts on idle</small></h4>
          <div id="bag-kv" class="kv-row"></div>
          <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px">
            <button class="sm" id="b-cons" title="Blend active fast weights (w_fast) into stable slow weights (w_slow)">⟳ Consolidate</button>
            <button class="sm pri" id="b-dream" title="Spherical k-means over w_slow — precipitates cross-format NTDB Towers with zero schema!">✦ Dream Towers</button>
            <button class="sm" id="b-codeword" title="Demo: teach codeword 'sparrow' -> boat-log.md, revise boat-log.md, and search 'sparrow'!">⚡ Test Codeword + Edit Lineage</button>
          </div>
          <div class="note" style="margin-top:7px">Sacred Contract: <b>The Ledger is truth.</b> Clerk (exact) teaches Cortex (128-d BLAKE2b signed feature vectors + 2048-bit Bloom bonus) on every query.</div>
        </div>

        <div class="bag-card">
          <h4>Recent Ledger Heads <small id="head-cnt"></small></h4>
          <div id="heads-list" style="max-height:210px;overflow:auto;font:11px/1.55 var(--mono);color:var(--ink2)"></div>
        </div>
      </div>

      <div class="mid">
        <div class="bag-card">
          <h4>Race Search · Clerk (<code>|</code>) vs Learned Intron Cortex (<code>~</code>) vs Both (<code>=</code>)</h4>
          <form id="f-find" style="display:flex;gap:8px">
            <input class="bag-in" id="q-find" placeholder="Search literal words, typos ('hermoine', 'mainsial'), or taught codewords ('sparrow')…" style="flex:1;font-size:13px"/>
            <button type="submit" class="pri">Search Race</button>
          </form>
          <div id="race-meta" style="margin-top:6px;font:11px var(--mono);color:var(--ink3)"></div>
          <div id="race-hits" style="margin-top:8px"></div>
        </div>

        <div class="bag-card">
          <h4>Computed Voice · Ask Hermione <small>deterministic · zero LLM hallucination</small></h4>
          <form id="f-ask" style="display:flex;gap:8px">
            <input class="bag-in" id="q-ask" placeholder="Ask about additions, recent interests, negative-space gaps, versions, or unplugged vaults…" style="flex:1"/>
            <button type="submit">Ask</button>
          </form>
          <div class="chips" id="ask-chips">
            <span class="chip" data-ask="what did I add this week">What did I add?</span>
            <span class="chip" data-ask="what have I been into lately">What have I been into?</span>
            <span class="chip" data-ask="what am I missing">What am I missing? (Gaps)</span>
            <span class="chip" data-ask="versions of files">Versions &amp; Lineage</span>
            <span class="chip" data-ask="what's unplugged">Whereabouts / Vaults</span>
            <span class="chip" data-ask="how big is the bag">Bag &amp; Intron Size</span>
          </div>
          <div id="ask-out" style="margin-top:8px"></div>
        </div>

        <div class="bag-card">
          <h4>Emergent NTDB Towers &amp; Negative-Space Map <small>precipitated across formats</small></h4>
          <div id="towers-out"></div>
          <div id="gaps-out" style="margin-top:10px"></div>
        </div>
      </div>
    </div>`;

    this.$("#b-home").onclick = () => this.host.home?.openSuite ? this.host.home.openSuite("home") : this.host.nav.home();
    this.$("#b-field").onclick = () => this.host.nav.home();
    this.$("#b-probe").onclick = async () => {
      await BAG.probeRemote(true);
      await this.reloadStatus("Tier synced");
    };
    this.$("#b-rig").onclick = () => this.installFieldRig();

    const dz = this.$("#dz");
    const dzIn = this.$("#dz-in");
    dz.onclick = () => dzIn.click();
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); };
    dz.ondragleave = () => dz.classList.remove("over");
    dz.ondrop = async (e) => {
      e.preventDefault();
      dz.classList.remove("over");
      const files = [...(e.dataTransfer?.files || [])];
      await this.ingestFiles(files);
    };
    dzIn.onchange = async () => {
      const files = [...(dzIn.files || [])];
      dzIn.value = "";
      await this.ingestFiles(files);
    };

    this.$("#b-drop").onclick = async () => {
      const name = this.$("#n-name").value.trim() || "note.md";
      const vault_id = this.$("#n-vault").value.trim();
      const text = this.$("#n-text").value;
      if (!text.trim()) { this.setStat("Write some text first"); return; }
      const r = await BAG.ingest({ text, name, vault_id });
      this.$("#n-text").value = "";
      const revTag = r.revisions ? ` (revision! inherited ${r.inherited ?? 0} introns)` : r.duplicate ? " (exact duplicate skipped)" : "";
      await this.reloadStatus(`Dropped ${name}${revTag}`);
    };

    this.$("#b-seed").onclick = async () => {
      let added = 0;
      for (const doc of STARTER_DOCS) {
        const r = await BAG.ingest({ text: doc.text, name: doc.name });
        if (r.ingested) added++;
      }
      await BAG.dream(2);
      await this.reloadStatus(`Seeded ${added} cross-format files & dreamt 2 NTDB Towers`);
      await this.runSearch("bergen canvas mainsail");
    };

    this.$("#b-cons").onclick = async () => {
      const r = await BAG.consolidate();
      await this.reloadStatus(`Consolidated ${r.consolidated ?? 0} active introns into slow weights`);
    };

    this.$("#b-dream").onclick = async () => {
      const r = await BAG.dream(4);
      await this.reloadStatus(`Dreamt ${(r.towers || []).length} cross-format NTDB Towers`);
    };

    this.$("#b-codeword").onclick = async () => {
      // Ensure boat-log exists, teach codeword 'sparrow', edit boat-log, then search 'sparrow'
      await BAG.ingest({ text: STARTER_DOCS[0].text, name: "boat-log.md" });
      await BAG.teach("sparrow", "boat-log.md", 8);
      await BAG.ingest({
        text: STARTER_DOCS[0].text + "\n\nRevision 2: Tightened starboard turnbuckle and stowed storm lantern.",
        name: "boat-log.md",
      });
      this.$("#q-find").value = "sparrow";
      const res = await BAG.find("sparrow", 8, false);
      this.lastSearch = { q: "sparrow", ...res };
      await this.reloadStatus("Taught codeword 'sparrow' → revised boat-log.md → weights inherited!");
    };

    this.$("#f-find").onsubmit = async (e) => {
      e.preventDefault();
      await this.runSearch(this.$("#q-find").value);
    };

    this.$("#f-ask").onsubmit = async (e) => {
      e.preventDefault();
      await this.runAsk(this.$("#q-ask").value);
    };

    root.addEventListener("click", async (e) => {
      const chip = e.target.closest("[data-ask]");
      if (chip) {
        const q = chip.dataset.ask;
        this.$("#q-ask").value = q;
        await this.runAsk(q);
        return;
      }
      const teachBtn = e.target.closest("[data-teach]");
      if (teachBtn) {
        const cid = teachBtn.dataset.teach;
        const q = this.$("#q-find").value.trim() || prompt("Codeword or phrase to associate with this chunk:");
        if (q) {
          await BAG.teach(q, cid, 7);
          await this.reloadStatus(`Taught Cortex association '${q}' → ${cid}`);
        }
        return;
      }
      const headEl = e.target.closest("[data-open-head]");
      if (headEl) {
        const name = headEl.dataset.openHead;
        const imp = await BAG.recordImplicitSelection(name);
        if (imp.learned) {
          this.$("#q-find").value = imp.query;
          await this.runSearch(imp.query);
          this.setStat(`⚡ Learned implicit link: '${imp.query}' → ${name}`);
        } else {
          this.$("#q-find").value = name.replace(/\.[^.]+$/, "");
          await this.runSearch(this.$("#q-find").value);
        }
        return;
      }
      const placeBtn = e.target.closest("[data-place-q]");
      if (placeBtn) {
        const q = placeBtn.dataset.placeQ;
        this.placeFindBox(q);
      }
    });

    void this.reloadStatus();
  }

  async ingestFiles(files) {
    if (!files.length) return;
    const vault_id = this.$("#n-vault").value.trim();
    let count = 0, revs = 0;
    for (const f of files) {
      const text = await f.text();
      const r = await BAG.ingest({ text, name: f.name, vault_id });
      if (r.ingested) count++;
      if (r.revisions) revs++;
    }
    await this.reloadStatus(`Ingested ${count} file${count === 1 ? "" : "s"}${revs ? ` (${revs} revision${revs === 1 ? "" : "s"})` : ""}`);
  }

  async runSearch(q) {
    const query = String(q || "").trim();
    if (!query) return;
    const res = await BAG.find(query, 10, true);
    this.lastSearch = { q: query, ...res };
    await this.reloadStatus();
  }

  async runAsk(q) {
    const question = String(q || "").trim();
    const ans = await BAG.ask(question);
    this.lastAsk = { q: question, ...ans };
    this.paint();
  }

  setStat(s) {
    this.msg = s;
    const el = this.$("#bag-stat");
    if (el) el.textContent = s;
  }

  async reloadStatus(msg) {
    if (msg) this.msg = msg;
    this.st = await BAG.status();
    this.paint();
  }

  placeFindBox(query) {
    const q = String(query || this.lastSearch.q || "bergen").trim();
    const occ = this.host.addUnit ? null : null;
    const installed = this.host.install({
      panes: {
        find: {
          pane: { unit: this.libUnitId("bagfind"), mem: null, config: q, pinned: false },
          kind: "bagfind",
          label: `bag: ${q}`,
          w: 360,
          h: 220,
        },
      },
      wires: [],
    }, `place bag find (${q})`);
    if (installed) {
      this.host.say(`placed Hermione find box for '${q}'`, "ok");
      this.host.nav.home();
    }
  }

  libUnitId(id) {
    return this.host.home?.putStarter ? this.host.home.putStarter(id) : "";
  }

  installFieldRig() {
    if (typeof window !== "undefined" && window.eidolaBridge?.installBagRig) {
      window.eidolaBridge.installBagRig();
      return;
    }
    this.host.nav.home();
  }

  paint() {
    if (!this.sh || !this.st) return;
    const st = this.st;
    const pill = this.$("#tier-pill");
    const isDisk = st.tier === "hermione-disk";
    pill.className = `tier-pill ${isDisk ? "disk" : "idb"}`;
    pill.textContent = isDisk ? "● hermione-disk (Python FTS5 + Numpy)" : "● browser-idb (Standalone IndexedDB)";
    this.$("#bag-stat").textContent = this.msg || "";

    const led = st.ledger || { entries: 0, bytes: 0, revisions: 0 };
    const cx = st.cortex || { introns: 0, bytes: 0 };
    const ev = st.evaluate || { queries: 0 };
    this.$("#bag-kv").innerHTML =
      `<span><b>${led.entries ?? 0}</b> entries</span>` +
      `<span><b>${cx.introns ?? 0}</b> introns</span>` +
      `<span><b>${led.revisions ?? 0}</b> revisions</span>` +
      `<span><b>${st.queries_logged ?? 0}</b> races</span>` +
      (ev.queries ? `<span>recall <b>${Math.round((ev.recall_at_k || 0) * 100)}%</b></span>` : "");

    const heads = st.heads || [];
    this.$("#head-cnt").textContent = `${heads.length} current`;
    this.$("#heads-list").innerHTML = heads.length
      ? heads.map((h) =>
          `<div data-open-head="${esc(h.name)}" style="display:flex;justify-content:space-between;gap:6px;padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.04);cursor:pointer;border-radius:4px" title="Click to open/search (if you just had a missed search, Hermione quietly links that codeword here!)">
            <span style="color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(h.entry_id)}">${esc(h.name)}${h.parent_id ? ` <span style="color:#a78bfa" title="Revision of ${esc(h.parent_id)}">↻rev</span>` : ""}</span>
            <span class="pres-tag ${h.presence === "vaulted" ? "vaulted" : ""}">${esc(h.where || h.presence)}</span>
          </div>`
        ).join("")
      : `<div style="color:var(--ink4)">Bag is empty — drop files or click ★ Seed Demo Corpus.</div>`;

    // Search results
    const sr = this.lastSearch;
    if (sr.outcome) {
      const o = sr.outcome;
      this.$("#race-meta").innerHTML =
        `Query <code>${esc(sr.q)}</code> · Clerk <b>${o.clerk_ids?.length ?? 0}</b> (${(o.ms_clerk ?? 0).toFixed(1)} ms) · Cortex <b>${o.cortex_ids?.length ?? 0}</b> (${(o.ms_cortex ?? 0).toFixed(1)} ms) · Overlap <b>${o.overlap?.length ?? 0}</b> · Cortex-only verified <b>${o.cortex_only_verified?.length ?? 0}</b> ` +
        `<button class="sm" data-place-q="${esc(sr.q)}" style="margin-left:8px">+ Pin Search Box on Field</button>`;
    } else {
      this.$("#race-meta").textContent = "Every search races exact Clerk lookup against 128-d Intron Cortex associations — and teaches Cortex automatically.";
    }

    this.$("#race-hits").innerHTML = sr.results?.length
      ? sr.results.map((r) => {
          const badgeLabel = r.source === "both" ? "= both" : r.source === "clerk" ? "| clerk" : "~ cortex";
          return `<div class="hit">
            <div class="hit-hd">
              <span class="src-tag ${esc(r.source)}">${badgeLabel}</span>
              <b style="color:var(--ink)">${esc(r.name)}</b>
              <code style="color:var(--ink4);font-size:10px">${esc(r.chunk_id)}</code>
              ${r.parent_id ? `<span class="pres-tag" style="color:#c4b5fd">↻ lineage:${esc(r.parent_id.slice(0, 8))}</span>` : ""}
              <span class="pres-tag ${r.reachable ? "" : "vaulted"}">${esc(r.where || r.presence)}</span>
              <span style="margin-left:auto"></span>
              <button class="sm" data-teach="${esc(r.chunk_id)}" title="Reinforce current query -> this chunk's fast weights">⚡ Teach</button>
            </div>
            <div class="hit-prev">${esc(r.preview || "")}</div>
          </div>`;
        }).join("")
      : (sr.q ? `<div style="font:12px var(--mono);color:var(--ink4)">No matches yet — logged to Negative-Space Map if repeated.</div>` : "");

    // Ask output
    this.$("#ask-out").innerHTML = this.lastAsk.text
      ? `<div class="ans-box"><div style="font:600 10px var(--mono);color:var(--amber);margin-bottom:4px">INTENT: ${esc(this.lastAsk.intent)} · COMPUTED</div>${esc(this.lastAsk.text)}</div>`
      : "";

    // Towers & Gaps
    const towers = st.towers || [];
    this.$("#towers-out").innerHTML = towers.length
      ? `<div class="tower-grid">` + towers.map((t) =>
          `<div class="tower">
            <div style="display:flex;justify-content:space-between"><b>Tower #${t.tower}</b><span style="font:10.5px var(--mono);color:var(--ink3)">${t.size} intron${t.size === 1 ? "" : "s"}</span></div>
            <div class="chips">${(t.terms || []).map((w) => `<span class="chip" onclick="this.closest('.mid').querySelector('#q-find').value='${esc(w)}'">${esc(w)}</span>`).join("")}</div>
            <div style="margin-top:6px;font:10.5px var(--mono);color:var(--ink3)">Files: ${(t.files || []).map(esc).join(", ")}</div>
          </div>`
        ).join("") + `</div>`
      : `<div style="font:12px var(--mono);color:var(--ink4)">No towers dreamt yet — add files and click <b>✦ Dream Towers</b> to cluster slow weights across formats.</div>`;

    const gaps = st.gaps || [];
    const learned = st.learned || [];
    let gapHtml = "";
    if (gaps.length) {
      gapHtml += `<div style="font:11.5px var(--mono);color:#fda4af;margin-top:4px"><b>Negative-Space Holes (repeated empty queries):</b> ` +
        gaps.map(([qq, n]) => `<code>${esc(qq)} (${n}×)</code>`).join(" · ") + `</div>`;
    }
    if (learned.length) {
      gapHtml += `<div style="font:11.5px var(--mono);color:#6ee7b7;margin-top:4px"><b>Learned Codewords (w_fast confident &gt; 0.35):</b> ` +
        learned.map(([qq, n]) => `<code>${esc(qq)} (${n}×)</code>`).join(" · ") + `</div>`;
    }
    this.$("#gaps-out").innerHTML = gapHtml;
  }

  update() {
    if (this.st) this.paint();
  }
}

export const bagSuite = {
  id: "bag",
  name: "Hermione Bag",
  glyph: "◈",
  tab: "Bag",
  blurb: "Hermione + NTDB self-learning associative bag: Clerk FTS + 128-d Intron Cortex, edit lineage inheritance, emergent cross-format Towers, negative-space gaps & external Vault shadow index.",
  installed: () => true,
  install: () => [],
  attach: (h) => new BagSurface(h),
  chipPath: () => null,
};
