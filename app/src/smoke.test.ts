import assert from "node:assert/strict";
import test from "node:test";

const baseUrl = process.env.DEMO_URL;

test("seeded graph returns Acme's current Pro plan", { skip: !baseUrl }, async () => {
  const seed = await fetch(`${baseUrl}/api/reset-and-seed`, { method: "POST" });
  assert.equal(seed.status, 200);

  let payload: { facts?: unknown[] } = {};
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const response = await fetch(`${baseUrl}/api/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "What plan is Acme on now?" }),
    });
    assert.equal(response.status, 200);
    payload = (await response.json()) as { facts?: unknown[] };
    if (JSON.stringify(payload.facts).includes("Pro")) break;
  }

  const facts = JSON.stringify(payload.facts);
  assert.match(facts, /Pro/);
  assert.doesNotMatch(facts, /Acme.*currently.*Starter/i);
});
