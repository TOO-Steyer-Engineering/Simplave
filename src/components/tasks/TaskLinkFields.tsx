"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
} from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";
import {
  isExternalTaskLinkType,
  isTextOnlyTaskLinkType,
  TASK_LINK_TYPE_SELECT_ORDER,
  tenantTaskLinkTypeLabelKey,
} from "@/lib/tasks/tenant-task-links";
import type { TenantTaskLinkOption } from "@/lib/tasks/tenant-tasks-types";

const NONE = "__none__";

type Props = {
  linkedEntityType: string;
  linkedEntityId: string;
  linkedEntityLabel: string;
  onLinkedEntityTypeChange: (value: string) => void;
  onLinkedEntityIdChange: (value: string) => void;
  onLinkedEntityLabelChange: (value: string) => void;
  linkOptions: TenantTaskLinkOption[];
  disabled?: boolean;
};

export function TaskLinkFields({
  linkedEntityType,
  linkedEntityId,
  linkedEntityLabel,
  onLinkedEntityTypeChange,
  onLinkedEntityIdChange,
  onLinkedEntityLabelChange,
  linkOptions,
  disabled,
}: Props) {
  const t = useT();

  const filteredLinks = linkOptions.filter((o) => o.type === linkedEntityType);
  const isTextOnly = isTextOnlyTaskLinkType(linkedEntityType);
  /**
   * Bezuege, die nicht im Dropdown angelegt werden (z. B. E-Mail): Typ als
   * Option ergaenzen und das Ziel nur anzeigen, damit die Verknuepfung beim
   * Bearbeiten erhalten bleibt.
   */
  const isExternalType = isExternalTaskLinkType(linkedEntityType);

  return (
    <>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.linkType")}</span>
        <Select
          value={linkedEntityType || NONE}
          disabled={disabled}
          onValueChange={(next) => {
            const value = next === NONE || next == null ? "" : next;
            onLinkedEntityTypeChange(value);
            onLinkedEntityIdChange("");
            onLinkedEntityLabelChange("");
          }}
        >
          <SelectTrigger className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}>
            <SelectValue placeholder={t("dashboard.tasks.form.noLink")}>
              {linkedEntityType
                ? t(tenantTaskLinkTypeLabelKey(linkedEntityType))
                : t("dashboard.tasks.form.noLink")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger>
            <SelectItem value={NONE}>{t("dashboard.tasks.form.noLink")}</SelectItem>
            {isExternalType ? (
              <SelectItem value={linkedEntityType}>
                {t(tenantTaskLinkTypeLabelKey(linkedEntityType))}
              </SelectItem>
            ) : null}
            {TASK_LINK_TYPE_SELECT_ORDER.map((type) => (
              <SelectItem key={type} value={type}>
                {t(tenantTaskLinkTypeLabelKey(type))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      {isExternalType ? (
        <label className={cn(formDialogFieldClass, "col-span-full")}>
          <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.linkTarget")}</span>
          <Input value={linkedEntityLabel} readOnly disabled />
        </label>
      ) : null}
      {linkedEntityType && !isExternalType && isTextOnly ? (
        <label className={cn(formDialogFieldClass, "col-span-full")}>
          <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.linkTopic")}</span>
          <Input
            value={linkedEntityLabel}
            disabled={disabled}
            onChange={(e) => onLinkedEntityLabelChange(e.target.value)}
            required
            maxLength={200}
            placeholder={t("dashboard.tasks.form.linkTopicPlaceholder")}
          />
        </label>
      ) : null}
      {linkedEntityType && !isExternalType && !isTextOnly ? (
        <label className={cn(formDialogFieldClass, "col-span-full")}>
          <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.linkTarget")}</span>
          <Select
            value={linkedEntityId || NONE}
            disabled={disabled}
            onValueChange={(next) => onLinkedEntityIdChange(next === NONE || next == null ? "" : next)}
          >
            <SelectTrigger className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}>
              <SelectValue placeholder="—">
                {filteredLinks.find((o) => o.id === linkedEntityId)?.label ?? "—"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger>
              <SelectItem value={NONE}>—</SelectItem>
              {filteredLinks.map((o) => (
                <SelectItem key={`${o.type}-${o.id}`} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      ) : null}
    </>
  );
}
