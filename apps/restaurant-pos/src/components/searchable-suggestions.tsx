"use client";

import { useEffect, useId, useRef, useState } from "react";

export type Suggestion = { id: string; label: string; detail?: string };
export function SearchableSuggestions({ id, label, value, options, onChange, onSelect, placeholder, emptyText = "No matches. You can enter a new value.", maxLength = 100 }: {
  id?: string; label: string; value: string; options: Suggestion[]; onChange: (value: string) => void;
  onSelect?: (option: Suggestion) => void; placeholder?: string; emptyText?: string; maxLength?: number;
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const matches = filtering ? options.filter(option => option.label.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase())) : options;
  useEffect(() => {
    if (open && activeIndex >= 0) document.getElementById(`${inputId}-option-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, inputId]);
  const select = (option: Suggestion) => {
    onChange(option.label); onSelect?.(option); setOpen(false); setActiveIndex(-1);
  };
  return <div className="searchable-suggestions" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }}>
    <div className="suggestion-input-wrap">
      <input id={inputId} ref={input} className="input" role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={open} aria-controls={`${inputId}-list`} aria-activedescendant={open && matches[activeIndex] ? `${inputId}-option-${activeIndex}` : undefined} autoComplete="off" maxLength={maxLength} value={value} placeholder={placeholder}
        onClick={() => { if (!open) { setFiltering(false); setActiveIndex(-1); setOpen(true); } }}
        onFocus={() => { setFiltering(false); setActiveIndex(-1); setOpen(true); }}
        onChange={event => { onChange(event.target.value); setFiltering(true); setActiveIndex(-1); setOpen(true); }}
        onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); setOpen(true);
            setActiveIndex(current => matches.length ? event.key === "ArrowDown" ? (current + 1) % matches.length : (current <= 0 ? matches.length - 1 : current - 1) : -1);
          } else if (event.key === "Enter" && open && matches[activeIndex]) { event.preventDefault(); select(matches[activeIndex]); }
          else if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
        }} />
      <button type="button" className="suggestion-toggle" aria-label={`Show all ${label.toLowerCase()} suggestions`} aria-expanded={open} onMouseDown={event => event.preventDefault()} onClick={() => { input.current?.focus(); setFiltering(false); setActiveIndex(-1); setOpen(!open); }}>▾</button>
    </div>
    {open && <div id={`${inputId}-list`} className="suggestion-list" role="listbox" aria-label={`${label} suggestions`}>
      {matches.map((option, index) => <div id={`${inputId}-option-${index}`} key={option.id} role="option" aria-selected={index === activeIndex} className={`suggestion-option ${index === activeIndex ? "active" : ""}`} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveIndex(index)} onClick={() => select(option)}>
        <span>{option.label}</span>{option.detail && <small>{option.detail}</small>}
      </div>)}
      {!matches.length && <p className="suggestion-empty" role="status">{emptyText}</p>}
    </div>}
  </div>;
}
