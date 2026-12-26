"use client";

import * as React from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PasswordInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "type"
> & {
  /** Steuert die Sichtbarkeit von aussen (optional, sonst intern). */
  revealed?: boolean;
  onRevealedChange?: (revealed: boolean) => void;
  showLabel?: string;
  hideLabel?: string;
};

export function PasswordInput({
  className,
  revealed,
  onRevealedChange,
  showLabel = "Passwort anzeigen",
  hideLabel = "Passwort verbergen",
  ...props
}: PasswordInputProps) {
  const [internalRevealed, setInternalRevealed] = React.useState(false);
  const isControlled = revealed !== undefined;
  const isRevealed = isControlled ? revealed : internalRevealed;

  const toggle = () => {
    const next = !isRevealed;
    if (!isControlled) setInternalRevealed(next);
    onRevealedChange?.(next);
  };

  return (
    <div className="relative w-full">
      <Input
        {...props}
        type={isRevealed ? "text" : "password"}
        className={cn("pr-9", className)}
      />
      <button
        type="button"
        onClick={toggle}
        tabIndex={-1}
        aria-label={isRevealed ? hideLabel : showLabel}
        aria-pressed={isRevealed}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-[var(--shell-text-muted)] transition-colors hover:text-[var(--shell-text-primary)]"
      >
        {isRevealed ? (
          <EyeOffIcon className="size-4" aria-hidden="true" />
        ) : (
          <EyeIcon className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
