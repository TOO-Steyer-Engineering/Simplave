"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SaveCommitPhase } from "./save-state-types";
import { useT } from "@/i18n/useT";

type Props = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  phase: SaveCommitPhase;
};

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={`inline h-4 w-4 animate-spin ${className ?? ""}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

/**
 * Primäres Speichern: Zustände idle_clean / dirty / saving / saved_success.
 * Fehler nur über globale Save-Feedback-Region (nicht im Button dauerhaft).
 */
export function SaveCommitButton({ phase, className = "", disabled, type = "submit", ...rest }: Props) {
  const t = useT();
  const isClean = phase === "idle_clean";
  const isSaving = phase === "saving";
  const isSavedFlash = phase === "saved_success";

  const label =
    isSaving ? t("common.saving") : isSavedFlash ? t("saveState.button.savedBrief") : t("common.save");

  const variant = isSavedFlash ? "success" : isClean && !isSaving ? "outline" : "default";

  return (
    <Button
      type={type}
      variant={variant}
      size="sm"
      disabled={disabled ?? (isClean || isSaving || isSavedFlash)}
      className={cn(
        isClean && !isSaving && !isSavedFlash
          ? "border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] text-[var(--shell-text-secondary)] shadow-none"
          : undefined,
        className,
      )}
      {...rest}
    >
      {isSaving ? <Spinner /> : null}
      {label}
    </Button>
  );
}
