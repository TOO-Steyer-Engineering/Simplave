export function isPortaledOverlayTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest('[data-slot="select-content"]') ||
      target.closest('[data-slot="dialog-content"]') ||
      target.closest('[role="dialog"]'),
  );
}

export function shouldCloseEditableCell(
  nextOpen: boolean,
  reason: string | undefined,
  target: EventTarget | null,
): "open" | "close" | "ignore" {
  if (nextOpen) return "open";
  if (reason === "outside-press" && isPortaledOverlayTarget(target)) return "ignore";
  return "close";
}

export function isEditableCellCancelReason(reason: string | undefined): boolean {
  return reason === "escape-key";
}
