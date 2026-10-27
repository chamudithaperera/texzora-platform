"use client";

import { useState } from "react";
import { cents, decimal } from "@/lib/money";
import { configureMeal, sizeOptions, type AddOnDefinition, type MealConfiguration, type MenuSize, type SelectedAddOn } from "@/lib/menu-pricing";

type Menu = { price: string | number; mediumPrice?: string | number | null; largePrice?: string | number | null; addOns?: AddOnDefinition[] };
type Draft = { key: string; size: MenuSize; qty: number; addOns: SelectedAddOn[] };
const money = (value: number) => `LKR ${value.toLocaleString("en-LK", { maximumFractionDigits: 2 })}`;

export function MealConfigurator({ item, initial, onSave, onCancel }: { item: Menu; initial?: MealConfiguration; onSave: (configurations: MealConfiguration[]) => void; onCancel: () => void }) {
  const [drafts, setDrafts] = useState<Draft[]>(() => initial ? [{ ...initial, key: crypto.randomUUID() }] : sizeOptions(item).map(option => ({ key: crypto.randomUUID(), size: option.size, qty: option.size === "REGULAR" ? 1 : 0, addOns: [] })));
  const [error, setError] = useState("");
  const update = (key: string, change: Partial<Draft>) => setDrafts(current => current.map(draft => draft.key === key ? { ...draft, ...change } : draft));
  const changeExtra = (draft: Draft, extra: SelectedAddOn) => update(draft.key, { addOns: draft.addOns.map(value => value.id === extra.id ? extra : value) });
  const preview = (draft: Draft) => {
    if (draft.qty === 0) return 0;
    try { const meal = configureMeal(item, draft.size, draft.qty, draft.addOns); return Number(decimal(cents(String(meal.price)) * BigInt(meal.qty))); } catch { return null; }
  };
  const totals = drafts.map(preview);
  return <>
    <p className="caption">Extras and their quantities apply to each meal in a configuration. Price changes apply to this order only.</p>
    {sizeOptions(item).filter(option => !initial || option.size === initial.size).map(option => <section className="meal-size-group" key={option.size}>
      <div className="row between"><strong>{option.label} · {money(option.price)} base</strong>
        {!initial && <button type="button" className="btn btn-sm" disabled={drafts.length >= 100} onClick={() => setDrafts(current => [...current, { key: crypto.randomUUID(), size: option.size, qty: 1, addOns: [] }])}>+ Add another configuration</button>}
      </div>
      {drafts.filter(draft => draft.size === option.size).map((draft, index) => <div className="meal-configuration" key={draft.key}>
        <div className="row between">
          <label>{option.label} configuration {index + 1} · Meal quantity<input className="input" aria-label={`${option.label} configuration ${index + 1} meal quantity`} type="number" min="0" max="999" step="1" value={draft.qty} onChange={event => update(draft.key, { qty: Math.max(0, Math.min(999, Math.trunc(Number(event.target.value) || 0))) })} /></label>
          {drafts.filter(value => value.size === option.size).length > 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrafts(current => current.filter(value => value.key !== draft.key))}>Remove configuration</button>}
        </div>
        {draft.qty > 0 && <>
          {(item.addOns || []).length === 0 && <p className="caption">No extras configured for this item.</p>}
          {(item.addOns || []).map(definition => {
            const selected = draft.addOns.find(extra => extra.id === definition.id);
            return <div className="meal-extra-row" key={definition.id}>
              <label className="meal-extra-toggle"><input type="checkbox" checked={Boolean(selected)} onChange={event => update(draft.key, { addOns: event.target.checked ? [...draft.addOns, { id: definition.id, name: definition.name, quantity: 1, unitPrice: definition.price, defaultPrice: definition.price }] : draft.addOns.filter(extra => extra.id !== definition.id) })} />{definition.name}<small>Default {money(Number(definition.price))}</small></label>
              {selected && <>
                <label>Qty per meal<input className="input" aria-label={`${option.label} configuration ${index + 1} ${definition.name} quantity per meal`} type="number" min="1" max="999" step="1" value={selected.quantity} onChange={event => changeExtra(draft, { ...selected, quantity: Number(event.target.value) })} /></label>
                <label>Unit price (LKR)<input className="input" aria-label={`${option.label} configuration ${index + 1} ${definition.name} unit price`} type="number" min="0" max="99999999.99" step="0.01" value={selected.unitPrice} onChange={event => changeExtra(draft, { ...selected, unitPrice: event.target.value })} /></label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => changeExtra(draft, { ...selected, unitPrice: definition.price })}>Reset price</button>
              </>}
            </div>;
          })}
        </>}
        <div className="row between"><span>Configuration total</span><strong>{preview(draft) == null ? "Enter valid extra quantities and prices" : money(preview(draft)!)}</strong></div>
      </div>)}
    </section>)}
    <div className="row between"><strong>Selected total</strong><strong>{totals.some(total => total == null) ? "Check prices" : money(Number(decimal(totals.reduce<bigint>((sum, total) => sum + cents(String(total || 0)), 0n))))}</strong></div>
    {error && <p role="alert" className="extra-error">{error}</p>}
    <div className="modal-footer"><button type="button" className="btn" onClick={onCancel}>Cancel</button><button type="button" className="btn btn-primary" disabled={!drafts.some(draft => draft.qty > 0)} onClick={() => {
      try {
        const configurations = drafts.filter(draft => draft.qty > 0).map(draft => configureMeal(item, draft.size, draft.qty, draft.addOns));
        if (!configurations.length) throw new Error("Select at least one meal.");
        onSave(configurations);
      } catch (error) { setError((error as Error).message); }
    }}>{initial ? "Save order changes" : "Add to Order"}</button></div>
  </>;
}
