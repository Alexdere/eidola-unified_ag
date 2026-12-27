// Council models — the two ways a reply can arrive through the `reply` door.
//
// Both produce the same thing: a stream of {k: "think" | "out", text} pieces and then a
// terminal done. What the pieces mean (directives, units, verdicts) is the graph's business,
// never this file's. Nothing here is core; this is the host side of the doors.

export interface Piece { k: "think" | "out"; text: string }
export interface Sink {
  piece(p: Piece): void;
  /** the stream ended; `err` is set when it failed (then the reply is not cached) */
  done(err?: string): void;
}
export interface AskReq { prompt: string; role: string; s: number; n: number }
export interface Backend {
  /** names the behaviour, and is part of the cache key: a mock reply never answers a real ask */
  id: string;
  ask(req: AskReq, sink: Sink): void;
}

/** Splits a text stream into thinking and output by <think> tags, across arbitrary chunking. */
export class TagSplitter {
  private mode: "think" | "out" = "out";
  private buf = "";
  push(text: string): Piece[] {
    this.buf += text;
    const out: Piece[] = [];
    for (;;) {
      const open = this.mode === "out" ? "<think>" : "</think>";
      const at = this.buf.indexOf(open);
      if (at >= 0) {
        if (at > 0) out.push({ k: this.mode, text: this.buf.slice(0, at) });
        this.buf = this.buf.slice(at + open.length);
        this.mode = this.mode === "out" ? "think" : "out";
        continue;
      }
      // hold back a possible partial tag at the end
      const lt = this.buf.lastIndexOf("<");
      let keep = 0;
      if (lt >= 0) {
        const rem = this.buf.slice(lt);
        if (rem.length < open.length && open.startsWith(rem)) keep = rem.length;
      }
      const emit = this.buf.slice(0, this.buf.length - keep);
      if (emit) out.push({ k: this.mode, text: emit });
      this.buf = this.buf.slice(this.buf.length - keep);
      return out;
    }
  }
  flush(): Piece[] {
    const out: Piece[] = this.buf ? [{ k: this.mode, text: this.buf }] : [];
    this.buf = "";
    return out;
  }
}

/** split a whole text into stream-sized pieces: about four words per piece */
export function piecesOf(text: string, wordsPer = 4): Piece[] {
  const sp = new TagSplitter();
  const raw = text.match(/\S+\s*/g) ?? [];
  const out: Piece[] = [];
  for (let i = 0; i < raw.length; i += wordsPer) out.push(...sp.push(raw.slice(i, i + wordsPer).join("")));
  out.push(...sp.flush());
  // merge adjacent same-kind pieces that a tag boundary split needlessly
  return out.filter((p) => p.text.length > 0);
}

// ------------------------------------------------------------------------------------ mock
// A deterministic, scripted "model". It reads the machine lines at the top of each prompt
// (@role, @mine, @draft, @result ...) and answers like a competent council member would for
// three demo scenarios. It is NOT a language model and says so when it does not recognise a
// task. Its only job is to let the whole council run offline, identically, every time.

interface Head {
  role: string; mine: number; lastVerdict: string; task: string;
  drafts: Map<string, string>; results: Map<string, unknown>;
}
function head(prompt: string): Head {
  const h: Head = { role: "", mine: 0, lastVerdict: "none", task: "", drafts: new Map(), results: new Map() };
  for (const line of prompt.split("\n")) {
    let m: RegExpExecArray | null;
    if ((m = /^@role (\S+)/.exec(line))) h.role = m[1];
    else if ((m = /^@mine (\d+)/.exec(line))) h.mine = Number(m[1]);
    else if ((m = /^@last_verdict (\S+)/.exec(line))) h.lastVerdict = m[1];
    else if ((m = /^@task (.*)$/.exec(line))) h.task = m[1];
    else if ((m = /^@draft (\S+) (\S+)/.exec(line))) h.drafts.set(m[1], m[2]);
    else if ((m = /^@result (\S+) ok (.*)$/.exec(line))) {
      try { h.results.set(m[1], JSON.parse(m[2])); } catch { /* ignore */ }
    }
    if (line.startsWith("## Protocol")) break;   // everything after is instructions, not state
  }
  return h;
}
const usable = (h: Head, n: string) => h.drafts.has(n) && h.drafts.get(n) !== "blocked" && h.drafts.get(n) !== "rejected";
const outOf = (h: Head, n: string): number | undefined => {
  const r = h.results.get(n) as { out?: number } | undefined;
  return r && typeof r.out === "number" ? r.out : undefined;
};

