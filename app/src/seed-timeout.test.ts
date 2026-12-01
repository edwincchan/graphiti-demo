import assert from "node:assert/strict";
import test from "node:test";
import { HttpError, seedWithTimeout } from "./seed-timeout.js";

test("seed timeout returns 504 without settling the seed", async () => {
  const seed = new Promise<number>(() => {});
  await assert.rejects(seedWithTimeout(seed, 0), (error: unknown) => error instanceof HttpError && error.status === 504);
});
