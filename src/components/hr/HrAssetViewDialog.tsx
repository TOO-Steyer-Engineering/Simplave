"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import type { HrAssetAssignmentRow, HrAssetRow } from "@/lib/hr/assets-types";
import { assetCategoryLabel } from "@/lib/hr/assets-types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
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
  asset: HrAssetRow | null;
  assignments: HrAssetAssignmentRow[];
  assignedToName?: string | null;
  displayCurrencyCode: string;
};

export function HrAssetViewDialog({
  open,
  onOpenChange,
  asset,
  assignments,
  assignedToName,
  displayCurrencyCode,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  if (!asset) return null;

  const history = assignments.filter((a) => a.asset_id === asset.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="space-y-1.5 pr-10">
            <DialogTitle className={financeViewDialogTitleClass}>
              {asset.asset_number} – {asset.name}
            </DialogTitle>
            <DialogDescription>{assetCategoryLabel(asset)}</DialogDescription>
          </div>
        </DialogHeader>
        <ModalDialogBody>
          <div className="flex flex-wrap gap-2">
            <Badge variant={entityStatusBadgeVariant(asset.status)}>{asset.status}</Badge>
          </div>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.assets.table.serialNumber")}
              value={asset.serial_number || "—"}
            />
            <FinanceViewDialogViewField
              label={t("hrAssets.colAssignedTo")}
              value={assignedToName || "—"}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.assets.form.manufacturer")}
              value={[asset.manufacturer, asset.model].filter(Boolean).join(" ") || "—"}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.assets.form.purchaseDate")}
              value={asset.purchase_date ? fmt.date(asset.purchase_date) : "—"}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.assets.form.warrantyUntil")}
              value={asset.warranty_until ? fmt.date(asset.warranty_until) : "—"}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.assets.table.purchasePrice")}
              value={
                asset.purchase_price != null
                  ? fmt.currency(Math.round(asset.purchase_price * 100), displayCurrencyCode)
                  : "—"
              }
            />
            {asset.description ? (
              <FinanceViewDialogViewField
                className="sm:col-span-2"
                label={t("dashboard.personnel.hrCore.assets.form.description")}
                value={asset.description}
              />
            ) : null}
          </div>
          {history.length > 0 ? (
            <div>
              <h3 className="mb-2 text-sm font-medium">{t("hrAssets.assignmentHistory")}</h3>
              <ul className="space-y-1 text-sm">
                {history.map((row) => {
                  const emp = row.hr_core_employees ?? row.employees;
                  const name = emp ? `${emp.first_name} ${emp.last_name}` : "—";
                  return (
                    <li key={row.id} className="rounded-lg border px-2 py-1">
                      {name} · {fmt.date(row.assigned_at)}
                      {row.returned_at ? ` → ${fmt.date(row.returned_at)}` : ` (${t("hrAssets.active")})`}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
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
