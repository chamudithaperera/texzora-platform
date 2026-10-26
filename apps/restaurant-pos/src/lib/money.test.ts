import { test } from "node:test";
import assert from "node:assert/strict";
import { cents, decimal, lkr } from "./money";
test("money uses exact minor units and rejects invalid amounts", () => {
  assert.equal(cents("19.99") * 3n, 5997n);
  assert.equal(decimal(7347n), "73.47");
  assert.equal(lkr("999999999999.99"), "LKR 999,999,999,999.99");
  assert.equal(lkr("0.05"), "LKR 0.05");
  for (const amount of ["-1", "1.001", "1e3", "NaN", ""])
    assert.throws(() => cents(amount));
});
