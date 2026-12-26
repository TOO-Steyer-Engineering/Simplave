import type { InventoryStockCountLineRow, InventoryStockCountRow } from "@/lib/inventory/inventory-types";
import { inventoryCountLineVariance } from "@/lib/inventory/inventory-browse-filters";

function csvEscape(value: string): string {
  if (value.includes(";") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export type InventoryCountCsvLabels = {
  warehouse: string;
  countDate: string;
  articleNumber: string;
  name: string;
  unit: string;
  expected: string;
  counted: string;
  variance: string;
};

/** CSV-Unterlage für eine Inventur (Semikolon, UTF-8 BOM optional). */
export function buildInventoryCountCsv(
  count: InventoryStockCountRow,
  lines: InventoryStockCountLineRow[],
  labels: InventoryCountCsvLabels,
): string {
  const header = [
    labels.warehouse,
    labels.countDate,
    labels.articleNumber,
    labels.name,
    labels.unit,
    labels.expected,
    labels.counted,
    labels.variance,
  ];
  const warehouseLabel = count.warehouses
    ? `${count.warehouses.code} — ${count.warehouses.name}`
    : "";
  const rows = lines.map((line) => {
    const variance = inventoryCountLineVariance(line);
    const art = line.articles;
    return [
      warehouseLabel,
      count.count_date,
      art?.article_number ?? "",
      art?.name ?? "",
      art?.unit ?? "",
      String(line.expected_quantity),
      line.counted_quantity != null ? String(line.counted_quantity) : "",
      variance != null ? String(variance) : "",
    ];
  });
  const body = [header, ...rows].map((row) => row.map(csvEscape).join(";")).join("\n");
  return `\uFEFF${body}`;
}

export function downloadInventoryCountCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
