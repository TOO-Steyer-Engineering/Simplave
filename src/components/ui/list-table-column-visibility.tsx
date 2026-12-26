"use client";

import { Columns3 } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

export type ListTableColumnOption = {
  id: string;
  label: string;
  /** false = feste Spalte, im Picker sichtbar aber nicht ausblendbar */
  canHide?: boolean;
};

type Props = {
  columns: ListTableColumnOption[];
  visibility: Record<string, boolean>;
  onVisibilityChange: (columnId: string, visible: boolean) => void;
  /** Optional — Standard: `common.tableColumnsHint` */
  hoverHint?: string;
};

/** Spalten-Sichtbarkeit: Icon-Button + HoverCard-Hinweis, Klick öffnet Checkbox-Menü. */
export function ListTableColumnVisibility({
  columns,
  visibility,
  onVisibilityChange,
  hoverHint,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const label = t("calendar.controls.columns");
  const hint = hoverHint ?? t("common.tableColumnsHint");

  if (isMobile || columns.length === 0) return null;

  return (
    <DropdownMenu>
      <HoverCard>
        <HoverCardTrigger
          delay={10}
          closeDelay={100}
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="shrink-0"
                  aria-label={label}
                />
              }
            />
          }
        >
          <Columns3 aria-hidden />
        </HoverCardTrigger>
        <HoverCardContent
          side="bottom"
          align="end"
          sideOffset={8}
          className="flex w-64 flex-col gap-0.5"
        >
          <div className="font-semibold">{label}</div>
          <div className="text-xs text-muted-foreground">{hint}</div>
        </HoverCardContent>
      </HoverCard>
      <DropdownMenuContent
        align="end"
        className="min-w-44"
        positionerClassName="z-[100]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{label}</DropdownMenuLabel>
          {columns.map((col) => (
            <DropdownMenuCheckboxItem
              key={col.id}
              checked={visibility[col.id] ?? true}
              disabled={col.canHide === false}
              onCheckedChange={(checked) => {
                if (col.canHide === false) return;
                onVisibilityChange(col.id, checked === true);
              }}
              onSelect={(e) => e.preventDefault()}
            >
              {col.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
