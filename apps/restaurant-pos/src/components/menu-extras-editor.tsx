"use client";

import { useState } from "react";
import { normalizeAddOns, type AddOnDefinition } from "@/lib/menu-pricing";

export function MenuExtrasEditor({ value, onChange }: { value: AddOnDefinition[]; onChange: (extras: AddOnDefinition[]) => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const update = (index: number, change: Partial<AddOnDefinition>) => onChange(value.map((extra, i) => i === index ? { ...extra, ...change } : extra));
  return <>
    <p className="caption">Default prices apply to all sizes. Cashiers can change extra prices for an order without changing these defaults.</p>
    {value.map((extra, index) => <div className="extra-editor-row" key={extra.id}>
      <label>Extra name<input className="input" aria-label={`Extra ${index + 1} name`} maxLength={100} value={extra.name} onChange={event => update(index, { name: event.target.value })} /></label>
      <label>Default price (LKR)<input className="input" aria-label={`Extra ${index + 1} default price`} type="number" min="0" max="99999999.99" step="0.01" value={extra.price} onChange={event => update(index, { price: event.target.value })} /></label>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(value.filter((_, i) => i !== index))}>Remove</button>
    </div>)}
    <div className="extra-editor-row">
      <label>Extra name<input className="input" placeholder="e.g. Add cheese" maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>
      <label>Default price (LKR)<input className="input" placeholder="e.g. 200" type="number" min="0" max="99999999.99" step="0.01" value={price} onChange={event => setPrice(event.target.value)} /></label>
      <button type="button" className="btn" disabled={value.length >= 50} onClick={() => {
        try {
          const extras = normalizeAddOns([...value, { id: crypto.randomUUID(), name, price }]);
          onChange(extras); setName(""); setPrice(""); setError("");
        } catch (error) { setError((error as Error).message); }
      }}>+ Add extra</button>
    </div>
    {error && <p role="alert" className="extra-error">{error}</p>}
  </>;
}
