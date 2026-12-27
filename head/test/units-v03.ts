// v0.3 library units, through the real engine: json, lists of records, the feed parts, the
// omnifeed chip end to end, the readable reader, and the database effect's shape.
import { Value, unitId } from "../../core/src/index.js";
import { STARTER, unitOf } from "../src/library.js";
import { done, eq, rig } from "./rig.js";

function run1(lib: string, ins: Record<string, Value | undefined>, config?: Value, port = "out") {
  const panes: Record<string, { lib: string; config?: Value }> = { u: { lib, config } };
  const wires: Array<[string, string]> = [];
  for (const k of Object.keys(ins)) { if (ins[k] === undefined) continue; panes[`i_${k}`] = { lib: "const", config: ins[k] as Value }; wires.push([`i_${k}.out`, `u.${k}`]); }
  const r = rig(panes, wires); r.tick(); return r.val(`u.${port}`);
}

// ---- the originals, again (the pin: identity is content)
const ORIGINAL: Record<string, string> = {"number":"unit:cef03b26394","text":"unit:b269dd1a74a","clock":"unit:cbbb6f62724","fetch":"unit:9161456404f","const":"unit:725ea3f0e0b","add":"unit:5490a3bbc00","sub":"unit:0a5a9fe07a7","mul":"unit:a03a0f1983b","div":"unit:93582c12b14","sum5":"unit:4c9acda1005","round":"unit:8bee1d55c0b","gt":"unit:c95a18c1040","eq":"unit:192283bc70e","pick":"unit:dbfdae63b7b","join":"unit:afc1a7a1180","label":"unit:a925ee323bd","show":"unit:dff71011b54","last":"unit:35bb252b1e4","total":"unit:861ee09f34b","history":"unit:c63ce230ed1","ask":"unit:2afec5b05c2","reply":"unit:b642961881f","context":"unit:f1dc28f6304","log":"unit:d183f9f2db1"};
eq("the 24 original units still hash exactly as at alpha-0.1", Object.fromEntries(STARTER.slice(0, 24).map((a) => [a.id, unitId(unitOf(a)).slice(0, 16)])), ORIGINAL);
eq("every unit, old and new, has its own id", new Set(STARTER.map((a) => unitId(unitOf(a)))).size, STARTER.length);
eq("every library id is unique", new Set(STARTER.map((a) => a.id)).size, STARTER.length);

// ---- json
eq("jparse: good text", run1("jparse", { s: '{"a":[1,2,{"b":3}]}' }), { a: [1, 2, { b: 3 }] });
eq("jparse: bad text says why on err, nothing on out", [run1("jparse", { s: "<html>" }), typeof run1("jparse", { s: "<html>" }, undefined, "err")], [undefined, "string"]);
eq("jparse: a value that is already a value passes", run1("jparse", { s: [1, 2] }), [1, 2]);
const doc = { items: [{ title: "a", n: 1 }, { title: "b", n: 2 }], data: [10, 20, 30] };
eq("jget: dotted path", run1("jget", { x: doc }, "items.1.title"), "b");
eq("jget: bracket index", run1("jget", { x: doc }, "data[2]"), 30);
eq("jget: negative index", run1("jget", { x: doc }, "data.-1"), 30);
eq("jget: wildcard maps over a list", run1("jget", { x: doc }, "items.*.title"), ["a", "b"]);
eq("jget: nothing there is nothing said", run1("jget", { x: doc }, "items.9.title"), undefined);
eq("jstr: compact and pretty", [run1("jstr", { x: { a: 1 } }), run1("jstr", { x: { a: 1 } }, "pretty")], ['{"a":1}', '{\n  "a": 1\n}']);
eq("jkeys: of a record", run1("jkeys", { x: { b: 1, a: 2 } }), ["a", "b"]);

// ---- get: what the door gives
{ const r = rig({ g: { lib: "get", config: { url: "http://x", every: 0 } } }, []);
  r.tick({ g: { out: "hello", status: 200 } });
  eq("get: body on out, status on status", [r.val("g.out"), r.val("g.status"), r.val("g.err")], ["hello", 200, undefined]);
  r.tick({ g: { out: "hello", err: "HTTP 500", status: 500 } });
  eq("get: an error keeps the last good body and says why on err", [r.val("g.out"), r.val("g.err"), r.val("g.status")], ["hello", "HTTP 500", 500]);
  eq("get: silent until the host answers", (() => { const q = rig({ g: { lib: "get", config: "x" } }, []); q.tick(); return q.val("g.out"); })(), undefined);
}
eq("door powers are declared", ["get", "now", "dbtable", "dbput"].map((id) => unitOf(STARTER.find((a) => a.id === id)!).powers[0]), ["emit:get", "emit:now", "emit:db", "world"]);
{ const r = rig({ n: { lib: "now" } }, []); r.tick({ "n#ms": 1700000040000 }); eq("now: carries ms", r.val("n.ms"), 1700000040000); }

