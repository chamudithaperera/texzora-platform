import { test } from "node:test";
import assert from "node:assert/strict";
import { restaurantHost } from "./hostname";

test("real tenant hosts and local ports survive validation", () => {
  assert.equal(restaurantHost("pizzapalace.restaurantpos.texzora.cloud", "restaurantpos.texzora.cloud"), "pizzapalace.restaurantpos.texzora.cloud");
  assert.equal(restaurantHost("PizzaPalace.restaurantpos.localhost:3003", "restaurantpos.localhost"), "pizzapalace.restaurantpos.localhost");
});
test("base host, extra labels, domain lookalikes and malformed authority are rejected", () => {
  for (const host of ["restaurantpos.texzora.cloud", "cafe.evil.restaurantpos.texzora.cloud", "cafe.restaurantposXtexzoraXcloud", "cafe.restaurantpos.texzora.cloud.evil.test", "cafe.restaurantpos.texzora.cloud@evil.test", "cafe.restaurantpos.texzora.cloud:abc", ""]) {
    assert.equal(restaurantHost(host, "restaurantpos.texzora.cloud"), null, host);
  }
});
