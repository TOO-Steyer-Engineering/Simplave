"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { CreatableCategoryCombobox } from "@/components/ui/creatable-category-combobox";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import {
  createAssetAction,
  createAssetCategoryAction,
  updateAssetAction,
} from "@/app/(main)/dashboard/inventory/assets/actions";
import type { HrAssetCategoryRow, HrAssetRow } from "@/lib/hr/assets-types";
import { HR_ASSET_STATUS_VALUES } from "@/lib/hr/assets-ui-patterns";
import { NativeSelect } from "@/components/ui/native-select";
import {
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldFullClass,
  formDialogFieldLabelClass,
  formDialogFillFieldClass,
  formDialogFillTextareaClass,
} from "@/lib/ui/dialog-form-patterns";

function statusLabel(t: (k: string) => string, status: string): string {
  const keyMap: Record<string, string> = {
    AVAILABLE: "dashboard.personnel.hrCore.assets.status.available",
    ASSIGNED: "dashboard.personnel.hrCore.assets.status.assigned",
    MAINTENANCE: "dashboard.personnel.hrCore.assets.status.maintenance",
    DISPOSED: "dashboard.personnel.hrCore.assets.status.disposed",
    LOST: "dashboard.personnel.hrCore.assets.status.disposed",
  };
  return t(keyMap[status] ?? status);
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  asset?: HrAssetRow | null;
  categories: HrAssetCategoryRow[];
  onCategoriesChange?: (categories: HrAssetCategoryRow[]) => void;
};

export function HrAssetCreateDialog({
  open,
  onOpenChange,
  mode,
  asset,
  categories,
  onCategoriesChange,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [localCategories, setLocalCategories] = useState(categories);
  const [categoryId, setCategoryId] = useState(asset?.asset_category_id ?? "");

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    if (open) setCategoryId(asset?.asset_category_id ?? "");
  }, [open, asset]);

  const categoryOptions = localCategories.map((c) => ({
    id: c.id,
    label: c.name,
    code: c.code,
  }));

  async function handleCreateCategory(name: string) {
    const result = await createAssetCategoryAction({ name });
    if ("error" in result) return null;
    const row: HrAssetCategoryRow = {
      id: result.id,
      code: result.code,
      name: result.name,
      requires_serial_number: false,
      is_active: true,
    };
    setLocalCategories((prev) => [...prev, row]);
    onCategoriesChange?.([...localCategories, row]);
    return { id: result.id, label: result.name, code: result.code };
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    if (mode === "edit" && asset) {
      formData.set("id", asset.id);
    }
    formData.set("asset_category_id", categoryId);
    startTransition(async () => {
      if (mode === "edit") {
        await updateAssetAction(formData);
      } else {
        await createAssetAction(formData);
      }
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <InventoryFormDialogShell
      open={open}
      onOpenChange={onOpenChange}
      title={
        mode === "create"
          ? t("dashboard.personnel.hrCore.assets.newAsset")
          : t("hrAssets.editAsset")
      }
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending || !categoryId}>
            {mode === "create"
              ? t("dashboard.personnel.hrCore.assets.createAsset")
              : t("common.save")}
          </Button>
        </>
      }
      fillAfter={
        <label className={formDialogFillFieldClass}>
          <span className={formDialogFieldLabelClass}>
            {t("dashboard.personnel.hrCore.assets.form.description")}
          </span>
          <Textarea
            id="description"
            name="description"
            defaultValue={asset?.description ?? ""}
            className={formDialogFillTextareaClass}
          />
        </label>
      }
    >
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>
          {t("dashboard.personnel.hrCore.assets.form.categoryLabel")} *
        </span>
        <CreatableCategoryCombobox
          value={categoryId}
          onChange={setCategoryId}
          options={categoryOptions}
          onCreate={handleCreateCategory}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>
          {t("dashboard.personnel.hrCore.assets.form.inventoryNumberLabel")} *
        </span>
        <Input
          id="asset_number"
          name="asset_number"
          required
          defaultValue={asset?.asset_number ?? ""}
          placeholder={t("dashboard.personnel.hrCore.assets.form.inventoryNumberPlaceholder")}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>
          {t("dashboard.personnel.hrCore.assets.form.nameLabel")} *
        </span>
        <Input
          id="name"
          name="name"
          required
          defaultValue={asset?.name ?? ""}
          placeholder={t("dashboard.personnel.hrCore.assets.form.namePlaceholder")}
          className={formDialogControlClass}
        />
      </label>
      {mode === "create" ? (
        <label className={formDialogFieldFullClass}>
          <span className={formDialogFieldLabelClass}>{t("hrAssets.quantity")}</span>
          <Input
            id="quantity"
            name="quantity"
            type="number"
            min={1}
            max={99}
            defaultValue={1}
            className={formDialogControlClass}
          />
        </label>
      ) : null}
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>
          {t("dashboard.personnel.hrCore.assets.form.serialNumber")}
        </span>
        <Input
          id="serial_number"
          name="serial_number"
          defaultValue={asset?.serial_number ?? ""}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>
          {t("dashboard.personnel.hrCore.assets.form.manufacturer")}
        </span>
        <Input
          id="manufacturer"
          name="manufacturer"
          defaultValue={asset?.manufacturer ?? ""}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("dashboard.personnel.hrCore.assets.form.model")}</span>
        <Input
          id="model"
          name="model"
          defaultValue={asset?.model ?? ""}
          className={formDialogControlClass}
        />
      </label>
      <div className={formDialogDatePairClass}>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>
            {t("dashboard.personnel.hrCore.assets.form.purchaseDate")}
          </span>
          <DatePicker
            name="purchase_date"
            defaultValue={asset?.purchase_date ?? undefined}
            className={formDialogControlClass}
          />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>
            {t("dashboard.personnel.hrCore.assets.form.warrantyUntil")}
          </span>
          <DatePicker
            name="warranty_until"
            defaultValue={asset?.warranty_until ?? undefined}
            className={formDialogControlClass}
          />
        </label>
      </div>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>
          {t("dashboard.personnel.hrCore.assets.form.purchasePriceEur")}
        </span>
        <Input
          id="purchase_price"
          name="purchase_price"
          type="number"
          step="0.01"
          defaultValue={asset?.purchase_price ?? undefined}
          className={formDialogControlClass}
        />
      </label>
      {mode === "edit" ? (
        <label className={formDialogFieldFullClass}>
          <span className={formDialogFieldLabelClass}>
            {t("dashboard.personnel.hrCore.assets.table.status")}
          </span>
          <NativeSelect
            name="status"
            defaultValue={asset?.status ?? "AVAILABLE"}
            className={formDialogControlClass}
          >
            {HR_ASSET_STATUS_VALUES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(t, s)}
              </option>
            ))}
          </NativeSelect>
        </label>
      ) : null}
    </InventoryFormDialogShell>
  );
}
