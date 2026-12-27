// The field kit's pure parts: what a proposal must look like to be accepted, the offline author's whole
// table run through the host's own checks and the sandbox, a chip proposal as a real unit, and the
// feed chip's sources read off its shape. No DOM here — the surfaces are exercised in kit.mjs.
import { Store, outPorts, unitId } from "../../core/src/index.js";
import { STARTER, putLib } from "../src/library.js";
import { draftUnit, inlineRunner } from "../src/council-core.js";
import { KIT_SUITES, PRIMES } from "../src/kit.js";
import { authorPrompt, chipUnit, offlineAuthor, readProposal } from "../src/kit-make.js";
import { locateFeed, locateReading, sourcesOf } from "../src/kit-feed.js";
import { graph, pane } from "../../core/src/index.js";
import { done, eq } from "./rig.js";

const good = JSON.stringify({ kind: "unit", name: "double", ins: [["x", "num"]], outs: [["y", "num"]], body: "if (typeof i.x !== 'number') return {};\nreturn { y: i.x * 2 };", sample: { x: 4 } });
const r1 = readProposal("Sure! " + good + " hope that helps");
eq("a proposal is found inside chatter", r1.ok && r1.p.kind === "unit" && r1.p.spec.name, "double");
eq("not json is refused with a reason", (readProposal("here you go") as { why: string }).why, "no JSON object in the reply");
const bad = (o: object) => (readProposal(JSON.stringify(o)) as { ok: boolean; why?: string });
eq("a banned word in the body is refused at the host", bad({ kind: "unit", name: "t", outs: [["o", "num"]], body: "return { o: Math.random() };" }).why?.startsWith("refused at the host"), true);
eq("an unbounded loop is refused", bad({ kind: "unit", name: "t", outs: [["o", "num"]], body: "while(true){}" }).ok, false);
eq("no outputs is refused", bad({ kind: "unit", name: "t", ins: [], outs: [], body: "return {};" }).ok, false);
eq("a bad port name is refused", bad({ kind: "unit", name: "t", outs: [["Bad Name", "num"]], body: "return {};" }).ok, false);
eq("more than six ports is refused", bad({ kind: "unit", name: "t", outs: [1, 2, 3, 4, 5, 6, 7].map((k) => ["o" + k, "num"]), body: "return {};" }).ok, false);
eq("a body over 1000 characters is refused", bad({ kind: "unit", name: "t", outs: [["o", "num"]], body: "return { o: 1 }; //" + "x".repeat(1000) }).ok, false);
const chip = { kind: "chip", name: "c", ports: [["count", "out", "num"]], panes: { b: "button", t: "total" }, wires: [["b.out", "t.x"], ["t.out", "@out.count"]] };
eq("a chip of library units is accepted", bad(chip).ok, true);
eq("a chip naming a unit the library does not have is refused", bad({ ...chip, panes: { b: "button", t: "nonesuch" } }).why, "no library unit “nonesuch”");
eq("a wire to a port that does not exist is refused", bad({ ...chip, wires: [["b.out", "t.nope"]] }).ok, false);
eq("a wire from an input is refused", bad({ ...chip, wires: [["t.x", "t.x"]] }).ok, false);
eq("a loop is refused (an agent's chip does not get to try one)", bad({ ...chip, panes: { b: "button", t: "total", u: "total" }, wires: [["t.out", "u.x"], ["u.out", "t.x"]] }).why, "the wires make a loop");
eq("more than twelve panes is refused", bad({ ...chip, panes: Object.fromEntries(Array.from({ length: 13 }, (_, k) => ["p" + k, "button"])) }).why, "over 12 panes");
eq("the prompt carries the whole library catalog and the request", [authorPrompt("hello").includes("total(x→out)"), authorPrompt("hello").includes("Request: hello")], [true, true]);
eq("a repair prompt carries the refusal", authorPrompt("hello", "no JSON object").includes("Your last answer was refused: no JSON object"), true);

