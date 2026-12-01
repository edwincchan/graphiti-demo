import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { graphitiResult } from "./graphiti-result.js";
import { episodes } from "./seed.js";
import { HttpError, seedWithTimeout } from "./seed-timeout.js";

const port = Number(process.env.PORT ?? 3000);
const graphitiUrl = process.env.GRAPHITI_URL ?? "http://localhost:8000/mcp/";
const groupId = process.env.GRAPHITI_GROUP_ID ?? "demo-support";
const ollamaBaseUrl = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
const ollamaModel = process.env.OLLAMA_CHAT_MODEL ?? "qwen3.8:27b-mlx";

let clientPromise: Promise<Client> | undefined;
let seedPromise: Promise<number> | undefined;
let activeGroupId = groupId;
const seedTimeoutMs = 3 * 60 * 1000;

async function graphitiClient() {
  clientPromise ??= (async () => {
    const client = new Client({ name: "graphiti-demo", version: "0.1.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(graphitiUrl)));
    return client;
  })();
  return clientPromise;
}

async function callGraphiti(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await (await graphitiClient()).callTool({ name, arguments: args });
  return graphitiResult(result as { content?: unknown; isError?: boolean });
}

async function waitForSeed(seedGroupId: string) {
  while (true) {
    const search = await callGraphiti("search_memory_facts", {
      query: "What plan is Acme on now?",
      group_ids: [seedGroupId],
      max_facts: 8,
    });
    if (JSON.stringify(search.facts).includes("Pro")) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

async function body(request: IncomingMessage) {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > 4096) throw new HttpError(413, "Request body must be 4 KiB or smaller.");
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
}

function json(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(value));
}

async function answer(question: string, facts: unknown[]) {
  const response = await fetch(`${ollamaBaseUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: ollamaModel,
      stream: false,
      messages: [
        {
          role: "system",
          content: "Answer only from the supplied facts. If they do not answer the question, say you do not know.",
        },
        { role: "user", content: `Question: ${question}\n\nFacts:\n${JSON.stringify(facts)}` },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const payload = (await response.json()) as { message?: { content?: string } };
  return payload.message?.content?.trim() || "I do not know.";
}

async function resetAndSeed(seedGroupId: string) {
  for (const episode of episodes) {
    await callGraphiti("add_memory", {
      name: episode.name,
      episode_body: episode.body,
      source: "text",
      group_id: seedGroupId,
      reference_time: episode.referenceTime,
    });
  }
  await waitForSeed(seedGroupId);
  return episodes.length;
}

const page = `<!doctype html><html><head><meta charset="utf-8"><title>Graphiti RAG demo</title><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem}button,input{font:inherit;padding:.55rem;margin:.2rem}input{width:65%}pre{white-space:pre-wrap;background:#f5f5f5;padding:1rem}</style></head><body><h1>Graphiti + Neo4j RAG demo</h1><p>Seed a changing customer history, then ask about the current state.</p><button id="seed">Reset and seed</button><p><button class="preset">What plan is Acme on now?</button><button class="preset">When did Acme upgrade?</button><button class="preset">Who is Acme's account owner?</button></p><form><input id="question" placeholder="Ask a question"><button>Ask</button></form><h2>Answer</h2><pre id="answer">Seed the demo first.</pre><h2>Retrieved facts</h2><pre id="facts">—</pre><script>const $=s=>document.querySelector(s);async function post(url,value){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(value)});const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data}$('#seed').onclick=async()=>{const b=$('#seed');b.disabled=true;try{$('#answer').textContent='Extracting facts…';const d=await post('/api/reset-and-seed',{});$('#answer').textContent='Seeded '+d.count+' searchable episodes.'}catch(e){$('#answer').textContent=e.message}finally{b.disabled=false}};$('form').onsubmit=async e=>{e.preventDefault();try{const d=await post('/api/ask',{question:$('#question').value});$('#answer').textContent=d.answer;$('#facts').textContent=JSON.stringify(d.facts,null,2)}catch(e){$('#answer').textContent=e.message}};document.querySelectorAll('.preset').forEach(b=>b.onclick=()=>{$('#question').value=b.textContent;$('form').requestSubmit()})</script></body></html>`;

createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(page);
      return;
    }
    if (request.method === "GET" && request.url === "/health") return json(response, 200, { ok: true });
    if (request.method === "POST" && request.url === "/api/reset-and-seed") {
      if (seedPromise) return json(response, 409, { error: "Demo seeding is already in progress." });
      const previousGroupId = activeGroupId;
      const seedGroupId = `${groupId}-${randomUUID()}`;
      const seed = resetAndSeed(seedGroupId);
      seedPromise = seed;
      seed.then(
        () => {
          if (seedPromise !== seed) void callGraphiti("clear_graph", { group_ids: [seedGroupId] }).catch(() => {});
          else seedPromise = undefined;
        },
        () => {
          if (seedPromise === seed) seedPromise = undefined;
        },
      );
      try {
        const count = await seedWithTimeout(seed, seedTimeoutMs);
        activeGroupId = seedGroupId;
        if (previousGroupId !== seedGroupId) await callGraphiti("clear_graph", { group_ids: [previousGroupId] });
        return json(response, 200, { count });
      } catch (error) {
        if (seedPromise === seed) seedPromise = undefined;
        throw error;
      }
    }
    if (request.method === "POST" && request.url === "/api/ask") {
      const question = String((await body(request)).question ?? "").trim();
      if (!question || question.length > 500) return json(response, 400, { error: "Question must be 1–500 characters." });
      const search = await callGraphiti("search_memory_facts", { query: question, group_ids: [activeGroupId], max_facts: 8 });
      const facts = Array.isArray(search.facts) ? search.facts : [];
      return json(response, 200, { answer: await answer(question, facts), facts });
    }
    json(response, 404, { error: "Not found" });
  } catch (error) {
    clientPromise = undefined;
    json(response, error instanceof HttpError ? error.status : 502, { error: error instanceof Error ? error.message : "Service unavailable" });
  }
}).listen(port, () => console.log(`Demo listening on http://localhost:${port}`));
