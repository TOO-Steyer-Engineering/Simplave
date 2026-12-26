"use client";

import { useState, type ReactNode } from "react";
import { Workflow } from "lucide-react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import {
  formDialogBodyClass,
  formDialogContentClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { cn } from "@/lib/utils";

type SecondaryPanel = {
  title: string;
  content: ReactNode;
  count?: number;
};

type Props = {
  filtersTitle: string;
  filtersActive?: boolean;
  filtersContent: ReactNode;
  secondary?: SecondaryPanel | null;
};

/** Shell-Header: Filter als Icon-Popover (AP-Referenz); optional zweites Icon für Signale/Workflow. */
export function FinanceSteeringHeaderFilters({
  filtersTitle,
  filtersActive,
  filtersContent,
  secondary,
}: Props) {
  const [secondaryOpen, setSecondaryOpen] = useState(false);

  return (
    <div className="flex shrink-0 items-center gap-2 overflow-visible">
      <Popover>
        <BrowseScopePopoverTrigger ariaLabel={filtersTitle} filtersActive={filtersActive} />
        <PopoverContent
          className="w-[min(24rem,calc(100vw-2rem))] max-h-[min(70vh,32rem)] overflow-y-auto"
          align="end"
          side="bottom"
          sideOffset={8}
        >
          <PopoverHeader>
            <PopoverTitle>{filtersTitle}</PopoverTitle>
          </PopoverHeader>
          {filtersContent}
        </PopoverContent>
      </Popover>

      {secondary ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={cn(
              LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS,
              secondary.count && secondary.count > 0 && "border-primary/50 bg-primary/5",
            )}
            aria-label={secondary.title}
            onClick={() => setSecondaryOpen(true)}
          >
            <Workflow className="size-3.5" aria-hidden />
          </Button>
          <Dialog open={secondaryOpen} onOpenChange={setSecondaryOpen}>
            <DialogContent className={formDialogContentClass}>
              <DialogHeader>
                <DialogTitle>{secondary.title}</DialogTitle>
              </DialogHeader>
              <ModalDialogBody variant="form">{secondary.content}</ModalDialogBody>
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </div>
  );
}
