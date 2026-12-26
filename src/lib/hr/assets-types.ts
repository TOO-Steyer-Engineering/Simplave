export type HrAssetCategoryRow = {
  id: string;
  code: string;
  name: string;
  requires_serial_number: boolean;
  is_active: boolean;
};

export type HrAssetRow = {
  id: string;
  asset_category_id: string;
  asset_number: string;
  name: string;
  description: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  warranty_until: string | null;
  status: string;
  notes: string | null;
  extra_data: Record<string, unknown> | null;
  hr_core_asset_categories?: { code: string; name: string } | null;
  asset_categories?: { code: string; name: string } | null;
};

export type HrAssetAssignmentRow = {
  id: string;
  asset_id: string;
  employee_id: string;
  assigned_at: string;
  condition_at_assignment: string | null;
  notes_at_assignment: string | null;
  returned_at: string | null;
  condition_at_return: string | null;
  notes_at_return: string | null;
  assets?: { asset_number: string; name: string; serial_number: string | null } | null;
  hr_core_employees?: { first_name: string; last_name: string } | null;
  employees?: { first_name: string; last_name: string } | null;
};

export type HrEmployeeOption = {
  id: string;
  first_name: string;
  last_name: string;
};

export function assetCategoryLabel(asset: HrAssetRow): string {
  return (
    asset.hr_core_asset_categories?.name ??
    asset.asset_categories?.name ??
    "—"
  );
}

export function assignmentEmployeeName(row: HrAssetAssignmentRow): string {
  const emp = row.hr_core_employees ?? row.employees;
  if (!emp) return "—";
  return `${emp.first_name} ${emp.last_name}`;
}
