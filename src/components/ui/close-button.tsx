"use client";

import * as React from "react";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CloseButtonProps = Omit<
  React.ComponentProps<typeof Button>,
  "variant" | "size" | "children"
> & {
  /** Accessible label for the icon-only control (required). */
  "aria-label": string;
};

/** Shell-Chrome statt Outline-Primär-Hover (X bleibt schwarz/hell lesbar). */
const CLOSE_BUTTON_CHROME_CLASS =
  "!border-[var(--shell-border-strong)] !bg-[var(--shell-card-bg)] !text-[var(--shell-text-secondary)] hover:!border-[var(--shell-border-strong)] hover:!bg-[var(--shell-nav-hover-bg)] hover:!text-[var(--shell-text-primary)] dark:!bg-[var(--shell-muted-bg)] [&_svg]:text-current";

/**
 * Standard close control (shadcn outline icon button + XIcon).
 * Farben über Shell-Tokens (Light + Dark), nicht Primär-Outline-Hover.
 */
export function CloseButton({
  className,
  type = "button",
  ...props
}: CloseButtonProps) {
  return (
    <Button
      type={type}
      variant="outline"
      size="icon"
      data-close-button=""
      className={cn("shrink-0", CLOSE_BUTTON_CHROME_CLASS, className)}
      {...props}
    >
      <XIcon aria-hidden="true" />
    </Button>
  );
}
