"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/i18n/useT";

type DeptLoc = { id: string; name: string };

type Props = {
  selectedCount: number;
  departments: DeptLoc[];
  locations: DeptLoc[];
  executing: boolean;
  bulkResult: { type: "ok" | "error"; msg: string } | null;
  onExecute: (action: string, value: string | null) => void;
  onDeselect: () => void;
};

export function HrEmployeesBulkActionsBadge({
  selectedCount,
  departments,
  locations,
  executing,
  bulkResult,
  onExecute,
  onDeselect,
}: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState("");
  const [actionValue, setActionValue] = useState("");

  const hasSelection = selectedCount > 0;
  const needsValue = action.startsWith("change_");
  const canExecute = hasSelection && Boolean(action) && (!needsValue || Boolean(actionValue));

  function handleExecute() {
    if (!canExecute) return;
    onExecute(action, actionValue || null);
  }

  function handleDeselect() {
    setAction("");
    setActionValue("");
    setOpen(false);
    onDeselect();
  }

  function handleOpenChange(next: boolean) {
    if (!hasSelection) return;
    setOpen(next);
  }

  const badgeLabel = hasSelection
    ? t("dashboard.personnel.hrCore.employees.list.selected", { count: String(selectedCount) })
    : t("common.actions");

  return (
    <Popover open={hasSelection ? open : false} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        nativeButton={false}
        disabled={!hasSelection}
        aria-expanded={hasSelection ? open : false}
        aria-label={badgeLabel}
        render={
          <button
            type="button"
            disabled={!hasSelection}
            className="inline-flex max-w-full rounded-4xl border-0 bg-transparent p-0 disabled:cursor-default"
          />
        }
      >
        <Badge
          variant={hasSelection ? "success" : "outline"}
          className={
            hasSelection
              ? "max-w-full cursor-pointer truncate text-[0.65rem] hover:bg-[var(--status-ok-bg)]"
              : "max-w-full truncate text-[0.65rem] text-muted-foreground"
          }
        >
          {badgeLabel}
          <ChevronDown
            data-icon="inline-end"
            className={
              hasSelection && open
                ? "rotate-180 transition-transform"
                : "transition-transform"
            }
          />
        </Badge>
      </PopoverTrigger>
      {hasSelection ? (
      <PopoverContent align="end" side="bottom" sideOffset={6} className="w-64 gap-3 p-3">
        <div className="space-y-2">
          <NativeSelect
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setActionValue("");
            }}
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs"
          >
            <option value="">{t("dashboard.personnel.hrCore.employees.list.actionSelect")}</option>
            <option value="activate">{t("dashboard.personnel.hrCore.employees.list.activate")}</option>
            <option value="deactivate">{t("dashboard.personnel.hrCore.employees.list.deactivate")}</option>
            <option value="change_department">
              {t("dashboard.personnel.hrCore.employees.list.changeDepartment")}
            </option>
            <option value="change_location">
              {t("dashboard.personnel.hrCore.employees.list.changeLocation")}
            </option>
          </NativeSelect>

          {action === "change_department" ? (
            <NativeSelect
              value={actionValue}
              onChange={(e) => setActionValue(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs"
            >
              <option value="">{t("dashboard.personnel.hrCore.employees.list.departmentSelect")}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
          ) : null}

          {action === "change_location" ? (
            <NativeSelect
              value={actionValue}
              onChange={(e) => setActionValue(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs"
            >
              <option value="">{t("dashboard.personnel.hrCore.employees.list.locationSelect")}</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </NativeSelect>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={handleExecute} disabled={!canExecute || executing}>
              {executing ? "…" : t("dashboard.personnel.hrCore.employees.list.execute")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleDeselect}>
              {t("dashboard.personnel.hrCore.employees.list.deselect")}
            </Button>
          </div>

          {bulkResult ? (
            <p
              className={`text-xs ${bulkResult.type === "ok" ? "text-[var(--status-ok-fg)]" : "text-destructive"}`}
            >
              {bulkResult.msg}
            </p>
          ) : null}
        </div>
      </PopoverContent>
      ) : null}
    </Popover>
  );
}
