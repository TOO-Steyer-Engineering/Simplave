"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { NewPurchaseOrderDialog, type PurchaseOrderOption } from "@/components/finance/purchase-orders/NewPurchaseOrderDialog";
import { PurchaseOrdersTable, type PurchaseOrderTableRow } from "@/components/finance/purchase-orders/PurchaseOrdersTable";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";

export function PurchaseOrdersClient({
  rows,
  canWrite,
  vendors,
  projects,
  openCreate,
}: {
  rows: PurchaseOrderTableRow[];
  canWrite: boolean;
  vendors: PurchaseOrderOption[];
  projects: PurchaseOrderOption[];
  openCreate: boolean;
}) {
  const t = useT();
  const [createOpen, setCreateOpen] = useState(openCreate);
  return (
    <div className="space-y-3" data-purchase-orders>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-[var(--shell-text-secondary)]">{t("purchaseOrders.subtitle")}</p>
        {canWrite ? (
          <Button type="button" onClick={() => setCreateOpen(true)} data-purchase-order-new>
            <Plus className="size-4" strokeWidth={1.5} aria-hidden />
            {t("purchaseOrders.new")}
          </Button>
        ) : null}
      </div>
      <PurchaseOrdersTable rows={rows} canWrite={canWrite} />
      {canWrite ? (
        <NewPurchaseOrderDialog open={createOpen} onOpenChange={setCreateOpen} vendors={vendors} projects={projects} />
      ) : null}
    </div>
  );
}
