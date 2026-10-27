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

export type AddOnDefinition = { id: string; name: string; price: string };
export type SelectedAddOn = { id: string; name: string; quantity: number; unitPrice: string; defaultPrice: string };
export type MealConfiguration = { size: MenuSize; qty: number; baseUnitPrice: number; price: number; addOns: SelectedAddOn[] };

export function normalizeAddOns(extras: AddOnDefinition[]) {
  const ids = new Set<string>();
  if (extras.length > 50) throw new Error("A menu item can have at most 50 extras.");
  return extras.map(extra => {
    if (!extra.name.trim() || extra.name.trim().length > 100) throw new Error("Each extra needs a name of up to 100 characters.");
    if (ids.has(extra.id)) throw new Error("Extra IDs must be unique.");
    ids.add(extra.id);
    return { ...extra, name: extra.name.trim(), price: menuPrices(extra.price, "", "").price };
  });
}

export function configureMeal(item: Parameters<typeof sizeOptions>[0] & { addOns?: AddOnDefinition[] }, size: MenuSize, qty: number, extras: SelectedAddOn[]): MealConfiguration {
  const option = sizeOptions(item).find(option => option.size === size);
  if (!option) throw new Error("This meal size is unavailable.");
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) throw new Error("Meal quantity must be between 1 and 999.");
  const ids = new Set<string>();
  const selected = extras.map(extra => {
    const definition = item.addOns?.find(candidate => candidate.id === extra.id);
    if (!definition || ids.has(extra.id)) throw new Error("An extra is unavailable or duplicated. Reload the menu.");
    ids.add(extra.id);
    if (!Number.isInteger(extra.quantity) || extra.quantity < 1 || extra.quantity > 999) throw new Error("Extra quantity must be between 1 and 999 per meal.");
    return { ...extra, name: definition.name, defaultPrice: definition.price, unitPrice: menuPrices(extra.unitPrice, "", "").price };
  }).sort((a, b) => a.id.localeCompare(b.id));
  const unit = selected.reduce((sum, extra) => sum + cents(extra.unitPrice) * BigInt(extra.quantity), cents(String(option.price)));
  if (unit * BigInt(qty) > 99999999999999n) throw new Error("Configuration total exceeds the supported order amount.");
  return { size, qty, baseUnitPrice: option.price, price: Number(decimal(unit)), addOns: selected };
}

export function extraSummary(extra: SelectedAddOn, includePrice = true) {
  return `${extra.quantity}× ${extra.name}${includePrice ? ` @ LKR ${extra.unitPrice} each` : ""} (per meal)`;
}

export function configurationKey(line: { id: string | number; size?: MenuSize; addOns?: SelectedAddOn[] }) {
  const extras = [...(line.addOns || [])].sort((a, b) => a.id.localeCompare(b.id)).map(extra => [extra.id, extra.quantity, decimal(cents(extra.unitPrice))]);
  return JSON.stringify([String(line.id), line.size || "REGULAR", extras]);
}

type SizedLine = { id: string | number; size?: MenuSize; qty: number; modifiers: { label: string; price: number }[]; addOns?: SelectedAddOn[]; version?: number };
export function mergeSizeLines<T extends SizedLine>(cart: T[], additions: T[]): T[] {
  const result = cart.map(line => ({ ...line }));
  for (const addition of additions) {
    const existing = result.find(line => configurationKey(line) === configurationKey(addition) && JSON.stringify(line.modifiers) === JSON.stringify(addition.modifiers));
    if (existing) {
      if (existing.version !== addition.version) throw new Error("Menu prices changed. Re-add this item before checkout.");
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
  const result = new Map<string, { itemId: string; size: MenuSize; quantity: number; version: number; addOns?: { addOnId: string; quantity: number; unitPrice: string }[] }>();
  for (const line of lines) {
    const size = line.size || "REGULAR";
    const key = configurationKey(line);
    if (line.version == null) throw new Error("Reload the menu and re-add items before checkout.");
    const existing = result.get(key);
    if (existing && existing.version !== line.version) throw new Error("Menu prices changed. Re-add this item before checkout.");
    const quantity = (existing?.quantity || 0) + line.qty;
    if (quantity > 999) throw new Error("Each size is limited to 999 items.");
    result.set(key, { itemId: String(line.id), size, quantity, version: line.version, ...(line.addOns?.length ? { addOns: [...line.addOns].sort((a, b) => a.id.localeCompare(b.id)).map(extra => ({ addOnId: extra.id, quantity: extra.quantity, unitPrice: decimal(cents(extra.unitPrice)) })) } : {}) });
  }
  return [...result.values()];
}
