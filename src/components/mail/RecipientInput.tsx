"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export type RecipientSuggestion = {
  address: string;
  name: string | null;
  source: string;
  entityType?: string;
  entityId?: string;
};

export function RecipientInput({
  label,
  recipients,
  onChange,
  placeholder,
}: {
  label: string;
  recipients: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const [suggestions, setSuggestions] = useState<RecipientSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const q = draft.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/mail/recipients?q=${encodeURIComponent(q)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions: RecipientSuggestion[] };
        const filtered = (data.suggestions ?? []).filter((s) => !recipients.includes(s.address));
        setSuggestions(filtered);
        setOpen(filtered.length > 0);
        setActiveIdx(0);
      } catch {
        // abgebrochen / offline
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [draft, recipients]);

  const commit = (address?: string) => {
    const value = (address ?? draft).trim().replace(/[,;]$/, "");
    if (value && /.+@.+\..+/.test(value) && !recipients.includes(value)) {
      onChange([...recipients, value]);
    }
    setDraft("");
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="relative flex items-start gap-2">
      <span className="w-10 shrink-0 pt-2 text-right text-xs text-muted-foreground">{label}</span>
      <div className="flex min-h-9 flex-1 flex-wrap items-center gap-1 rounded-lg border border-[var(--shell-border-subtle)] bg-transparent px-2 py-1 focus-within:border-[var(--shell-border-strong)] focus-within:ring-1 focus-within:ring-ring/25">
        {recipients.map((address) => (
          <Badge key={address} variant="secondary" className="max-w-full gap-1 pr-1">
            <span className="min-w-0 truncate">{address}</span>
            <button
              type="button"
              className="rounded-full px-1 hover:bg-black/10"
              onClick={() => onChange(recipients.filter((r) => r !== address))}
            >
              ×
            </button>
          </Badge>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (open && suggestions.length > 0) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % suggestions.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
                return;
              }
              if (e.key === "Enter") {
                e.preventDefault();
                commit(suggestions[activeIdx]?.address);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
                return;
              }
            }
            if (e.key === "Enter" || e.key === "," || e.key === ";") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !draft && recipients.length > 0) {
              onChange(recipients.slice(0, -1));
            }
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setOpen(false);
              commit();
            }, 120);
          }}
          placeholder={recipients.length === 0 ? placeholder : undefined}
          className="min-w-32 flex-1 border-0 bg-transparent text-sm shadow-none outline-none focus:border-0 focus:shadow-none"
        />
      </div>

      {open && suggestions.length > 0 ? (
        <div className="absolute left-12 right-0 top-full z-50 mt-1 max-h-56 overflow-auto rounded-lg border bg-popover py-1 text-popover-foreground shadow-md">
          {suggestions.map((s, i) => (
            <button
              key={`${s.source}-${s.address}`}
              type="button"
              className={cn(
                "flex w-full flex-col items-start gap-0 px-3 py-1.5 text-left text-sm hover:bg-accent",
                i === activeIdx && "bg-accent"
              )}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                commit(s.address);
              }}
            >
              <span className="w-full truncate">{s.address}</span>
              {s.name ? (
                <span className="w-full truncate text-xs text-muted-foreground">{s.name}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
