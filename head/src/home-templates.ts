// @ts-nocheck
import { container, graph, leaf, pane, port, wire } from "../../core/src/index.js";
import { STARTER, putLib, unitOf } from "./library.js";
import { LANGS } from "./polyglot.js";

var lib = (store, id2) => putLib(store, STARTER.find((a) => a.id === id2));
var cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
export function titleFrom(text, drop, fallback) {
  let t = text.trim().replace(/[.!?]+$/, "");
  t = t.replace(/^(please\s+)?(i\s+want\s+(to\s+)?|i'd\s+like\s+(to\s+)?|can\s+you\s+|let\s+me\s+|make\s+(me\s+)?|give\s+me\s+|start\s+|keep\s+|create\s+|add\s+)/i, "");
  t = t.replace(drop, " ").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 4; i++) t = t.replace(/^(a|an|the|my|our|of|for|to|me|some|about|that|in)\b\s*/i, "").replace(/^[\s:;,.\-–—]+/, "");
  t = t.replace(/\s+(of|for|to|in|the|a)$/i, "");
  return cap(t.slice(0, 40)) || fallback;
}
var KNOWN_FEEDS = [
  [/\b(hn|hacker\s*news)\b/i, "Hacker News", "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30", { source: "HN", path: "hits", map: { id: "objectID", title: "title", link: "url", time: "created_at_i" } }],
  [/\btypescript\b/i, "TypeScript releases", "https://api.github.com/repos/microsoft/TypeScript/releases?per_page=8", { source: "TypeScript releases", map: { id: "id", title: "name", link: "html_url", time: "published_at", summary: "body" } }],
  [/\bmastodon\b/i, "Mastodon #opensource", "https://mastodon.social/api/v1/timelines/tag/opensource?limit=20", { source: "Mastodon #opensource", map: { id: "id", title: "content", link: "url", time: "created_at" } }]
];
var URLS = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,]*)?)/gi;
export const urlsIn = (text) => [...text.matchAll(URLS)].map((m) => /^https?:\/\//i.test(m[1]) ? m[1] : `https://${m[1]}`);
export const TEMPLATES_HOME = [
  {
    id: "chrome",
    name: "Chrome extension",
    glyph: "\u25E7",
    example: "a chrome extension",
    blurb: "A browser extension you can export and load: its files, its manifest, and a check that says what is missing.",
    match: /\b(chrome|browser)\s*(extension|add-?on|plugin)|\bextension\b/i,
    plan: () => ({
      template: "chrome",
      title: "Chrome extension",
      status: "view",
      params: {},
      says: "Open the Chrome extension builder: a starting extension (worker, content script, popup, options), its manifest, a check, and an export button.",
      boxes: ["5 file boxes", "manifest", "check", "bundle", "export button + export effect"]
    }),
    build: () => null
  },
  {
    id: "feed",
    name: "Feed",
    glyph: "\u224B",
    example: "a feed of hacker news",
    blurb: "Reads the sites you name every ten minutes and shows their newest items together.",
    match: /\b(feed|news|rss|headlines|blogs?|updates from|releases)\b/i,
    plan: (text) => {
      const src = [];
      for (const [re, name, url, cfg] of KNOWN_FEEDS) if (re.test(text)) src.push([name, url, cfg]);
      for (const u of urlsIn(text)) if (!src.some(([, x]) => x === u)) {
        const n = new URL(u).hostname.replace(/^www\./, "");
        src.push([n, u, { source: n }]);
      }
      if (!src.length) {
        const [, n, u, c] = KNOWN_FEEDS[0];
        src.push([n, u, c]);
      }
      const s = src.slice(0, 3);
      return {
        template: "feed",
        title: titleFrom(text, /\b(feed|news|rss|headlines)\b/gi, "Feed") === "Feed" || s.length > 1 ? `Feed \xB7 ${s.map(([n]) => n).join(", ")}` : titleFrom(text, /\b(feed|rss)\b/gi, "Feed"),
        status: "network",
        params: { sources: s.map(([n, u, c]) => ({ name: n, url: u, parse: c })) },
        says: `Read ${s.map(([n]) => n).join(", ")} every ten minutes and show the newest items in one list.`,
        boxes: [...s.map(([n]) => `get url (${n})`), ...s.map(() => "feed items"), ...s.length > 1 ? ["join lists"] : [], "take (newest 30)"]
      };
    },
    build: (store, p) => {
      const srcs = p.params.sources;
      const panes = {}, wires = [];
      const G = lib(store, "get"), F = lib(store, "feedparse"), C = lib(store, "concatl"), T = lib(store, "take");
      srcs.forEach((s, i) => {
        panes[`g${i + 1}`] = pane(G, { config: { url: s.url, every: 600 } });
        panes[`p${i + 1}`] = pane(F, { config: s.parse });
        wires.push(wire([`g${i + 1}`, "out"], [`p${i + 1}`, "s"]));
      });
      panes.c = pane(C);
      panes.t = pane(T, { config: 30 });
      srcs.forEach((_, i) => wires.push(wire([`p${i + 1}`, "out"], ["c", "abcd"[i]])));
      wires.push(wire(["c", "out"], ["t", "xs"]), wire(["t", "out"], ["@out", "items"]), wire(["g1", "err"], ["@out", "err"]), wire(["p1", "err"], ["@out", "problem"]));
      const chip = container([port("items", "out", "list"), port("err", "out", "str"), port("problem", "out", "str")], graph(panes, wires));
      return { panes: { feed: { pane: pane(store.putUnit(chip)), kind: "chip", label: p.title, w: 300, h: 200 } }, wires: [] };
    }
  },
  {
    id: "script",
    name: "Script",
    glyph: "\u03BB",
    example: "a python script",
    blurb: "A small program as a box: JavaScript runs right here; Python and Ruby run in a sandboxed worker after a one-time download.",
    match: /\b(script|python|ruby|javascript|js|code|program|function|compute|calculate)\b/i,
    plan: (text) => {
      const lang = /\bpython\b/i.test(text) ? "python" : /\bruby\b/i.test(text) ? "ruby" : "js";
      return {
        template: "script",
        title: lang === "js" ? "Script \xB7 doubles a number" : lang === "python" ? "Python \xB7 squares" : "Ruby \xB7 doubles",
        status: lang === "js" ? "offline" : "network",
        params: { lang },
        says: lang === "js" ? "A number you type, and a JavaScript box that doubles it. Open it to change the script." : `A ${cap(lang)} box with a starting script (${lang === "python" ? "the squares of 1 to 5" : "doubling a list"}). Its runtime downloads once (needs the network). Until it is ready the whole room waits for it \u2014 every card pauses \u2014 so undo it if you are offline.`,
        boxes: lang === "js" ? ["number (you type)", "script (JavaScript)"] : [`script (${cap(lang)})`]
      };
    },
    build: (store, p) => {
      const lang = String(p.params.lang);
      if (lang === "js") {
        const f = leaf("pure", { "@": "host/1", lang: "js", src: "return (i) => ({ out: (typeof i.x === 'number' ? i.x : 0) * 2 })" }, [port("x", "in", "num"), port("out", "out", "num")], []);
        const chip = container([port("out", "out", "num")], graph({ n: pane(lib(store, "number")), f: pane(store.putUnit(f)) }, [wire(["n", "out"], ["f", "x"]), wire(["f", "out"], ["@out", "out"])]));
        return { panes: { script: { pane: pane(store.putUnit(chip)), kind: "chip", label: p.title, w: 240, h: 150 } }, wires: [] };
      }
      const L2 = lang === "python" ? LANGS.python : LANGS.ruby;
      const src = lang === "python" ? L2.sample : '{"out" => [1, 2, 3].map { |x| x * 2 }}';
      const u = leaf("pure", { "@": "host/1", lang: L2.lang, src }, [port("out", "out", "list")], []);
      return { panes: { script: { pane: pane(store.putUnit(u)), kind: lang, label: p.title, w: 250, h: 145 } }, wires: [] };
    }
  },
  {
    id: "page",
    name: "Page",
    glyph: "\u25AD",
    example: "show example.com",
    blurb: "A web page as a card: its title and readable words, fetched through the room's get door.",
    match: /\b(page|website|site|show me|open|read)\b|https?:\/\/|\b[a-z0-9-]+\.(com|org|net|io|dev|no|test)\b/i,
    plan: (text) => {
      const u = urlsIn(text)[0] ?? "https://example.com";
      return {
        template: "page",
        title: new URL(u).hostname.replace(/^www\./, ""),
        status: "network",
        params: { url: u },
        says: `Fetch ${u} and show its title and readable words.`,
        boxes: ["get url", "readable text"]
      };
    },
    build: (store, p) => {
      const base = STARTER.find((x) => x.id === "page");
      const uid = putLib(store, { ...base, inside: { ...base.inside, panes: { ...base.inside.panes, g: { lib: "get", config: { url: String(p.params.url), every: 0 } } } } });
      return { panes: { page: { pane: pane(uid), kind: "page", label: p.title, w: 320, h: 220 } }, wires: [] };
    }
  },
  {
    id: "tracker",
    name: "Tracker",
    glyph: "\u2197",
    example: "track my runs",
    blurb: "Write down a number whenever it happens; it keeps every entry and adds them up.",
    match: /\b(track|log|record|runs?|running|weight|sleep|hours|km|miles|steps|spent|expenses?)\b/i,
    plan: (text) => {
      const unit = (text.match(/\b(km|miles|kg|lbs|hours|min(?:utes)?|steps|kr|nok|usd|eur)\b/i)?.[1] ?? "").toLowerCase();
      const title = titleFrom(text, /\b(track|tracking|log|record|keep)\b/gi, "Tracker");
      return {
        template: "tracker",
        title,
        status: "offline",
        params: { unit },
        says: `Type a number${unit ? ` (${unit})` : ""} and press Enter each time; it keeps every entry, and shows how many and the total.`,
        boxes: ["send (where your number enters)", "to number", "history (remembers every entry)", "stats (count, total, average)"]
      };
    },
    build: (store, p) => {
      const chip = container([port("entries", "out", "list"), port("total", "out", "num"), port("count", "out", "num"), port("mean", "out", "num")], graph(
        { s: pane(lib(store, "send")), n: pane(lib(store, "tonum")), h: pane(lib(store, "history"), { mem: "h" }), st: pane(lib(store, "stats")) },
        [
          wire(["s", "out"], ["n", "s"]),
          wire(["n", "out"], ["h", "x"]),
          wire(["h", "out"], ["st", "xs"]),
          wire(["h", "out"], ["@out", "entries"]),
          wire(["st", "sum"], ["@out", "total"]),
          wire(["st", "n"], ["@out", "count"]),
          wire(["st", "mean"], ["@out", "mean"])
        ]
      ));
      return { panes: { tracker: { pane: pane(store.putUnit(chip)), kind: "chip", label: p.title, w: 260, h: 170 } }, wires: [] };
    }
  },
  {
    id: "counter",
    name: "Counter",
    glyph: "\uFF0B",
    example: "count cups of coffee",
    blurb: "One button; every press adds one.",
    match: /^(?!.*\bwords?\b).*\b(count|counter|tally|how many|clicks?)\b/i,
    plan: (text) => ({
      template: "counter",
      title: titleFrom(text, /\b(count|counter|tally|how many)\b/gi, "Counter"),
      status: "offline",
      params: {},
      says: "A button and a running total: every press adds one.",
      boxes: ["button", "running total (remembers)"]
    }),
    build: (store, p) => ({ panes: { counter: { pane: pane(lib(store, "counter")), kind: "chip", label: p.title, w: 200, h: 120 } }, wires: [] })
  },
  {
    id: "list",
    name: "List",
    glyph: "\u2611",
    example: "a shopping list",
    blurb: "Type a thing and press Enter to add it; type it again to take it off.",
    match: /\b(list|todo|to-do|to do|tasks?|groceries|shopping|checklist|packing)\b/i,
    plan: (text) => ({
      template: "list",
      title: titleFrom(text, /\b(todo|to-do)\b/gi, "List"),
      status: "offline",
      params: {},
      says: "Type a thing and press Enter to add it; click any item (or type it again) to check it off.",
      boxes: ["send (where your typing enters)", "scan (keeps the list)"]
    }),
    build: (store, p) => ({ panes: { list: { pane: pane(lib(store, "todo")), kind: "chip", label: p.title, w: 220, h: 160 } }, wires: [] })
  },
  {
    id: "converter",
    name: "Converter",
    glyph: "\u21C4",
    example: "convert km to miles",
    blurb: "Converts units using the core's loop-coherent dimensional frames (km↔mi, °C↔°F↔K, kg↔lb, min↔hr) — no formula needed.",
    match: /\b(convert|conversion|celsius|fahrenheit|kelvin|miles|kilometers?|km|kg|lbs?|pounds?|hours? to min)\b/i,
    plan: (text) => {
      const t = text.toLowerCase();
      const pairs = [
        [/\b(f|°f|fahrenheit)\b.*\b(c|°c|celsius)\b/, "temp.f", "temp.c", "°F → °C", 68],
        [/\b(c|°c|celsius)\b.*\b(k|kelvin)\b/, "temp.c", "temp.k", "°C → K", 21],
        [/\b(c|°c|celsius)\b.*\b(f|°f|fahrenheit)\b|\b(celsius|fahrenheit|kelvin|temp(?:erature)?)\b/, "temp.c", "temp.f", "°C → °F", 21],
        [/\b(mi|miles?)\b.*\b(km|kilomet)/, "dist.mi", "dist.km", "mi → km", 5],
        [/\b(km|kilomet\w*|miles?)\b/, "dist.km", "dist.mi", "km → mi", 10],
        [/\b(lb|lbs|pounds?)\b.*\b(kg|kilogram)/, "mass.lb", "mass.kg", "lb → kg", 160],
        [/\b(kg|kilogram\w*|lb|lbs|pounds?)\b/, "mass.kg", "mass.lb", "kg → lb", 70],
        [/\b(min|minutes?)\b.*\b(hr|hrs|hours?)\b/, "time.min", "time.hr", "min → hr", 90],
        [/\b(hr|hrs|hours?)\b.*\b(min|minutes?)\b/, "time.hr", "time.min", "hr → min", 1.5]
      ];
      const hit = pairs.find(([re]) => re.test(t)) ?? pairs[4];
      return {
        template: "converter",
        title: `Convert · ${hit[3]}`,
        status: "offline",
        params: { from: hit[1], to: hit[2], init: hit[4], label: hit[3] },
        says: `Type a number in ${hit[1]} and watch the core's dimensional frame wire convert it automatically to ${hit[2]} (verified loop-coherent).`,
        boxes: [`number (frame: ${hit[1]})`, `round (frame: ${hit[2]} — core wire converts!)`]
      };
    },
    build: (store, p) => {
      const numBase = unitOf(STARTER.find((a) => a.id === "number"));
      const numFramed = { ...numBase, ports: numBase.ports.map((x) => ({ ...x, frame: String(p.params.from) })) };
      const rndFramed = leaf("pure", { "@": "host/1", lang: "js", src: "return (i) => i.x === undefined ? {} : { out: Math.round(i.x * 100) / 100 }" }, [port("x", "in", "num", String(p.params.to)), port("out", "out", "num", String(p.params.to))], []);
      const chip = container(
        [port("out", "out", "num", String(p.params.to))],
        graph(
          { n: pane(store.putUnit(numFramed)), r: pane(store.putUnit(rndFramed)) },
          [wire(["n", "out"], ["r", "x"]), wire(["r", "out"], ["@out", "out"])]
        )
      );
      return { panes: { convert: { pane: pane(store.putUnit(chip)), kind: "chip", label: p.title, w: 250, h: 145 } }, wires: [], initLevel: { "convert/n": Number(p.params.init ?? 10) } };
    }
  },
  {
    id: "stopwatch",
    name: "Stopwatch",
    glyph: "\u23F1",
    example: "a stopwatch",
    blurb: "Counts elapsed seconds while the room is running, rounded cleanly.",
    match: /\b(stopwatch|timer|elapsed|clock|seconds)\b/i,
    plan: (text) => ({
      template: "stopwatch",
      title: titleFrom(text, /\b(stopwatch|timer)\b/gi, "Stopwatch"),
      status: "offline",
      params: {},
      says: "A live seconds door into a round box — click ▶ run in the dock to tick it.",
      boxes: ["seconds (time door)", "round"]
    }),
    build: (store, p) => ({ panes: { stopwatch: { pane: pane(lib(store, "stopwatch")), kind: "chip", label: p.title, w: 200, h: 120 } }, wires: [] })
  },
  {
    id: "table",
    name: "Data Table / API",
    glyph: "\u2637",
    example: "a database table of books",
    blurb: "Either a local IndexedDB table you add entries to, or a live JSON API endpoint parsed into rows.",
    match: /\b(table|database|db|json|api|endpoint|saved|reading list|bookmark|books?)\b/i,
    plan: (text) => {
      const u = urlsIn(text)[0];
      if (u) {
        const host = new URL(u).hostname.replace(/^www\./, "");
        return {
          template: "table",
          title: `API · ${host}`,
          status: "network",
          params: { url: u },
          says: `Fetch JSON from ${u} through the get door and parse it into live values.`,
          boxes: ["get url", "parse json"]
        };
      }
      const tbl = titleFrom(text, /\b(database|table|db|local)\b/gi, "saved").toLowerCase().replace(/[^a-z0-9_-]+/g, "-") || "saved";
      return {
        template: "table",
        title: `Table · ${tbl}`,
        status: "offline",
        params: { table: tbl },
        says: `A local IndexedDB table (“${tbl}”) with an entry box to save items persistently in this browser.`,
        boxes: ["send (entry)", `save to table (${tbl})`, `table (${tbl})`]
      };
    },
    build: (store, p) => {
      if (p.params.url) {
        const chip = container([port("rows", "out", "any"), port("err", "out", "str")], graph(
          { g: pane(lib(store, "get"), { config: { url: String(p.params.url), every: 60 } }), j: pane(lib(store, "jparse")) },
          [wire(["g", "out"], ["j", "s"]), wire(["j", "out"], ["@out", "rows"]), wire(["g", "err"], ["@out", "err"])]
        ));
        return { panes: { api: { pane: pane(store.putUnit(chip)), kind: "chip", label: p.title, w: 280, h: 170 } }, wires: [] };
      }
      const tbl = String(p.params.table || "saved");
      const chip = container([port("items", "out", "list"), port("err", "out", "str")], graph(
        { s: pane(lib(store, "send")), w: pane(lib(store, "dbput"), { config: tbl, pinned: true }), t: pane(lib(store, "dbtable"), { config: tbl }) },
        [wire(["s", "out"], ["w", "row"]), wire(["t", "out"], ["@out", "items"]), wire(["t", "err"], ["@out", "err"])]
      ));
      return { panes: { table: { pane: pane(store.putUnit(chip)), kind: "chip", label: p.title, w: 260, h: 170 } }, wires: [] };
    }
  },
  {
    id: "bridge",
    name: "Bridge / MCP",
    glyph: "\u26A1",
    example: "connect an mcp server",
    blurb: "Connect external local dev runtimes, MCP HTTP servers, design systems, or authenticated APIs as live chips.",
    match: /\b(mcp|bridge|external|local server|runtime|connect.*api|design system)\b/i,
    plan: () => ({
      template: "bridge",
      title: "Bridge · MCP & External Runtimes",
      status: "view",
      params: {},
      says: "Open Bridge to connect MCP HTTP servers, local Node/Python/Rust code from your IDE, or authenticated APIs as live chips.",
      boxes: ["browser-only endpoint & token store", "tool discovery", "bridgecall door chips"]
    }),
    build: () => null
  },
  {
    id: "note",
    name: "Note",
    glyph: "\u270E",
    example: "a note about the trip",
    blurb: "Words you keep. Change them any time.",
    match: /\b(note|remember|jot|write|idea|thought|journal|diary)\b/i,
    plan: (text) => {
      const body = text.replace(/^(a\s+)?(note|remember|jot down|write down)\s*(that|about|to)?\s*:?\s*/i, "").trim();
      return {
        template: "note",
        title: body ? cap(body.split(/\s+/).slice(0, 4).join(" ")) + (body.split(/\s+/).length > 4 ? "\u2026" : "") : "Note",
        status: "offline",
        params: { text: body },
        says: "A note: words you keep, and can change any time.",
        boxes: ["note (the words you type)"]
      };
    },
    build: (store, p) => ({ panes: { note: { pane: pane(lib(store, "note")), kind: "note", label: p.title, w: 240, h: 130 } }, wires: [] })
  }
];
export function matchIntent(text) {
  const t = text.trim();
  if (!t) return { best: null, also: [] };
  // v2: score, don't take the first hit. Each distinct word that matches counts; a match in the
  // first three words counts double, because the leading word is usually the intent
  // ("remember to check example.com" is a note, "a todo list for my website" is a list).
  const lead = t.split(/\s+/).slice(0, 3).join(" ").length;
  const scored = TEMPLATES_HOME.map((x, i) => {
    const re = new RegExp(x.match.source, "gi");
    const seen = new Set();
    let sc = 0;
    for (const m of t.matchAll(re)) {
      const w = m[0].toLowerCase();
      if (seen.has(w)) continue;
      seen.add(w);
      sc += m.index < lead ? 2 : 1;
    }
    return { x, i, sc };
  }).filter((r) => r.sc > 0).sort((a, b) => b.sc - a.sc || a.i - b.i);
  if (!scored.length) return { best: null, also: [] };
  return { best: scored[0].x.plan(t), also: scored.slice(1).map((r) => r.x) };
}
export const templateById = (id2) => TEMPLATES_HOME.find((x) => x.id === id2);

