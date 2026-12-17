import test from "node:test";
import assert from "node:assert/strict";
import { percentages } from "../src/app/p/[id]/results.ts";

test("empty results stay empty, partial percentages sum to 100", () => {
  const result = (a, b) =>
    percentages({ options: [{ count: a }, { count: b }] });
  assert.deepEqual(result(0, 0), { total: 0, values: [0, 0] });
  assert.deepEqual(result(1, 2), { total: 3, values: [33, 67] });
  assert.deepEqual(result(1, 7), { total: 8, values: [13, 87] });
});
