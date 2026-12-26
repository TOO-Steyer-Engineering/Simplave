export type CostCenterListRow = {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  is_system: boolean;
  is_default: boolean;
  is_active: boolean;
};

export function formatCostCenterOptionLabel(row: Pick<CostCenterListRow, "code" | "name">): string {
  const code = (row.code ?? "").trim();
  const name = (row.name ?? "").trim();
  if (code && name) return `${code} — ${name}`;
  return name || code;
}
