// ★ My Library (`mylib.ts`) — Personal persistent shelf of panes, formulas, images & chips (_ag)
//
// Persisted in localStorage["eidola/mylib/1"] with full self-contained Merkle unit closures so
// anything you save (a custom JS/Python leaf, a VibeMath formula, a wrapped multi-pane chip, a
// configured HTTP/Hermione door, or an image template) survives `reset yes` and can be placed
// into the current Instance or a new Instance in one click, or exported/imported as JSON.

import { Store, Unit, Value } from "../../core/src/index.js";

export const MYLIB_KEY = "eidola/mylib/1";

export const DEFAULT_SHELVES = [
  "Favorites",
  "Formulas & Math",
  "Data & Codecs",
  "Visuals & Images",
  "Doors & Bag",
  "My Chips",
];

export interface MyLibClosure {
  "@": "eidola-chip/1";
  root: string;
  units: Record<string, Unit>;
}

export interface MyLibItem {
  id: string;
  name: string;
  shelf: string;
  note: string;
  savedAt: number;
  cls: string;
  kindHint: string;
  ports: Array<{ name: string; dir: string; shape: string }>;
  presetConfig?: Value;
  presetValue?: Value;
  presetLens?: string;
  presetSize?: { w: number; h: number };
  closure: MyLibClosure;
}

export function extractUnitClosure(store: Store, uid: string): MyLibClosure {
  const realRoot = store.resolve(uid);
  const units: Record<string, Unit> = {};
  const walk = (id: string) => {
    const resolved = store.resolve(id);
    if (units[resolved]) return;
    const u = store.unit(resolved);
    // Deep clone unit JSON cleanly
    const copy: Unit = JSON.parse(JSON.stringify(u));
    if (copy.graph) {
      for (const p of Object.values(copy.graph.panes)) {
        p.unit = store.resolve(p.unit);
      }
    }
    units[resolved] = copy;
    if (u.graph) {
      for (const p of Object.values(u.graph.panes)) walk(p.unit);
    }
  };
  walk(realRoot);
  return { "@": "eidola-chip/1", root: realRoot, units };
}

export function installClosureIntoStore(store: Store, closure: MyLibClosure): string {
  if (!closure || !closure.units || !closure.root) throw new Error("Invalid library chip closure");
  const idMap = new Map<string, string>();
  const visiting = new Set<string>();

  const putOne = (oldId: string): string => {
    if (idMap.has(oldId)) return idMap.get(oldId)!;
    const raw = closure.units[oldId];
    if (!raw) throw new Error(`Missing unit ${oldId} in saved library item`);
    if (visiting.has(oldId)) throw new Error("Cycle in unit closure");
    visiting.add(oldId);
    const copy: Unit = JSON.parse(JSON.stringify(raw));
    if (copy.graph) {
      for (const p of Object.values(copy.graph.panes)) {
        p.unit = putOne(p.unit);
      }
    }
    const newId = store.putUnit(copy);
    visiting.delete(oldId);
    idMap.set(oldId, newId);
    return newId;
  };

  return putOne(closure.root);
}

export function listMyLib(): MyLibItem[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(MYLIB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMyLib(items: MyLibItem[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(MYLIB_KEY, JSON.stringify(items));
  } catch {}
}

export function saveToMyLib(input: {
  store: Store;
  unitId: string;
  name: string;
  shelf?: string;
  note?: string;
  kindHint?: string;
  presetConfig?: Value;
  presetValue?: Value;
  presetLens?: string;
  presetSize?: { w: number; h: number };
}): MyLibItem {
  const closure = extractUnitClosure(input.store, input.unitId);
  const rootUnit = closure.units[closure.root];
  const items = listMyLib();
  const cleanName = (input.name || "Saved Box").trim() || "Saved Box";
  const cleanShelf = (input.shelf || "Favorites").trim() || "Favorites";
  const item: MyLibItem = {
    id: `mylib-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    shelf: cleanShelf,
    note: (input.note || "").trim(),
    savedAt: Date.now(),
    cls: rootUnit?.cls || "pure",
    kindHint: input.kindHint || rootUnit?.cls || "box",
    ports: (rootUnit?.ports || []).map((p) => ({ name: p.name, dir: p.dir, shape: p.shape })),
    ...(input.presetConfig !== undefined ? { presetConfig: input.presetConfig } : {}),
    ...(input.presetValue !== undefined ? { presetValue: input.presetValue } : {}),
    ...(input.presetLens ? { presetLens: input.presetLens } : {}),
    ...(input.presetSize ? { presetSize: input.presetSize } : {}),
    closure,
  };
  items.unshift(item);
  writeMyLib(items);
  return item;
}

export function updateMyLibItem(id: string, patch: Partial<Pick<MyLibItem, "name" | "shelf" | "note">>): void {
  const items = listMyLib();
  const hit = items.find((x) => x.id === id);
  if (!hit) return;
  if (patch.name !== undefined) hit.name = patch.name.trim() || hit.name;
  if (patch.shelf !== undefined) hit.shelf = patch.shelf.trim() || "Favorites";
  if (patch.note !== undefined) hit.note = patch.note.trim();
  writeMyLib(items);
}

export function removeMyLibItem(id: string): void {
  writeMyLib(listMyLib().filter((x) => x.id !== id));
}

export function shelvesOfMyLib(items = listMyLib()): string[] {
  const set = new Set<string>(DEFAULT_SHELVES);
  for (const it of items) if (it.shelf) set.add(it.shelf);
  return [...set];
}

export function exportMyLibJson(singleId?: string): string {
  const all = listMyLib();
  const picked = singleId ? all.filter((x) => x.id === singleId) : all;
  return JSON.stringify({ "@": "eidola-mylib/1", exportedAt: new Date().toISOString(), items: picked }, null, 2);
}

export function importMyLibJson(raw: string): { added: number } {
  const parsed = JSON.parse(raw);
  const incoming: MyLibItem[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
      ? parsed.items
      : parsed?.["@"] === "eidola-chip/1"
        ? [{
            id: `mylib-${Date.now().toString(36)}`,
            name: String(parsed.name || "Imported Chip"),
            shelf: String(parsed.shelf || "Imported"),
            note: String(parsed.note || ""),
            savedAt: Date.now(),
            cls: parsed.units?.[parsed.root]?.cls || "pure",
            kindHint: "chip",
            ports: (parsed.units?.[parsed.root]?.ports || []).map((p: any) => ({ name: p.name, dir: p.dir, shape: p.shape })),
            closure: parsed,
          }]
        : [];
  if (!incoming.length) return { added: 0 };
  const existing = listMyLib();
  const seenIds = new Set(existing.map((x) => x.id));
  let added = 0;
  for (const it of incoming) {
    if (!it?.closure?.root || !it?.closure?.units) continue;
    const copy: MyLibItem = {
      ...it,
      id: seenIds.has(it.id) ? `${it.id}-${Math.random().toString(36).slice(2, 5)}` : (it.id || `mylib-${Date.now().toString(36)}-${added}`),
      name: String(it.name || "Imported Box"),
      shelf: String(it.shelf || "Imported"),
      note: String(it.note || ""),
      savedAt: Number(it.savedAt || Date.now()),
    };
    existing.unshift(copy);
    seenIds.add(copy.id);
    added++;
  }
  writeMyLib(existing);
  return { added };
}
