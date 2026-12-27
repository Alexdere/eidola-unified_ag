// A FAKE streaming LLM endpoint for trying the council's real-model path without a key.
// It answers with the same scripted replies as the offline mock, but over a real HTTP stream
// (OpenAI-style or Anthropic-style SSE), with CORS open. It is not a model.
//   ../core/node_modules/.bin/tsx tools/fake-llm.ts [port] [openai|anthropic]
import http from "node:http";
import { mockRespond } from "../src/council-models.js";

const port = Number(process.argv[2] ?? 8787);
const kind = (process.argv[3] ?? "openai") as "openai" | "anthropic";
export const seenKeys: string[] = [];

const server = http.createServer((req, res) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "*");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    seenKeys.push(String(req.headers["authorization"] ?? req.headers["x-api-key"] ?? ""));
    if (req.url === "/seen") { res.writeHead(200); res.end(JSON.stringify(seenKeys)); return; }
    const prompt = JSON.parse(body).messages[0].content as string;
    const text = mockRespond(prompt);
    res.writeHead(200, { "content-type": "text/event-stream" });
    let i = 0;
    const send = () => {
      if (i >= text.length) { res.write(kind === "openai" ? "data: [DONE]\n\n" : 'data: {"type":"message_stop"}\n\n'); res.end(); return; }
      const piece = text.slice(i, i + 9); i += 9;
      res.write(kind === "openai"
        ? `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`
        : `data: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: piece } })}\n\n`);
      setTimeout(send, 8);
    };
    send();
  });
});
server.listen(port, "127.0.0.1", () => console.log(`fake ${kind} endpoint on http://127.0.0.1:${port}/v1/chat/completions`));
