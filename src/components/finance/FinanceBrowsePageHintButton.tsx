"use client";

import { CircleHelp } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";

type Props = {
  title: string;
  body: string;
};

/** Icon-only Seitenhinweis im Shell-Header (AP-/Browse-Referenz). */
export function FinanceBrowsePageHintButton({ title, body }: Props) {
  return (
    <BrowseHoverHint
      title={title}
      body={body}
      render={
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
          aria-label={title}
        />
      }
    >
      <CircleHelp className="size-3.5" aria-hidden />
    </BrowseHoverHint>
  );
}
