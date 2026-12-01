import assert from "node:assert/strict";
import test from "node:test";

const baseUrl = process.env.DEMO_URL;

test("seeded graph returns Acme's current Pro plan", { skip: !baseUrl }, async () => {
  const responses = await Promise.all([
    fetch(`${baseUrl}/api/reset-and-seed`, { method: "POST" }),
    fetch(`${baseUrl}/api/reset-and-seed`, { method: "POST" }),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);

  const seed = responses.find((response) => response.status === 200)!;
  assert.equal(seed.status, 200);

  const response = await fetch(`${baseUrl}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "What plan is Acme on now?" }),
  });
  assert.equal(response.status, 200);
  const payload = (await response.json()) as { answer?: string; facts?: unknown[] };

  assert.match(payload.answer ?? "", /Pro/);
  const facts = JSON.stringify(payload.facts);
  assert.match(facts, /Pro/);
  assert.doesNotMatch(facts, /Acme.*currently.*Starter/i);
});

test("ask rejects an oversized request body", { skip: !baseUrl }, async () => {
  const response = await fetch(`${baseUrl}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "x".repeat(4096) }),
  });
  assert.equal(response.status, 413);
});
