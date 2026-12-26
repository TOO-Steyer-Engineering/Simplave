"use client";

import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

type Props = {
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  className?: string;
};

/** Griff am rechten Tabellenkopf-Rand zum Verbreitern/Verengen der Spalte. */
export function ListTableColumnResizeHandle({ onPointerDown, className }: Props) {
  const t = useT();

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      title={t("calendar.fixedColumns.dragColumnHint")}
      className={cn(
        "absolute right-0 top-0 z-20 h-full w-2 cursor-col-resize touch-none select-none",
        "hover:bg-primary/15 active:bg-primary/25",
        className,
      )}
      onPointerDown={onPointerDown}
    />
  );
}
