"use client";

import * as React from "react";
import { Network } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";
import { OrgChartDialog } from "./OrgChartDialog";

type Props = {
  projectId?: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "icon-xs" | "icon-sm";
  className?: string;
  /** Nur Icon (z. B. Tabellenzeile). */
  iconOnly?: boolean;
};

export function ProjectOrgChartOpenButton({
  projectId = "",
  variant = "outline",
  size = "sm",
  className,
  iconOnly = false,
}: Props) {
  const t = useT();
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
        title={t("org.showChart")}
        aria-label={t("org.showChart")}
      >
        <Network aria-hidden />
        {iconOnly ? null : t("org.showChart")}
      </Button>
        <OrgChartDialog open={open} onOpenChange={setOpen} initialProjectId={projectId} />
    </>
  );
}

/** Browse-Kopf: nur Network-SVG, Text per Mouseover. */
export function ProjectsBrowseOrgChartHeaderButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  const label = t("org.showChart");

  return (
    <BrowseHoverHint
      title={label}
      body=""
      render={
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
          onClick={onClick}
          aria-label={label}
        />
      }
    >
      <Network className="size-4" aria-hidden />
    </BrowseHoverHint>
  );
}
