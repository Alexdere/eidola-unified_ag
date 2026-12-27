// What we set aside (v0.5). Parked, not deleted: every item still builds and its tests still run,
// it is just no longer offered by the chrome (tabs, home, help, suggestions, options). Typing its
// verb still works and says it is parked. docs/PARKED.md says why each one was set aside, where its
// code lives and what would bring it back. Unparking an item is removing it from this list.
export interface ParkedItem { id: string; what: string; verbs: string[]; why: string }

export const PARKED: ParkedItem[] = [
  { id: "media", what: "the media view (a second free view with generous lenses)", verbs: ["view media"],
    why: "a projection of the same room with bigger renderings; in practice an empty tab nobody used" },
  { id: "inspect-view", what: "the inspect view (every pane + inspector + hash)", verbs: ["view inspect", "workstation", "inspector"],
    why: "folded into the workbench, which shows the same thing more explicitly" },
  { id: "ai", what: "the `ai` talk assembly and the base room's own key/model/endpoint fields", verbs: ["ai", "talk", "chat", "key"],
    why: "a demo that needs a key and does nothing visible without one; Council and Make keep their model settings" },
];

/** views the tab strip no longer offers (they still open when typed, and old sessions keep them) */
export const PARKED_VIEWS = new Set(["media", "inspect"]);
/** verbs hidden from suggestions and help */
export const PARKED_VERBS = new Set(["ai", "key", "talk", "chat", "workstation", "inspector"]);
export const parkedNote = (id: string): string => {
  const p = PARKED.find((x) => x.id === id);
  return p ? `${p.what} is parked (docs/PARKED.md) — it still works, but it is no longer offered` : "parked";
};
