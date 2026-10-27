import test from "node:test";
import assert from "node:assert/strict";
import { menuPrices, sizeOptions, mergeSizeLines, quoteLines, lineName, cartTotals, configureMeal, normalizeAddOns, extraSummary, type MenuSize } from "./menu-pricing";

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

test("extras are charged per meal and order overrides preserve saved defaults", () => {
  const item = { price: "1000", largePrice: "1500", addOns: [{ id: "cheese", name: "Cheese", price: "200.00" }, { id: "sausage", name: "Sausage", price: "200.00" }] };
  const selected = { id: "sausage", name: "Sausage", quantity: 2, unitPrice: "150", defaultPrice: "200.00" };
  const configured = configureMeal(item, "REGULAR", 3, [selected]);
  assert.equal(configured.price, 1300);
  assert.equal(cartTotals([configured], "10", "5", "0").total, 4485);
  assert.equal(item.addOns[1].price, "200.00");
  assert.equal(configured.addOns[0].unitPrice, "150.00");
  assert.match(extraSummary(configured.addOns[0]), /2× Sausage @ LKR 150.00 each/);
  assert.throws(() => configureMeal(item, "REGULAR", 1, [{ ...selected, id: "unknown" }]));
  for (const unitPrice of ["", "-1", "1.001"]) assert.throws(() => configureMeal(item, "REGULAR", 1, [{ ...selected, unitPrice }]));
  assert.throws(() => configureMeal(item, "REGULAR", 1, [{ ...selected, quantity: 0 }]));
});

test("same-size meals with different extras and overrides stay separate and equivalent extras merge", () => {
  const cheese = { id: "cheese", name: "Cheese", quantity: 1, unitPrice: "200.00", defaultPrice: "200.00" };
  const sausage = { id: "sausage", name: "Sausage", quantity: 2, unitPrice: "100.00", defaultPrice: "200.00" };
  const plain = { ...line("LARGE", 1, 1500), addOns: [] };
  const extra = { ...line("LARGE", 1, 1900), addOns: [cheese, sausage] };
  const overridden = { ...line("LARGE", 1, 1850), addOns: [{ ...cheese, unitPrice: "150.00" }, sausage] };
  const cart = mergeSizeLines([plain, extra, overridden], [{ ...extra, addOns: [sausage, { ...cheese, unitPrice: "200" }] }]);
  assert.equal(cart.length, 3);
  assert.equal(cart[1].qty, 2);
  const quote = quoteLines(cart);
  assert.equal(quote.length, 3);
  assert.equal(quote[1].quantity, 2);
  assert.deepEqual(quote[1].addOns, [{ addOnId: "cheese", quantity: 1, unitPrice: "200.00" }, { addOnId: "sausage", quantity: 2, unitPrice: "100.00" }]);
  // Editing a configuration to match another line merges their meal quantities.
  const edited = mergeSizeLines(cart.filter((_, index) => index !== 2), [{ ...plain, qty: 2 }]);
  assert.equal(edited[0].qty, 3);
});

test("menu extras validate names and prices including free extras", () => {
  assert.deepEqual(normalizeAddOns([{ id: "free", name: " No onions ", price: "0" }]), [{ id: "free", name: "No onions", price: "0.00" }]);
  assert.throws(() => normalizeAddOns([{ id: "bad", name: " ", price: "200" }]));
  assert.throws(() => normalizeAddOns([{ id: "bad", name: "Cheese", price: "" }]));
});
