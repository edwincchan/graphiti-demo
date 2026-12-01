import assert from "node:assert/strict";
import test from "node:test";
import { graphitiResult } from "./graphiti-result.js";

test("Graphiti tool errors fail the request", () => {
  assert.throws(
    () => graphitiResult({ isError: true, content: [{ type: "text", text: "connection failed" }] }),
    /connection failed/,
  );
  assert.throws(
    () => graphitiResult({ content: [{ type: "text", text: '{"error":"queue failed"}' }] }),
    /queue failed/,
  );
});
