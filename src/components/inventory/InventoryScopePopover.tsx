"use client";

import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import type { InventoryWarehouseRow } from "@/lib/inventory/inventory-types";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type StockScopeProps = {
  variant: "stock";
  warehouseId: string;
  belowMinOnly: boolean;
  warehouses: InventoryWarehouseRow[];
  filtersActive: boolean;
  onWarehouseChange: (id: string) => void;
  onBelowMinChange: (checked: boolean) => void;
};

type MovementsScopeProps = {
  variant: "movements";
  warehouseId: string;
  movementType: string;
  warehouses: InventoryWarehouseRow[];
  movementTypeOptions: { value: string; label: string }[];
  filtersActive: boolean;
  onWarehouseChange: (id: string) => void;
  onMovementTypeChange: (type: string) => void;
};

type ReservationsScopeProps = {
  variant: "reservations";
  status: string;
  warehouseId: string;
  warehouses: InventoryWarehouseRow[];
  statusOptions: { value: string; label: string }[];
  filtersActive: boolean;
  onStatusChange: (status: string) => void;
  onWarehouseChange: (id: string) => void;
};

type Props = StockScopeProps | MovementsScopeProps | ReservationsScopeProps;

export function InventoryScopePopover(props: Props) {
  const t = useT();

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={t("inventory.filtersTitle")} filtersActive={props.filtersActive} />
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]" align="end" sideOffset={8}>
        <PopoverHeader>
          <PopoverTitle>{t("inventory.filtersTitle")}</PopoverTitle>
        </PopoverHeader>
        <div className="grid gap-3 pt-1">
          {props.variant === "stock" && (
            <>
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("inventory.colWarehouse")}</span>
                <NativeSelect
                  className={formDialogControlClass}
                  value={props.warehouseId}
                  onChange={(e) => props.onWarehouseChange(e.target.value)}
                >
                  <option value="">{t("projects.list.statusAll")}</option>
                  {props.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={props.belowMinOnly}
                  onCheckedChange={(v) => props.onBelowMinChange(v === true)}
                />
                {t("inventory.filterBelowMinStock")}
              </label>
            </>
          )}
          {props.variant === "movements" && (
            <>
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("inventory.colWarehouse")}</span>
                <NativeSelect
                  className={formDialogControlClass}
                  value={props.warehouseId}
                  onChange={(e) => props.onWarehouseChange(e.target.value)}
                >
                  <option value="">{t("projects.list.statusAll")}</option>
                  {props.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("inventory.colMovementType")}</span>
                <NativeSelect
                  className={formDialogControlClass}
                  value={props.movementType}
                  onChange={(e) => props.onMovementTypeChange(e.target.value)}
                >
                  <option value="">{t("projects.list.statusAll")}</option>
                  {props.movementTypeOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </>
          )}
          {props.variant === "reservations" && (
            <>
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("inventory.colStatus")}</span>
                <NativeSelect
                  className={formDialogControlClass}
                  value={props.status}
                  onChange={(e) => props.onStatusChange(e.target.value)}
                >
                  <option value="">{t("projects.list.statusAll")}</option>
                  {props.statusOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("inventory.colWarehouse")}</span>
                <NativeSelect
                  className={formDialogControlClass}
                  value={props.warehouseId}
                  onChange={(e) => props.onWarehouseChange(e.target.value)}
                >
                  <option value="">{t("projects.list.statusAll")}</option>
                  {props.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
