import { test } from "node:test";
import assert from "node:assert/strict";
import { restaurantHost, restaurantSlug, sessionCookie } from "./hostname";
test("only the shared product hostname selects the POS app", () => {
  assert.equal(restaurantHost("restaurantpos.texzora.cloud", "restaurantpos.texzora.cloud"), "restaurantpos.texzora.cloud");
  assert.equal(restaurantHost("restaurantpos.localhost:3001", "restaurantpos.localhost"), "restaurantpos.localhost");
  for (const host of ["cafe.restaurantpos.texzora.cloud", "restaurantpos.texzora.cloud.evil.test", "restaurantpos.texzora.cloud@evil.test", "restaurantpos.texzora.cloud:abc", ""]) assert.equal(restaurantHost(host, "restaurantpos.texzora.cloud"), null);
});
test("slugs and cookies are separated by restaurant", () => {
  for (const slug of ["pizzapalace", "cafe-green"]) assert.equal(restaurantSlug(slug), true);
  for (const slug of ["Cafe", "../api", "cafe%2Fgreen", "cafe--green", "cafe-", ""]) assert.equal(restaurantSlug(slug), false);
  assert.notEqual(sessionCookie("pizzapalace"), sessionCookie("cafegreen"));
});
