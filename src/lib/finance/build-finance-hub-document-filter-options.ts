import type {
  FinanceHubDocumentBrowseRow,
  FinanceHubDocumentExtraColumn,
} from "@/lib/finance/finance-hub-document-list-types";
import type { FinanceDocumentBrowseFilterOptions } from "@/lib/finance/use-finance-document-browse-filters";

export function buildFinanceHubDocumentFilterOptions<T extends FinanceHubDocumentBrowseRow>(
  extraColumns: FinanceHubDocumentExtraColumn<T>[],
): FinanceDocumentBrowseFilterOptions<T> {
  const dateFields: string[] = [];
  const extraTextFields: FinanceDocumentBrowseFilterOptions<T>["extraTextFields"] = [];
  const extraSelectFields: FinanceDocumentBrowseFilterOptions<T>["extraSelectFields"] = [];
  const extraAmountFields: FinanceDocumentBrowseFilterOptions<T>["extraAmountFields"] = [];

  extraColumns.forEach((col, index) => {
    const key = `extra-${index}`;
    const filter = col.filter;
    if (!filter) return;
    switch (filter.kind) {
      case "date":
        dateFields.push(key);
        break;
      case "text":
        extraTextFields!.push({ key, getValue: filter.getValue });
        break;
      case "select":
        extraSelectFields!.push({ key, getValue: filter.getValue });
        break;
      case "amount":
        extraAmountFields!.push({ key, getValue: filter.getValue });
        break;
    }
  });

  return {
    getStatus: (row) => row.status,
    getCustomerName: (row) => row.displayName,
    getDocumentNumber: (row) => row.documentNumber,
    dateFields,
    getDateValue: (row, field) => {
      const index = Number(field.replace("extra-", ""));
      const filter = extraColumns[index]?.filter;
      return filter?.kind === "date" ? filter.getValue(row) : undefined;
    },
    extraTextFields,
    extraSelectFields,
    extraAmountFields,
  };
}

export function buildFinanceHubExtraSelectOptions<T extends FinanceHubDocumentBrowseRow>(
  rows: T[],
  extraColumns: FinanceHubDocumentExtraColumn<T>[],
): Record<string, { value: string; label: string }[]> {
  const result: Record<string, { value: string; label: string }[]> = {};
  extraColumns.forEach((col, index) => {
    const filter = col.filter;
    if (filter?.kind !== "select") return;
    const key = `extra-${index}`;
    const custom = filter.buildOptions?.(rows);
    if (custom) {
      result[key] = custom;
      return;
    }
    const values = [...new Set(rows.map((row) => filter.getValue(row)))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
    result[key] = values.map((value) => ({ value, label: value }));
  });
  return result;
}
