// Settings tests. A key is a secret of the HOST: it must live in its own record, reach only its own
// profile's endpoint, and be removable. Everything else (profiles, per-agent choice, mode, speed)
// is a preference: not identity, not in any tape, not secret.  Run: npm run test:council
import test from "node:test";
import assert from "node:assert/strict";
import { KEYS_KEY, PREFS_KEY, SettingsError, SettingsStore, StorageLike, validateProfile } from "../src/settings.js";

class Mem implements StorageLike {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  all() { return JSON.stringify([...this.m.entries()]); }
}
const KEY_A = "sk-TEST-AAAA-1111", KEY_B = "sk-TEST-BBBB-2222";

test("a key lives only in its own record: never in the preference record, an export, or a profile", () => {
  const st = new Mem(), S = new SettingsStore(st);
  S.updateProfile("p1", {}, KEY_A);
  const id = S.addProfile({ name: "B", kind: "openai", url: "http://localhost:1/v1/chat/completions", model: "m" }, KEY_B);
  assert.ok(st.getItem(KEYS_KEY)!.includes(KEY_A) && st.getItem(KEYS_KEY)!.includes(KEY_B));
  assert.ok(!st.getItem(PREFS_KEY)!.includes("sk-TEST"), "prefs record has no key");
  assert.ok(!S.exportPrefs().includes("sk-TEST"), "export has no key");
  assert.ok(!JSON.stringify(S.prefs).includes("sk-TEST"), "the in-memory preferences have no key");
  assert.equal(S.hasKey("p1"), true); assert.equal(S.hasKey(id), true); assert.equal(S.keyCount(), 2);
  // a second store over the same storage sees the keys: persistence works
  assert.equal(new SettingsStore(st).hasKey("p1"), true);
});

test("forget keys: one, then all; the record disappears and profiles stay", () => {
  const st = new Mem(), S = new SettingsStore(st);
  S.updateProfile("p1", {}, KEY_A); S.updateProfile("p2", {}, KEY_B);
  S.forgetKeys("p1");
  assert.equal(S.hasKey("p1"), false); assert.equal(S.hasKey("p2"), true);
  assert.ok(!st.getItem(KEYS_KEY)!.includes(KEY_A));
  S.forgetKeys();
  assert.equal(st.getItem(KEYS_KEY), null, "no key record is left");
  assert.ok(!st.all().includes("sk-TEST"), "no key anywhere in storage");
  assert.equal(S.prefs.profiles.length, 2);
});

test("importing a hand-edited preference file cannot smuggle a key in, and a bad file is refused", () => {
  const st = new Mem(), S = new SettingsStore(st);
  const evil = JSON.parse(S.exportPrefs()); evil.profiles[0].key = KEY_A; evil.key = KEY_A; evil.apiKey = KEY_A;
  S.importPrefs(JSON.stringify(evil));
  assert.ok(!st.all().includes(KEY_A));
  assert.equal(S.hasKey("p1"), false);
  assert.throws(() => S.importPrefs("{"), SettingsError);
  assert.throws(() => S.importPrefs(JSON.stringify({ "@": "other" })), SettingsError);
});

test("profiles are validated; the last one cannot be removed; removing one forgets its key and per-agent picks", () => {
  assert.ok(validateProfile({ name: "", kind: "openai", url: "http://x", model: "m" }).length);
  assert.ok(validateProfile({ name: "n", kind: "openai", url: "file:///etc/passwd", model: "m" }).length, "only http(s) endpoints");
  assert.ok(validateProfile({ name: "n", kind: "openai", url: "http://x", model: "m", temperature: 9 }).length);
  const S = new SettingsStore(new Mem());
  assert.throws(() => S.addProfile({ name: "x", kind: "openai", url: "nope", model: "m" }), SettingsError);
  const id = S.addProfile({ name: "C", kind: "openai", url: "http://localhost:9/v1/chat/completions", model: "m" }, KEY_B);
  S.setAgent("worker", id);
  S.removeProfile(id);
  assert.equal(S.hasKey(id), false); assert.equal(S.prefs.agents.worker, undefined);
  S.removeProfile("p2");
  assert.throws(() => S.removeProfile("p1"), /at least one/);
});

