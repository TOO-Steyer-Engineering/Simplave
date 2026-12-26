"use client";

import { AlertTriangle } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  body: string;
  tone?: "amber" | "rose";
};

/** Icon-only Status-Hinweis im Shell-Header (gelb/rot, Ausrufezeichen). */
export function ShellPageStatusHintButton({ title, body, tone = "amber" }: Props) {
  return (
    <BrowseHoverHint
      title={title}
      body={body}
      contentClassName="flex w-72 max-w-[min(20rem,calc(100vw-2rem))] flex-col gap-1 whitespace-pre-line"
      render={
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className={cn(
            LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS,
            tone === "rose" && "border-[var(--status-bad-border)] text-[var(--status-bad-fg)]",
            tone === "amber" && "border-[var(--status-warn-border)] text-[var(--status-warn-fg)]",
          )}
          aria-label={title}
        />
      }
    >
      <AlertTriangle className="size-3.5" aria-hidden />
    </BrowseHoverHint>
  );
}
