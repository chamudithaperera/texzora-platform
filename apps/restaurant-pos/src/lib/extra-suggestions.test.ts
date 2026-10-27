import test from "node:test";
import assert from "node:assert/strict";
import { restaurantExtraSuggestions } from "./extra-suggestions";

test("restaurant extras combine all items and deduplicate names and equivalent prices", () => {
  const items = [
    { addOns: [{ id: "a", name: " Cheese ", price: "200" }, { id: "b", name: "Sausage", price: "200" }] },
    { addOns: [{ id: "c", name: "cheese", price: "200.00" }, { id: "d", name: "Cheese", price: "250.00" }, { id: "e", name: "No onions", price: "0" }] },
    {},
  ];
  const suggestions = restaurantExtraSuggestions(items);
  assert.deepEqual(suggestions.map(({ name, price }) => ({ name, price })), [
    { name: "Cheese", price: "200.00" }, { name: "Cheese", price: "250.00" },
    { name: "No onions", price: "0.00" }, { name: "Sausage", price: "200.00" },
  ]);
  assert.equal(new Set(suggestions.map(extra => extra.id)).size, 4);
  assert.equal(items[0].addOns?.[0].name, " Cheese ");
  assert.deepEqual(restaurantExtraSuggestions([]), []);
});