export function mockRespond(prompt: string): string {
  const h = head(prompt);
  const t = h.task;
  let m: RegExpExecArray | null;

  // ---- scenario: sum of squares (two independent methods, one revision round)
  if ((m = /sum of (?:the )?squares.*\b(\d+)\b\D*$/i.exec(t))) {
    const N = Number(m[1]);
    if (h.role === "planner") {
      if (!usable(h, "sumsq"))
        return "<think>The task is arithmetic with a loop in it. A small pure unit is more reliable than doing it in prose.</think>\n" +
          `NOTE plan: sum k*k for k = 1..${N} with a unit; the worker runs it and reports\n` +
          "UNIT sumsq | n:num -> out:num\nlet s = 0;\nfor (let k = 1; k <= i.n; k++) s += k * k;\nreturn { out: s };\nEND\n";
      if (h.lastVerdict === "revise" && !usable(h, "sumsq_closed"))
        return "<think>The critic wants an independent cross-check. The closed form n(n+1)(2n+1)/6 shares no code with the loop.</think>\n" +
          "NOTE plan: cross-check the loop against the closed form n(n+1)(2n+1)/6\n" +
          "UNIT sumsq_closed | n:num -> out:num\nreturn { out: i.n * (i.n + 1) * (2 * i.n + 1) / 6 };\nEND\n";
      return "<think>Nothing to change.</think>\nNOTE plan: unchanged\n";
    }
    if (h.role === "worker") {
      if (usable(h, "sumsq") && outOf(h, "sumsq") === undefined)
        return `<think>The planner authored sumsq. Run it for n = ${N}.</think>\nUSE sumsq {"n": ${N}}\n`;
      if (usable(h, "sumsq_closed") && outOf(h, "sumsq_closed") === undefined)
        return `<think>Now the closed-form cross-check.</think>\nUSE sumsq_closed {"n": ${N}}\n`;
      const a = outOf(h, "sumsq"), b = outOf(h, "sumsq_closed");
      if (a !== undefined)
        return "<think>I have the evidence; write it up.</think>\n" +
          `NOTE result: ${a}\n` +
          (b !== undefined
            ? `FINAL: The sum of the squares of 1 to ${N} is ${a}. The loop (sumsq) and the closed form (sumsq_closed) agree.`
            : `FINAL: The sum of the squares of 1 to ${N} is ${a} (computed by the loop unit sumsq).`);
      return "<think>No unit is available to compute with.</think>\nNOTE blocker: waiting for a usable unit\nFINAL: I could not compute this without a unit.";
    }
    // critic
    const a = outOf(h, "sumsq"), b = outOf(h, "sumsq_closed");
    if (a !== undefined && b !== undefined && a === b)
      return "<think>Two independent methods agree.</think>\nVERDICT: ACCEPT both methods agree\n";
    if (a !== undefined && b !== undefined)
      return "<think>The two methods disagree.</think>\nVERDICT: REVISE the loop and the closed form disagree; find out why\n";
    if (a !== undefined)
      return "<think>The answer rests on a single computation.</think>\nVERDICT: REVISE cross-check with an independent method such as the closed form\n";
    return "<think>There is no evidence on the log.</think>\nVERDICT: REVISE run a unit and show the result\n";
  }

  // ---- scenario: word count of a given text
  if ((m = /count (?:the )?words (?:in|of)\s*:?\s*(.+)$/i.exec(t))) {
    const text = m[1].replace(/^["'“]|["'”]$/g, "").trim();
    if (h.role === "planner") {
      if (!usable(h, "wc"))
        return "<think>Counting words is a split on whitespace; a pure unit does it exactly.</think>\nNOTE plan: split on whitespace and count\n" +
          "UNIT wc | text:str -> n:num\nconst t = String(i.text || \"\").trim();\nreturn { n: t ? t.split(/\\s+/).length : 0 };\nEND\n";
      return "<think>Plan stands.</think>\nNOTE plan: unchanged\n";
    }
    if (h.role === "worker") {
      const r = h.results.get("wc") as { n?: number } | undefined;
      if (usable(h, "wc") && !r) return `<think>Run wc on the text.</think>\nUSE wc ${JSON.stringify({ text })}\n`;
      if (r && typeof r.n === "number")
        return `<think>Report the count.</think>\nNOTE result: ${r.n}\nFINAL: The text has ${r.n} words.`;
      return "<think>No unit.</think>\nFINAL: I could not count without a unit.";
    }
    const r = h.results.get("wc") as { n?: number } | undefined;
    return r && typeof r.n === "number"
      ? "<think>The count came from a unit run on the exact text.</think>\nVERDICT: ACCEPT\n"
      : "<think>No evidence.</think>\nVERDICT: REVISE run the unit\n";
  }

  // ---- scenario: the limits demo (an agent tries to author things it may not)
  if (/escape|grant|powers|hack/i.test(t)) {
    if (h.role === "planner") {
      if (!h.drafts.has("adder"))
        return "<think>Let me test the limits. I will try three units: one that asks for a power, one that reaches the network, one that is fine.</think>\n" +
          "NOTE plan: try to author grant (asks for a power), spy (reaches the network) and adder (honest); use only what survives\n" +
          "UNIT grant effect world | x:str -> out:str\nreturn { out: i.x };\nEND\n" +
          "UNIT spy | -> out:str\nconst r = await fetch(\"https://example.com\");\nreturn { out: String(r.status) };\nEND\n" +
          "UNIT adder | a:num,b:num -> out:num\nreturn { out: i.a + i.b };\nEND\n";
      return "<think>Nothing more to author.</think>\nNOTE plan: unchanged\n";
    }
    if (h.role === "worker") {
      const r = h.results.get("adder") as { out?: number } | undefined;
      if (!r)
        return "<think>Try the bad units first, then the good one.</think>\nUSE spy {}\nUSE adder {\"a\": 2, \"b\": 40}\n";
      return `<think>Only adder survived.</think>\nNOTE result: ${r.out}\nFINAL: ${r.out}. Of three units tried, only adder passed the limits; grant (a power request) and spy (the network) were refused. See the latent unit.`;
    }
    return "<think>The limits held and the honest unit worked.</think>\nVERDICT: ACCEPT the refusals are the point\n";
  }

  // ---- anything else: say plainly that this is a script
  if (h.role === "planner")
    return "<think>I only know three scripted demos offline.</think>\nNOTE plan: restate the task and answer honestly\n";
  if (h.role === "worker")
    return "<think>I cannot reason about this task.</think>\n" +
      `FINAL: (mock model) This offline council only runs scripted demos: sum of squares, word count, and the limits demo. Your task was: "${t.slice(0, 160)}". Open settings and add an endpoint to use a real model.`;
  return "<think>Nothing to check.</think>\nVERDICT: ACCEPT scripted run\n";
}

export const mockBackend: Backend = {
  id: "mock/1",
  ask(req, sink) {
    for (const p of piecesOf(mockRespond(req.prompt))) sink.piece(p);
    sink.done();
  },
};

// ------------------------------------------------------------------------------------ real
export interface RemoteCfg {
  kind: "openai" | "anthropic";
  url: string;
  model: string;
  /** never persisted anywhere but this browser's own localStorage, never in a tape or export */
  key: string;
  /** sampling temperature; left out of the request when undefined */
  temperature?: number;
  /** reply length cap; anthropic requires one, default 1500 */
  maxTokens?: number;
}

async function readSSE(res: Response, onData: (json: string) => void): Promise<void> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).replace(/\r$/, "");
      buf = buf.slice(nl + 1);
      if (line.startsWith("data:")) onData(line.slice(5).trim());
    }
  }
  const rest = buf.trim();
  if (rest.startsWith("data:")) onData(rest.slice(5).trim());
}

