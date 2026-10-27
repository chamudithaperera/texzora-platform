"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FoodIcon } from "./food-icon-picker";
import { cents, decimal } from "@/lib/money";
import { configureMeal, sizeOptions, sizeLabel, type AddOnDefinition, type MealConfiguration, type MenuSize, type SelectedAddOn } from "@/lib/menu-pricing";

type Menu = { name?: string; categoryName?: string; iconUrl?: string; emoji?: string; available?: boolean; price: string | number; mediumPrice?: string | number | null; largePrice?: string | number | null; addOns?: AddOnDefinition[] };
type Draft = { size: MenuSize; qty: number; addOns: SelectedAddOn[] };
const money = (value: number | string) => `LKR ${Number(value).toLocaleString("en-LK", { maximumFractionDigits: 2 })}`;

function QuantityControl({ value, onChange, label }: { value: number; onChange: (value: number) => void; label: string }) {
  return <div className="item-quantity" aria-label={label}>
    <button type="button" aria-label={`Decrease ${label}`} disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
    <input aria-label={label} type="number" min="1" max="999" step="1" value={value} onChange={event => onChange(Math.max(1, Math.min(999, Math.trunc(Number(event.target.value) || 1))))} />
    <button type="button" aria-label={`Increase ${label}`} disabled={value >= 999} onClick={() => onChange(value + 1)}>+</button>
  </div>;
}

