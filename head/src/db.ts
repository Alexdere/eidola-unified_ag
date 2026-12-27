// The local database: IndexedDB, behind two doors (`dbtable` in, `db/put/1` out).
//
// REAL: rows are kept in the browser's own IndexedDB (database "eidola-db", one object store,
// rows keyed [table, key]). When IndexedDB is not there (a private window, a test in node), a
// Map in memory stands in and `kind` says so. Remote databases (Postgres, SQLite over HTTP,
// Supabase, …) are NOT built: the design is the same two doors answered by a host-side adapter
// the person points at (see docs/adr/0011). Nothing here is content: the table's NAME is config
// (so content), the ROWS are novelty that arrived through a door.
import { Value } from "../../core/src/index.js";

export interface Row { key: string; value: Value; seq: number }

const DB = "eidola-db", STORE = "rows";
let handle: Promise<IDBDatabase | null> | null = null;
const mem = new Map<string, Row>();
let seqN = 0;
export let kind: "indexeddb" | "memory" = "memory";

function open(): Promise<IDBDatabase | null> {
  if (handle) return handle;
  handle = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => { rq.result.createObjectStore(STORE, { keyPath: "id" }); };
      rq.onsuccess = () => { kind = "indexeddb"; resolve(rq.result); };
      rq.onerror = () => resolve(null);
      rq.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return handle;
}
const id = (table: string, key: string) => `${table}\u0000${key}`;
const tx = <T>(db: IDBDatabase, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
  new Promise((res, rej) => { const r = f(db.transaction(STORE, mode).objectStore(STORE)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function put(table: string, key: string | null, value: Value): Promise<string> {
  const k = key === null || key === undefined || key === "" ? `${Date.now().toString(36)}${(seqN++).toString(36)}` : String(key);
  const db = await open();
  if (!db) { const old = mem.get(id(table, k)); mem.set(id(table, k), { key: k, value, seq: old?.seq ?? seqN++ }); return k; }
  const old = await tx(db, "readonly", (s) => s.get(id(table, k))) as { seq?: number } | undefined;
  await tx(db, "readwrite", (s) => s.put({ id: id(table, k), table, key: k, value, seq: old?.seq ?? Date.now() * 1000 + (seqN++ % 1000) }));
  return k;
}
export async function del(table: string, key: string): Promise<void> {
  const db = await open();
  if (!db) { mem.delete(id(table, key)); return; }
  await tx(db, "readwrite", (s) => s.delete(id(table, key)));
}
export async function list(table: string): Promise<Row[]> {
  const db = await open();
  if (!db) return [...mem.entries()].filter(([k]) => k.startsWith(table + "\u0000")).map(([, r]) => r).sort((a, b) => a.seq - b.seq);
  const all = await tx(db, "readonly", (s) => s.getAll()) as Array<{ table: string; key: string; value: Value; seq: number }>;
  return all.filter((r) => r.table === table).sort((a, b) => a.seq - b.seq).map(({ key, value, seq }) => ({ key, value, seq }));
}
export async function clear(table: string): Promise<void> {
  for (const r of await list(table)) await del(table, r.key);
}
export async function available(): Promise<"indexeddb" | "memory"> { await open(); return kind; }