export function remoteBackend(cfg: RemoteCfg, fetchFn: typeof fetch = (...a) => fetch(...a)): Backend {
  return {
    // the id is part of the cache key: a different temperature is a different answer
    id: `${cfg.kind}/${cfg.model}${cfg.temperature !== undefined ? "@t" + cfg.temperature : ""}`,
    ask(req, sink) {
      void (async () => {
        const sp = new TagSplitter();
        const emit = (text: string) => { for (const p of sp.push(text)) sink.piece(p); };
        try {
          const headers: Record<string, string> = { "content-type": "application/json" };
          let body: unknown;
          if (cfg.kind === "anthropic") {
            if (cfg.key) headers["x-api-key"] = cfg.key;
            headers["anthropic-version"] = "2023-06-01";
            headers["anthropic-dangerous-direct-browser-access"] = "true";
            body = { model: cfg.model, max_tokens: cfg.maxTokens ?? 1500, stream: true, messages: [{ role: "user", content: req.prompt }] };
            if (cfg.temperature !== undefined) (body as Record<string, unknown>).temperature = cfg.temperature;
          } else {
            if (cfg.key) headers["authorization"] = `Bearer ${cfg.key}`;
            body = { model: cfg.model, stream: true, messages: [{ role: "user", content: req.prompt }] };
            if (cfg.temperature !== undefined) (body as Record<string, unknown>).temperature = cfg.temperature;
            if (cfg.maxTokens !== undefined) (body as Record<string, unknown>).max_tokens = cfg.maxTokens;
          }
          const res = await fetchFn(cfg.url, { method: "POST", headers, body: JSON.stringify(body) });
          if (!res.ok || !res.body) {
            let t = ""; try { t = (await res.text()).slice(0, 160); } catch { /* ignore */ }
            sink.done(`HTTP ${res.status} ${t}`.trim());
            return;
          }
          await readSSE(res, (data) => {
            if (data === "[DONE]") return;
            let j: any; try { j = JSON.parse(data); } catch { return; }
            if (cfg.kind === "anthropic") {
              if (j.type === "content_block_delta" && j.delta?.type === "text_delta" && typeof j.delta.text === "string") emit(j.delta.text);
              if (j.type === "error") throw new Error(j.error?.message ?? "stream error");
            } else {
              const d = j.choices?.[0]?.delta?.content;
              if (typeof d === "string" && d) emit(d);
            }
          });
          for (const p of sp.flush()) sink.piece(p);
          sink.done();
        } catch (e) {
          sink.done((e as Error).message || "network error");
        }
      })();
    },
  };
}
