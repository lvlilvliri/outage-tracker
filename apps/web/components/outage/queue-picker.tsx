"use client";

import type { SubQueueItem } from "@/lib/api";

export function QueuePicker({
  items,
  value,
  onChange,
}: {
  items: SubQueueItem[];
  value: string | null;
  onChange: (code: string) => void;
}) {
  return (
    <div className="eu-seg ot-picker" role="radiogroup" aria-label="Черга">
      {items.map((q) => (
        <button
          key={q.code}
          type="button"
          role="radio"
          aria-checked={q.code === value}
          className="eu-seg-item ot-picker-item"
          onClick={() => onChange(q.code)}
        >
          {q.name.replace("Черга ", "")}
        </button>
      ))}
    </div>
  );
}
