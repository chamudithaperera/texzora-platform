import test from "node:test";
import assert from "node:assert/strict";
import { orderTypeCode, orderTypeGradient, salesPoints } from "./sales-dashboard";
test("empty sales draw a neutral donut and a flat zero line", () => {
  assert.equal(orderTypeGradient([]), "#e2e8f0");
  assert.deepEqual(salesPoints([{ date: "2026-10-26", total: "0.00", orderCount: 0 }, { date: "2026-10-27", total: "0.00", orderCount: 0 }]).map(point => point.y), [190, 190]);
});
test("chart geometry and donut proportions follow actual sales", () => {
  const points = salesPoints([{ date: "2026-10-26", total: "100.00", orderCount: 1 }, { date: "2026-10-27", total: "200.00", orderCount: 2 }]);
  assert.equal(points[1].y, 45);
  assert.ok(points[0].y > points[1].y);
  assert.match(orderTypeGradient([{ type: "DINE_IN", total: "200.00", orderCount: 1 }, { type: "TAKEAWAY", total: "100.00", orderCount: 3 }]), /#2563eb 0% 25%, #0d9488 25% 100%/);
  assert.deepEqual(["Dine in", "Takeaway", "Delivery", "Counter"].map(orderTypeCode), ["DINE_IN", "TAKEAWAY", "DELIVERY", "COUNTER"]);
});
