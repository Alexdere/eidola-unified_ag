// The library's wings (v0.5). General sorting and search over everything, plus specialized wings:
// a wing is a shelf for one kind of work (core, text & lists, events & time, data & fetch, the kit,
// polyglot boxes) or for one creator view (its own basics). Wings are presentation: the units in
// them are the same authored units, and placing one is the same edit from any wing.
export interface Wing { id: string; name: string; glyph: string; note: string; groups?: string[]; kind?: "all" | "units" | "mine" | "suites" | "guide" | "lang" | "creator" }

export const WINGS: Wing[] = [
  { id: "starter", name: "all units", glyph: "▦", kind: "all", note: "every library unit, by wing" },
  { id: "core", name: "core", glyph: "◇", groups: ["values", "number", "test", "routing"], note: "values, arithmetic, tests, routing — the field's first words" },
  { id: "text", name: "text & lists", glyph: "¶", groups: ["text", "lists", "json"], note: "strings, lists and json" },
  { id: "time", name: "events & time", glyph: "◷", groups: ["events", "time", "memory"], note: "presses, sliders, clocks, and what remembers" },
  { id: "data", name: "data & fetch", glyph: "⇣", groups: ["world", "feed", "db"], note: "the outside world through doors: get, pages, feeds, the db stub" },
  { id: "widgets", name: "kit & widgets", glyph: "◆", groups: ["primes", "widgets"], note: "small chips you can open and change" },
  { id: "lang", name: "polyglot", glyph: "λ", kind: "lang", note: "a box in another language — JavaScript, Python (Pyodide), Ruby (ruby.wasm)" },
  { id: "talking", name: "talking", glyph: "…", groups: ["talking"], note: "model asks — parked with the ai assembly (docs/PARKED.md); the units still work" },
  { id: "mine", name: "mine", glyph: "✎", kind: "mine", note: "units you declared" },
  { id: "suites", name: "suites", glyph: "◍", kind: "suites", note: "apps that live in this room" },
  { id: "guide", name: "guide", glyph: "?", kind: "guide", note: "how any of this works" },
];

export const CLS_GLYPH: Record<string, string> = { source: "◉", pure: "ƒ", delay: "⧗", effect: "↯", container: "▣" };

export type LibSort = "wing" | "az" | "class";

export interface Card { id: string; name: string; group: string; cls: string; note: string; ins: number; outs: number; chip: boolean; text: string }

/** search: every word must appear somewhere in the card's name, id, group, class, note or port names */
export function matches(c: Card, q: string): boolean {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((w) => c.text.includes(w));
}
