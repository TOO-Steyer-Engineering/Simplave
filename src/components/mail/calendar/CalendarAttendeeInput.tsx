"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { RecipientSuggestion } from "@/components/mail/RecipientInput";

export type CalendarAttendee = {
  address: string;
  name: string | null;
};

function attendeeKey(a: CalendarAttendee): string {
  return a.address.toLowerCase();
}

export function CalendarAttendeeInput({
  attendees,
  onChange,
  placeholder,
}: {
  attendees: CalendarAttendee[];
  onChange: (value: CalendarAttendee[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const [suggestions, setSuggestions] = useState<RecipientSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const q = draft.trim();
    if (q.length < 2) {
      setSuggestions((prev) => (prev.length === 0 ? prev : []));
      setOpen((prev) => (prev ? false : prev));
      return;
    }
    const existing = new Set(attendees.map((a) => attendeeKey(a)));
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/mail/recipients?q=${encodeURIComponent(q)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions: RecipientSuggestion[] };
        const filtered = (data.suggestions ?? []).filter(
          (s) => !existing.has(s.address.toLowerCase())
        );
        setSuggestions(filtered);
        setOpen(filtered.length > 0);
        setActiveIdx(0);
      } catch {
        // abgebrochen
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [draft, attendees]);

  const commit = (suggestion?: RecipientSuggestion) => {
    const existing = new Set(attendees.map((a) => attendeeKey(a)));
    if (suggestion) {
      const key = suggestion.address.toLowerCase();
      if (!existing.has(key)) {
        onChange([
          ...attendees,
          { address: suggestion.address.toLowerCase(), name: suggestion.name },
        ]);
      }
    } else {
      const value = draft.trim().replace(/[,;]$/, "");
      if (value && /.+@.+\..+/.test(value) && !existing.has(value.toLowerCase())) {
        onChange([...attendees, { address: value.toLowerCase(), name: null }]);
      }
    }
    setDraft("");
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-lg border border-input px-2 py-1.5">
        {attendees.map((attendee) => (
          <Badge
            key={attendeeKey(attendee)}
            variant="secondary"
            className="max-w-full gap-1 pr-1"
          >
            <span className="min-w-0 truncate" title={attendee.address}>
              {attendee.name ? `${attendee.name} <${attendee.address}>` : attendee.address}
            </span>
            <button
              type="button"
              className="rounded-full px-1 hover:bg-black/10"
              onClick={() =>
                onChange(attendees.filter((a) => attendeeKey(a) !== attendeeKey(attendee)))
              }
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
                const s = suggestions[activeIdx];
                if (s) commit(s);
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
            } else if (e.key === "Backspace" && !draft && attendees.length > 0) {
              onChange(attendees.slice(0, -1));
            }
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setOpen(false);
              if (draft.trim()) commit();
            }, 120);
          }}
          placeholder={attendees.length === 0 ? placeholder : undefined}
          className="min-w-[8rem] flex-1 border-0 bg-transparent text-sm shadow-none outline-none focus:border-0 focus:shadow-none"
        />
      </div>

      {open && suggestions.length > 0 ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-auto rounded-lg border bg-popover py-1 text-popover-foreground shadow-md">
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
                commit(s);
              }}
            >
              <span className="w-full truncate font-medium">{s.name ?? s.address}</span>
              <span className="w-full truncate text-xs text-muted-foreground">
                {s.name ? s.address : s.source}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
