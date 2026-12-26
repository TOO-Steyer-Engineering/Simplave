export type TableColumnFilterOption = { value: string; label: string };

export function buildDistinctFilterOptions(
  values: Array<string | number | null | undefined>,
  allLabel: string,
): TableColumnFilterOption[] {
  const unique = [
    ...new Set(
      values
        .filter((v) => v != null && v !== "")
        .map((v) => String(v)),
    ),
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return [{ value: "", label: allLabel }, ...unique.map((v) => ({ value: v, label: v }))];
}