export function MealConfigurator({ item, initial, onSave, onCancel }: { item: Menu; initial?: MealConfiguration; onSave: (configurations: MealConfiguration[]) => void; onCancel: () => void }) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const options = sizeOptions(item);
  const [draft, setDraft] = useState<Draft>(() => initial ? { ...initial, addOns: initial.addOns.map(extra => ({ ...extra })) } : { size: "REGULAR", qty: 1, addOns: [] });
  const [queued, setQueued] = useState<MealConfiguration[]>([]);
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onCancel(); }
      if (event.key !== "Tab") return;
      const controls = [...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]') || [])];
      if (!controls.length) return;
      const first = controls[0], last = controls.at(-1)!;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("keydown", keydown); previous?.focus(); };
  }, [onCancel]);

  let current: MealConfiguration | undefined;
  try { current = configureMeal(item, draft.size, draft.qty, draft.addOns); } catch { /* Validation is shown when committing a configuration. */ }
  const currentTotal = current ? cents(String(current.price)) * BigInt(current.qty) : null;
  const queuedTotal = queued.reduce((sum, meal) => sum + cents(String(meal.price)) * BigInt(meal.qty), 0n);
  const total = currentTotal == null ? null : decimal(queuedTotal + currentTotal);
  const quantity = draft.qty + queued.reduce((sum, meal) => sum + meal.qty, 0);
  const updateExtra = (extra: SelectedAddOn) => setDraft(previous => ({ ...previous, addOns: previous.addOns.map(value => value.id === extra.id ? extra : value) }));
  const validate = () => configureMeal(item, draft.size, draft.qty, draft.addOns);

  return <div ref={dialog} className="item-popup" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
    <header className="item-popup-header">
      <div className="item-popup-thumbnail"><FoodIcon value={item.iconUrl || item.emoji} /></div>
      <div className="item-popup-heading"><div className="item-popup-title-row"><h2 id={titleId}>{item.name || "Menu item"}</h2><span className={`item-availability ${item.available === false ? "unavailable" : ""}`}>{item.available === false ? "Unavailable" : "Available"}</span></div><p>From {money(item.price)}{item.categoryName ? ` · ${item.categoryName}` : ""}</p></div>
      <button type="button" className="item-popup-close" aria-label="Close item options" onClick={onCancel}>×</button>
    </header>
    <div className="item-popup-body">
      <div className="item-section-label">Size</div>
      <div className="item-size-options" role="group" aria-label="Meal size">
        {options.map(option => <button type="button" key={option.size} className={`item-size-option ${draft.size === option.size ? "selected" : ""}`} aria-pressed={draft.size === option.size} onClick={() => { setDraft(previous => ({ ...previous, size: option.size })); setError(""); }}><span>{option.label}</span><strong>{money(option.price)}</strong></button>)}
      </div>
      <div className="item-extras-heading"><span className="item-section-label">Extras</span><span>Optional · per meal</span></div>
      <div className="item-extras-list">
        {(item.addOns || []).map(definition => {
          const selected = draft.addOns.find(extra => extra.id === definition.id);
          let extraCost = `+${money(definition.price)}`;
          if (selected) { try { extraCost = `+${money(decimal(cents(selected.unitPrice) * BigInt(selected.quantity)))}`; } catch { extraCost = "Check price"; } }
          return <div className={`item-extra ${selected ? "selected" : ""}`} key={definition.id}>
            <label className="item-extra-check"><input type="checkbox" checked={Boolean(selected)} onChange={event => { setDraft(previous => ({ ...previous, addOns: event.target.checked ? [...previous.addOns, { id: definition.id, name: definition.name, quantity: 1, unitPrice: definition.price, defaultPrice: definition.price }] : previous.addOns.filter(extra => extra.id !== definition.id) })); setEditingPrice(null); setError(""); }} /><span>{definition.name}</span></label>
            {selected && <QuantityControl value={selected.quantity} label={`${definition.name} quantity per meal`} onChange={quantity => updateExtra({ ...selected, quantity })} />}
            {selected && editingPrice === definition.id ? <div className="item-price-editor"><input autoFocus aria-label={`${definition.name} unit price for this order`} type="number" min="0" max="99999999.99" step="0.01" value={selected.unitPrice} onChange={event => updateExtra({ ...selected, unitPrice: event.target.value })} /><button type="button" aria-label={`Reset ${definition.name} price`} onClick={() => { updateExtra({ ...selected, unitPrice: definition.price }); setEditingPrice(null); }}>↺</button><button type="button" aria-label={`Done editing ${definition.name} price`} onClick={() => setEditingPrice(null)}>✓</button></div> : <button type="button" className="item-extra-price" disabled={!selected} title={selected ? `Edit unit price for this order (${money(selected.unitPrice)} each)` : "Select this extra to add it"} aria-label={selected ? `Edit ${definition.name} price for this order` : `${definition.name}: ${money(definition.price)}`} onClick={() => setEditingPrice(definition.id)}>{extraCost}</button>}
          </div>;
        })}
        {!item.addOns?.length && <p className="item-no-extras">No extras available for this item.</p>}
      </div>
      {queued.length > 0 && <div className="item-queued" aria-label="Other meal configurations">{queued.map((meal, index) => <div key={index}><button type="button" className="item-queued-edit" onClick={() => { try { const active = validate(); setDraft({ ...meal, addOns: meal.addOns.map(extra => ({ ...extra })) }); setQueued(previous => [...previous.filter((_, i) => i !== index), active]); setEditingPrice(null); setError(""); } catch (error) { setError((error as Error).message); } }}>{meal.qty}× {sizeLabel(meal.size)} · {meal.addOns.length ? meal.addOns.map(extra => `${extra.quantity}× ${extra.name}`).join(", ") : "No extras"}</button><button type="button" aria-label={`Remove configuration ${index + 1}`} onClick={() => setQueued(previous => previous.filter((_, i) => i !== index))}>×</button></div>)}</div>}
      {error && <p role="alert" className="item-popup-error">{error}</p>}
    </div>
    <footer className="item-popup-footer">
      <div className="item-options-summary"><button type="button" className="item-add-options" disabled={queued.length >= 99} onClick={() => { try { const meal = validate(); setQueued(previous => [...previous, meal]); setDraft({ size: draft.size, qty: 1, addOns: [] }); setEditingPrice(null); setError(""); } catch (error) { setError((error as Error).message); } }}><span>+</span> Add with different options</button><span>This one: <strong>{current ? money(current.price) : "—"}</strong></span></div>
      <div className="item-order-actions"><QuantityControl value={draft.qty} label="Meal quantity" onChange={qty => setDraft(previous => ({ ...previous, qty }))} /><button type="button" className="item-add-order" disabled={!current || item.available === false} onClick={() => { try { onSave([...queued, validate()]); } catch (error) { setError((error as Error).message); } }}><span>{initial ? "Save" : "Add"} {quantity} to order</span><strong>{total == null ? "—" : money(total)}</strong></button></div>
    </footer>
  </div>;
}
