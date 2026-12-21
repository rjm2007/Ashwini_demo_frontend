import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, Search, X } from "lucide-react";

export type Choice = {
  value: string;
  label: string;
  title: string;
  year?: number | null;
  detail?: string;
};

type Props = {
  id: "vehicle" | "vin";
  value: string;
  options: Choice[];
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
};

const batch = 40;
const normalize = (text: string) => text.normalize("NFKD").toLowerCase()
  .replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export default function VehicleSearch({ id, value, options, placeholder, disabled, invalid, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [limit, setLimit] = useState(batch);
  const selected = options.find(option => option.value === value);
  const listId = id + "-choices";
  const noun = id === "vehicle" ? "vehicle" : "warranty";

  // Index only the visible vehicle or warranty label, never a filename or document ID.
  const index = useMemo(() => options.map(option => ({
    option, key: normalize(option.label).replaceAll(" ", ""),
  })), [options]);
  const results = useMemo(() => {
    const terms = normalize(query).split(" ").filter(Boolean);
    if (!terms.length) return index;
    const matches = index.filter(row => terms.every(term => row.key.includes(term)));
    // A model number can also look like a year. Prefer the actual year when both match.
    const year = id === "vehicle" && terms.find(term => /^(19|20)\d{2}$/.test(term));
    if (year) matches.sort((a, b) => Number(b.option.year === +year) - Number(a.option.year === +year));
    return matches;
  }, [id, index, query]);

  useLayoutEffect(() => {
    if (!list.current) return;
    list.current.scrollTop = 0;
    // Keep the VIN results above the fixed footer on short screens.
    list.current.parentElement?.scrollIntoView({ block: "nearest" });
  }, [query, open]);

  useLayoutEffect(() => {
    if (!open || active < 0) return;
    const box = list.current;
    const item = box?.children[active];
    if (!box || !item) return;
    const bounds = box.getBoundingClientRect();
    const row = item.getBoundingClientRect();
    if (row.top < bounds.top) box.scrollTop -= bounds.top - row.top;
    else if (row.bottom > bounds.bottom) box.scrollTop += row.bottom - bounds.bottom;
  }, [open, active]);

  useLayoutEffect(() => {
    if (invalid) setOpen(false);
  }, [invalid]);

  function edit(text: string) {
    // A typed description is never sufficient to identify a warranty.
    if (value || invalid) onChange("");
    setQuery(text);
    setLimit(batch);
    setOpen(true);
    setActive(text.trim() ? 0 : -1);
  }

  function choose(option: Choice) {
    setOpen(false);
    setQuery("");
    setActive(-1);
    setLimit(batch);
    onChange(option.value);
  }

  function reveal() {
    if (!open) {
      setActive(-1);
      setOpen(true);
      if (selected) input.current?.select();
    }
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (open && results[active]) choose(results[active].option);
      else reveal();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const last = results.length - 1;
      const next = event.key === "ArrowDown" ? Math.min(last, open ? active + 1 : 0)
        : (!open || active < 0 ? last : Math.max(0, active - 1));
      if (next >= limit) setLimit(next + batch);
      setActive(next);
      setOpen(true);
    }
  }

  return (
    <div className="vehicle-select">
      <Search className="vehicle-search-icon" size={17} aria-hidden />
      <input id={id} ref={input} role="combobox" autoComplete="off" autoCapitalize="none"
        spellCheck={false} required disabled={disabled} placeholder={placeholder}
        aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open && results[active] ? listId + "-" + active : undefined}
        aria-invalid={!!invalid} aria-describedby={invalid ? "vehicle-error" : undefined}
        value={selected?.label ?? query}
        onChange={event => edit(event.target.value)} onKeyDown={handleKey}
        onClick={reveal} onFocus={event => {
          if (selected) event.currentTarget.select();
          else if (!invalid) reveal();
        }}
        onBlur={() => setOpen(false)} />
      {(selected || query) && (
        <button type="button" className="clear-vehicle" aria-label={"Clear " + noun}
          onMouseDown={e => e.preventDefault()}
          onClick={() => { edit(""); input.current?.focus(); }}><X size={16} /></button>
      )}
      {open && <div className="vehicle-menu" onMouseDown={event => event.preventDefault()}>
        <div className="vehicle-count" role="status">
          {results.length ? results.length.toLocaleString() + (results.length === 1 ? " match" : " matches")
            : id === "vehicle" ? "No matches. Try another model or check vehicle availability above."
              : "No matches. Check the last VIN digits."}
        </div>
        <div ref={list} id={listId} role="listbox" aria-label={id === "vehicle" ? "Certified vehicles" : "Matching warranties"}
          onScroll={event => {
            const box = event.currentTarget;
            if (limit < results.length && box.scrollHeight - box.scrollTop - box.clientHeight < 100) {
              setLimit(count => count + batch);
            }
          }}>
          {results.slice(0, limit).map(({ option }, i) =>
            <div key={option.value} id={listId + "-" + i} role="option" aria-label={option.label}
              aria-posinset={i + 1} aria-setsize={results.length} aria-selected={option.value === value}
              data-active={i === active} onClick={() => choose(option)}>
              <span>{option.title}{option.detail && <small>{option.detail}</small>}</span>
              {option.value === value && <Check size={15} aria-hidden />}
              {id === "vehicle" && <span className="vehicle-year">{option.year || "Year unknown"}</span>}
            </div>
          )}
        </div>
      </div>}
    </div>
  );
}
