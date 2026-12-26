"use client";

import { Button } from "@/components/ui/button";
import type { PickOption } from "@/lib/ai/document-task-types";

export function AiTaskPickChips({
  options,
  disabled,
  onPick,
}: {
  options: PickOption[];
  disabled?: boolean;
  onPick: (option: PickOption) => void;
}) {
  if (!options.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {options.map((opt) => (
        <Button
          key={opt.id}
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          className="h-auto max-w-full whitespace-normal text-left"
          onClick={() => onPick(opt)}
        >
          <span>{opt.label}</span>
          {opt.meta ? (
            <span className="ml-1 text-xs text-[var(--shell-text-secondary)]">({opt.meta})</span>
          ) : null}
        </Button>
      ))}
    </div>
  );
}
