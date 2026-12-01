import assert from "node:assert/strict";
import test from "node:test";

const baseUrl = process.env.DEMO_URL;

test("seeded graph returns Acme's current Pro plan", { skip: !baseUrl }, async () => {
  const seedRequest = fetch(`${baseUrl}/api/reset-and-seed`, { method: "POST" });
  await new Promise((resolve) => setTimeout(resolve, 25));
  const duplicateSeed = await fetch(`${baseUrl}/api/reset-and-seed`, { method: "POST" });
  assert.equal(duplicateSeed.status, 409);

  const seed = await seedRequest;
  assert.equal(seed.status, 200);

  const response = await fetch(`${baseUrl}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "What plan is Acme on now?" }),
  });
  assert.equal(response.status, 200);
  const payload = (await response.json()) as { facts?: unknown[] };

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
