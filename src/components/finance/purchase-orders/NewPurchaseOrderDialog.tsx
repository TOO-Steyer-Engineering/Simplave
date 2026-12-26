"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createPurchaseOrder } from "@/app/(main)/dashboard/finance/finance-core-purchase-orders/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";

export type PurchaseOrderOption = { id: string; name: string };

/** „Bestellung schreiben“: Lieferant (fest oder wählbar) und optional Projekt, dann zur Bestellung. */
export function NewPurchaseOrderDialog({
  open,
  onOpenChange,
  vendors,
  projects,
  fixedVendorId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendors: PurchaseOrderOption[];
  projects: PurchaseOrderOption[];
  fixedVendorId?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [vendorId, setVendorId] = useState(fixedVendorId ?? "");
  const [projectId, setProjectId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setVendorId(fixedVendorId ?? "");
      setProjectId("");
    }
  }, [open, fixedVendorId]);

  async function submit() {
    if (!vendorId) {
      appToast.error(t("purchaseOrders.errors.vendorRequired"));
      return;
    }
    setBusy(true);
    const result = await createPurchaseOrder({ vendorId, projectId: projectId || null });
    setBusy(false);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    onOpenChange(false);
    router.push(Routes.finance.purchaseOrder(result.id));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-new-purchase-order>
        <DialogHeader>
          <DialogTitle>{t("purchaseOrders.new")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {fixedVendorId ? null : (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
                {t("purchaseOrders.vendor")} *
              </span>
              <NativeSelect className="w-full" value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
                <option value="">{t("purchaseOrders.chooseVendor")}</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("purchaseOrders.project")}
            </span>
            <NativeSelect className="w-full" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">{t("purchaseOrders.noProject")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={() => void submit()} disabled={busy || !vendorId}>
            {t("purchaseOrders.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
