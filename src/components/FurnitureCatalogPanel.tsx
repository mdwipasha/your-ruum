import { useEffect, useMemo, useState } from "react";
import { getCatalog } from "../lib/room-repository";
import type { FurnitureCatalogItem } from "../lib/types";

interface Props {
  onAdd: (item: FurnitureCatalogItem) => void;
}

export default function FurnitureCatalogPanel({ onAdd }: Props) {
  const [items, setItems] = useState<FurnitureCatalogItem[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [style, setStyle] = useState("All");
  const [error, setError] = useState("");
  const [active, setActive] = useState<FurnitureCatalogItem | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let cancelled = false;
    getCatalog({ search, category, style })
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load the furniture catalog.");
      });
    return () => {
      cancelled = true;
    };
  }, [search, category, style]);
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(items.map((item) => item.category)))],
    [items],
  );
  const styles = useMemo(
    () => ["All", ...Array.from(new Set(items.flatMap((item) => item.style)))],
    [items],
  );
  const groups = useMemo(
    () =>
      items.reduce<Record<string, FurnitureCatalogItem[]>>((all, item) => {
        (all[item.category] ??= []).push(item);
        return all;
      }, {}),
    [items],
  );
  const details = active ? (
    <div className="border-t border-stone-200 bg-stone-50 p-4 text-xs leading-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-ink">{active.label}</p>
          <p className="text-stone-500">
            {active.default_width_cm} × {active.default_depth_cm} cm ·{" "}
            {active.material ?? "Material not listed"}
          </p>
        </div>
        <button onClick={() => setActive(null)} aria-label="Close details">
          ×
        </button>
      </div>
      <p className="mt-1 text-stone-500">
        Source: {active.source_attribution ?? "Not listed"}
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        {active.style.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-white px-2 py-0.5 text-stone-600"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  ) : null;
  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-stone-200 bg-paper">
      <div className="border-b border-stone-200 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
          Furniture catalog
        </p>
        <input
          aria-label="Search furniture"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search furniture"
          className="mt-3 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-terracotta"
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-w-0 rounded-lg border border-stone-300 bg-white px-2 py-2 text-xs"
          >
            <option>All</option>
            {categories.slice(1).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="min-w-0 rounded-lg border border-stone-300 bg-white px-2 py-2 text-xs"
          >
            <option>All</option>
            {styles.slice(1).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {error && (
          <p className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</p>
        )}
        {Object.entries(groups).map(([name, group]) => (
          <section key={name} className="mb-2">
            <button
              onClick={() =>
                setExpanded((old) => ({ ...old, [name]: !old[name] }))
              }
              className="flex w-full items-center justify-between rounded px-1 py-2 text-xs font-bold uppercase tracking-wider text-stone-500 hover:bg-stone-100"
            >
              <span>
                {name} <span className="normal-case">({group.length})</span>
              </span>
              <span>{expanded[name] ? "−" : "+"}</span>
            </button>
            {expanded[name] && (
              <div className="space-y-1">
                {group.map((item) => (
                  <div
                    key={item.type}
                    className="flex items-center gap-2 rounded-lg p-2 hover:bg-stone-100"
                  >
                    <button
                      onClick={() => onAdd(item)}
                      title={`Add ${item.label}`}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className="h-8 w-8 shrink-0 rounded-md"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-sm font-semibold">
                        {item.label}
                      </span>
                    </button>
                    <button
                      aria-label={`Details for ${item.label}`}
                      onClick={() =>
                        setActive(active?.type === item.type ? null : item)
                      }
                      className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-white"
                    >
                      Info
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
        {!items.length && !error && (
          <p className="p-3 text-sm text-stone-500">
            No furniture matches those filters.
          </p>
        )}
      </div>
      {details}
    </aside>
  );
}
