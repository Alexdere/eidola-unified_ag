// Settings — host state for the whole head. Never content.
//
// Three kinds of thing are kept apart on purpose, and the line between them is Law 8:
//
//   CONTENT  changes behaviour and therefore identity: a council's limits, its personas. These
//            are config on panes INSIDE the workspace. They are not here. A settings panel may
//            offer to edit them, but the edit goes through the head (a graph edit, a new id).
//   SECRETS  API keys. Kept in their own localStorage record (`eidola/keys/1`), read only when a
//            request is made, never copied into a unit, a config, a tape, a cache, a view, an
//            export or a preference file. `forgetKeys()` removes the record.
//   PREFS    which provider, which model per agent, temperature, mock or live, speed. Host
//            preferences: they decide WHO answers, not what the council is. They are part of a
//            cache key (backend id), never of a unit id, and they are exportable (without keys).
//
// This file knows nothing about the DOM or the council graph. It is plain state plus a backend
// factory, so the same store serves the base room, the council suite and the standalone page.

import { Backend, RemoteCfg, mockBackend, remoteBackend } from "./council-models.js";

export type Kind = "openai" | "anthropic";
export interface Profile {
  id: string; name: string; kind: Kind; url: string; model: string;
  temperature?: number; maxTokens?: number;
}
export interface Prefs {
  "@": "eidola-settings/1";
  /** mock = scripted offline stand-in; live = the real profiles below */
  mode: "mock" | "live";
  profiles: Profile[];
  /** profile used by every agent without its own choice (and by the base room's `ai` panes) */
  active: string;
  /** per-agent profile id; an agent that is absent here uses `active` */
  agents: Record<string, string>;
  /** ms between ticks while a council is moving */
  speed: number;
}
export const PREFS_KEY = "eidola/settings/1";
export const KEYS_KEY = "eidola/keys/1";
/** the standalone page's first settings record, which held a key beside the prefs. Migrated once. */
const LEGACY_KEY = "eidola/council/settings";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DEFAULT_PROFILES: Profile[] = [
  { id: "p1", name: "Anthropic", kind: "anthropic", url: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-4-5" },
  { id: "p2", name: "OpenAI-compatible (local)", kind: "openai", url: "http://localhost:11434/v1/chat/completions", model: "llama3.1" },
];

export function defaultPrefs(): Prefs {
  return { "@": "eidola-settings/1", mode: "mock", profiles: DEFAULT_PROFILES.map((p) => ({ ...p })), active: "p1", agents: {}, speed: 110 };
}

export class SettingsError extends Error {}

export function validateProfile(p: Partial<Profile>): string[] {
  const issues: string[] = [];
  if (!p.name || !String(p.name).trim()) issues.push("a profile needs a name");
  if (p.kind !== "openai" && p.kind !== "anthropic") issues.push("kind must be openai or anthropic");
  try { const u = new URL(String(p.url)); if (u.protocol !== "http:" && u.protocol !== "https:") issues.push("the endpoint must be http or https"); }
  catch { issues.push("the endpoint is not a valid URL"); }
  if (!p.model || !String(p.model).trim()) issues.push("a profile needs a model name");
  if (p.temperature !== undefined && !(Number.isFinite(p.temperature) && p.temperature >= 0 && p.temperature <= 2)) issues.push("temperature must be between 0 and 2");
  if (p.maxTokens !== undefined && !(Number.isInteger(p.maxTokens) && p.maxTokens >= 1 && p.maxTokens <= 200000)) issues.push("max tokens must be a whole number from 1 to 200000");
  return issues;
}

/** a backend that fails cleanly instead of guessing, so a missing key is a message on the log */
const unavailable = (why: string): Backend => ({
  id: "unavailable/1",
  ask(_req, sink) { sink.done(why); },
});

export class SettingsStore {
  prefs: Prefs = defaultPrefs();
  private keys: Record<string, string> = {};
  private listeners = new Set<() => void>();

  constructor(private storage: StorageLike | null = (typeof localStorage !== "undefined" ? localStorage : null)) {
    this.load();
  }

  // ---- persistence (two separate records, so forgetting keys cannot touch prefs and vice versa)
  private read<T>(key: string): T | null {
    try { const raw = this.storage?.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
  }
  private load() {
    const p = this.read<Prefs>(PREFS_KEY);
    if (p && p["@"] === "eidola-settings/1") this.prefs = this.clean(p);
    this.keys = this.read<Record<string, string>>(KEYS_KEY) ?? {};
    this.migrateLegacy();
  }
  private migrateLegacy() {
    const old = this.read<{ kind?: string; url?: string; model?: string; key?: string; speed?: number }>(LEGACY_KEY);
    if (!old) return;
    if (old.kind === "openai" || old.kind === "anthropic") {
      const id = this.freshId();
      this.prefs.profiles.push({ id, name: "Imported", kind: old.kind, url: String(old.url ?? ""), model: String(old.model ?? "") });
      if (old.key) this.keys[id] = String(old.key);
      this.prefs.active = id; this.prefs.mode = "live";
    }
    if (typeof old.speed === "number" && old.speed > 0) this.prefs.speed = old.speed;
    try { this.storage?.removeItem(LEGACY_KEY); } catch { /* ignore */ }
    this.save();
  }
  /** drop anything malformed from a stored record; unknown fields (including a stray `key`) go */
  private clean(p: Prefs): Prefs {
    const profiles: Profile[] = [];
    for (const q of Array.isArray(p.profiles) ? p.profiles : []) {
      if (!q || typeof q.id !== "string") continue;
      const r: Profile = { id: q.id, name: String(q.name ?? q.id), kind: q.kind === "openai" ? "openai" : "anthropic", url: String(q.url ?? ""), model: String(q.model ?? "") };
      if (typeof q.temperature === "number") r.temperature = q.temperature;
      if (typeof q.maxTokens === "number") r.maxTokens = q.maxTokens;
      profiles.push(r);
    }
    const ids = new Set(profiles.map((x) => x.id));
    const agents: Record<string, string> = {};
    for (const [k, v] of Object.entries(p.agents ?? {})) if (ids.has(String(v))) agents[k] = String(v);
    return {
      "@": "eidola-settings/1", mode: p.mode === "live" ? "live" : "mock", profiles: profiles.length ? profiles : defaultPrefs().profiles,
      active: ids.has(p.active) ? p.active : (profiles[0]?.id ?? "p1"), agents, speed: typeof p.speed === "number" && p.speed >= 10 && p.speed <= 5000 ? p.speed : 110,
    };
  }
  private save() {
    try {
      this.storage?.setItem(PREFS_KEY, JSON.stringify(this.prefs));
      if (Object.keys(this.keys).length) this.storage?.setItem(KEYS_KEY, JSON.stringify(this.keys));
      else this.storage?.removeItem(KEYS_KEY);
    } catch { /* private mode / quota: settings then last for this page only */ }
    for (const f of this.listeners) f();
  }
  onChange(f: () => void): () => void { this.listeners.add(f); return () => this.listeners.delete(f); }
  private freshId(): string { let i = 1; while (this.prefs.profiles.some((p) => p.id === `p${i}`)) i++; return `p${i}`; }

  // ---- reading
  get mode(): "mock" | "live" { return this.prefs.mode; }
  profile(id: string): Profile | undefined { return this.prefs.profiles.find((p) => p.id === id); }
  get activeProfile(): Profile | undefined { return this.profile(this.prefs.active); }
  hasKey(id: string): boolean { return !!this.keys[id]; }
  keyCount(): number { return Object.values(this.keys).filter(Boolean).length; }
  profileFor(role: string): Profile | undefined { return this.profile(this.prefs.agents[role] ?? this.prefs.active); }
  /** a key, only to whoever is about to make a request. Never to a view. */
  keyOf(id: string): string { return this.keys[id] ?? ""; }

  // ---- writing
  setMode(m: "mock" | "live") { this.prefs.mode = m; this.save(); }
  setSpeed(ms: number) { if (Number.isFinite(ms) && ms >= 10 && ms <= 5000) { this.prefs.speed = Math.round(ms); this.save(); } }
  setActive(id: string) { if (!this.profile(id)) throw new SettingsError("no such profile"); this.prefs.active = id; this.save(); }
  /** choose a profile for one agent; "" or "default" returns it to the active profile */
  setAgent(role: string, id: string) {
    if (!id || id === "default") delete this.prefs.agents[role];
    else if (!this.profile(id)) throw new SettingsError("no such profile");
    else this.prefs.agents[role] = id;
    this.save();
  }
  addProfile(p: Omit<Profile, "id">, key = ""): string {
    const issues = validateProfile(p);
    if (issues.length) throw new SettingsError(issues.join("; "));
    const id = this.freshId();
    this.prefs.profiles.push({ ...this.trim(p), id });
    if (key.trim()) this.keys[id] = key.trim();
    this.save();
    return id;
  }
  updateProfile(id: string, patch: Partial<Omit<Profile, "id">>, key?: string) {
    const cur = this.profile(id); if (!cur) throw new SettingsError("no such profile");
    const next = { ...cur, ...patch };
    for (const k of ["temperature", "maxTokens"] as const) if (patch[k] === undefined && k in patch) delete next[k];
    const issues = validateProfile(next);
    if (issues.length) throw new SettingsError(issues.join("; "));
    Object.assign(cur, this.trim(next), { id });
    if (key !== undefined) { if (key.trim()) this.keys[id] = key.trim(); else delete this.keys[id]; }
    this.save();
  }
  removeProfile(id: string) {
    if (this.prefs.profiles.length <= 1) throw new SettingsError("keep at least one profile");
    this.prefs.profiles = this.prefs.profiles.filter((p) => p.id !== id);
    delete this.keys[id];
    for (const [r, pid] of Object.entries(this.prefs.agents)) if (pid === id) delete this.prefs.agents[r];
    if (this.prefs.active === id) this.prefs.active = this.prefs.profiles[0].id;
    this.save();
  }
  private trim<T extends Partial<Profile>>(p: T): T {
    const o = { ...p } as Record<string, unknown>;
    for (const k of ["name", "url", "model"]) if (typeof o[k] === "string") o[k] = (o[k] as string).trim();
    return o as T;
  }
  /** remove one key, or every key. The only way a key leaves this browser is this method. */
  forgetKeys(id?: string) {
    if (id) delete this.keys[id]; else this.keys = {};
    this.save();
  }

  // ---- what leaves: preferences, never keys
  exportPrefs(): string { return JSON.stringify(this.prefs, null, 2); }
  importPrefs(json: string) {
    let j: Prefs; try { j = JSON.parse(json) as Prefs; } catch { throw new SettingsError("not JSON"); }
    if (!j || j["@"] !== "eidola-settings/1") throw new SettingsError("not an eidola-settings/1 file");
    this.prefs = this.clean(j);       // clean() drops any `key` field a hand-edited file might carry
    this.save();
  }

  // ---- the backend factory: where a key is finally used
  backendFor(role: string, fetchFn?: typeof fetch): Backend {
    if (this.prefs.mode === "mock") return mockBackend;
    const p = this.profileFor(role);
    if (!p) return unavailable("no model profile is selected — open settings");
    const key = this.keyOf(p.id);
    if (!key && p.kind === "anthropic") return unavailable(`profile “${p.name}” has no key — open settings and add one`);
    const cfg: RemoteCfg = { kind: p.kind, url: p.url, model: p.model, key, temperature: p.temperature, maxTokens: p.maxTokens };
    return remoteBackend(cfg, fetchFn);
  }
  /** is this agent going to get a real answer? (for the UI: mock, live, or not configured) */
  describeFor(role: string): { mode: "mock" | "live" | "missing"; label: string } {
    if (this.prefs.mode === "mock") return { mode: "mock", label: "mock" };
    const p = this.profileFor(role);
    if (!p) return { mode: "missing", label: "no profile" };
    if (!this.keyOf(p.id) && p.kind === "anthropic") return { mode: "missing", label: `${p.name}: no key` };
    return { mode: "live", label: `${p.name} · ${p.model}` };
  }
}
