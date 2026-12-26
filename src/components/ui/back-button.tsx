"use client";

import * as React from "react";
import { ArrowLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type BackButtonProps = Omit<
  React.ComponentProps<typeof Button>,
  "variant" | "size" | "children"
> & {
  /** Accessible label for the icon-only control (required). */
  "aria-label": string;
};

/** Gleiches Shell-Chrome wie CloseButton (kein Primär-Outline-Hover). */
const BACK_BUTTON_CHROME_CLASS =
  "!border-[var(--shell-border-strong)] !bg-[var(--shell-card-bg)] !text-[var(--shell-text-secondary)] hover:!border-[var(--shell-border-strong)] hover:!bg-[var(--shell-nav-hover-bg)] hover:!text-[var(--shell-text-primary)] dark:!bg-[var(--shell-muted-bg)] [&_svg]:text-current";

/**
 * Standard back control — same chrome as CloseButton (outline, size-8),
 * ArrowLeft instead of X. Farben über Shell-Tokens (Light + Dark).
 */
export function BackButton({
  className,
  type = "button",
  ...props
}: BackButtonProps) {
  return (
    <Button
      type={type}
      variant="outline"
      size="icon"
      data-back-button=""
      className={cn("shrink-0", BACK_BUTTON_CHROME_CLASS, className)}
      {...props}
    >
      <ArrowLeftIcon aria-hidden="true" />
    </Button>
  );
}
