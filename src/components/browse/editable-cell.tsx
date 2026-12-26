"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  isEditableCellCancelReason,
  shouldCloseEditableCell,
} from "@/lib/ui/is-portaled-overlay-target";

export type EditableCellProps = {
  disabled?: boolean;
  display: ReactNode;
  editor: ReactNode;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onCancel?: () => void;
};

function stopPointerEvent(event: { stopPropagation: () => void }) {
  event.stopPropagation();
}

function targetFromOpenChangeDetails(details: {
  event?: { target?: EventTarget | null };
  nativeEvent?: Event;
}): EventTarget | null {
  if (details.event?.target) return details.event.target;
  if (details.nativeEvent && "target" in details.nativeEvent) {
    return details.nativeEvent.target;
  }
  return null;
}

export function EditableCell({
  disabled,
  display,
  editor,
  open,
  onOpen,
  onClose,
  onCancel,
}: EditableCellProps) {
  if (disabled) {
    return <>{display}</>;
  }

  const cancel = onCancel ?? onClose;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    stopPointerEvent(event);
    cancel();
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        const action = shouldCloseEditableCell(
          next,
          details.reason,
          targetFromOpenChangeDetails(details),
        );
        if (action === "open") {
          onOpen();
          return;
        }
        if (action === "ignore") return;
        if (isEditableCellCancelReason(details.reason)) {
          cancel();
          return;
        }
        onClose();
      }}
    >
      <PopoverTrigger
        nativeButton={false}
        render={
          <div
            className="relative min-w-0"
            onClick={stopPointerEvent}
            onPointerDown={stopPointerEvent}
          />
        }
      >
        {display}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={4}
        className="w-auto min-w-max p-2"
        onClick={stopPointerEvent}
        onPointerDown={stopPointerEvent}
        onKeyDown={handleKeyDown}
      >
        {editor}
      </PopoverContent>
    </Popover>
  );
}
