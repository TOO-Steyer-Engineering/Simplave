"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CreatableCategoryCombobox } from "@/components/ui/creatable-category-combobox";
import { useT } from "@/i18n/useT";
import {
  assignAssetAction,
  createAssetCategoryAction,
  returnAssetAction,
  saveClothingSizesAction,
  seedAssetCategoriesAction,
} from "./actions";
import type {
  HrAssetAssignmentRow,
  HrAssetCategoryRow,
  HrAssetRow,
  HrEmployeeOption,
} from "@/lib/hr/assets-types";
import { assignmentEmployeeName } from "@/lib/hr/assets-types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";

type ClothingSize = {
  id: string;
  employee_id: string;
  shirt_size: string | null;
  pants_size: string | null;
  shoe_size: string | null;
  jacket_size: string | null;
  glove_size: string | null;
  head_size: string | null;
  safety_shoe_type: string | null;
  hi_vis_class: string | null;
  notes: string | null;
};

type Props = {
  activeTab: string;
  assets: HrAssetRow[];
  categories: HrAssetCategoryRow[];
  assignments: HrAssetAssignmentRow[];
  employees: HrEmployeeOption[];
  clothingSizes: ClothingSize[];
  canWrite: boolean;
};

const CLOTHING_SIZE_CELL_CLASS = "font-mono text-sm tabular-nums";

function formatClothingSize(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
}