// the offline author: every thing it knows, through the host's checks, the sandbox, and a real store
const asks = ["count the words in a text", "make it upper case", "lower case", "reverse a text", "a slug", "celsius to fahrenheit", "the host of a url", "average of a list", "median of a list", "sum of a list", "title case", "a counter that counts presses", "a stopwatch", "a todo list"];
const store = new Store();
const want: Record<string, unknown> = { wordcount: { words: 3 }, shout: { out: "QUIET" }, lower: { out: "loud" }, reverse: { out: "desserts" }, slug: { out: "hello-field-kit" }, "c to f": { f: 69.8 }, "host of": { host: "example.org" }, mean: { mean: 4 }, median: { median: 3.5 }, sum: { sum: 6.5 }, "title case": { out: "The Quick Brown Fox" } };
const seen: string[] = [];
for (const q of asks) {
  const r = readProposal(offlineAuthor(q));
  if (!r.ok) { eq(`offline author: ${q}`, r.why, "an accepted proposal"); continue; }
  seen.push(r.p.kind === "unit" ? r.p.spec.name : r.p.name);
  if (r.p.kind === "unit") {
    const u = draftUnit(r.p.spec);
    eq(`offline “${q}”: a pure leaf with no powers`, [u.cls, u.powers], ["pure", []]);
    const res = inlineRunner(r.p.spec, r.p.sample, 1000);
    eq(`offline “${q}”: runs on its sample to the expected answer`, res.ok && res.value, want[r.p.spec.name]);
  } else {
    const u = chipUnit(store, r.p);
    eq(`offline “${q}”: a container with the declared ports`, [u.cls, outPorts(u).map((p) => p.name), u.powers], ["container", r.p.ports.filter((p) => p[1] === "out").map((p) => p[0]), []]);
  }
}
eq("the offline author's answers are distinct", new Set(seen).size, seen.length);
eq("a request it cannot do says so instead of guessing", (JSON.parse(offlineAuthor("do something impossible")) as { error: string }).error.startsWith("offline author:"), true);
eq("the same chip proposal twice is the same unit (identity is content)", unitId(chipUnit(new Store(), chip as never)) === unitId(chipUnit(new Store(), chip as never)), true);

// the feed chip, found by shape
const s2 = new Store();
const omni = putLib(s2, STARTER.find((a) => a.id === "omnifeed")!);
const root = graph({ f: pane(omni) }, []);
eq("the omnifeed chip is found by shape", locateFeed(s2, root), "f");
eq("…and a chip that is not one is not", locateFeed(s2, graph({ x: pane(putLib(s2, STARTER.find((a) => a.id === "counter")!)) }, [])), null);
eq("the reading list is found by shape", locateReading(s2, graph({ r: pane(putLib(s2, STARTER.find((a) => a.id === "readinglist")!)) }, [])), "r");
const gi = s2.unit(omni).graph!;
eq("its sources are read off its interior", sourcesOf(s2, gi).map((s) => [s.get, s.parse, s.name, s.every]), [["g1", "p1", "HN", 600], ["g2", "p2", "TypeScript releases", 1800], ["g3", "p3", "Mastodon #opensource", 600]]);

// the kit itself
eq("thirteen primes, each an existing library unit (or the page prompt, or the script author panel)", PRIMES.length === 13 && PRIMES.every((p) => !p.lib || STARTER.some((a) => a.id === p.lib)), true);
eq("the kit's suites", KIT_SUITES.map((s) => s.id), ["feed", "board", "make", "bridge", "vibemath", "studio", "coremap"]);
eq("a suite that is only a place (board, make) is always installed and adds nothing", [KIT_SUITES[1].installed(root, s2), KIT_SUITES[1].install({} as never), KIT_SUITES[2].chipPath(root, s2)], [true, [], null]);
eq("feed is installed exactly when the chip is there", [KIT_SUITES[0].installed(root, s2), KIT_SUITES[0].installed(graph({}, []), s2)], [true, false]);
done("units-kit");
