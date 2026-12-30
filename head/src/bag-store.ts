// Hermione + NTDB Bag — Two-Tier Capability Store for Eidola (_ag)
//
// Tier 0 (Standalone Browser / file:// / offline):
//   Full pure-TypeScript Hermione + NTDB Bag persisted in IndexedDB ("eidola-bag-v1", with RAM
//   fallback for Node/private windows):
//     - Append-only SHA-256 Ledger (`entry_id = sha256[:16]`, `parent_id` edit lineage,
//       `presence: "here" | "vaulted" | "linked" | "missing"`, `vault_id`, tombstones)
//     - Bit-identical RFC 7693 BLAKE2b signed feature hashing (`dim=128`, words + `^word$` trigrams)
//     - Byte-major 2048-bit Bloom bonus (`Uint8Array[256 * N]`, `k=6`, `+0.6` additive bonus, never a gate)
//     - BM25 Clerk inverted index + Two-Timescale Intron Cortex (`w_fast` / `w_slow`) Race
//     - Content-cosine (`>= 0.75`) Intron Inheritance across document revisions
//     - Idle Metabolism: `consolidate()`, `dream()` spherical k-means NTDB Towers, `forget()`, `rebuild()`
//     - Zero-hallucination Computed Voice (`ask()`) + `max(w_fast · q) > 0.35` Negative-Space Gap Map
//
// Tier 2 (Local Companion Online — `eidola-bridge-server_ag.mjs` + Python `hosts/hermione/worker.py`):
//   Transparently upgrades to `/eidola/bag/*` (`tier = "hermione-disk"`), replays unsynced local
//   browser notes/files to disk, and caches a portable shadow index (`presence: "vaulted"`,
//   `vault_id: "local-hermione"`) back to IndexedDB so offline search keeps working everywhere.

import { sha256, toHex } from "../../core/src/sha256.js";