export function HrCoreAssetsTabs({
  activeTab,
  assets,
  categories,
  assignments,
  employees,
  clothingSizes,
  canWrite,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const shirtDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cs of clothingSizes) {
      const size = cs.shirt_size?.trim();
      if (!size) continue;
      counts.set(size, (counts.get(size) ?? 0) + 1);
    }
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b, "de"));
  }, [clothingSizes]);

  async function handleCreateCategory(name: string) {
    const result = await createAssetCategoryAction({ name });
    if ("error" in result) return null;
    router.refresh();
    return { id: result.id, label: result.name, code: result.code };
  }

  return (
    <div className="space-y-4">
      {activeTab === "assign" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {canWrite && (
              <div className="ui-section p-5">
                <h2 className="mb-4 font-medium">{t("dashboard.personnel.hrCore.assets.assign")}</h2>
                <form action={assignAssetAction} className="space-y-4">
                  <label className="block text-sm">
                    <div className="mb-1 font-medium">
                      {t("dashboard.personnel.hrCore.assets.assignForm.assetLabel")}
                    </div>
                    <NativeSelect name="asset_id" required className="w-full">
                      <option value="">{t("dashboard.personnel.hrCore.assets.form.pleaseChoose")}</option>
                      {assets
                        .filter((a) => a.status === "AVAILABLE")
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.asset_number} – {a.name}
                          </option>
                        ))}
                    </NativeSelect>
                  </label>
                  <label className="block text-sm">
                    <div className="mb-1 font-medium">
                      {t("dashboard.personnel.hrCore.assets.assignForm.employeeLabel")}
                    </div>
                    <NativeSelect name="employee_id" required className="w-full">
                      <option value="">{t("dashboard.personnel.hrCore.assets.form.pleaseChoose")}</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.first_name} {e.last_name}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                  <label className="block text-sm">
                    <div className="mb-1 font-medium">
                      {t("dashboard.personnel.hrCore.assets.assignForm.conditionAtAssign")}
                    </div>
                    <NativeSelect name="condition_at_assignment" className="w-full">
                      <option value="NEW">{t("dashboard.personnel.hrCore.assets.assignForm.conditionNew")}</option>
                      <option value="GOOD">{t("dashboard.personnel.hrCore.assets.assignForm.conditionGood")}</option>
                      <option value="FAIR">{t("dashboard.personnel.hrCore.assets.assignForm.conditionFair")}</option>
                      <option value="POOR">{t("dashboard.personnel.hrCore.assets.assignForm.conditionPoor")}</option>
                    </NativeSelect>
                  </label>
                  <label className="block text-sm">
                    <div className="mb-1 font-medium">{t("dashboard.personnel.hrCore.assets.assignForm.notes")}</div>
                    <Textarea name="notes_at_assignment" rows={2} className="w-full" />
                  </label>
                  <Button type="submit" size="sm">
                    {t("dashboard.personnel.hrCore.assets.assignForm.submit")}
                  </Button>
                </form>
              </div>
            )}
            {canWrite && (
              <div className="ui-section p-5">
                <h2 className="mb-4 font-medium">{t("dashboard.personnel.hrCore.assets.return")}</h2>
                {assignments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("dashboard.personnel.hrCore.assets.returnForm.noOpen")}
                  </p>
                ) : (
                  <form
                    action={returnAssetAction}
                    className="space-y-4"
                    onSubmit={(e) => {
                      const select = e.currentTarget.elements.namedItem("assignment_id") as HTMLSelectElement;
                      const opt = select.selectedOptions[0];
                      const assetInput = e.currentTarget.elements.namedItem("asset_id") as HTMLInputElement;
                      if (opt?.dataset.assetId) assetInput.value = opt.dataset.assetId;
                    }}
                  >
                    <label className="block text-sm">
                      <div className="mb-1 font-medium">
                        {t("dashboard.personnel.hrCore.assets.returnForm.openAssignmentLabel")}
                      </div>
                      <NativeSelect name="assignment_id" required className="w-full">
                        <option value="">{t("dashboard.personnel.hrCore.assets.form.pleaseChoose")}</option>
                        {assignments.map((a) => (
                          <option key={a.id} value={a.id} data-asset-id={a.asset_id}>
                            {a.assets?.asset_number} – {a.assets?.name} an {assignmentEmployeeName(a)}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <input type="hidden" name="asset_id" />
                    <label className="block text-sm">
                      <div className="mb-1 font-medium">
                        {t("dashboard.personnel.hrCore.assets.returnForm.conditionAtReturn")}
                      </div>
                      <NativeSelect name="condition_at_return" className="w-full">
                        <option value="GOOD">{t("dashboard.personnel.hrCore.assets.assignForm.conditionGood")}</option>
                        <option value="FAIR">{t("dashboard.personnel.hrCore.assets.assignForm.conditionFair")}</option>
                        <option value="POOR">{t("dashboard.personnel.hrCore.assets.assignForm.conditionPoor")}</option>
                        <option value="DAMAGED">{t("dashboard.personnel.hrCore.assets.returnForm.conditionDamaged")}</option>
                      </NativeSelect>
                    </label>
                    <Button type="submit" size="sm" variant="success">
                      {t("dashboard.personnel.hrCore.assets.returnForm.submit")}
                    </Button>
                  </form>
                )}
              </div>
            )}
          </div>
          <div className="ui-section p-5">
            <h2 className="mb-4 font-medium">{t("dashboard.personnel.hrCore.assets.activeAssignments")}</h2>
            {assignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("dashboard.personnel.hrCore.assets.noAssignments")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-muted">
                    <tr className="text-left">
                      <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrCore.assets.assignmentTable.asset")}</th>
                      <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrCore.assets.assignmentTable.employee")}</th>
                      <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrCore.assets.assignmentTable.assignedAt")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {assignments.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2">
                          {a.assets?.asset_number} – {a.assets?.name}
                        </td>
                        <td className="px-3 py-2">{assignmentEmployeeName(a)}</td>
                        <td className="px-3 py-2">{fmt.date(a.assigned_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "categories" && (
        <div className="space-y-6">
          {canWrite && (
            <div className="ui-section overflow-visible p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-medium">{t("dashboard.personnel.hrCore.assets.categorySection.createTitle")}</h2>
                <form action={seedAssetCategoriesAction}>
                  <button type="submit" className="text-xs ui-link">
                    {t("dashboard.personnel.hrCore.assets.categorySection.seedButton")}
                  </button>
                </form>
              </div>
              <div className="max-w-md space-y-2">
                <p className="text-sm text-muted-foreground">{t("hrAssets.categoryCreatableHint")}</p>
                <CreatableCategoryCombobox
                  value=""
                  onChange={() => {}}
                  options={categories.map((c) => ({ id: c.id, label: c.name, code: c.code }))}
                  onCreate={handleCreateCategory}
                  placeholder={t("creatableCategory.placeholder")}
                />
              </div>
            </div>
          )}
          <div className="ui-section p-5">
            <h2 className="mb-4 font-medium">{t("dashboard.personnel.hrCore.assets.categorySection.listTitle")}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <div key={c.id} className="rounded-[5px] border px-4 py-3">
                  <div className="font-mono text-sm text-muted-foreground">{c.code}</div>
                  <div className="font-medium">{c.name}</div>
                  {c.requires_serial_number && (
                    <span className="text-xs text-company-primary">
                      {t("dashboard.personnel.hrCore.assets.categorySection.serialRequired")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "clothing" && (
        <div className="space-y-6">
          {canWrite && (
            <div className="ui-section p-5">
              <h2 className="mb-4 font-medium">{t("dashboard.personnel.hrCore.assets.clothing.title")}</h2>
              <form action={saveClothingSizesAction} className="space-y-4">
                <label className="block text-sm">
                  <div className="mb-1 font-medium">{t("dashboard.personnel.hrCore.assets.clothing.employeeLabel")}</div>
                  <NativeSelect name="employee_id" required className="max-w-md w-full">
                    <option value="">{t("dashboard.personnel.hrCore.assets.form.pleaseChoose")}</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.last_name}, {e.first_name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <label className="text-sm">
                    <div className="mb-1">{t("dashboard.personnel.hrCore.assets.clothing.shirt")}</div>
                    <NativeSelect name="shirt_size" className="w-full">
                      <option value="">—</option>
                      {["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </NativeSelect>
                  </label>
                  <label className="text-sm">
                    <div className="mb-1">{t("dashboard.personnel.hrCore.assets.clothing.pants")}</div>
                    <Input
                      name="pants_size"
                      className="w-full font-mono tabular-nums"
                      placeholder={t("dashboard.personnel.hrCore.assets.clothing.pantsPlaceholder")}
                    />
                  </label>
                  <label className="text-sm">
                    <div className="mb-1">{t("dashboard.personnel.hrCore.assets.clothing.shoeSize")}</div>
                    <Input
                      name="shoe_size"
                      className="w-full font-mono tabular-nums"
                      placeholder={t("dashboard.personnel.hrCore.assets.clothing.shoePlaceholder")}
                    />
                  </label>
                  <label className="text-sm">
                    <div className="mb-1">{t("dashboard.personnel.hrCore.assets.clothing.jacket")}</div>
                    <NativeSelect name="jacket_size" className="w-full">
                      <option value="">—</option>
                      {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </NativeSelect>
                  </label>
                </div>
                <Button type="submit" size="sm">{t("dashboard.personnel.hrCore.assets.clothing.saveSizes")}</Button>
              </form>
            </div>
          )}
          <div className="ui-section p-5">
            <h2 className="mb-4 font-medium">{t("dashboard.personnel.hrCore.assets.clothing.overview")}</h2>
            {clothingSizes.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("dashboard.personnel.hrCore.assets.clothing.noSizes")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrCore.assets.clothing.table.employee")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrCore.assets.clothing.table.shirt")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrCore.assets.clothing.table.pants")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrCore.assets.clothing.table.shoes")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrCore.assets.clothing.table.jacket")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {clothingSizes.map((cs) => {
                      const emp = employees.find((e) => e.id === cs.employee_id);
                      return (
                        <tr key={cs.id}>
                          <td className="px-3 py-2">{emp ? `${emp.last_name}, ${emp.first_name}` : cs.employee_id.slice(0, 8)}</td>
                          <td className={`px-3 py-2 ${CLOTHING_SIZE_CELL_CLASS}`}>{formatClothingSize(cs.shirt_size)}</td>
                          <td className={`px-3 py-2 ${CLOTHING_SIZE_CELL_CLASS}`}>{formatClothingSize(cs.pants_size)}</td>
                          <td className={`px-3 py-2 ${CLOTHING_SIZE_CELL_CLASS}`}>{formatClothingSize(cs.shoe_size)}</td>
                          <td className={`px-3 py-2 ${CLOTHING_SIZE_CELL_CLASS}`}>{formatClothingSize(cs.jacket_size)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {shirtDistribution.length > 0 ? (
              <div className="mt-4 rounded-[5px] border border-[var(--shell-border-subtle)] bg-muted/30 p-3">
                <div className="mb-2 text-sm font-medium">
                  {t("dashboard.personnel.hrCore.assets.clothing.distribution")}
                </div>
                <div className="flex flex-wrap gap-2">
                  {shirtDistribution.map(([size, count]) => (
                    <span
                      key={size}
                      className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-2 py-0.5 text-xs"
                    >
                      <span className={`${CLOTHING_SIZE_CELL_CLASS} font-semibold`}>{size}</span>
                      <span className="text-muted-foreground tabular-nums">×{count}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
