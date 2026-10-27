"use client";

import { useEffect, useState } from "react";
import { DEFAULT_FOOD_ICON, foodIconUrl } from "@/lib/food-icons";

export function FoodIcon({ value }: { value?: string }) {
  const [failedValue, setFailedValue] = useState<string>();
  if (value && !value.startsWith("https://") && !value.startsWith("data:image/")) return <>{value}</>;
  // Iconify serves SVGs directly; preserve their colors and use a local data URI on failure.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={failedValue === (value || DEFAULT_FOOD_ICON) ? DEFAULT_FOOD_ICON : value || DEFAULT_FOOD_ICON} alt="" width={40} height={40} style={{ width: "1em", height: "1em", objectFit: "contain", display: "inline-block" }} onError={() => setFailedValue(value || DEFAULT_FOOD_ICON)} />;
}

export function FoodIconPicker({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<string[]>([]);
  const [status, setStatus] = useState("Search for a food, such as pizza or rice.");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    if (!query.trim()) return () => controller.abort();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ query: query.trim(), prefix: "emojione", limit: "32" });
        const response = await fetch(`https://api.iconify.design/search?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Search unavailable");
        const data = await response.json();
        if (!Array.isArray(data.icons)) throw new Error("Invalid response");
        const icons = data.icons.filter((id: unknown): id is string => typeof id === "string" && /^emojione:[a-z0-9-]+$/.test(id));
        if (controller.signal.aborted) return;
        setResults(icons);
        setStatus(icons.length ? "Select an icon below." : "No icons found. You can use the default food icon.");
      } catch {
        if (!controller.signal.aborted) setStatus("Icon search is unavailable. You can use the default food icon.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  return <div className="food-icon-picker">
    <input id="food-icon-search" className="input" type="search" value={query} onChange={event => {
      const next = event.target.value;
      setQuery(next);
      setResults([]);
      setLoading(Boolean(next.trim()));
      setStatus(next.trim() ? "Searching…" : "Search for a food, such as pizza or rice.");
    }} placeholder="Search food icons…" aria-describedby="food-icon-status" />
    <div id="food-icon-status" role="status" className="food-icon-status">{status}</div>
    <div className="food-icon-results" aria-label="Food icon suggestions" aria-busy={loading}>
      {results.map(id => {
        const url = foodIconUrl(id);
        const name = id.slice("emojione:".length).replaceAll("-", " ");
        return <button type="button" key={id} className="food-icon-option" aria-pressed={value === url} onClick={() => onChange(url)}><FoodIcon value={url} /><span>{name}</span></button>;
      })}
      {!loading && results.length === 0 && <button type="button" className="food-icon-option" aria-pressed={value === DEFAULT_FOOD_ICON} onClick={() => onChange(DEFAULT_FOOD_ICON)}><FoodIcon value={DEFAULT_FOOD_ICON} /><span>Default food icon</span></button>}
    </div>
    <div className="food-icon-selected"><FoodIcon value={value} /><span>Selected icon</span><button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(DEFAULT_FOOD_ICON)}>Use default</button></div>
    <small>Icons by <a href="https://github.com/EmojiTwo/emojitwo" target="_blank" rel="noreferrer">Emoji One</a> / <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, via Iconify.</small>
  </div>;
}
