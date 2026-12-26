"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formDialogControlClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import type { TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";

const UNASSIGNED = "__unassigned__";

type Props = {
  value: string;
  onChange: (userId: string) => void;
  options: TenantTaskAssigneeOption[];
  className?: string;
  id?: string;
  disabled?: boolean;
};

function optionLabel(option: TenantTaskAssigneeOption, unnamed: string): string {
  const name = option.displayName.trim();
  if (!name || isOpaqueUserIdLabel(name, option.userId)) return unnamed;
  return name;
}

export function TaskAssigneeSelect({
  value,
  onChange,
  options,
  className,
  id,
  disabled,
}: Props) {
  const t = useT();
  const unassigned = t("dashboard.tasks.unassigned");
  const unnamed = t("dashboard.tasks.unnamedUser");

  const managers = options.filter((o) => o.tier === "manager");
  const members = options.filter((o) => o.tier !== "manager");
  const selected = options.find((o) => o.userId === value);
  const triggerLabel = selected ? optionLabel(selected, unnamed) : unassigned;

  return (
    <Select
      value={value || UNASSIGNED}
      disabled={disabled}
      onValueChange={(next) => onChange(next === UNASSIGNED || next == null ? "" : next)}
    >
      <SelectTrigger id={id} className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium", className)}>
        <SelectValue placeholder={unassigned}>{triggerLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger>
        <SelectItem value={UNASSIGNED}>{unassigned}</SelectItem>
        {managers.length > 0 ? (
          <SelectGroup>
            <SelectLabel>{t("dashboard.tasks.assigneeGroupManagers")}</SelectLabel>
            {managers.map((o) => (
              <SelectItem key={o.userId} value={o.userId}>
                {optionLabel(o, unnamed)}
              </SelectItem>
            ))}
          </SelectGroup>
        ) : null}
        {members.length > 0 ? (
          <SelectGroup>
            <SelectLabel>
              {managers.length > 0
                ? t("dashboard.tasks.assigneeGroupMembers")
                : t("dashboard.tasks.assigneeGroupAll")}
            </SelectLabel>
            {members.map((o) => (
              <SelectItem key={o.userId} value={o.userId}>
                {optionLabel(o, unnamed)}
              </SelectItem>
            ))}
          </SelectGroup>
        ) : null}
      </SelectContent>
    </Select>
  );
}
