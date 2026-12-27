// @ts-nocheck
import { ROLES } from "./council-core.js";
import { remoteBackend } from "./council-models.js";
import { SettingsError } from "./settings.js";

var esc2 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
var STYLE = `
.stbg{position:fixed;inset:0;background:rgba(0,0,0,.62);z-index:200;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:4vh 12px;
font:13px/1.45 'Inter',ui-sans-serif,system-ui,sans-serif;color:#e7e5e4}
.stbox{background:#2a2623;border:1px solid rgba(120,113,108,.35);border-radius:12px;width:min(780px,100%);padding:16px 20px 18px;box-shadow:0 30px 80px -20px #000}
.stbox h2{font:600 13px 'SF Mono',ui-monospace,monospace;letter-spacing:.3em;color:#fbbf24;display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.stbox h3{font:600 10px 'SF Mono',ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:#a8a29e;margin:16px 0 6px;display:flex;gap:8px;align-items:center}
.stbox h3 em{font-style:normal;letter-spacing:0;text-transform:none;font-weight:400;font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid rgba(120,113,108,.35);color:#a8a29e}
.stbox h3 em.content{color:#fbbf24;border-color:rgba(251,191,36,.5)} .stbox h3 em.secret{color:#fb7185;border-color:rgba(251,113,133,.5)} .stbox h3 em.pref{color:#93c5fd;border-color:rgba(147,197,253,.4)}
.stbox label{display:block;font-size:11.5px;color:#a8a29e;margin:7px 0 2px}
.stbox input,.stbox select,.stbox textarea{width:100%;font:inherit;color:#e7e5e4;background:#292524;border:1px solid rgba(120,113,108,.3);border-radius:6px;padding:5px 8px}
.stbox input:focus,.stbox select:focus,.stbox textarea:focus{outline:none;border-color:rgba(251,191,36,.6)}
.stbox .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.stbox .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.stbox .btn{font:inherit;padding:4px 11px;border:1px solid rgba(120,113,108,.35);border-radius:7px;background:#292524;color:#e7e5e4;cursor:pointer}
.stbox .btn:hover{border-color:rgba(251,191,36,.55)} .stbox .btn.pri{background:#7c4a03;border-color:#b45309;color:#fff}
.stbox .btn.dng{color:#fb7185;border-color:rgba(251,113,133,.4)} .stbox .btn.on{border-color:#fbbf24;color:#fbbf24}
.stbox .btn[disabled]{opacity:.4;cursor:default}
.stbox .row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px}
.stbox .note{position:static;z-index:auto;pointer-events:auto;font-size:11.5px;line-height:1.5;color:#78716c;margin-top:4px}
.stbox .prof{border:1px solid rgba(120,113,108,.28);border-radius:9px;padding:8px 10px;margin-bottom:8px;background:#211e1c}
.stbox .prof.act{border-color:rgba(251,191,36,.45)}
.stbox .prof .hd{display:flex;gap:8px;align-items:center;font-weight:600}
.stbox .ok{color:#34d399}.stbox .no{color:#fb7185}
.stbox .msg{min-height:16px;font-size:12px;margin-top:8px}
.stbox .seg{display:inline-flex;border:1px solid rgba(120,113,108,.35);border-radius:7px;overflow:hidden}
.stbox .seg button{font:inherit;padding:4px 14px;background:#292524;color:#a8a29e;border:none;border-radius:0;cursor:pointer}
.stbox .seg button.on{background:#7c4a03;color:#fff}
`;
export function openSettings(host) {
  const parent = host.parent ?? document.body;
  document.getElementById("st-root")?.remove();
  const bg = document.createElement("div");
  bg.className = "stbg";
  bg.id = "st-root";
  const st = document.createElement("style");
  st.textContent = STYLE;
  bg.appendChild(st);
  const box = document.createElement("div");
  box.className = "stbox";
  bg.appendChild(box);
  parent.appendChild(bg);
  const S = host.settings;
  let msg = null;
  let contentMsg = null;
  const close = () => {
    bg.remove();
    host.onClose?.();
  };
  const changed = () => {
    host.onChange?.();
  };
  const say = (t, ok = true) => {
    msg = { t, ok };
  };
  const render = () => {
    const keep = box.scrollTop;
    const active = document.activeElement;
    const focusId = active && box.contains(active) ? active.id : "";
    const P4 = S.prefs;
    const eff = (r) => S.describeFor(r);
    const content = host.content?.() ?? null;
    box.innerHTML = `
    <h2>SETTINGS <button class="btn" id="st-close">close \u238B</button></h2>
    <div class="note">Three kinds of setting live here, and the labels say which. Nothing under <em>secret</em> or <em>preference</em> is ever part of a workspace, a unit, a hash, a tape or an export.</div>

    <h3>Who answers <em class="pref">preference</em></h3>
    <div class="row"><div class="seg" id="st-mode"><button data-mode="mock" class="${P4.mode === "mock" ? "on" : ""}">mock \xB7 offline, scripted</button><button data-mode="live" class="${P4.mode === "live" ? "on" : ""}">live \xB7 real models</button></div>
      <span class="note" style="margin:0">${P4.mode === "mock" ? "The mock is a scripted stand-in for a model. It needs no key." : "Live asks the profiles below. Anything you send leaves this browser for that endpoint."}</span></div>

    <h3>Model profiles <em class="secret">keys are secret</em> <em class="pref">the rest is preference</em></h3>
    ${P4.profiles.map((p) => profCard(p, P4.active === p.id, S.hasKey(p.id))).join("")}
    <div class="row">
      <button class="btn" data-preset="anthropic">+ Anthropic</button>
      <button class="btn" data-preset="openai">+ OpenAI</button>
      <button class="btn" data-preset="gemini">+ Gemini</button>
      <button class="btn" data-preset="openrouter">+ OpenRouter</button>
      <button class="btn" data-preset="ollama">+ Ollama (local)</button>
      <button class="btn" data-preset="lmstudio">+ LM Studio</button>
    </div>
    <div class="note">An endpoint must allow cross-origin requests from this page. Cloud endpoints need a key; local servers (Ollama, LM Studio) usually need none. Keys are stored in a separate browser-only record and sent only to their own profile's endpoint.</div>

    <h3>Model per agent <em class="pref">preference</em></h3>
    <div class="g3">${["omnibar", "make", ...ROLES].map((r) => `<div><label for="st-ag-${r}">${r}${r === "omnibar" ? " · Home AI" : r === "make" ? " · chip author" : ""}</label><select id="st-ag-${r}" data-agent="${r}">
      <option value="default">default (${esc2(S.activeProfile?.name ?? "\u2014")})</option>
      ${P4.profiles.map((p) => `<option value="${esc2(p.id)}" ${P4.agents[r] === p.id ? "selected" : ""}>${esc2(p.name)}</option>`).join("")}</select>
      <div class="note ${eff(r).mode === "missing" ? "no" : ""}">${esc2(eff(r).label)}</div></div>`).join("")}</div>

    ${content ? contentSection(content, contentMsg) : `<h3>Council content</h3><div class="note">No council in this workspace yet. Open the council suite and its limits and personas appear here.</div>`}

    <h3>This browser <em class="pref">preference</em></h3>
    <div class="g2"><div><label for="st-speed">ms between ticks while a council is moving</label><input id="st-speed" type="number" min="10" max="5000" value="${P4.speed}"></div></div>
    <div class="row"><button class="btn" id="st-export">export preferences (no keys)</button>
      <label class="btn" style="margin:0">import preferences<input type="file" id="st-import" accept="application/json" style="display:none"></label></div>

    <h3>Forget <em class="secret">secret</em></h3>
    <div class="row"><button class="btn dng" id="st-forget" ${S.keyCount() ? "" : "disabled"}>forget all keys${S.keyCount() ? ` (${S.keyCount()})` : ""}</button>
      <span class="note" style="margin:0">Removes every stored key from this browser. Profiles and preferences stay.</span></div>
    <div class="msg ${msg ? msg.ok ? "ok" : "no" : ""}" id="st-msg">${msg ? esc2(msg.t) : ""}</div>`;
    box.scrollTop = keep;
    if (focusId) box.querySelector("#" + CSS.escape(focusId))?.focus();
    wire2(content);
  };
  const profCard = (p, act, hasKey) => `
  <div class="prof ${act ? "act" : ""}" data-prof="${esc2(p.id)}">
    <div class="hd"><span>${esc2(p.name)}</span>${act ? '<span class="ok" style="font-weight:400">\xB7 default</span>' : ""}
      <span style="margin-left:auto;display:flex;gap:6px"><button class="btn" data-act="test">test</button>${act ? "" : `<button class="btn" data-act="active">make default</button>`}<button class="btn" data-act="remove">remove</button></span></div>
    <div class="g2"><div><label for="st-${p.id}-name">name</label><input id="st-${p.id}-name" data-f="name" value="${esc2(p.name)}"></div>
      <div><label for="st-${p.id}-kind">kind</label><select id="st-${p.id}-kind" data-f="kind"><option value="anthropic" ${p.kind === "anthropic" ? "selected" : ""}>Anthropic messages API</option><option value="openai" ${p.kind === "openai" ? "selected" : ""}>OpenAI-compatible chat completions</option></select></div></div>
    <label for="st-${p.id}-url">endpoint URL</label><input id="st-${p.id}-url" data-f="url" value="${esc2(p.url)}">
    <div class="g3"><div><label for="st-${p.id}-model">model</label><input id="st-${p.id}-model" data-f="model" value="${esc2(p.model)}"></div>
      <div><label for="st-${p.id}-temp">temperature (blank = provider default)</label><input id="st-${p.id}-temp" data-f="temperature" type="number" step="0.1" min="0" max="2" value="${p.temperature ?? ""}"></div>
      <div><label for="st-${p.id}-max">max tokens (blank = default)</label><input id="st-${p.id}-max" data-f="maxTokens" type="number" min="1" value="${p.maxTokens ?? ""}"></div></div>
    <label for="st-${p.id}-key">API key ${hasKey ? '<span class="ok">\xB7 stored in this browser</span>' : '<span class="no">\xB7 none</span>'}</label>
    <div class="row" style="margin-top:0"><input id="st-${p.id}-key" data-f="key" type="password" autocomplete="off" placeholder="${hasKey ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (type to replace)" : "paste a key"}" style="flex:1">
      <button class="btn" data-act="savekey">save key</button><button class="btn dng" data-act="dropkey" ${hasKey ? "" : "disabled"}>forget this key</button></div>
  </div>`;
  const contentSection = (c, m) => `
  <h3>Council content <em class="content">content \xB7 changes the council's identity</em></h3>
  <div class="note" style="margin-top:0">These live inside the council chip, in the workspace. Applying them is an edit like any other in the workshop: the council gets a new content id (now <code>${esc2(c.id.slice(0, 18))}</code>), a session recorded before the edit still replays.</div>
  <div class="g3" style="margin-top:6px">${[["maxRounds", "review rounds"], ["maxAsks", "model asks"], ["maxDrafts", "draft units"], ["maxBytes", "draft bytes"], ["maxRuns", "unit runs"], ["runMs", "kill a run after (ms)"]].map(([k, l]) => `<div><label for="st-c-${k}">${l}</label><input id="st-c-${k}" data-limit="${k}" type="number" min="1" value="${c.limits[k]}"></div>`).join("")}
    <div><label for="st-c-criticMay">critic may approve units</label><select id="st-c-criticMay" data-limit="criticMay"><option value="no" ${c.limits.criticMay ? "" : "selected"}>no, only me</option><option value="yes" ${c.limits.criticMay ? "selected" : ""}>yes (never its own)</option></select></div></div>
  ${ROLES.map((r) => `<label for="st-p-${r}">persona \xB7 ${r}</label><textarea id="st-p-${r}" data-persona="${r}" rows="2">${esc2(c.personas[r])}</textarea>`).join("")}
  <div class="row"><button class="btn pri" id="st-apply">apply to the council</button><span class="${m ? m.ok ? "ok" : "no" : ""}" id="st-cmsg">${m ? esc2(m.t) : ""}</span></div>`;
  const PRESETS = {
    anthropic: { name: "Anthropic", kind: "anthropic", url: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-4-5" },
    openai: { name: "OpenAI", kind: "openai", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
    gemini: { name: "Gemini (OpenAI API)", kind: "openai", url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", model: "gemini-2.5-flash" },
    openrouter: { name: "OpenRouter", kind: "openai", url: "https://openrouter.ai/api/v1/chat/completions", model: "anthropic/claude-3.5-sonnet" },
    ollama: { name: "Ollama (local)", kind: "openai", url: "http://localhost:11434/v1/chat/completions", model: "llama3.1" },
    lmstudio: { name: "LM Studio (local)", kind: "openai", url: "http://localhost:1234/v1/chat/completions", model: "local-model" }
  };
  const wire2 = (content) => {
    box.querySelector("#st-close").onclick = close;
    const guard = (f) => {
      try {
        f();
      } catch (e) {
        say((e instanceof SettingsError ? "" : "") + e.message, false);
      }
      render();
    };
    box.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => guard(() => {
      S.setMode(b.dataset.mode);
      say(`mode: ${b.dataset.mode}`);
      changed();
    }));
    box.querySelectorAll("[data-preset]").forEach((b) => b.onclick = () => guard(() => {
      const pr = PRESETS[b.dataset.preset] ?? PRESETS.ollama;
      const id2 = S.addProfile({ ...pr });
      say(`added ${pr.name} (${id2})`);
      changed();
    }));
    box.querySelectorAll(".prof").forEach((card) => {
      const id2 = card.dataset.prof;
      card.querySelectorAll("[data-f]").forEach((inp) => {
        if (inp.dataset.f === "key") return;
        inp.onchange = () => guard(() => {
          const f = inp.dataset.f;
          const v = inp.value;
          const patch = {};
          if (f === "temperature") patch[f] = v === "" ? void 0 : Number(v);
          else if (f === "maxTokens") patch[f] = v === "" ? void 0 : Number(v);
          else patch[f] = v;
          S.updateProfile(id2, patch);
          say("saved");
          changed();
        });
      });
      card.querySelectorAll("[data-act]").forEach((b) => b.onclick = () => {
        const a = b.dataset.act;
        if (a === "test") {
          const p = S.profile(id2);
          if (!p) return;
          const t0 = performance.now();
          say(`testing ${p.name}…`);
          render();
          const be = remoteBackend({ kind: p.kind, url: p.url, model: p.model, key: S.keyOf(p.id), maxTokens: 12 });
          let got = "";
          be.ask({ prompt: "Reply with the single word OK." }, {
            piece: (x) => { if (x?.k === "out") got += x.text; },
            done: (err) => {
              const ms = Math.round(performance.now() - t0);
              if (err) say(`${p.name} failed (${ms} ms): ${err}`, false);
              else say(`${p.name} responded in ${ms} ms: "${got.trim().slice(0, 40) || "ok"}"`, true);
              render();
            }
          });
          return;
        }
        guard(() => {
          if (a === "active") {
            S.setActive(id2);
            say("default profile changed");
            changed();
          } else if (a === "remove") {
            S.removeProfile(id2);
            say("profile removed (and its key)");
            changed();
          } else if (a === "dropkey") {
            S.forgetKeys(id2);
            say("key forgotten");
            changed();
          } else if (a === "savekey") {
            const inp = card.querySelector("[data-f=key]");
            if (!inp.value.trim()) throw new Error("paste a key first");
            S.updateProfile(id2, {}, inp.value);
            inp.value = "";
            say("key stored in this browser only");
            changed();
          }
        });
      });
    });
    box.querySelectorAll("[data-agent]").forEach((sel) => sel.onchange = () => guard(() => {
      S.setAgent(sel.dataset.agent, sel.value);
      say(`${sel.dataset.agent}: ${S.describeFor(sel.dataset.agent).label}`);
      changed();
    }));
    box.querySelector("#st-speed").onchange = (e) => guard(() => {
      S.setSpeed(Number(e.target.value));
      say("speed saved");
      changed();
    });
    box.querySelector("#st-forget").onclick = () => guard(() => {
      S.forgetKeys();
      say("all keys forgotten from this browser");
      changed();
    });
    box.querySelector("#st-export").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([S.exportPrefs()], { type: "application/json" }));
      a.download = "eidola-settings.json";
      a.click();
    };
    box.querySelector("#st-import").onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        S.importPrefs(await f.text());
        say("preferences imported (keys are never in a preference file)");
        changed();
      } catch (err) {
        say(err.message, false);
      }
      render();
    };
    if (content) {
      box.querySelector("#st-apply").onclick = () => {
        const limits = {};
        box.querySelectorAll("[data-limit]").forEach((el) => {
          const k = el.dataset.limit;
          if (k === "criticMay") limits.criticMay = el.value === "yes";
          else {
            const n = Number(el.value);
            if (Number.isFinite(n) && n >= 1) limits[k] = Math.floor(n);
          }
        });
        const personas = {};
        box.querySelectorAll("[data-persona]").forEach((el) => {
          personas[el.dataset.persona] = el.value;
        });
        const r = content.apply({ limits, personas });
        contentMsg = { t: r.message, ok: r.ok };
        changed();
        render();
      };
    }
  };
  bg.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") close();
  });
  bg.addEventListener("mousedown", (e) => {
    if (e.target === bg) close();
  });
  render();
  box.querySelector("input,select,button")?.focus();
  return { close, el: box };
}

