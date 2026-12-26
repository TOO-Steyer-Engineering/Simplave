"use client";

import { useRef } from "react";
import { ScanBarcode } from "lucide-react";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { normalizeInventoryScanInput } from "@/lib/inventory/inventory-browse-filters";

type Props = {
  title: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  filterActive?: boolean;
  menuContentClassName?: string;
};

/**
 * Spaltenkopf mit Filter-Dropdown und direkt sichtbarem Scan-Button.
 * HID-Scanner tippt in ein festes Off-Screen-Feld (nicht im Dropdown).
 */
export function InventoryBarcodeColumnHeader({
  title,
  value,
  onChange,
  placeholder,
  filterActive,
  menuContentClassName,
}: Props) {
  const t = useT();
  const scanInputRef = useRef<HTMLInputElement>(null);
  const scanLabel = placeholder ?? t("inventory.barcodeSearchPlaceholder");

  function focusForScan() {
    const input = scanInputRef.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.select();
  }

  function applyScanInput(raw: string) {
    onChange(normalizeInventoryScanInput(raw));
  }

  return (
    <div className="flex min-w-0 items-center gap-0.5">
      <AppTableColumnHeader
        title={title}
        sortable={false}
        filterActive={filterActive}
        filterPanel={
          <TableColumnTextFilter
            value={value}
            onChange={onChange}
            placeholder={scanLabel}
          />
        }
        menuContentClassName={menuContentClassName}
        className="min-w-0 flex-1"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="size-7 shrink-0"
        onPointerDown={(e) => e.preventDefault()}
        onClick={focusForScan}
        aria-label={scanLabel}
        title={scanLabel}
      >
        <ScanBarcode className="size-3.5" aria-hidden />
      </Button>
      <input
        ref={scanInputRef}
        type="text"
        value={value}
        onChange={(e) => applyScanInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          applyScanInput((e.target as HTMLInputElement).value);
          (e.target as HTMLInputElement).blur();
        }}
        className="pointer-events-none fixed top-auto -left-[9999px] h-px w-px opacity-0"
        tabIndex={-1}
        aria-hidden
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
    </div>
  );
}
