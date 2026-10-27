import test from "node:test";
import assert from "node:assert/strict";
import { menuPrices, sizeOptions, mergeSizeLines, quoteLines, lineName, cartTotals, type MenuSize } from "./menu-pricing";

test("prices require Regular, preserve optional zero and reject invalid amounts", () => {
  assert.deepEqual(menuPrices("19.99", "", "0"), { price: "19.99", mediumPrice: null, largePrice: "0.00" });
  for (const invalid of ["", "-1", "1.001", "NaN", "1e3", "100000000"]) assert.throws(() => menuPrices(invalid, "", ""));
  assert.throws(() => menuPrices("10", "-1", ""));
  assert.throws(() => menuPrices("10", "", "1.111"));
  assert.deepEqual(sizeOptions({ price: "10", mediumPrice: null, largePrice: "0" }).map(option => option.size), ["REGULAR", "LARGE"]);
});

const line = (size: MenuSize, qty: number, price: number) => ({ id: "food", name: "Pizza", size, qty, price, version: 0, modifiers: [] as { label: string; price: number }[] });
test("mixed sizes merge independently without mutating previous carts", () => {
  const previous = [line("LARGE", 2, 30)];
  const cart = mergeSizeLines(previous, [line("REGULAR", 1, 10), line("LARGE", 1, 30)]);
  assert.equal(previous[0].qty, 2);
  assert.equal(cart.length, 2);
  assert.equal(cart[0].qty, 3);
  assert.equal(lineName(cart[0]), "Pizza · Large");
  assert.equal(lineName({ name: "Historical pizza" }), "Historical pizza");
  assert.throws(() => mergeSizeLines([line("REGULAR", 999, 10)], [line("REGULAR", 1, 10)]));
});

test("quote lines combine same-size modifiers and retain each size and version", () => {
  const cart = [line("LARGE", 2, 30), line("REGULAR", 1, 10), { ...line("REGULAR", 2, 10), modifiers: [{ label: "No onions", price: 0 }] }];
  assert.deepEqual(quoteLines(cart), [
    { itemId: "food", size: "LARGE", quantity: 2, version: 0 },
    { itemId: "food", size: "REGULAR", quantity: 3, version: 0 },
  ]);
  assert.throws(() => quoteLines([line("REGULAR", 1, 10), { ...line("REGULAR", 1, 10), version: 1 }]));
  assert.throws(() => quoteLines([{ ...line("REGULAR", 1, 10), version: undefined }]));
});

test("mixed-size totals use decimal currency and round charges once", () => {
  const cart = [line("LARGE", 2, 29.99), line("REGULAR", 1, 19.99)];
  assert.deepEqual(cartTotals(cart, "12.50", "10.00", "0"), { subtotal: 79.97, tax: 10, service: 8, discount: 0, total: 97.97 });
  assert.equal(cartTotals([line("REGULAR", 3, 0.1)], "0", "0", "0").total, 0.3);
});
