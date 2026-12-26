"use client";

import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";

/** Outline-Link-Icon — in der Editor-Zeile oder Listen-Chrome, nicht im Phone-Dock. */
export function NotesLinkToolbarButton({
  label,
  onClick,
  className,
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  const isMobile = useIsMobile();

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      className={cn(isMobile ? MOBILE_TAP_SECONDARY_TARGET_CLASS : "shrink-0", className)}
      aria-label={label}
      onClick={onClick}
    >
      <Link2 />
    </Button>
  );
}