// ---- lists of records
const recs = [{ title: "Rust 2", n: 3 }, { title: "go", n: 9 }, { title: "rusty", n: 1 }];
eq("where: contains (case-insensitive)", (run1("where", { xs: recs }, { key: "title", op: "contains", value: "RUST" }) as Value[]).length, 2);
eq("where: not", (run1("where", { xs: recs }, { key: "title", op: "contains", value: "rust", not: true }) as Value[]).map((x) => (x as { title: string }).title), ["go"]);
eq("where: gt on a number", (run1("where", { xs: recs }, { key: "n", op: "gt", value: 2 }) as Value[]).length, 2);
eq("where: regex", (run1("where", { xs: recs }, { key: "title", op: "regex", value: "^r" }) as Value[]).length, 2);
eq("take: the first n", run1("take", { xs: [1, 2, 3, 4] }, 2), [1, 2]);
eq("concatl: end to end, deduped by key, absent lists skipped",
  run1("concatl", { a: [{ link: "x" }, { link: "y" }], c: [{ link: "y" }, { link: "z" }] }, "link"), [{ link: "x" }, { link: "y" }, { link: "z" }]);

// ---- feeds: RSS, Atom, JSON Feed, and a field map
const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Example &amp; Co</title>
<item><title><![CDATA[First <b>post</b>]]></title><link>https://ex.com/1</link><guid>g1</guid><pubDate>Mon, 02 Nov 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;</description></item>
<item><title>Second</title><link>https://ex.com/2</link><pubDate>Mon, 02 Nov 2026 12:00:00 GMT</pubDate><description>two</description></item></channel></rss>`;
{ const out = run1("feedparse", { s: RSS }) as Array<Record<string, Value>>;
  eq("feedparse rss: two items", out.length, 2);
  eq("feedparse rss: CDATA and markup stripped, entities decoded", [out[0].title, out[0].summary, out[0].id, out[0].link], ["First post", "Hello & welcome", "g1", "https://ex.com/1"]);
  eq("feedparse rss: source is the channel's title; time is ms", [out[0].source, out[0].time], ["Example & Co", Date.parse("2026-11-02T10:00:00Z")]);
  eq("feedparse rss: no guid falls back to the link", out[1].id, "https://ex.com/2");
}
const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Blog</title><entry><title>A post</title><link rel="alternate" href="https://b.org/a"/><link rel="enclosure" href="https://b.org/a.mp3"/><id>tag:b,1</id><updated>2026-11-03T09:00:00Z</updated><summary>sum</summary></entry></feed>`;
{ const out = run1("feedparse", { s: ATOM }, "My Blog") as Array<Record<string, Value>>;
  eq("feedparse atom: alternate link, id, time, configured source", [out[0].link, out[0].id, out[0].time, out[0].source], ["https://b.org/a", "tag:b,1", Date.parse("2026-11-03T09:00:00Z"), "My Blog"]);
}
{ const out = run1("feedparse", { s: JSON.stringify({ title: "JF", items: [{ id: "1", url: "https://j/1", title: "J1", content_text: "body", date_published: "2026-11-01T00:00:00Z" }] }) }) as Array<Record<string, Value>>;
  eq("feedparse json feed", [out[0].title, out[0].link, out[0].source, out[0].summary], ["J1", "https://j/1", "JF", "body"]);
}
{ const algolia = JSON.stringify({ hits: [{ objectID: "7", title: "Show HN: x", url: "https://x.dev", created_at_i: 1793000000 }] });
  const out = run1("feedparse", { s: algolia }, { source: "HN", path: "hits", map: { id: "objectID", title: "title", link: "url", time: "created_at_i" } }) as Array<Record<string, Value>>;
  eq("feedparse: a mapped json api (seconds become ms)", [out[0].id, out[0].time, out[0].source], ["7", 1793000000000, "HN"]);
}
eq("feedparse: html is not a feed, and says so", typeof run1("feedparse", { s: "<html><body>hi</body></html>" }, undefined, "err"), "string");

// ---- filter and rank
const t0 = Date.parse("2026-11-10T12:00:00Z"), H = 3600000;
const items = [
  { id: "1", title: "Rust 2.0 released", summary: "", link: "l1", time: t0 - 1 * H, source: "A" },
  { id: "2", title: "Cats", summary: "sponsored cats", link: "l2", time: t0 - 2 * H, source: "B" },
  { id: "3", title: "Old rust note", summary: "", link: "l3", time: t0 - 200 * H, source: "A" },
  { id: "4", title: "Gardening", summary: "", link: "l4", time: t0 - 3 * H, source: "C" },
];
eq("feedfilter: include is any-of, exclude is none-of", (run1("feedfilter", { xs: items, now: t0 }, { include: ["rust", "cats"], exclude: ["sponsored"] }) as Array<{ id: string }>).map((x) => x.id), ["1", "3"]);
eq("feedfilter: hideSources and maxAge", (run1("feedfilter", { xs: items, now: t0 }, { hideSources: ["c"], maxAgeHours: 48 }) as Array<{ id: string }>).map((x) => x.id), ["1", "2"]);
eq("feedfilter: reports how many it hid", run1("feedfilter", { xs: items, now: t0 }, { exclude: ["rust"] }, "hidden"), 2);
eq("feedrank: recency alone is newest first", (run1("feedrank", { xs: items, now: t0 }, {}) as Array<{ id: string }>).map((x) => x.id), ["1", "2", "4", "3"]);
{ const r = run1("feedrank", { xs: items, now: t0 }, { boost: { gardening: 20 } }) as Array<{ id: string; why: string; score: number }>;
  eq("feedrank: a boost word lifts an item, and the item says why", [r[0].id, /“gardening” \+20/.test(r[0].why)], ["4", true]);
  const s = run1("feedrank", { xs: items, now: t0 }, { sources: { B: 50 } }) as Array<{ id: string }>;
  eq("feedrank: a source weight", s[0].id, "2");
  eq("feedrank: no `now` ranks against the newest item (still deterministic)", (run1("feedrank", { xs: items }, {}) as Array<{ id: string }>)[0].id, "1");
  eq("feedrank: the same input ranks the same twice", JSON.stringify(run1("feedrank", { xs: items, now: t0 }, {})), JSON.stringify(run1("feedrank", { xs: items, now: t0 }, {})));
}

// ---- readable
{ const html = `<html><head><title>My &amp; Page</title><style>p{}</style></head><body><h1>Hi</h1><p>One &nbsp;two</p><script>evil()</script><a href="/x">link text</a></body></html>`;
  eq("readable: title, text without markup or scripts, links", [run1("readable", { html }, undefined, "title"), run1("readable", { html }, undefined, "text"), run1("readable", { html }, undefined, "links")],
    ["My & Page", "Hi\nOne two\nlink text", [{ href: "/x", text: "link text" }]]); }

// ---- chips (widgets) and the omnifeed, end to end
{ const r = rig({ c: { lib: "counter" } }, []);
  // the button is inside the chip: its journal key is its path
  const inner = (v: Value) => { r.tick({ "c/b": v }); };
  inner(1); inner(1); r.tick(); r.tick();
  eq("counter chip: two presses make 2 (the press lives inside the chip)", r.val("c/t.out"), 2); }
{ const r = rig({ t: { lib: "todo" } }, []);
  r.tick({ "t/s": "milk" }); r.tick({ "t/s": "eggs" }); r.tick({ "t/s": "milk" }); r.tick();
  eq("todo chip: send twice takes it off", r.val("t/l.out"), ["eggs"]); }
{ const r = rig({ f: { lib: "omnifeed" } }, []);
  const hn = JSON.stringify({ hits: [{ objectID: "1", title: "Rust news", url: "https://a/1", created_at_i: Math.floor((t0 - H) / 1000) }, { objectID: "2", title: "Other", url: "https://a/2", created_at_i: Math.floor((t0 - 5 * H) / 1000) }] });
  // sources are levels in the head (held every tick), so the rig holds them too
  const held = { "f/g1": { out: hn, status: 200 }, "f/n#ms": t0 };
  r.tick(held); r.tick(held);
  const out = r.val("f/t.out") as Array<{ title: string; source: string; score: number }>;
  eq("omnifeed: one source answering gives a ranked list (others silent, nothing breaks)", [out.length, out[0].title, out[0].source], [2, "Rust news", "HN"]);
  eq("omnifeed: the chip is made of ordinary library units, open to the workshop", Object.keys(unitOf(STARTER.find((a) => a.id === "omnifeed")!).graph!.panes).sort(), ["c", "f", "g1", "g2", "g3", "n", "p1", "p2", "p3", "r", "t"]);
}

// ---- db effect: its shape
{ const r = rig({ r: { lib: "const", config: { a: 1 } }, k: { lib: "const", config: "key1" }, p: { lib: "dbput", config: "notes" } }, [["r.out", "p.row"], ["k.out", "p.key"]]);
  const o = r.tick();
  eq("dbput: emits a db/put/1 effect carrying table, key, value", o.effects, [{ "@": "db/put/1", table: "notes", key: "key1", value: { a: 1 } }]); }

// ---- omnibar verb config
{ const g = STARTER.find((a) => a.id === "get")!;
  eq("`get example.com every 60` configures", g.configFrom!(["example.com", "every", "60"]), { url: "https://example.com", every: 60 });
  eq("`get https://x.y/z` is once", g.configFrom!(["https://x.y/z"]), { url: "https://x.y/z", every: 0 }); }

// ---- the page chip and the reading list
{ const r = rig({ p: { lib: "page" } }, []);
  const held = { "p/g": { out: "<html><head><title>T</title></head><body><p>Hello</p></body></html>", status: 200 } };
  r.tick(held); r.tick(held);
  eq("page: get → readable: the words and the title", [r.val("p/r.text"), r.val("p/r.title")], ["Hello", "T"]); }
{ const r = rig({ l: { lib: "readinglist" } }, []);
  const o = r.tick({ "l/s": { link: "https://a/1", title: "One" } });
  eq("readinglist: a send inside the chip reaches its pinned effect, keyed by the link",
    o.effects, [{ "@": "db/put/1", table: "saved", key: "https://a/1", value: { link: "https://a/1", title: "One" } }]); }
done("units-v03");
