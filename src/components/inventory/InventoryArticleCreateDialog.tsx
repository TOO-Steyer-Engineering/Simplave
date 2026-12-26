"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CreatableCategoryCombobox } from "@/components/ui/creatable-category-combobox";
import { NativeSelect } from "@/components/ui/native-select";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import {
  createArticleCategoryAction,
  createArticleAction,
  updateArticleAction,
} from "@/app/(main)/dashboard/inventory/articles/actions";
import type {
  InventoryArticleCategoryRow,
  InventoryArticleRow,
} from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLE_STATUS_VALUES, INVENTORY_UNIT_VALUES } from "@/lib/inventory/inventory-types";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldFullClass,
  formDialogFieldLabelClass,
  formDialogFillFieldClass,
  formDialogFillTextareaClass,
} from "@/lib/ui/dialog-form-patterns";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  article?: InventoryArticleRow | null;
  categories: InventoryArticleCategoryRow[];
  onCategoriesChange?: (categories: InventoryArticleCategoryRow[]) => void;
  suggestedArticleNumber?: string | null;
};

export function InventoryArticleCreateDialog({
  open,
  onOpenChange,
  mode,
  article,
  categories,
  onCategoriesChange,
  suggestedArticleNumber = null,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [localCategories, setLocalCategories] = useState(categories);
  const [categoryId, setCategoryId] = useState(article?.category_id ?? "");

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    if (open) setCategoryId(article?.category_id ?? "");
  }, [open, article]);

  const categoryOptions = localCategories.map((c) => ({
    id: c.id,
    label: c.name,
    code: c.code,
  }));

  async function handleCreateCategory(name: string) {
    const result = await createArticleCategoryAction({ name });
    if ("error" in result) return null;
    const row: InventoryArticleCategoryRow = {
      id: result.id,
      code: result.code,
      name: result.name,
      is_active: true,
    };
    setLocalCategories((prev) => [...prev, row]);
    onCategoriesChange?.([...localCategories, row]);
    return { id: result.id, label: result.name, code: result.code };
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    if (mode === "edit" && article) formData.set("id", article.id);
    formData.set("category_id", categoryId);
    startTransition(async () => {
      if (mode === "edit") await updateArticleAction(formData);
      else await createArticleAction(formData);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <InventoryFormDialogShell
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "create" ? t("inventory.createArticle") : t("inventory.editArticle")}
      description={t("inventory.articleDialogDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {mode === "create" ? t("common.create") : t("common.save")}
          </Button>
        </>
      }
      fillAfter={
        <label className={formDialogFillFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colDescription")}</span>
          <Textarea
            id="description"
            name="description"
            defaultValue={article?.description ?? ""}
            className={formDialogFillTextareaClass}
          />
        </label>
      }
    >
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colArticleNumber")}</span>
        <Input
          id="article_number"
          name="article_number"
          required={mode === "edit"}
          defaultValue={
            article?.article_number ?? (mode === "create" ? suggestedArticleNumber ?? "" : "")
          }
          placeholder={suggestedArticleNumber ?? undefined}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colBarcode")}</span>
        <Input
          id="barcode"
          name="barcode"
          defaultValue={article?.barcode ?? ""}
          placeholder={t("inventory.barcodeFieldHint")}
          autoComplete="off"
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colName")}</span>
        <Input
          id="name"
          name="name"
          required
          defaultValue={article?.name}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colCategory")}</span>
        <CreatableCategoryCombobox
          value={categoryId}
          onChange={setCategoryId}
          options={categoryOptions}
          onCreate={handleCreateCategory}
          placeholder={t("creatableCategory.placeholder")}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colUnit")}</span>
        <NativeSelect id="unit" name="unit" className={formDialogControlClass} defaultValue={article?.unit ?? "Stk"}>
          {INVENTORY_UNIT_VALUES.map((unit) => (
            <option key={unit} value={unit}>
              {t(`inventory.units.${unit}`)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colStatus")}</span>
        <NativeSelect
          id="status"
          name="status"
          className={formDialogControlClass}
          defaultValue={article?.status ?? "active"}
        >
          {INVENTORY_ARTICLE_STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {t(`inventory.status.${s}`)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colMinStock")}</span>
        <Input
          id="min_stock_level"
          name="min_stock_level"
          type="number"
          step="0.01"
          defaultValue={article?.min_stock_level ?? 0}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colSerialNumber")}</span>
        <Input
          id="serial_number"
          name="serial_number"
          defaultValue={article?.serial_number ?? ""}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colManufacturer")}</span>
        <Input
          id="manufacturer"
          name="manufacturer"
          defaultValue={article?.manufacturer ?? ""}
          className={formDialogControlClass}
        />
      </label>
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t("inventory.colSupplier")}</span>
        <Input
          id="supplier_name"
          name="supplier_name"
          defaultValue={article?.supplier_name ?? ""}
          className={formDialogControlClass}
        />
      </label>
    </InventoryFormDialogShell>
  );
}
