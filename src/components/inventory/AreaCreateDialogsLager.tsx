"use client";

import { useEffect, useState } from "react";
import { useAreaCreate } from "@/components/shell/AreaCreateContext";
import { InventoryArticleCreateDialog } from "@/components/inventory/InventoryArticleCreateDialog";
import { InventoryWarehouseCreateDialog } from "@/components/inventory/InventoryWarehouseCreateDialog";
import { InventoryMovementCreateDialog } from "@/components/inventory/InventoryMovementCreateDialog";
import { InventoryReservationCreateDialog } from "@/components/inventory/InventoryReservationCreateDialog";
import { InventoryCountCreateDialog } from "@/components/inventory/InventoryCountCreateDialog";
import { InventoryTransferDialog } from "@/components/inventory/InventoryTransferDialog";
import { HrAssetCreateDialog } from "@/components/hr/HrAssetCreateDialog";
import {
  loadAreaCreateLagerBootstrapAction,
  type AreaCreateLagerBootstrap,
} from "@/app/(main)/dashboard/inventory/_actions/load-area-create-lager-bootstrap";
import type { HrAssetCategoryRow } from "@/lib/hr/assets-types";
import type { InventoryArticleCategoryRow } from "@/lib/inventory/inventory-types";

const LAGER_ACTION_IDS = new Set([
  "lager.article",
  "lager.warehouse",
  "lager.movement",
  "lager.reservation",
  "lager.count",
  "lager.transfer",
  "lager.asset",
]);

const EMPTY: AreaCreateLagerBootstrap = {
  articles: [],
  categories: [],
  warehouses: [],
  locations: [],
  stockLevels: [],
  suggestedArticleNumber: null,
  assetCategories: [],
};

export function AreaCreateDialogsLager() {
  const { activeActionId, closeAction } = useAreaCreate();
  const open = activeActionId != null && LAGER_ACTION_IDS.has(activeActionId);
  const [boot, setBoot] = useState<AreaCreateLagerBootstrap>(EMPTY);
  const [categories, setCategories] = useState<InventoryArticleCategoryRow[]>([]);
  const [assetCategories, setAssetCategories] = useState<HrAssetCategoryRow[]>([]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadAreaCreateLagerBootstrapAction().then((data) => {
      if (cancelled) return;
      setBoot(data);
      setCategories(data.categories);
      setAssetCategories(data.assetCategories);
    });
    return () => {
      cancelled = true;
    };
  }, [open, activeActionId]);

  function onOpenChange(next: boolean) {
    if (!next) closeAction();
  }

  return (
    <>
      <InventoryArticleCreateDialog
        key={activeActionId === "lager.article" ? `create-${boot.suggestedArticleNumber ?? ""}` : "article-closed"}
        open={activeActionId === "lager.article"}
        onOpenChange={onOpenChange}
        mode="create"
        categories={categories}
        onCategoriesChange={setCategories}
        suggestedArticleNumber={boot.suggestedArticleNumber}
      />
      <InventoryWarehouseCreateDialog
        open={activeActionId === "lager.warehouse"}
        onOpenChange={onOpenChange}
        locations={boot.locations}
      />
      <InventoryMovementCreateDialog
        open={activeActionId === "lager.movement"}
        onOpenChange={onOpenChange}
        articles={boot.articles}
        warehouses={boot.warehouses}
      />
      <InventoryReservationCreateDialog
        open={activeActionId === "lager.reservation"}
        onOpenChange={onOpenChange}
        articles={boot.articles}
        warehouses={boot.warehouses}
      />
      <InventoryCountCreateDialog
        open={activeActionId === "lager.count"}
        onOpenChange={onOpenChange}
        warehouses={boot.warehouses}
      />
      <InventoryTransferDialog
        open={activeActionId === "lager.transfer"}
        onOpenChange={onOpenChange}
        articles={boot.articles}
        warehouses={boot.warehouses}
        stockLevels={boot.stockLevels}
      />
      <HrAssetCreateDialog
        open={activeActionId === "lager.asset"}
        onOpenChange={onOpenChange}
        mode="create"
        categories={assetCategories}
        onCategoriesChange={setAssetCategories}
      />
    </>
  );
}
