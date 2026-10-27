import { cents, decimal } from "./money";
import type { AddOnDefinition } from "./menu-pricing";

export function restaurantExtraSuggestions(items: { addOns?: AddOnDefinition[] }[]): AddOnDefinition[] {
  const unique = new Map<string, AddOnDefinition>();
  for (const item of items) for (const extra of item.addOns || []) {
    const name = extra.name.trim();
    if (!name) continue;
    const price = decimal(cents(String(extra.price)));
    const key = JSON.stringify([name.toLocaleLowerCase(), price]);
    if (!unique.has(key)) unique.set(key, { id: key, name, price });
  }
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name) || Number(a.price) - Number(b.price));
}
