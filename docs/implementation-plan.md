# Implementation plan: local Graphiti RAG demo

## Goal

Build the smallest useful demo that answers questions over a changing set of
product-support facts. It must show why Graphiti differs from ordinary document
RAG: a superseded fact is retained as history, while the answer uses the current
fact.

The application is TypeScript. Graphiti itself remains the supported Python
service behind its MCP interface; the Node application does not reimplement its
extraction, temporal handling, or retrieval.

```text
browser → TypeScript app (port 3000) → Graphiti MCP (private) → Neo4j
                 └──────────────────→ local Ollama
Graphiti MCP ───────────────────────→ local Ollama
```

## Scope

| Area | Planned artifact | Responsibility |
| --- | --- | --- |
| Runtime | `docker-compose.yml` | Start app, Neo4j, and Graphiti MCP with health checks and named Neo4j storage. |
| Graphiti | `graphiti/config.yaml` | Select Neo4j plus Ollama's OpenAI-compatible `/v1` endpoint. |
| App | `app/` TypeScript service and one static page | Seed, query, synthesize an answer, and display supporting facts. |
| Fixtures | `app/src/seed.ts` | A small deterministic story with one changed fact. |
| Config | `.env.example` | Local model names, Ollama URL, Neo4j password, and Graphiti group ID. |
| Verification | one end-to-end smoke test | Seed → query → verify the current fact and a citation/fact are returned. |
| Docs | this file and `README.md` | One-command local setup and demo script. |

No users, uploads, streaming, public API, multi-tenancy, general document
chunking, or production deployment belong in this demo.

## Services and networking

`docker compose up --build` will start exactly three services:

1. **Neo4j**: a pinned Neo4j 5.x image with a named `/data` volume. Publish
   Browser only to `127.0.0.1:7474`; keep Bolt internal unless debugging needs
   it.
2. **Graphiti MCP**: a pinned Graphiti MCP image configured with Neo4j's Compose
   hostname. It has no host port in the default setup. The app reaches its
   streamable HTTP endpoint over the Compose network.
3. **App**: Node + TypeScript, published on `127.0.0.1:3000`. It is the only
   user-facing service.

The Compose file makes the Graphiti service wait for Neo4j's health check. The
app waits until the seeded Pro-plan fact is searchable before it reports success.
Neo4j data persists until `docker compose down -v` is explicitly run.

## Local Ollama configuration

Ollama runs on the developer host, not in Compose. Both the app and Graphiti
call the same host through its OpenAI-compatible endpoint:

```dotenv
# .env.example
OLLAMA_BASE_URL=http://host.docker.internal:11434
OLLAMA_CHAT_MODEL=<a capable local chat model>
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
GRAPHITI_GROUP_ID=demo-support
NEO4J_PASSWORD=change-me-locally
```

The app uses `${OLLAMA_BASE_URL}/api/chat` to synthesize the answer. Graphiti's
mounted MCP configuration uses `${OLLAMA_BASE_URL}/v1`, a dummy API key such as
`ollama`, and the configured chat model for extraction. It must select the
Graphiti release/configuration path that uses `OpenAIGenericClient` for a
non-OpenAI endpoint, rather than the OpenAI Responses client.

For macOS and Windows Docker Desktop, `host.docker.internal` resolves to the
host. On Linux, Compose must add `host.docker.internal:host-gateway` under
`extra_hosts`, or the user must override `OLLAMA_BASE_URL` with the host's
reachable address. The README will include both forms.

Before Compose starts, the setup guide will require:

```sh
ollama serve
ollama pull <the chosen chat model>
ollama pull nomic-embed-text
```

Graphiti needs reliable structured JSON for entity and fact extraction. The
smoke test is therefore also the compatibility gate for the chosen chat model:
if ingestion fails schema validation, use a more capable model or adjust the
pinned Graphiti configuration's structured-output mode. Keep Graphiti's
concurrency low (one or two) for a laptop-hosted model.

## Application contract

Use a small Node HTTP server and the official MCP TypeScript client. Do not add
a web framework unless the starter setup already includes one.

### `POST /api/reset-and-seed`

1. Add every fixture episode to a fresh group derived from `GRAPHITI_GROUP_ID`, with explicit timestamps.
2. Switch reads to that group only after Graphiti makes the Pro fact searchable.
3. Clear the previously active group and return the number of accepted episodes.

### `POST /api/ask`

Input: `{ "question": "What plan is Acme on now?" }`.

1. Reject a blank or overly long question.
2. Use Graphiti's fact/relationship search tool scoped to `GRAPHITI_GROUP_ID`.
3. Send the question and a bounded list of retrieved facts to Ollama.
4. Return `{ answer, facts }`; render the facts beneath the answer as its
   evidence.

The answer prompt must say to use only the supplied facts and to say that the
answer is unknown when retrieval is empty. It must not give the browser or
Ollama direct access to Neo4j or Graphiti credentials.

## Demo data and UI

`app/src/seed.ts` contains 3 short dated episodes about one customer.
For example, an older episode says Acme has the Starter plan and a later episode
says it moved to Pro. Preset questions will include:

- What plan is Acme on now?
- When did Acme upgrade?
- Who is the current account owner?

The one-page UI has a reset/seed button, a question field, the preset buttons,
an answer, and the retrieved facts. This makes the graph retrieval inspectable
without building graph visualization software.

## Delivery order and acceptance checks

1. Add Compose, `.env.example`, `.gitignore`, and the pinned Graphiti MCP
   configuration. Confirm every container can reach only the dependencies it
   needs.
2. Implement the MCP client wrapper and the two endpoints; keep a single MCP
   session per app process.
3. Add the fixture and simple static page.
4. Add the smoke test and README commands.

Done means a clean clone can: start Ollama; pull the configured models; run
Compose; seed the episodes; ask the current-plan question; and see `Pro` plus
the supporting current fact. The test must also prove the historical Starter
fact is not presented as Acme's current plan.

## Security and operational boundaries

This is local demo infrastructure only. Graphiti's reference MCP server has no
authentication, authorization, or prompt-injection protection, so it remains on
the internal Docker network. Keep API keys out of the repository. The app must
cap question size and retrieved-fact count to control local-model latency.

## References

- [Graphiti: local OpenAI-compatible provider configuration](https://github.com/getzep/graphiti/blob/main/README.md)
- [Graphiti MCP server and available tools](https://help.getzep.com/v3/graphiti/getting-started/mcp-server)
