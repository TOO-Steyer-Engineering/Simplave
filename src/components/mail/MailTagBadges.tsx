"use client";

import type { MailTag } from "@/lib/mail/types";
import { mailTagBadgeClass } from "@/lib/mail/tags";
import { cn } from "@/lib/utils";

/** Tag-Chips einer Nachricht. Unbekannte Namen (geloeschter Tag) fallen auf grau. */

export function MailTagBadges({
  names,
  tags,
  className,
}: {
  names: string[];
  tags: MailTag[];
  className?: string;
}) {
  if (names.length === 0) return null;
  const colorByName = new Map(tags.map((tag) => [tag.name, tag.color] as const));

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {names.map((name) => (
        <span
          key={name}
          className={cn(
            "inline-flex max-w-40 items-center truncate rounded-[3px] border px-1.5 py-0 text-[10px] leading-4",
            mailTagBadgeClass(colorByName.get(name) ?? "gray"),
          )}
        >
          {name}
        </span>
      ))}
    </span>
  );
}
