import { test } from "node:test";
import assert from "node:assert/strict";
import { subscriptionDates } from "./subscription-dates";

test("free trial has a fixed seven-day expiry", () => {
  assert.deepEqual(subscriptionDates("2026-10-26", "TRIAL", 90), { endDate:"2026-11-01", renewalDate:"2026-11-02" });
});
test("monthly/yearly previews match server calendar arithmetic", () => {
  assert.deepEqual(subscriptionDates("2026-01-31", "MONTHLY", 0), {endDate:"2026-02-27",renewalDate:"2026-02-28"});
  assert.deepEqual(subscriptionDates("2026-01-31", "MONTHLY", 7), {endDate:"2026-03-06",renewalDate:"2026-03-07"});
  assert.deepEqual(subscriptionDates("2024-02-29", "ANNUAL", 0), {endDate:"2025-02-27",renewalDate:"2025-02-28"});
  assert.equal(subscriptionDates("2026-02-30", "MONTHLY", 0), null);
  assert.equal(subscriptionDates("2026-01-31", "MONTHLY", -1), null);
});
