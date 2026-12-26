"use client";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import type { InventoryArticleRow } from "@/lib/inventory/inventory-types";
import { inventoryCategoryLabel } from "@/lib/inventory/inventory-types";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article: InventoryArticleRow | null;
};

export function InventoryArticleViewDialog({ open, onOpenChange, article }: Props) {
  const t = useT();
  if (!article) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="space-y-1.5 pr-10">
            <DialogTitle className={financeViewDialogTitleClass}>
              {article.article_number} — {article.name}
            </DialogTitle>
            <DialogDescription>{inventoryCategoryLabel(article)}</DialogDescription>
          </div>
        </DialogHeader>
        <ModalDialogBody>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={entityStatusBadgeVariant(article.status)}>
              {t(`inventory.status.${article.status}`)}
            </Badge>
          </div>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField
              label={t("inventory.colBarcode")}
              value={<span className="font-mono">{article.barcode || "—"}</span>}
            />
            <FinanceViewDialogViewField label={t("inventory.colUnit")} value={article.unit} />
            <FinanceViewDialogViewField
              label={t("inventory.colMinStock")}
              value={<span className="tabular-nums">{article.min_stock_level}</span>}
            />
            <FinanceViewDialogViewField
              label={t("inventory.colSerialNumber")}
              value={article.serial_number || "—"}
            />
            <FinanceViewDialogViewField
              label={t("inventory.colManufacturer")}
              value={article.manufacturer || "—"}
            />
            <FinanceViewDialogViewField
              label={t("inventory.colSupplier")}
              value={article.supplier_name || "—"}
            />
            <FinanceViewDialogViewField
              className="sm:col-span-2"
              label={t("inventory.colDescription")}
              value={article.description || "—"}
            />
          </div>
        </ModalDialogBody>
        <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