// ===================== RFC 7693 BLAKE2b (bit-identical to Python hashlib.blake2b) =====================
const MASK64 = 0xffffffffffffffffn;
const B2_IV = [
  0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
];
const B2_SIGMA = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
  [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
  [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
  [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
  [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
  [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
  [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
  [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
];

const rotr64 = (x: bigint, n: bigint): bigint => ((x >> n) | (x << (64n - n))) & MASK64;

export function blake2b(input: Uint8Array, outlen = 8): Uint8Array {
  const h = B2_IV.slice();
  h[0] ^= 0x01010000n ^ BigInt(outlen);
  const block = new Uint8Array(128);
  const dv = new DataView(block.buffer);
  const m = new Array<bigint>(16);
  const v = new Array<bigint>(16);

  const compress = (tLo: bigint, last: boolean) => {
    for (let i = 0; i < 16; i++) m[i] = dv.getBigUint64(i * 8, true);
    for (let i = 0; i < 8; i++) { v[i] = h[i]; v[i + 8] = B2_IV[i]; }
    v[12] ^= tLo & MASK64;
    v[13] ^= (tLo >> 64n) & MASK64;
    if (last) v[14] ^= MASK64;

    const G = (a: number, b: number, c: number, d: number, x: bigint, y: bigint) => {
      v[a] = (v[a] + v[b] + x) & MASK64;
      v[d] = rotr64(v[d] ^ v[a], 32n);
      v[c] = (v[c] + v[d]) & MASK64;
      v[b] = rotr64(v[b] ^ v[c], 24n);
      v[a] = (v[a] + v[b] + y) & MASK64;
      v[d] = rotr64(v[d] ^ v[a], 16n);
      v[c] = (v[c] + v[d]) & MASK64;
      v[b] = rotr64(v[b] ^ v[c], 63n);
    };

    for (let r = 0; r < 12; r++) {
      const s = B2_SIGMA[r];
      G(0, 4, 8, 12, m[s[0]], m[s[1]]);
      G(1, 5, 9, 13, m[s[2]], m[s[3]]);
      G(2, 6, 10, 14, m[s[4]], m[s[5]]);
      G(3, 7, 11, 15, m[s[6]], m[s[7]]);
      G(0, 5, 10, 15, m[s[8]], m[s[9]]);
      G(1, 6, 11, 12, m[s[10]], m[s[11]]);
      G(2, 7, 8, 13, m[s[12]], m[s[13]]);
      G(3, 4, 9, 14, m[s[14]], m[s[15]]);
    }
    for (let i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
  };

  let off = 0;
  const total = input.length;
  while (total - off > 128) {
    block.set(input.subarray(off, off + 128));
    off += 128;
    compress(BigInt(off), false);
  }
  block.fill(0);
  if (total > off) block.set(input.subarray(off));
  compress(BigInt(total), true);

  const full = new Uint8Array(64);
  const fdv = new DataView(full.buffer);
  for (let i = 0; i < 8; i++) fdv.setBigUint64(i * 8, h[i], true);
  return full.slice(0, outlen);
}

const encUtf8 = (s: string): Uint8Array => new TextEncoder().encode(s);
const u32le = (b: Uint8Array, off: number): number =>
  (b[off] | (b[off + 1] << 8) | (b[off + 2] << 16) | (b[off + 3] << 24)) >>> 0;

// ===================== Hermione Cortex Primitives (Words, Signed Hashing, Bloom) =====================
const WORD_RE = /[\p{L}\p{N}_]+/gu;

export function bagWords(text: string): string[] {
  const m = String(text || "").match(WORD_RE);
  return m ? m.map((w) => w.toLowerCase()) : [];
}

export function bagFeatures(text: string, useTrigrams = true, minTrigramLen = 5): string[] {
  const out: string[] = [];
  for (const w of bagWords(text)) {
    out.push(w);
    if (useTrigrams && w.length >= minTrigramLen) {
      const padded = `^${w}$`;
      for (let i = 0; i <= padded.length - 3; i++) out.push(padded.slice(i, i + 3));
    }
  }
  return out;
}

export function encodeHashing(text: string, dim = 128): Float32Array {
  const v = new Float32Array(dim);
  for (const feat of bagFeatures(text, true, 5)) {
    const h = blake2b(encUtf8(feat), 8);
    const idx = u32le(h, 0) % dim;
    v[idx] += (h[4] & 1) ? 1.0 : -1.0;
  }
  let normSq = 0;
  for (let i = 0; i < dim; i++) normSq += v[i] * v[i];
  const n = Math.sqrt(normSq);
  if (n > 0) for (let i = 0; i < dim; i++) v[i] /= n;
  return v;
}

export function bloomPositions(token: string, k = 6, nbits = 2048): number[] {
  const h = blake2b(encUtf8(token), Math.max(8, 4 * k));
  const pos: number[] = [];
  for (let i = 0; i < k; i++) pos.push(u32le(h, 4 * i) % nbits);
  return pos;
}

export function bloomBuild(tokens: Iterable<string>, nbytes = 256, k = 6): Uint8Array {
  const nbits = nbytes * 8;
  const bits = new Uint8Array(nbytes);
  for (const tok of tokens) {
    for (const p of bloomPositions(tok, k, nbits)) {
      bits[p >> 3] |= 1 << (p & 7);
    }
  }
  return bits;
}

/** Byte-major probe over `bloomsT` of shape [nbytes, N] flattened (`row * N + col`) */
export function bloomContainsAny(bloomsT: Uint8Array, n: number, queryTokens: string[], nbytes = 256, k = 6): Uint8Array {
  const anyHit = new Uint8Array(n);
  if (n === 0) return anyHit;
  if (!queryTokens.length) { anyHit.fill(1); return anyHit; }
  const nbits = nbytes * 8;
  const hit = new Uint8Array(n);
  for (const tok of queryTokens) {
    hit.fill(1);
    for (const p of bloomPositions(tok, k, nbits)) {
      const rowOff = (p >> 3) * n;
      const mask = 1 << (p & 7);
      let alive = 0;
      for (let col = 0; col < n; col++) {
        if (hit[col]) {
          if ((bloomsT[rowOff + col] & mask) === 0) hit[col] = 0;
          else alive = 1;
        }
      }
      if (!alive) break;
    }
    let allDone = 1;
    for (let col = 0; col < n; col++) {
      if (hit[col]) anyHit[col] = 1;
      if (!anyHit[col]) allDone = 0;
    }
    if (allDone) break;
  }
  return anyHit;
}

// ===================== Paragraph Chunker (1200 chars, 120 overlap) & Extractors =====================
export function paragraphChunk(text: string, maxChars = 1200, overlap = 120): string[] {
  const clean = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const paras = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let cur = "";
  const pushWithSplit = (piece: string) => {
    let s = piece;
    while (s.length > maxChars) {
      chunks.push(s.slice(0, maxChars));
      s = s.slice(Math.max(1, maxChars - overlap));
    }
    cur = s;
  };
  for (const p of paras) {
    const candidate = cur ? `${cur}\n\n${p}` : p;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) {
        chunks.push(cur);
        const tail = overlap > 0 ? cur.slice(-overlap) : "";
        const next = tail ? `${tail}\n\n${p}` : p;
        if (next.length <= maxChars) cur = next;
        else pushWithSplit(next);
      } else {
        pushWithSplit(p);
      }
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

function flattenJson(val: unknown, prefix = "", out: string[] = []): string[] {
  if (val === null || val === undefined) return out;
  if (typeof val !== "object") {
    out.push(prefix ? `${prefix}: ${String(val)}` : String(val));
    return out;
  }
  if (Array.isArray(val)) {
    val.slice(0, 500).forEach((v, i) => flattenJson(v, prefix ? `${prefix}[${i}]` : `[${i}]`, out));
    return out;
  }
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    flattenJson(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

export function extractBagText(textOrData: unknown, name: string): string {
  const lower = (name || "").toLowerCase();
  if (textOrData && typeof textOrData === "object") {
    return flattenJson(textOrData).join("\n");
  }
  const raw = String(textOrData ?? "");
  if (lower.endsWith(".json")) {
    try { return flattenJson(JSON.parse(raw)).join("\n"); } catch { return raw; }
  }
  if (lower.endsWith(".csv") || lower.endsWith(".tsv")) {
    const sep = lower.endsWith(".tsv") ? "\t" : ",";
    const lines = raw.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length >= 2) {
      const hdr = lines[0].split(sep).map((s) => s.trim().replace(/^"|"$/g, ""));
      return lines.slice(1, 1000).map((line) => {
        const cols = line.split(sep).map((s) => s.trim().replace(/^"|"$/g, ""));
        return hdr.map((h, i) => `${h}=${cols[i] ?? ""}`).join(" · ");
      }).join("\n");
    }
  }
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    return raw.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  return raw;
}

// ===================== Data Types =====================
export type BagPresence = "here" | "vaulted" | "linked" | "missing";

export interface BagEntry {
  entry_id: string;
  sha256: string;
  name: string;
  suffix: string;
  size: number;
  ingested_at: number;
  kind: "file" | "note" | "tombstone";
  parent_id: string;
  presence: BagPresence;
  vault_id: string;
  synced?: boolean;
}

export interface BagResult {
  chunk_id: string;
  entry_id: string;
  score: number;
  source: "both" | "clerk" | "cortex";
  name: string;
  preview: string;
  rank_clerk: number | null;
  rank_cortex: number | null;
  presence: BagPresence;
  vault_id: string;
  parent_id: string;
  reachable: boolean;
  where: string;
}

export interface RaceOutcome {
  query: string;
  at: number;
  clerk_ids: string[];
  cortex_ids: string[];
  overlap: string[];
  cortex_only_verified: string[];
  recall_at_k: number;
  ms_clerk: number;
  ms_cortex: number;
}

export interface TowerReport {
  tower: number;
  size: number;
  terms: string[];
  files: string[];
}

export interface CorpusEvent {
  at: number;
  event: "ingest" | "consolidate" | "dream";
  names?: string[];
  ingested?: number;
  revisions?: number;
  duplicate?: number;
  towers?: number;
}

const STOP_WORDS = new Set([
  "this", "that", "with", "from", "have", "they", "there", "which",
  "what", "when", "your", "would", "about", "were", "been", "into",
  "will", "them", "their", "then", "than", "some", "more", "most",
  "such", "only", "just", "also", "here", "each", "other", "these",
  "http", "https", "www", "com", "html", "none", "true", "false",
]);

// ===================== IndexedDB Persistence ("eidola-bag-v1") =====================
const IDB_NAME = "eidola-bag-v1";
const IDB_STORE = "state";
let idbPromise: Promise<IDBDatabase | null> | null = null;
const memFallback = new Map<string, unknown>();

function openBagIdb(): Promise<IDBDatabase | null> {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const rq = indexedDB.open(IDB_NAME, 1);
      rq.onupgradeneeded = () => {
        if (!rq.result.objectStoreNames.contains(IDB_STORE)) {
          rq.result.createObjectStore(IDB_STORE, { keyPath: "k" });
        }
      };
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => resolve(null);
      rq.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function idbGet<T>(k: string): Promise<T | undefined> {
  const db = await openBagIdb();
  if (!db) return memFallback.get(k) as T | undefined;
  return new Promise((res) => {
    try {
      const r = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(k);
      r.onsuccess = () => res(r.result?.v as T | undefined);
      r.onerror = () => res(undefined);
    } catch {
      res(undefined);
    }
  });
}

async function idbSet(k: string, v: unknown): Promise<void> {
  const db = await openBagIdb();
  if (!db) { memFallback.set(k, v); return; }
  return new Promise((res) => {
    try {
      const r = db.transaction(IDB_STORE, "readwrite").objectStore(IDB_STORE).put({ k, v });
      r.onsuccess = () => res();
      r.onerror = () => res();
    } catch {
      res();
    }
  });
}

// ===================== Standalone Browser Hermione + NTDB Engine =====================
const DIM = 128;
const BLOOM_BYTES = 256;
const BLOOM_K = 6;
const ALPHA = 0.35;
const BLOOM_BONUS = 0.6;
const EPSILON = 0.08;
const LR_POS = 0.08;
const LR_NEG = 0.02;
const TAU_CONSOLIDATE = 0.15;
const FAST_DECAY = 0.85;

export class BrowserBag {
  journal: BagEntry[] = [];
  blobs = new Map<string, string>(); // sha256 -> text payload (when presence === "here")
  chunks = new Map<string, { entry_id: string; ord: number; name: string; text: string }>();
  vaults: Record<string, string> = {};
  querylog: RaceOutcome[] = [];
  corpus: CorpusEvent[] = [];
  towers: TowerReport[] = [];

  // Clerk BM25 inverted index (derived from chunks)
  private postings = new Map<string, Array<{ cid: string; tf: number }>>();
  private docLen = new Map<string, number>();
  private totalDocLen = 0;

  // Cortex Introns (derived from chunks + querylog)
  ids: string[] = [];
  pos = new Map<string, number>();
  wFast = new Float32Array(0); // [N * DIM]
  wSlow = new Float32Array(0); // [N * DIM]
  bloomsT = new Uint8Array(0); // byte-major [BLOOM_BYTES * N]
  stats = new Float32Array(0); // [N * 3]: hits, misses, born
  inheritedLast = 0;

  private loaded = false;
  private rngState = 0x9e3779b9;

  private rand(): number {
    let x = this.rngState | 0;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.rngState = x;
    return ((x >>> 0) / 0x100000000);
  }

  async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    const snap = await idbGet<{
      journal: BagEntry[];
      blobs: Array<[string, string]>;
      chunks: Array<[string, { entry_id: string; ord: number; name: string; text: string }]>;
      vaults: Record<string, string>;
      querylog: RaceOutcome[];
      corpus: CorpusEvent[];
      towers: TowerReport[];
      ids: string[];
      wFast: Float32Array;
      wSlow: Float32Array;
      bloomsT: Uint8Array;
      stats: Float32Array;
    }>("bag-snapshot-v1");
    if (!snap) return;
    this.journal = snap.journal || [];
    this.blobs = new Map(snap.blobs || []);
    this.chunks = new Map(snap.chunks || []);
    this.vaults = snap.vaults || {};
    this.querylog = snap.querylog || [];
    this.corpus = snap.corpus || [];
    this.towers = snap.towers || [];
    this.rebuildClerkFromChunks();
    if (snap.ids && snap.wSlow && snap.ids.length * DIM === snap.wSlow.length) {
      this.ids = snap.ids;
      this.pos = new Map(this.ids.map((c, i) => [c, i]));
      this.wFast = new Float32Array(snap.wFast);
      this.wSlow = new Float32Array(snap.wSlow);
      this.bloomsT = new Uint8Array(snap.bloomsT);
      this.stats = new Float32Array(snap.stats);
    } else {
      const cids = [...this.chunks.keys()];
      this.cortexAdd(cids, cids.map((c) => this.chunks.get(c)!.text));
    }
  }

  async save(): Promise<void> {
    await idbSet("bag-snapshot-v1", {
      journal: this.journal,
      blobs: [...this.blobs.entries()],
      chunks: [...this.chunks.entries()],
      vaults: this.vaults,
      querylog: this.querylog.slice(-500),
      corpus: this.corpus.slice(-300),
      towers: this.towers,
      ids: this.ids,
      wFast: this.wFast,
      wSlow: this.wSlow,
      bloomsT: this.bloomsT,
      stats: this.stats,
    });
  }

  liveEntries(): BagEntry[] {
    const dead = new Set<string>();
    const live = new Map<string, BagEntry>();
    for (const r of this.journal) {
      if (r.kind === "tombstone") dead.add(r.entry_id);
      else live.set(r.entry_id, r);
    }
    return [...live.values()].filter((e) => !dead.has(e.entry_id));
  }

  heads(): BagEntry[] {
    const entries = this.liveEntries();
    const parents = new Set(entries.map((e) => e.parent_id).filter(Boolean));
    return entries.filter((e) => !parents.has(e.entry_id));
  }

  whereabouts(e: BagEntry): { reachable: boolean; where: string; hint?: string } {
    if (e.presence === "here" && this.blobs.has(e.sha256)) return { reachable: true, where: "bag (indexeddb)" };
    if (e.vault_id) {
      if (this.vaults[e.vault_id]) return { reachable: true, where: `vault:${e.vault_id}` };
      return { reachable: false, where: `vault:${e.vault_id}`, hint: `connect vault '${e.vault_id}'` };
    }
    return { reachable: false, where: "shadow-index", hint: "indexed text searchable; raw file outside browser" };
  }

  unreachable(): Array<BagEntry & { reachable: boolean; where: string; hint?: string }> {
    return this.liveEntries()
      .map((e) => ({ ...e, ...this.whereabouts(e) }))
      .filter((w) => !w.reachable);
  }

  private rebuildClerkFromChunks(): void {
    this.postings.clear();
    this.docLen.clear();
    this.totalDocLen = 0;
    for (const [cid, ch] of this.chunks.entries()) {
      this.indexChunkInClerk(cid, ch.text);
    }
  }

  private indexChunkInClerk(cid: string, text: string): void {
    const toks = bagWords(text);
    this.docLen.set(cid, toks.length);
    this.totalDocLen += toks.length;
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    for (const [t, count] of tf.entries()) {
      let list = this.postings.get(t);
      if (!list) { list = []; this.postings.set(t, list); }
      list.push({ cid, tf: count });
    }
  }

  clerkSearch(query: string, limit = 20): Array<[string, number]> {
    const qTerms = [...new Set(bagWords(query))];
    if (!qTerms.length || this.docLen.size === 0) return [];
    const N = this.docLen.size;
    const avgdl = Math.max(1, this.totalDocLen / N);
    const k1 = 1.2, b = 0.75;
    const scores = new Map<string, number>();
    for (const term of qTerms) {
      const post = this.postings.get(term);
      if (!post || !post.length) continue;
      const idf = Math.log(1 + (N - post.length + 0.5) / (post.length + 0.5));
      for (const { cid, tf } of post) {
        const dl = this.docLen.get(cid) || avgdl;
        const s = idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / avgdl))));
        scores.set(cid, (scores.get(cid) || 0) + s);
      }
    }
    return [...scores.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, limit);
  }

  private matchChunks(oldIds: string[], oldTexts: string[], newTexts: string[], threshold = 0.75): Record<number, string> {
    const pairs: Array<[string, Float32Array]> = [];
    for (let i = 0; i < oldIds.length; i++) {
      if (this.pos.has(oldIds[i])) pairs.push([oldIds[i], encodeHashing(oldTexts[i], DIM)]);
    }
    if (!pairs.length || !newTexts.length) return {};
    const out: Record<number, string> = {};
    for (let i = 0; i < newTexts.length; i++) {
      const nv = encodeHashing(newTexts[i], DIM);
      let bestSim = -1, bestId = "";
      for (const [oid, ov] of pairs) {
        let dot = 0;
        for (let d = 0; d < DIM; d++) dot += nv[d] * ov[d];
        if (dot > bestSim) { bestSim = dot; bestId = oid; }
      }
      if (bestSim >= threshold && bestId) out[i] = bestId;
    }
    return out;
  }

  private cortexAdd(chunkIds: string[], texts: string[], inherit: Record<string, string> = {}): number {
    const newIds: string[] = [];
    const newTexts: string[] = [];
    for (let i = 0; i < chunkIds.length; i++) {
      if (!this.pos.has(chunkIds[i])) {
        newIds.push(chunkIds[i]);
        newTexts.push(texts[i]);
      }
    }
    if (!newIds.length) return 0;
    const oldN = this.ids.length;
    const addN = newIds.length;
    const nextN = oldN + addN;

    const nextSlow = new Float32Array(nextN * DIM);
    const nextFast = new Float32Array(nextN * DIM);
    nextSlow.set(this.wSlow);
    nextFast.set(this.wFast);

    const nextStats = new Float32Array(nextN * 3);
    nextStats.set(this.stats);

    const nextBloomsT = new Uint8Array(BLOOM_BYTES * nextN);
    for (let row = 0; row < BLOOM_BYTES; row++) {
      if (oldN > 0) {
        nextBloomsT.set(this.bloomsT.subarray(row * oldN, (row + 1) * oldN), row * nextN);
      }
    }

    let inherited = 0;
    const nowSec = Date.now() / 1000;
    for (let r = 0; r < addN; r++) {
      const idx = oldN + r;
      const cid = newIds[r];
      const txt = newTexts[r];
      const parentCid = inherit[cid];
      const pi = parentCid !== undefined ? this.pos.get(parentCid) : undefined;
      if (pi !== undefined) {
        nextSlow.set(this.wSlow.subarray(pi * DIM, (pi + 1) * DIM), idx * DIM);
        nextFast.set(this.wFast.subarray(pi * DIM, (pi + 1) * DIM), idx * DIM);
        inherited++;
      } else {
        nextSlow.set(encodeHashing(txt, DIM), idx * DIM);
      }
      const b = bloomBuild(new Set(bagWords(txt)), BLOOM_BYTES, BLOOM_K);
      for (let row = 0; row < BLOOM_BYTES; row++) {
        nextBloomsT[row * nextN + idx] = b[row];
      }
      nextStats[idx * 3 + 2] = nowSec;
      this.pos.set(cid, idx);
      this.ids.push(cid);
    }
    this.inheritedLast = inherited;
    this.wSlow = nextSlow;
    this.wFast = nextFast;
    this.bloomsT = nextBloomsT;
    this.stats = nextStats;
    return addN;
  }

  cortexSearch(query: string, k = 20, explore = true): Array<[string, number]> {
    const n = this.ids.length;
    if (n === 0) return [];
    const q = encodeHashing(query, DIM);
    const scores = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let df = 0, ds = 0;
      const base = i * DIM;
      for (let d = 0; d < DIM; d++) {
        df += this.wFast[base + d] * q[d];
        ds += this.wSlow[base + d] * q[d];
      }
      scores[i] = ALPHA * df + (1 - ALPHA) * ds;
    }
    const toks = [...new Set(bagWords(query))].filter((t) => t.length > 1);
    if (toks.length) {
      const mask = bloomContainsAny(this.bloomsT, n, toks, BLOOM_BYTES, BLOOM_K);
      for (let i = 0; i < n; i++) if (mask[i]) scores[i] += BLOOM_BONUS;
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => scores[b] - scores[a]);
    const take = Math.min(k, n);
    const picked = order.slice(0, take);
    if (explore && n > take) {
      const pickedSet = new Set(picked);
      let nExp = 0;
      for (let t = 0; t < take; t++) if (this.rand() < EPSILON) nExp++;
      if (nExp > 0) {
        const pool = order.slice(take);
        for (let e = 0; e < nExp && pool.length > 0; e++) {
          const ri = Math.floor(this.rand() * pool.length);
          const cand = pool.splice(ri, 1)[0];
          if (!pickedSet.has(cand)) { picked.push(cand); pickedSet.add(cand); }
        }
      }
    }
    return picked.map((i) => [this.ids[i], scores[i]]);
  }

  cortexReinforce(query: string, positives: string[], negatives: string[]): void {
    if (!positives.length && !negatives.length) return;
    const q = encodeHashing(query, DIM);
    const touched = new Set<number>();
    for (const cid of positives) {
      const i = this.pos.get(cid);
      if (i === undefined) continue;
      const base = i * DIM;
      for (let d = 0; d < DIM; d++) this.wFast[base + d] += LR_POS * q[d];
      this.stats[i * 3] += 1;
      touched.add(i);
    }
    for (const cid of negatives) {
      const i = this.pos.get(cid);
      if (i === undefined) continue;
      const base = i * DIM;
      for (let d = 0; d < DIM; d++) this.wFast[base + d] -= LR_NEG * q[d];
      this.stats[i * 3 + 1] += 1;
      touched.add(i);
    }
    // Unit-norm L2 renormalization prevents loud-intron collapse
    for (const i of touched) {
      const base = i * DIM;
      let normSq = 0;
      for (let d = 0; d < DIM; d++) normSq += this.wFast[base + d] * this.wFast[base + d];
      const norm = Math.sqrt(normSq);
      if (norm > 1e-8) {
        for (let d = 0; d < DIM; d++) this.wFast[base + d] /= norm;
      }
    }
  }

  async ingest(opts: {
    text?: string;
    data?: unknown;
    name?: string;
    kind?: "file" | "note";
    vault_id?: string;
    copy?: boolean;
    synced?: boolean;
  }): Promise<{ ingested: number; duplicate?: number; revisions?: number; chunks?: number; introns?: number; inherited?: number; entry_id?: string }> {
    await this.ensureLoaded();
    const kind = opts.kind || "file";
    const name = (opts.name || (kind === "note" ? "note.txt" : "drop.txt")).trim() || "drop.txt";
    const extracted = extractBagText(opts.data !== undefined ? opts.data : opts.text || "", name);
    if (!extracted.trim()) return { ingested: 0 };

    const rawBytes = encUtf8(extracted);
    const digest = toHex(sha256(rawBytes));
    const entry_id = digest.slice(0, 16);

    if (this.liveEntries().some((e) => e.entry_id === entry_id)) {
      return { ingested: 0, duplicate: 1, entry_id };
    }

    // [1a] Detect filename revision head
    let parent: BagEntry | undefined;
    if (kind === "file") {
      for (const h of this.heads()) {
        if (h.kind === "file" && h.name === name) {
          if (!parent || h.ingested_at > parent.ingested_at) parent = h;
        }
      }
    }

    const keepLocal = opts.copy !== false && rawBytes.length <= 4 * 1024 * 1024;
    const vault_id = (opts.vault_id || "").trim();
    const presence: BagPresence = keepLocal ? "here" : vault_id ? "vaulted" : "missing";
    if (keepLocal) this.blobs.set(digest, extracted);

    const dot = name.lastIndexOf(".");
    const entry: BagEntry = {
      entry_id,
      sha256: digest,
      name,
      suffix: dot >= 0 ? name.slice(dot).toLowerCase() : ".txt",
      size: rawBytes.length,
      ingested_at: Date.now() / 1000,
      kind,
      parent_id: parent ? parent.entry_id : "",
      presence,
      vault_id,
      synced: Boolean(opts.synced),
    };
    this.journal.push(entry);

    const fullText = `${name}\n\n${extracted}`;
    const chunkTexts = paragraphChunk(fullText, 1200, 120);
    const chunkIds: string[] = [];
    chunkTexts.forEach((ct, ord) => {
      const cid = `${entry_id}:${ord}`;
      chunkIds.push(cid);
      this.chunks.set(cid, { entry_id, ord, name, text: ct });
      this.indexChunkInClerk(cid, ct);
    });

    const inherit: Record<string, string> = {};
    if (parent && chunkIds.length) {
      const oldPairs = [...this.chunks.entries()].filter(([, ch]) => ch.entry_id === parent!.entry_id);
      const matched = this.matchChunks(
        oldPairs.map(([cid]) => cid),
        oldPairs.map(([, ch]) => ch.text),
        chunkTexts,
      );
      for (const [rowStr, oldCid] of Object.entries(matched)) {
        const row = Number(rowStr);
        if (row < chunkIds.length) inherit[chunkIds[row]] = oldCid;
      }
    }

    const introns = this.cortexAdd(chunkIds, chunkTexts, inherit);
    const revisions = parent ? 1 : 0;
    this.corpus.push({
      at: entry.ingested_at,
      event: "ingest",
      names: [name],
      ingested: 1,
      revisions,
    });
    await this.save();
    return {
      ingested: 1,
      revisions,
      chunks: chunkIds.length,
      introns,
      inherited: this.inheritedLast,
      entry_id,
    };
  }

  private verifyChunk(text: string, query: string): boolean {
    if (!text) return false;
    const hay = new Set(bagWords(text));
    const terms = bagWords(query).filter((t) => t.length > 2);
    if (!terms.length) return false;
    let hits = 0;
    for (const t of terms) if (hay.has(t)) hits++;
    return hits / terms.length >= 0.5;
  }

  private previewSnippet(text: string, query: string, width = 210): string {
    const clean = text.replace(/\s+/g, " ").trim();
    const low = clean.toLowerCase();
    const terms = bagWords(query).sort((a, b) => b.length - a.length);
    for (const t of terms) {
      const idx = low.indexOf(t);
      if (idx >= 0) {
        const start = Math.max(0, idx - 60);
        const slice = clean.slice(start, start + width);
        return (start > 0 ? "…" : "") + slice + (start + width < clean.length ? "…" : "");
      }
    }
    return clean.slice(0, width) + (clean.length > width ? "…" : "");
  }

  async find(query: string, limit = 10, learn = true): Promise<{ results: BagResult[]; outcome: RaceOutcome | null; tier: string }> {
    await this.ensureLoaded();
    const q = String(query || "").trim();
    if (!q) return { results: [], outcome: null, tier: "browser-idb" };

    const t0 = performance.now();
    const clerkHits = this.clerkSearch(q, Math.max(limit, 20));
    const t1 = performance.now();
    const cortexHits = this.cortexSearch(q, Math.max(limit, 20));
    const t2 = performance.now();

    const clerkIds = clerkHits.map(([c]) => c);
    const cortexIds = cortexHits.map(([c]) => c);
    const clerkSet = new Set(clerkIds);
    const cortexSet = new Set(cortexIds);
    const overlap = cortexIds.filter((c) => clerkSet.has(c));

    const cortexOnlyVerified: string[] = [];
    for (const cid of cortexIds) {
      if (clerkSet.has(cid)) continue;
      const ch = this.chunks.get(cid);
      if (ch && this.verifyChunk(ch.text, q)) cortexOnlyVerified.push(cid);
    }

    const topClerk = clerkIds.slice(0, limit);
    const recall = topClerk.length ? topClerk.filter((c) => cortexSet.has(c)).length / topClerk.length : 0;

    const outcome: RaceOutcome = {
      query: q,
      at: Date.now() / 1000,
      clerk_ids: clerkIds,
      cortex_ids: cortexIds,
      overlap,
      cortex_only_verified: cortexOnlyVerified,
      recall_at_k: recall,
      ms_clerk: +(t1 - t0).toFixed(2),
      ms_cortex: +(t2 - t1).toFixed(2),
    };

    if (learn) {
      const positives = [...clerkIds.slice(0, 10), ...cortexOnlyVerified];
      const verSet = new Set(cortexOnlyVerified);
      const negatives = cortexIds.filter((c) => !clerkSet.has(c) && !verSet.has(c)).slice(0, 10);
      this.cortexReinforce(q, positives, negatives);
      this.querylog.push(outcome);
      await this.save();
    }

    const entriesById = new Map(this.liveEntries().map((e) => [e.entry_id, e]));
    const byId = new Map<string, BagResult>();
    clerkHits.forEach(([cid, score], rank) => {
      const eid = cid.split(":")[0];
      const ent = entriesById.get(eid);
      const ch = this.chunks.get(cid);
      const where = ent ? this.whereabouts(ent) : { reachable: true, where: "bag (indexeddb)" };
      byId.set(cid, {
        chunk_id: cid,
        entry_id: eid,
        score,
        source: "clerk",
        name: ch?.name || ent?.name || eid,
        preview: this.previewSnippet(ch?.text || "", q),
        rank_clerk: rank,
        rank_cortex: null,
        presence: ent?.presence || "here",
        vault_id: ent?.vault_id || "",
        parent_id: ent?.parent_id || "",
        ...where,
      });
    });
    cortexHits.forEach(([cid, score], rank) => {
      const existing = byId.get(cid);
      if (existing) {
        existing.source = "both";
        existing.rank_cortex = rank;
      } else {
        const eid = cid.split(":")[0];
        const ent = entriesById.get(eid);
        const ch = this.chunks.get(cid);
        const where = ent ? this.whereabouts(ent) : { reachable: true, where: "bag (indexeddb)" };
        byId.set(cid, {
          chunk_id: cid,
          entry_id: eid,
          score,
          source: "cortex",
          name: ch?.name || ent?.name || eid,
          preview: this.previewSnippet(ch?.text || "", q),
          rank_clerk: null,
          rank_cortex: rank,
          presence: ent?.presence || "here",
          vault_id: ent?.vault_id || "",
          parent_id: ent?.parent_id || "",
          ...where,
        });
      }
    });

    const tierRank = { both: 0, clerk: 1, cortex: 2 };
    const results = [...byId.values()]
      .sort((a, b) => {
        const dt = tierRank[a.source] - tierRank[b.source];
        if (dt !== 0) return dt;
        const ra = a.rank_clerk ?? a.rank_cortex ?? 999;
        const rb = b.rank_clerk ?? b.rank_cortex ?? 999;
        return ra - rb;
      })
      .slice(0, limit);

    return { results, outcome, tier: "browser-idb" };
  }

  async consolidate(): Promise<{ consolidated: number; tier: string }> {
    await this.ensureLoaded();
    const n = this.ids.length;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const base = i * DIM;
      let fnSq = 0;
      for (let d = 0; d < DIM; d++) fnSq += this.wFast[base + d] * this.wFast[base + d];
      if (fnSq > 1e-6) {
        moved++;
        let snSq = 0;
        for (let d = 0; d < DIM; d++) {
          const blended = (1 - TAU_CONSOLIDATE) * this.wSlow[base + d] + TAU_CONSOLIDATE * this.wFast[base + d];
          this.wSlow[base + d] = blended;
          snSq += blended * blended;
          this.wFast[base + d] *= FAST_DECAY;
        }
        const sn = Math.sqrt(snSq);
        if (sn > 1e-8) for (let d = 0; d < DIM; d++) this.wSlow[base + d] /= sn;
      }
    }
    this.corpus.push({ at: Date.now() / 1000, event: "consolidate" });
    await this.save();
    return { consolidated: moved, tier: "browser-idb" };
  }

  async dream(nTowers = 6, topTerms = 6): Promise<{ towers: TowerReport[]; tier: string }> {
    await this.ensureLoaded();
    const n = this.ids.length;
    if (n === 0) return { towers: [], tier: "browser-idb" };
    const k = Math.max(1, Math.min(nTowers, n));
    // Spherical k-means over wSlow
    const centroids = new Float32Array(k * DIM);
    for (let c = 0; c < k; c++) {
      const pick = Math.floor((c * n) / k);
      centroids.set(this.wSlow.subarray(pick * DIM, (pick + 1) * DIM), c * DIM);
    }
    const assign = new Int32Array(n);
    for (let iter = 0; iter < 18; iter++) {
      for (let i = 0; i < n; i++) {
        let bestC = 0, bestDot = -2;
        const ib = i * DIM;
        for (let c = 0; c < k; c++) {
          let dot = 0;
          const cb = c * DIM;
          for (let d = 0; d < DIM; d++) dot += this.wSlow[ib + d] * centroids[cb + d];
          if (dot > bestDot) { bestDot = dot; bestC = c; }
        }
        assign[i] = bestC;
      }
      centroids.fill(0);
      for (let i = 0; i < n; i++) {
        const cb = assign[i] * DIM, ib = i * DIM;
        for (let d = 0; d < DIM; d++) centroids[cb + d] += this.wSlow[ib + d];
      }
      for (let c = 0; c < k; c++) {
        const cb = c * DIM;
        let sq = 0;
        for (let d = 0; d < DIM; d++) sq += centroids[cb + d] * centroids[cb + d];
        const norm = Math.sqrt(sq);
        if (norm > 1e-8) for (let d = 0; d < DIM; d++) centroids[cb + d] /= norm;
      }
    }

    const groups = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const g = groups.get(assign[i]) || [];
      g.push(i);
      groups.set(assign[i], g);
    }
    const report: TowerReport[] = [];
    for (const [cid, members] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
      const termCounts = new Map<string, number>();
      const fileCounts = new Map<string, number>();
      for (const idx of members.slice(0, 300)) {
        const ch = this.chunks.get(this.ids[idx]);
        if (!ch) continue;
        fileCounts.set(ch.name, (fileCounts.get(ch.name) || 0) + 1);
        for (const t of bagWords(ch.text)) {
          if (t.length > 3 && !/^\d+$/.test(t) && !STOP_WORDS.has(t)) {
            termCounts.set(t, (termCounts.get(t) || 0) + 1);
          }
        }
      }
      report.push({
        tower: cid,
        size: members.length,
        terms: [...termCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, topTerms).map(([t]) => t),
        files: [...fileCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f]) => f),
      });
    }
    this.towers = report;
    this.corpus.push({ at: Date.now() / 1000, event: "dream", towers: report.length });
    await this.save();
    return { towers: report, tier: "browser-idb" };
  }

  /** Fast-weights-only confidence check (`max(w_fast · q) > 0.35`) to separate taught codewords from real holes */
  cortexIsConfident(query: string, threshold = 0.35): boolean {
    const n = this.ids.length;
    if (n === 0) return false;
    const q = encodeHashing(query, DIM);
    let maxDot = -1;
    for (let i = 0; i < n; i++) {
      let dot = 0;
      const base = i * DIM;
      for (let d = 0; d < DIM; d++) dot += this.wFast[base + d] * q[d];
      if (dot > maxDot) maxDot = dot;
    }
    return maxDot > threshold;
  }

  computeGaps(): { gaps: Array<[string, number]>; learned: Array<[string, number]> } {
    const empty = new Map<string, number>();
    for (const rec of this.querylog) {
      if (!rec.clerk_ids.length && !rec.cortex_only_verified.length && rec.query) {
        empty.set(rec.query, (empty.get(rec.query) || 0) + 1);
      }
    }
    const repeated = [...empty.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 20);
    const gaps: Array<[string, number]> = [];
    const learned: Array<[string, number]> = [];
    for (const [qq, n] of repeated) {
      if (this.cortexIsConfident(qq)) learned.push([qq, n]);
      else gaps.push([qq, n]);
    }
    return { gaps, learned };
  }

  /** Teach a codeword directly (`query -> target chunk_id or entry_id`) so users can test non-neural associative learning in 1 click */
  async teachAssociation(query: string, targetChunkOrEntryId: string, steps = 6): Promise<void> {
    await this.ensureLoaded();
    const cids = this.pos.has(targetChunkOrEntryId)
      ? [targetChunkOrEntryId]
      : this.ids.filter((id) => id.startsWith(targetChunkOrEntryId + ":") || this.chunks.get(id)?.name === targetChunkOrEntryId);
    if (!cids.length) return;
    // If an earlier empty search pushed w_fast strictly antiparallel to q (`dot < -0.5`),
    // re-seed w_fast along q directly because unit-norm renormalization otherwise keeps it stuck at -q!
    const q = encodeHashing(query, DIM);
    for (const cid of cids) {
      const i = this.pos.get(cid);
      if (i === undefined) continue;
      const base = i * DIM;
      let dot = 0;
      for (let d = 0; d < DIM; d++) dot += this.wFast[base + d] * q[d];
      if (dot < -0.25) {
        for (let d = 0; d < DIM; d++) this.wFast[base + d] = q[d];
      }
    }
    for (let s = 0; s < steps; s++) this.cortexReinforce(query, cids, []);
    await this.save();
  }

  /** Zero-hallucination Computed Voice (`ask.py` port) */
  async ask(question: string): Promise<{ text: string; intent: string; detail?: unknown; tier: string }> {
    await this.ensureLoaded();
    const q = String(question || "").replace(/^\s*(hey |hi |ok |okay )?hermione[,:!]?\s*/i, "").trim();
    if (!q) {
      return {
        text: "I'm here. Ask me what you added this week, what you've been into, what you're missing, or versions.",
        intent: "hello",
        tier: "browser-idb",
      };
    }

    if (/\bwhat.*(did|have) i (add|put|drop|save)|\bwhat'?s? new\b|\brecent additions\b|\banything new\b/i.test(q)) {
      const entries = this.liveEntries().sort((a, b) => b.ingested_at - a.ingested_at);
      if (!entries.length) return { text: "Nothing in the bag yet.", intent: "additions", tier: "browser-idb" };
      const rev = entries.filter((e) => e.parent_id).length;
      const names = [...new Set(entries.map((e) => e.name))].slice(0, 8);
      const revNote = rev > 0 ? `, ${rev} revision${rev === 1 ? "" : "s"} of earlier items` : "";
      return {
        text: `You have ${entries.length} thing${entries.length === 1 ? "" : "s"} in the bag${revNote}.\n  ` + names.join("\n  "),
        intent: "additions",
        detail: { count: entries.length, revisions: rev, names },
        tier: "browser-idb",
      };
    }

    if (/\bwhat.*(have|'ve) i been (into|reading|working|looking)|\bwhat.*on my mind\b/i.test(q)) {
      if (!this.querylog.length) return { text: "You haven't searched for anything yet.", intent: "interests", tier: "browser-idb" };
      const counts = new Map<string, number>();
      for (const rec of this.querylog) {
        for (const w of bagWords(rec.query)) if (w.length > 3) counts.set(w, (counts.get(w) || 0) + 1);
      }
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
      return {
        text: `${this.querylog.length} search${this.querylog.length === 1 ? "" : "es"}, mostly around: ${top.join(", ") || "short terms"}.`,
        intent: "interests",
        detail: { queries: this.querylog.length, terms: top },
        tier: "browser-idb",
      };
    }

    if (/\bwhat.*(am i|are we) missing\b|\bwhat don'?t i have\b|\bgaps?\b|\bblind spots?\b/i.test(q)) {
      if (!this.querylog.length) return { text: "No searches logged yet, so no gaps to report.", intent: "gaps", tier: "browser-idb" };
      const { gaps, learned } = this.computeGaps();
      const parts: string[] = [];
      if (gaps.length) parts.push("Things you keep looking for and don't have:\n" + gaps.map(([qq, n]) => `  ${n}x  ${qq}`).join("\n"));
      if (learned.length) parts.push("No literal match, but I've learned to answer these:\n" + learned.map(([qq, n]) => `  ${n}x  ${qq}`).join("\n"));
      if (parts.length) return { text: parts.join("\n\n"), intent: "gaps", detail: { gaps, learned }, tier: "browser-idb" };
      return { text: "Nothing you've looked for repeatedly has come back empty.", intent: "gaps", tier: "browser-idb" };
    }

    if (/\bunreachable\b|\bwhat'?s? unplugged\b|\bwhich (drive|vault)\b|\bwhere is\b/i.test(q)) {
      const miss = this.unreachable();
      if (!miss.length) return { text: "Everything in the bag is reachable right now.", intent: "whereabouts", tier: "browser-idb" };
      return {
        text: `${miss.length} thing${miss.length === 1 ? "" : "s"} indexed as shadow records (searchable, bytes in external vault):\n` +
          miss.slice(0, 8).map((m) => `  ${m.name} (${m.where})`).join("\n"),
        intent: "whereabouts",
        detail: { unreachable: miss.length },
        tier: "browser-idb",
      };
    }

    if (/\bversions? of\b|\bhow.*changed\b|\bearlier versions?\b/i.test(q)) {
      const rev = this.liveEntries().filter((e) => e.parent_id);
      if (!rev.length) return { text: "Nothing in the bag has been revised yet.", intent: "versions", tier: "browser-idb" };
      const counts = new Map<string, number>();
      for (const e of rev) counts.set(e.name, (counts.get(e.name) || 0) + 1);
      return {
        text: "Things you've revised (introns inherited across edits):\n" +
          [...counts.entries()].map(([n, c]) => `  ${c + 1} versions  ${n}`).join("\n"),
        intent: "versions",
        tier: "browser-idb",
      };
    }

    if (/\bhow (big|much|many)\b|\bsize of\b|\bwhat.*in (the bag|here)\b/i.test(q)) {
      const st = await this.status();
      return {
        text: `${st.ledger.entries} thing${st.ledger.entries === 1 ? "" : "s"}, ${(st.ledger.bytes / 1024).toFixed(1)} KB of content, ${st.cortex.introns} introns (${(st.cortex.bytes / 1024).toFixed(1)} KB index).`,
        intent: "size",
        detail: st,
        tier: "browser-idb",
      };
    }

    const found = await this.find(q, 5, true);
    if (!found.results.length) {
      return { text: "I don't have a stock answer for that, and searching for it found nothing.", intent: "fallback_empty", tier: "browser-idb" };
    }
    return {
      text: "I don't have a stock answer for that, so I searched:\n" + found.results.map((r) => `  [${r.source}] ${r.name}`).join("\n"),
      intent: "fallback_search",
      detail: { hits: found.results.length },
      tier: "browser-idb",
    };
  }

  async status() {
    await this.ensureLoaded();
    const live = this.liveEntries();
    const bytes = live.reduce((s, e) => s + e.size, 0);
    const revisions = live.filter((e) => e.parent_id).length;
    const { gaps, learned } = this.computeGaps();
    const heads = this.heads().sort((a, b) => b.ingested_at - a.ingested_at).slice(0, 50);
    const intronBytes = this.wFast.byteLength + this.wSlow.byteLength + this.bloomsT.byteLength + this.stats.byteLength;
    const nQ = this.querylog.length;
    const evalSummary = nQ
      ? {
          queries: nQ,
          recall_at_k: this.querylog.reduce((s, o) => s + o.recall_at_k, 0) / nQ,
          cortex_only: this.querylog.reduce((s, o) => s + o.cortex_only_verified.length, 0) / nQ,
        }
      : { queries: 0 };
    return {
      tier: "browser-idb",
      ledger: { entries: live.length, bytes, revisions },
      clerk: { chunks: this.chunks.size, terms: this.postings.size },
      cortex: { introns: this.ids.length, dim: DIM, bloom_bytes: BLOOM_BYTES, bytes: intronBytes },
      unreachable: this.unreachable().length,
      unreachable_items: this.unreachable().slice(0, 20),
      corpus_events: this.corpus.length,
      queries_logged: nQ,
      vaults: { ...this.vaults },
      towers: this.towers,
      gaps,
      learned,
      evaluate: evalSummary,
      heads: heads.map((h) => ({ ...h, ...this.whereabouts(h) })),
    };
  }
}

// ===================== Two-Tier Client (Auto-Upgrades Standalone IDB <-> Disk Hermione) =====================
export class BagClient {
  local = new BrowserBag();
  remoteBase: string | null = null;
  probed = false;
  preferLocalOnly = false;
  lastMiss: { query: string; at: number } | null = null;
  listeners = new Set<() => void>();

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private notify(): void {
    for (const fn of this.listeners) {
      try { fn(); } catch {}
    }
  }

  private candidateUrl(): string | null {
    if (this.preferLocalOnly || typeof window === "undefined") return null;
    try {
      if (window.location.protocol === "http:" || window.location.protocol === "https:") {
        return window.location.origin;
      }
    } catch {}
    return null;
  }

  async probeRemote(force = false): Promise<boolean> {
    if (this.preferLocalOnly) { this.remoteBase = null; return false; }
    if (this.probed && !force) return this.remoteBase !== null;
    this.probed = true;
    const base = this.candidateUrl();
    if (!base || typeof fetch === "undefined") { this.remoteBase = null; return false; }
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = ac ? setTimeout(() => ac.abort(), 900) : 0;
    try {
      const r = await fetch(`${base}/eidola/bag/status`, ac ? { signal: ac.signal } : undefined);
      if (r.ok) {
        const st = await r.json();
        if (st && st.tier === "hermione-disk") {
          this.remoteBase = base;
          void this.syncDeltaAndShadow(st);
          return true;
        }
      }
    } catch {
      // Quietly stay in standalone browser-idb mode
    } finally {
      if (to) clearTimeout(to);
    }
    this.remoteBase = null;
    return false;
  }

  /** Replay unsynced browser entries up to Python Hermione, and mirror remote heads as offline shadow records */
  private async syncDeltaAndShadow(remoteStatus?: any): Promise<void> {
    if (!this.remoteBase) return;
    await this.local.ensureLoaded();
    let pushed = false;
    for (const e of this.local.liveEntries().sort((a, b) => a.ingested_at - b.ingested_at)) {
      if (!e.synced && e.presence === "here") {
        const text = this.local.blobs.get(e.sha256);
        if (text) {
          try {
            await fetch(`${this.remoteBase}/eidola/bag/ingest`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ text, name: e.name }),
            });
            e.synced = true;
            pushed = true;
          } catch {}
        }
      }
    }
    // Mirror remote heads not yet in local IDB as lightweight shadow records (`presence: "vaulted"`)
    const heads = Array.isArray(remoteStatus?.heads) ? remoteStatus.heads : [];
    const localIds = new Set(this.local.liveEntries().map((e) => e.entry_id));
    for (const h of heads) {
      if (h.entry_id && !localIds.has(h.entry_id)) {
        this.local.journal.push({
          entry_id: h.entry_id,
          sha256: h.sha256 || h.entry_id,
          name: h.name || h.entry_id,
          suffix: h.suffix || ".txt",
          size: Number(h.size || 0),
          ingested_at: Number(h.ingested_at || Date.now() / 1000),
          kind: h.kind || "file",
          parent_id: h.parent_id || "",
          presence: "vaulted",
          vault_id: h.vault_id || "local-hermione",
          synced: true,
        });
        pushed = true;
      }
    }
    if (Array.isArray(remoteStatus?.towers) && remoteStatus.towers.length) {
      this.local.towers = remoteStatus.towers;
      pushed = true;
    }
    if (pushed) await this.local.save();
  }

  private async postRemote(path: string, body: unknown): Promise<any | null> {
    if (!(await this.probeRemote())) return null;
    try {
      const r = await fetch(`${this.remoteBase}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) return await r.json();
    } catch {
      this.remoteBase = null;
    }
    return null;
  }

  async status(): Promise<any> {
    if (await this.probeRemote()) {
      try {
        const r = await fetch(`${this.remoteBase}/eidola/bag/status`);
        if (r.ok) {
          const st = await r.json();
          void this.syncDeltaAndShadow(st);
          return st;
        }
      } catch {
        this.remoteBase = null;
      }
    }
    return this.local.status();
  }

  async note(text: string, name = "note.md"): Promise<any> {
    const localRes = await this.local.ingest({ text, name, kind: "note", synced: Boolean(this.remoteBase) });
    const rem = await this.postRemote("/eidola/bag/note", { text, name });
    this.notify();
    return rem || localRes;
  }

  async ingest(params: { text?: string; data?: unknown; bytes_b64?: string; path?: string; name?: string; vault_id?: string; copy?: boolean }): Promise<any> {
    let localRes: any = null;
    if (!params.path && (params.text !== undefined || params.data !== undefined)) {
      localRes = await this.local.ingest({
        text: params.text,
        data: params.data,
        name: params.name,
        vault_id: params.vault_id,
        copy: params.copy,
        synced: Boolean(this.remoteBase),
      });
    }
    const rem = await this.postRemote("/eidola/bag/ingest", params);
    this.notify();
    return rem || localRes || { ingested: 0 };
  }

  async find(query: string, limit = 10, learn = true): Promise<{ results: BagResult[]; outcome: RaceOutcome | null; tier: string }> {
    const rem = await this.postRemote("/eidola/bag/find", { query, limit, learn });
    let res: { results: BagResult[]; outcome: RaceOutcome | null; tier: string };
    if (rem && Array.isArray(rem.results)) {
      // Also reinforce local shadow introns lightly so offline continuity learns too
      void this.local.find(query, limit, learn);
      res = rem;
    } else {
      res = await this.local.find(query, limit, learn);
    }
    const qClean = String(query || "").trim();
    if (qClean && res.outcome && (!res.outcome.clerk_ids || res.outcome.clerk_ids.length === 0)) {
      this.lastMiss = { query: qClean, at: Date.now() };
    } else if (res.outcome && res.outcome.clerk_ids && res.outcome.clerk_ids.length > 0) {
      this.lastMiss = null;
    }
    return res;
  }

  /**
   * Implicit behavioral reinforcement: if a user recently searched for a query that Clerk missed
   * (zero literal overlap) and selects/opens a document within 90s, quietly reinforce that link.
   */
  async recordImplicitSelection(target: string, windowMs = 90_000): Promise<{ learned: boolean; query?: string; target?: string }> {
    const miss = this.lastMiss;
    if (!miss || !target || Date.now() - miss.at > windowMs) return { learned: false };
    this.lastMiss = null;
    await this.teach(miss.query, target, 6);
    return { learned: true, query: miss.query, target };
  }

  async ask(question: string): Promise<{ text: string; intent: string; detail?: unknown; tier: string }> {
    const rem = await this.postRemote("/eidola/bag/ask", { question });
    if (rem && typeof rem.text === "string") return rem;
    return this.local.ask(question);
  }

  async consolidate(): Promise<any> {
    const localRes = await this.local.consolidate();
    const rem = await this.postRemote("/eidola/bag/metabolism", { op: "consolidate" });
    this.notify();
    return rem || localRes;
  }

  async dream(nTowers = 6): Promise<any> {
    const localRes = await this.local.dream(nTowers);
    const rem = await this.postRemote("/eidola/bag/metabolism", { op: "dream", n_towers: nTowers });
    this.notify();
    return rem || localRes;
  }

  async rebuild(): Promise<any> {
    const rem = await this.postRemote("/eidola/bag/metabolism", { op: "rebuild" });
    this.notify();
    return rem || (await this.local.status());
  }

  async teach(query: string, target: string, steps = 6): Promise<any> {
    await this.local.teachAssociation(query, target, steps);
    const rem = await this.postRemote("/eidola/bag/teach", { query, target, steps });
    this.notify();
    return rem || { taught: true, tier: "browser-idb" };
  }

  async vault(op: "list" | "attach" | "detach", vault_id?: string, path?: string): Promise<any> {
    await this.local.ensureLoaded();
    if (op === "attach" && vault_id && path) this.local.vaults[vault_id] = path;
    if (op === "detach" && vault_id) delete this.local.vaults[vault_id];
    await this.local.save();
    const rem = await this.postRemote("/eidola/bag/vault", { op, vault_id, path });
    this.notify();
    return rem || { vaults: { ...this.local.vaults }, unreachable: this.local.unreachable(), tier: "browser-idb" };
  }
}

export const BAG = new BagClient();
