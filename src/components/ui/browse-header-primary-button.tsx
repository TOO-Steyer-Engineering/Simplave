"use client";

import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";

export type BrowseHeaderPrimaryButtonProps = Omit<ButtonProps, "children"> & {
  label: ReactNode;
  shortLabel: ReactNode;
  /** Standard: Plus vor Label (auch auf Mobile vor Kurzform). `null` = kein Icon. */
  icon?: ReactNode | null;
};

function accessibleName(node: ReactNode): string | undefined {
  if (typeof node === "string" || typeof node === "number") return String(node);
  return undefined;
}

/** Primär-CTA in Browse-Listen-Kopfzeilen: volles Label ab sm, Plus-Icon auf Mobile. */
export function BrowseHeaderPrimaryButton({
  label,
  shortLabel,
  icon,
  className,
  type = "button",
  variant = "default",
  size = "sm",
  ...props
}: BrowseHeaderPrimaryButtonProps) {
  const isMobile = useIsMobile();

  const renderIcon = () => {
    if (icon === null) return null;
    return icon ?? <Plus aria-hidden className="shrink-0" />;
  };

  if (isMobile) {
    return (
      <Button
        type={type}
        variant={variant}
        size="icon-sm"
        className={cn(
          className,
          "!h-[32px] !max-h-[32px] !min-h-[32px] !w-[32px] !min-w-[32px] px-0",
          MOBILE_TAP_SECONDARY_TARGET_CLASS,
        )}
        aria-label={accessibleName(label) ?? accessibleName(shortLabel)}
        {...props}
      >
        {renderIcon()}
      </Button>
    );
  }

  return (
    <Button type={type} variant={variant} size={size} className={className} {...props}>
      <span className="inline-flex items-center gap-1">
        {renderIcon()}
        {label}
      </span>
    </Button>
  );
}
