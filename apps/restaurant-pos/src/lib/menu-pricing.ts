import { cents, decimal } from "./money";

export const SIZES = ["REGULAR", "MEDIUM", "LARGE"] as const;
export type MenuSize = typeof SIZES[number];
export const sizeLabel = (size: MenuSize) => size.charAt(0) + size.slice(1).toLowerCase();

export function menuPrices(regular: string, medium: string, large: string) {
  const parse = (value: string, required: boolean) => {
    if (!value.trim() && !required) return null;
    const amount = cents(value.trim());
    if (amount > 9999999999n) throw new Error("Prices cannot exceed LKR 99,999,999.99.");
    return decimal(amount);
  };
  return { price: parse(regular, true)!, mediumPrice: parse(medium, false), largePrice: parse(large, false) };
}

export function sizeOptions(item: { price: string | number; mediumPrice?: string | number | null; largePrice?: string | number | null }) {
  return SIZES.flatMap(size => {
    const price = size === "REGULAR" ? item.price : size === "MEDIUM" ? item.mediumPrice : item.largePrice;
    return price == null || price === "" ? [] : [{ size, label: sizeLabel(size), price: Number(price) }];
  });
}

export function lineName(item: { name: string; size?: MenuSize }) {
  return item.size ? `${item.name} · ${sizeLabel(item.size)}` : item.name;
}

type SizedLine = { id: string | number; size?: MenuSize; qty: number; modifiers: { label: string; price: number }[] };
export function mergeSizeLines<T extends SizedLine>(cart: T[], additions: T[]): T[] {
  const result = cart.map(line => ({ ...line }));
  for (const addition of additions) {
    const existing = result.find(line => line.id === addition.id && (line.size || "REGULAR") === (addition.size || "REGULAR") && JSON.stringify(line.modifiers) === JSON.stringify(addition.modifiers));
    if (existing) {
      if (existing.qty + addition.qty > 999) throw new Error("Each size is limited to 999 items.");
      existing.qty += addition.qty;
    } else result.push({ ...addition });
  }
  return result;
}

export function cartTotals(lines: { price: number; qty: number }[], taxRate: string, serviceRate: string, discountRate: string) {
  const subtotal = lines.reduce((sum, line) => sum + cents(String(line.price)) * BigInt(line.qty), 0n);
  const charge = (rate: string) => (subtotal * cents(rate) + 5000n) / 10000n;
  const tax = charge(taxRate), service = charge(serviceRate), discount = charge(discountRate);
  return { subtotal: Number(decimal(subtotal)), tax: Number(decimal(tax)), service: Number(decimal(service)), discount: Number(decimal(discount)), total: Math.max(0, Number(decimal(subtotal + tax + service - discount))) };
}

export function quoteLines(lines: (SizedLine & { version?: number })[]) {
  const result = new Map<string, { itemId: string; size: MenuSize; quantity: number; version: number }>();
  for (const line of lines) {
    const size = line.size || "REGULAR";
    const key = `${line.id}:${size}`;
    if (line.version == null) throw new Error("Reload the menu and re-add items before checkout.");
    const existing = result.get(key);
    if (existing && existing.version !== line.version) throw new Error("Menu prices changed. Re-add this item before checkout.");
    const quantity = (existing?.quantity || 0) + line.qty;
    if (quantity > 999) throw new Error("Each size is limited to 999 items.");
    result.set(key, { itemId: String(line.id), size, quantity, version: line.version });
  }
  return [...result.values()];
}
