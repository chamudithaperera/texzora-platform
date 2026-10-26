import { test } from "node:test";
import assert from "node:assert/strict";
import { activationPasswordError } from "./password";

test("password confirmation and UTF-8 byte limits match the API", () => {
  assert.match(activationPasswordError("correct-password", "different-password")!, /do not match/);
  assert.match(activationPasswordError("short", "short")!, /12–72/);
  assert.equal(activationPasswordError("é".repeat(6), "é".repeat(6)), null);
  assert.equal(activationPasswordError("é".repeat(36), "é".repeat(36)), null);
  assert.match(activationPasswordError("é".repeat(37), "é".repeat(37))!, /12–72/);
  assert.equal(activationPasswordError("a".repeat(72), "a".repeat(72)), null);
});
