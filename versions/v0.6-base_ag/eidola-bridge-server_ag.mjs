// eidola-bridge-server_ag.mjs — zero-dependency Node 22 Thin MCP, Bridge & Hermione Bag Companion (_ag)
// Zero application logic ("if the daemon knows what a pane is, the architecture leaked"):
//   1. Serves Eidola Head on http://localhost:4100/ (same-origin zero-CORS dev experience)
//   2. External Runtime API (/eidola/units, /eidola/eval)
//   3. Durable fsync Disk Workspace Vault (/eidola/workspaces — rescued from eidola-studio-0.3)
//   4. Hermione + NTDB Bag Companion (/eidola/bag/* — backed by Python FTS5 Clerk + Numpy Intron Cortex)
//   5. MCP Streamable HTTP (/mcp — tools/list, tools/call, resources/list, resources/read)
// Run: node eidola-bridge-server_ag.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT || 4100);
const DIR = process.cwd();
const HERE = path.dirname(fileURLToPath(import.meta.url));
const VAULT_DIR = path.join(DIR, ".eidola-workspaces");
const HERMIONE_BAG = process.env.HERMIONE_BAG || path.join(DIR, ".eidola-hermione-bag");

function resolveWorkerScript() {
  const candidates = [
    path.join(HERE, "../hermione/worker.py"),
    path.join(HERE, "hosts/hermione/worker.py"),
    path.join(DIR, "hosts/hermione/worker.py"),
    path.join(DIR, "eidola-unified_ag/hosts/hermione/worker.py"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

// --- Lazy single-process Hermione JSON-lines worker bridge ---
let workerProc = null;
let workerBuf = "";
let workerSeq = 1;
const workerPending = new Map();

function ensureHermioneWorker() {
  if (workerProc && !workerProc.killed && workerProc.exitCode === null) return workerProc;
  const script = resolveWorkerScript();
  if (!fs.existsSync(script)) {
    throw new Error(`Hermione worker.py not found at ${script}`);
  }
  const proc = spawn("python3", [script, "--bag", HERMIONE_BAG], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  workerBuf = "";
  proc.stdout.setEncoding("utf8");
  proc.stdout.on("data", (chunk) => {
    workerBuf += chunk;
    let nl;
    while ((nl = workerBuf.indexOf("\n")) !== -1) {
      const line = workerBuf.slice(0, nl).trim();
      workerBuf = workerBuf.slice(nl + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        const p = workerPending.get(msg.id);
        if (p) {
          workerPending.delete(msg.id);
          if (msg.ok) p.resolve(msg.result);
          else p.reject(new Error(msg.error || "Hermione worker error"));
        }
      } catch {
        // ignore non-JSON stdout diagnostics
      }
    }
  });
  proc.stderr.setEncoding("utf8");
  proc.stderr.on("data", (d) => {
    if (process.env.DEBUG_HERMIONE) process.stderr.write(d);
  });
  proc.on("exit", (code) => {
    for (const [, p] of workerPending) {
      p.reject(new Error(`Hermione worker exited (${code ?? "signal"})`));
    }
    workerPending.clear();
    if (workerProc === proc) workerProc = null;
  });
  workerProc = proc;
  return proc;
}

function callHermione(method, params = {}) {
  return new Promise((resolve, reject) => {
    let proc;
    try {
      proc = ensureHermioneWorker();
    } catch (e) {
      return reject(e);
    }
    const id = workerSeq++;
    const timer = setTimeout(() => {
      if (workerPending.has(id)) {
        workerPending.delete(id);
        reject(new Error(`Hermione worker timed out on ${method}`));
      }
    }, 25_000);
    workerPending.set(id, {
      resolve: (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    proc.stdin.write(JSON.stringify({ id, method, params }) + "\n");
  });
}

process.on("SIGINT", () => {
  if (workerProc) workerProc.kill("SIGTERM");
  process.exit(0);
});
process.on("SIGTERM", () => {
  if (workerProc) workerProc.kill("SIGTERM");
  process.exit(0);
});

const UNITS = {
  echo: {
    desc: "Echoes your input with a server timestamp",
    schema: { type: "object", additionalProperties: true },
    fn: (i) => ({ echo: i, at: new Date().toISOString() }),
  },
  tokens: {
    desc: "Example design-system tokens served from your repo",
    schema: { type: "object" },
    fn: () => ({ brand: "#fbbf24", surface: "#24201e", radius: 12 }),
  },
  hermione_status: {
    desc: "Status, emergent NTDB towers, negative-space gaps, and vaults of the Hermione Bag",
    schema: { type: "object", properties: {} },
    fn: () => callHermione("bag.status/1", {}),
  },
  hermione_note: {
    desc: "Drop a quick text note into the Hermione Bag (append-only SHA-256 Ledger + Clerk + Intron Cortex)",
    schema: {
      type: "object",
      properties: { text: { type: "string" }, name: { type: "string" } },
      required: ["text"],
    },
    fn: (i) => callHermione("bag.note/1", i),
  },
  hermione_ingest: {
    desc: "Ingest text, JSON data, base64 bytes, or a local file/folder path into the Hermione Bag with revision lineage & optional vault_id",
    schema: {
      type: "object",
      properties: {
        path: { type: "string" },
        text: { type: "string" },
        bytes_b64: { type: "string" },
        name: { type: "string" },
        vault_id: { type: "string" },
        copy: { type: "boolean" },
      },
    },
    fn: (i) => callHermione("bag.ingest/1", i),
  },
  hermione_find: {
    desc: "Search the Hermione Bag by racing exact SQLite FTS5 Clerk + learned Intron Cortex (teaching Cortex on every query)",
    schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
        learn: { type: "boolean" },
      },
      required: ["query"],
    },
    fn: (i) => callHermione("bag.find/1", i),
  },
  hermione_ask: {
    desc: "Ask Hermione's zero-hallucination computed voice (additions, interests, missing gaps, whereabouts, history, size, versions)",
    schema: {
      type: "object",
      properties: { question: { type: "string" } },
      required: ["question"],
    },
    fn: (i) => callHermione("bag.ask/1", i),
  },
  hermione_dream: {
    desc: "Run idle consolidate + spherical k-means dream over slow intron weights to precipitate cross-format NTDB Towers",
    schema: {
      type: "object",
      properties: { n_towers: { type: "number" } },
    },
    fn: async (i) => {
      const consolidated = await callHermione("bag.consolidate/1", {});
      const dreamt = await callHermione("bag.dream/1", i);
      return { consolidated, ...dreamt };
    },
  },
  hermione_vault: {
    desc: "Attach, detach, or inspect external Vault locations for Hermione ('search a drive that isn't plugged in')",
    schema: {
      type: "object",
      properties: {
        op: { type: "string", enum: ["list", "attach", "detach"] },
        vault_id: { type: "string" },
        path: { type: "string" },
      },
    },
    fn: (i) => callHermione("bag.vault/1", i),
  },
};

// Alias canonical Eidola capability seam names to the same handlers
const UNIT_ALIASES = {
  "bag.status/1": UNITS.hermione_status,
  "bag.note/1": UNITS.hermione_note,
  "bag.ingest/1": UNITS.hermione_ingest,
  "bag.find/1": UNITS.hermione_find,
  "bag.ask/1": UNITS.hermione_ask,
  "bag.dream/1": UNITS.hermione_dream,
  "bag.vault/1": UNITS.hermione_vault,
};

const cors = (req) => ({
  "access-control-allow-origin": req.headers.origin || "*",
  "access-control-allow-headers": req.headers["access-control-request-headers"] || "content-type,authorization,accept",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
  "access-control-allow-private-network": "true",
});

const json = (req, res, code, body) => {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8", ...cors(req) });
  res.end(JSON.stringify(body));
};

const readBody = (req, maxChars = 12_000_000) =>
  new Promise((r) => {
    let d = "";
    req.on("data", (c) => {
      if (d.length < maxChars) d += c;
    });
    req.on("end", () => {
      try {
        r(JSON.parse(d || "{}"));
      } catch {
        r({});
      }
    });
  });

function writeAtomicJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}`;
  const fd = fs.openSync(tmp, "w");
  try {
    fs.writeFileSync(fd, JSON.stringify(data, null, 2));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, filePath);
}

function resolveStaticFile(name) {
  const candidates = [
    path.join(DIR, name),
    path.join(HERE, name),
    path.join(HERE, "versions/v0.6-base_ag", name),
    path.join(HERE, "versions/v0.6-base_ag/sample-recipes", name),
    path.join(HERE, "eidola-unified_ag/versions/v0.6-base_ag", name),
    path.join(HERE, "eidola-unified_ag/versions/v0.6-base_ag/sample-recipes", name),
    path.join(HERE, "head/dist", name),
    path.join(HERE, "../../head/dist", name),
    path.join(HERE, "../../versions/v0.6-base_ag/sample-recipes", name),
  ];
  for (const fp of candidates) {
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) return fp;
  }
  return null;
}

http
  .createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors(req));
      return res.end();
    }
    const parsedUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
    const pathname = parsedUrl.pathname;

    if (pathname === "/eidola/units") {
      return json(req, res, 200, {
        units: Object.entries(UNITS).map(([name, u]) => ({
          name,
          description: u.desc,
          inputSchema: u.schema || { type: "object" },
        })),
      });
    }

    if (pathname === "/eidola/eval" && req.method === "POST") {
      const { unit, inputs } = await readBody(req);
      const u = UNITS[unit] || UNIT_ALIASES[unit];
      if (!u) return json(req, res, 404, { error: "unknown unit: " + unit });
      try {
        return json(req, res, 200, await u.fn(inputs || {}));
      } catch (e) {
        return json(req, res, 500, { error: String(e?.message || e) });
      }
    }

    // --- Hermione + NTDB Bag REST endpoints (/eidola/bag/*) ---
    if (pathname.startsWith("/eidola/bag/")) {
      try {
        if (pathname === "/eidola/bag/status" && req.method === "GET") {
          return json(req, res, 200, await callHermione("bag.status/1", {}));
        }
        if (pathname === "/eidola/bag/chunk" && req.method === "GET") {
          const cid = parsedUrl.searchParams.get("id") || "";
          return json(req, res, 200, await callHermione("bag.chunk/1", { chunk_id: cid }));
        }
        if (req.method === "POST") {
          const body = await readBody(req);
          if (pathname === "/eidola/bag/note") {
            return json(req, res, 200, await callHermione("bag.note/1", body));
          }
          if (pathname === "/eidola/bag/ingest") {
            return json(req, res, 200, await callHermione("bag.ingest/1", body));
          }
          if (pathname === "/eidola/bag/find") {
            return json(req, res, 200, await callHermione("bag.find/1", body));
          }
          if (pathname === "/eidola/bag/ask") {
            return json(req, res, 200, await callHermione("bag.ask/1", body));
          }
          if (pathname === "/eidola/bag/vault") {
            return json(req, res, 200, await callHermione("bag.vault/1", body));
          }
          if (pathname === "/eidola/bag/teach") {
            return json(req, res, 200, await callHermione("bag.teach/1", body));
          }
          if (pathname === "/eidola/bag/metabolism") {
            const op = String(body.op || "consolidate");
            const methodMap = {
              consolidate: "bag.consolidate/1",
              dream: "bag.dream/1",
              forget: "bag.forget/1",
              rebuild: "bag.rebuild/1",
              relearn: "bag.relearn/1",
            };
            const m = methodMap[op];
            if (!m) return json(req, res, 400, { error: `unknown metabolism op: ${op}` });
            return json(req, res, 200, await callHermione(m, body));
          }
        }
      } catch (e) {
        return json(req, res, 500, { error: String(e?.message || e) });
      }
    }

    if (pathname === "/eidola/workspaces" && req.method === "GET") {
      fs.mkdirSync(VAULT_DIR, { recursive: true });
      const items = fs.readdirSync(VAULT_DIR).filter((f) => f.endsWith(".json"));
      return json(req, res, 200, { workspaces: items.map((f) => f.replace(/\.json$/, "")) });
    }
    if (pathname === "/eidola/workspaces" && req.method === "POST") {
      const { name, workspace } = await readBody(req);
      const safe = String(name || "default").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "default";
      writeAtomicJson(path.join(VAULT_DIR, `${safe}.json`), workspace ?? {});
      return json(req, res, 200, { ok: true, saved: safe });
    }

    if (pathname === "/mcp" && req.method === "POST") {
      const { id, method, params } = await readBody(req);
      if (method === "tools/list") {
        return json(req, res, 200, {
          jsonrpc: "2.0",
          id,
          result: {
            tools: Object.entries(UNITS).map(([name, u]) => ({
              name,
              description: u.desc,
              inputSchema: u.schema || { type: "object" },
            })),
          },
        });
      }
      if (method === "tools/call") {
        const u = UNITS[params?.name] || UNIT_ALIASES[params?.name];
        if (!u) return json(req, res, 200, { jsonrpc: "2.0", id, error: { code: -32601, message: "unknown tool" } });
        try {
          const out = await u.fn(params?.arguments || {});
          return json(req, res, 200, {
            jsonrpc: "2.0",
            id,
            result: { content: [{ type: "text", text: JSON.stringify(out) }] },
          });
        } catch (e) {
          return json(req, res, 200, {
            jsonrpc: "2.0",
            id,
            error: { code: -32000, message: String(e?.message || e) },
          });
        }
      }
      if (method === "resources/list") {
        return json(req, res, 200, {
          jsonrpc: "2.0",
          id,
          result: {
            resources: [
              { uri: "eidola://tokens", name: "Design Tokens", mimeType: "application/json" },
              { uri: "eidola://bag/status", name: "Hermione Bag Status", mimeType: "application/json" },
              { uri: "eidola://bag/towers", name: "Hermione NTDB Emergent Towers", mimeType: "application/json" },
              { uri: "eidola://bag/gaps", name: "Hermione Negative-Space Gaps", mimeType: "application/json" },
            ],
          },
        });
      }
      if (method === "resources/read") {
        const uri = params?.uri || "eidola://tokens";
        try {
          let payload;
          if (uri === "eidola://tokens") {
            payload = UNITS.tokens.fn();
          } else {
            const st = await callHermione("bag.status/1", {});
            if (uri === "eidola://bag/towers") payload = { towers: st.towers || [] };
            else if (uri === "eidola://bag/gaps") payload = { gaps: st.gaps || [], learned: st.learned || [] };
            else payload = st;
          }
          return json(req, res, 200, {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [{ uri, mimeType: "application/json", text: JSON.stringify(payload) }],
            },
          });
        } catch (e) {
          return json(req, res, 200, {
            jsonrpc: "2.0",
            id,
            error: { code: -32000, message: String(e?.message || e) },
          });
        }
      }
      return json(req, res, 200, { jsonrpc: "2.0", id, result: {} });
    }

    if (req.method === "GET") {
      const name =
        pathname === "/" || pathname === "/base"
          ? (resolveStaticFile("eidola-base_ag.html") ? "eidola-base_ag.html" : "eidola-home-v4_ag.html")
          : pathname === "/home"
            ? "eidola-home-v4_ag.html"
            : path.basename(pathname);
      if (/\.(html|md|json|mjs|js|css|png|svg|jpg|webp)$/.test(name)) {
        const fp = resolveStaticFile(name);
        if (fp) {
          const ext = path.extname(name).toLowerCase();
          const ct =
            ext === ".html" ? "text/html; charset=utf-8" :
            ext === ".json" ? "application/json; charset=utf-8" :
            ext === ".svg" ? "image/svg+xml" :
            ext === ".png" ? "image/png" :
            ext === ".jpg" ? "image/jpeg" :
            ext === ".webp" ? "image/webp" :
            "text/plain; charset=utf-8";
          res.writeHead(200, { "content-type": ct, ...cors(req) });
          return fs.createReadStream(fp).pipe(res);
        }
      }
    }
    json(req, res, 404, { error: "not found" });
  })
  .listen(PORT, () => console.log(`Eidola head + bridge + Hermione listening on http://localhost:${PORT} (and /mcp)`));
