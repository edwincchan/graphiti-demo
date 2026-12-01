# Graphiti + Neo4j TypeScript RAG demo

This repository is a local, Docker-based demo of temporal Graph RAG.
The TypeScript application asks questions, Graphiti retrieves current and
historical graph facts from Neo4j, and local Ollama generates the final answer.
No cloud LLM key is required.

The implementation plan is in [docs/implementation-plan.md](docs/implementation-plan.md).

## Quick start

1. Install Docker Desktop and [Ollama](https://ollama.com/), then start Ollama.
2. Pull the models selected in `.env`:

   ```sh
   ollama pull qwen3.8:27b-mlx
   ollama pull nomic-embed-text
   ```

   The first model extracts graph facts and generates answers; the second creates
   the embeddings Graphiti uses for search. Both are required.
3. Copy `.env.example` to `.env` and set `OLLAMA_BASE_URL` if Docker cannot
   reach Ollama at `http://host.docker.internal:11434`.
4. Run `docker compose up --build -d`, then open the demo at
   `http://localhost:3000` and select **Reset and seed**.
5. With the stack running, verify the seeded graph with `docker compose exec app npm run test:e2e`.

Do not expose the Graphiti MCP container outside Docker: it is a reference
server without authentication or authorization.
