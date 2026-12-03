"use client";

import { useMemo, useState } from "react";

export type PickerOption = {
  id: string;
  name: string;
  hint?: string;
  color?: number;
};

type Props = {
  label: string;
  value: string;
  options: PickerOption[];
  onChange: (id: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  hint?: string;
};

export function ResourcePicker({ label, value, options, onChange, placeholder = "Selecionar", emptyLabel, hint }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((option) => option.id === value) ?? null;
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? options.filter((option) => option.name.toLowerCase().includes(term)) : options;
  }, [options, query]);

  function choose(id: string) {
    onChange(id);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="field picker">
      <label>{label}</label>

      <button
        type="button"
        className={`picker-trigger${selected ? "" : " is-empty"}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {selected ? (
          <span className="picker-value">
            {selected.color !== undefined ? (
              <span className="picker-swatch" style={{ background: `#${selected.color.toString(16).padStart(6, "0")}` }} />
            ) : (
              <span className="picker-hash">#</span>
            )}
            {selected.name}
          </span>
        ) : (
          <span className="picker-placeholder">{placeholder}</span>
        )}
        <span className="picker-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open ? (
        <>
          <div className="picker-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="picker-panel" role="listbox" aria-label={label}>
            <input
              className="picker-search"
              placeholder="Buscar…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
            />
            <div className="picker-list">
              {emptyLabel ? (
                <button type="button" className="picker-item" onClick={() => choose("")}>
                  {emptyLabel}
                </button>
              ) : null}
              {filtered.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`picker-item${option.id === value ? " is-selected" : ""}`}
                  onClick={() => choose(option.id)}
                  role="option"
                  aria-selected={option.id === value}
                >
                  {option.color !== undefined ? (
                    <span
                      className="picker-swatch"
                      style={{ background: `#${option.color.toString(16).padStart(6, "0")}` }}
                    />
                  ) : (
                    <span className="picker-hash">#</span>
                  )}
                  <span className="picker-name">{option.name}</span>
                  {option.hint ? <span className="picker-hint">{option.hint}</span> : null}
                </button>
              ))}
              {filtered.length === 0 ? <p className="picker-empty">Nada encontrado.</p> : null}
            </div>
          </div>
        </>
      ) : null}

      {hint ? <span className="picker-hint-text">{hint}</span> : null}
    </div>
  );
}