test("per-agent model choice: each role gets its own backend, and a key goes only to its own endpoint", async () => {
  const S = new SettingsStore(new Mem());
  S.setMode("live");
  S.updateProfile("p1", { url: "https://a.example/v1/messages", model: "claude-x", temperature: 0.2 }, KEY_A);
  S.updateProfile("p2", { url: "http://b.example/v1/chat/completions", model: "llama-y" }, KEY_B);
  S.setActive("p2"); S.setAgent("worker", "p1");
  const seen: Array<{ url: string; auth: string }> = [];
  const fake = (async (url: string, init: { headers: Record<string, string> }) => {
    seen.push({ url, auth: init.headers.authorization ?? init.headers["x-api-key"] ?? "" });
    return { ok: false, status: 418, text: async () => "no", body: null } as never;
  }) as unknown as typeof fetch;
  const ids = ["planner", "worker", "critic"].map((r) => S.backendFor(r, fake).id);
  assert.notEqual(ids[1], ids[0]); assert.equal(ids[0], ids[2]);
  assert.match(ids[1], /claude-x/); assert.match(ids[1], /@t0.2/, "temperature is part of the backend id, so a cache never crosses it");
  for (const r of ["planner", "worker", "critic"])
    await new Promise<void>((res) => S.backendFor(r, fake).ask({ role: r, prompt: "hi", s: 1, n: 1 } as never, { piece() {}, done() { res(); } } as never));
  const w = seen.find((s) => s.url.startsWith("https://a.example"))!, p = seen.filter((s) => s.url.startsWith("http://b.example"));
  assert.ok(w.auth.includes(KEY_A) && !w.auth.includes(KEY_B));
  assert.equal(p.length, 2); assert.ok(p.every((s) => s.auth.includes(KEY_B) && !s.auth.includes(KEY_A)));
});

test("mock mode ignores profiles and keys; live mode with a missing key says so instead of guessing", async () => {
  const S = new SettingsStore(new Mem());
  assert.equal(S.backendFor("planner").id, "mock/1");
  assert.equal(S.describeFor("planner").mode, "mock");
  S.setMode("live");
  assert.equal(S.describeFor("planner").mode, "missing");
  const b = S.backendFor("planner"); assert.equal(b.id, "unavailable/1");
  const why = await new Promise<string>((res) => b.ask({ role: "planner", prompt: "x", s: 1, n: 1 } as never, { piece() {}, done(e?: string) { res(String(e)); } } as never));
  assert.match(why, /no key/);
});

test("the standalone page's first settings record migrates once into a profile, and the old record is deleted", () => {
  const st = new Mem();
  st.setItem("eidola/council/settings", JSON.stringify({ kind: "openai", url: "http://localhost:8799/v1/chat/completions", model: "m", key: KEY_A, speed: 90 }));
  const S = new SettingsStore(st);
  assert.equal(st.getItem("eidola/council/settings"), null);
  const imp = S.prefs.profiles.find((p) => p.name === "Imported")!;
  assert.ok(imp && S.hasKey(imp.id)); assert.equal(S.mode, "live"); assert.equal(S.prefs.speed, 90);
  assert.ok(!st.getItem(PREFS_KEY)!.includes(KEY_A));
});

test("speed is bounded and preferences notify listeners", () => {
  const S = new SettingsStore(new Mem()); let n = 0; S.onChange(() => n++);
  S.setSpeed(5); assert.equal(S.prefs.speed, 110);
  S.setSpeed(300); assert.equal(S.prefs.speed, 300); assert.ok(n >= 1);
});
