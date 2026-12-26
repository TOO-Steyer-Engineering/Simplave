"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import { EASY_WORKFLOW_TRIGGER_EVENTS } from "@/lib/settings/use-automations-browse-filters";
import type {
  EasyAction,
  EasyCondition,
  EasyTriggerEvent,
} from "@/lib/automations/easy-flow-compiler";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldFullClass,
  formDialogFieldLabelClass,
  formDialogFillFieldClass,
  formDialogFillTextareaClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";

const AT = "automations.easy";

export type EasyWorkflowEditorState = {
  id: string | null;
  name: string;
  description: string;
  event: EasyTriggerEvent;
  tenantId: string;
  conditionEnabled: boolean;
  condition: EasyCondition;
  actions: EasyAction[];
  enabled: boolean;
};

export function emptyEasyWorkflowEditor(): EasyWorkflowEditorState {
  return {
    id: null,
    name: "",
    description: "",
    event: "orderCreated",
    tenantId: "",
    conditionEnabled: false,
    condition: { field: "", op: "eq", value: "" },
    actions: [{ type: "notify", title: "" }],
    enabled: true,
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editor: EasyWorkflowEditorState;
  onEditorChange: (next: EasyWorkflowEditorState) => void;
  tenants: { id: string; name: string }[];
  busy: boolean;
  onSave: () => void;
};

export function EasyWorkflowEditorDialog({
  open,
  onOpenChange,
  editor,
  onEditorChange,
  tenants,
  busy,
  onSave,
}: Props) {
  const t = useT();
  const controlClass = cn(formDialogControlClass, formSheetControlClass);

  function updateAction(index: number, next: EasyAction) {
    const actions = [...editor.actions];
    actions[index] = next;
    onEditorChange({ ...editor, actions });
  }

  function actionTypeChanged(index: number, type: string) {
    const next: EasyAction =
      type === "webhook"
        ? { type: "webhook", url: "" }
        : type === "erpDunningRun"
          ? { type: "erpDunningRun" }
          : type === "erpProjectStatus"
            ? { type: "erpProjectStatus", projectId: "", status: "ACTIVE" }
            : { type: "notify", title: "" };
    updateAction(index, next);
  }

  return (
    <InventoryFormDialogShell
      open={open}
      onOpenChange={onOpenChange}
      title={editor.id ? t(`${AT}.editTitle`) : t(`${AT}.createTitle`)}
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      footer={
        <div className="flex w-full flex-wrap items-center gap-2">
          <label className="mr-auto flex items-center gap-2 text-sm">
            <Checkbox
              checked={editor.enabled}
              onCheckedChange={(checked) =>
                onEditorChange({ ...editor, enabled: checked === true })
              }
            />
            {t(`${AT}.fields.enabled`)}
          </label>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={busy || !editor.name.trim()}>
            {busy ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      }
      fillAfter={
        <label className={formDialogFillFieldClass}>
          <span className={formDialogFieldLabelClass}>{t(`${AT}.fields.description`)}</span>
          <Textarea
            id="easy-workflow-description"
            name="description"
            value={editor.description}
            onChange={(e) => onEditorChange({ ...editor, description: e.target.value })}
            className={formDialogFillTextareaClass}
          />
        </label>
      }
    >
      <label className={formDialogFieldFullClass}>
        <span className={formDialogFieldLabelClass}>{t(`${AT}.fields.name`)} *</span>
        <Input
          id="easy-workflow-name"
          value={editor.name}
          onChange={(e) => onEditorChange({ ...editor, name: e.target.value })}
          required
          className={controlClass}
        />
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t(`${AT}.fields.trigger`)} *</span>
        <NativeSelect
          id="easy-workflow-trigger"
          className={formDialogControlClass}
          value={editor.event}
          onChange={(e) =>
            onEditorChange({ ...editor, event: e.target.value as EasyTriggerEvent })
          }
        >
          {EASY_WORKFLOW_TRIGGER_EVENTS.map((ev) => (
            <option key={ev} value={ev}>
              {t(`${AT}.events.${ev}`)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className={formDialogFieldClass}>
        <span className={formDialogFieldLabelClass}>{t(`${AT}.fields.tenant`)}</span>
        <NativeSelect
          id="easy-workflow-tenant"
          className={formDialogControlClass}
          value={editor.tenantId}
          onChange={(e) => onEditorChange({ ...editor, tenantId: e.target.value })}
        >
          <option value="">{t(`${AT}.fields.allTenants`)}</option>
          {tenants.map((tenant) => (
            <option key={tenant.id} value={tenant.id}>
              {tenant.name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <div className={formDialogFieldFullClass}>
        <label className="flex items-center gap-2 text-sm font-medium">
          <Checkbox
            checked={editor.conditionEnabled}
            onCheckedChange={(checked) =>
              onEditorChange({ ...editor, conditionEnabled: checked === true })
            }
          />
          {t(`${AT}.fields.conditionToggle`)}
        </label>
        {editor.conditionEnabled ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              className={controlClass}
              placeholder={t(`${AT}.fields.conditionField`)}
              value={editor.condition.field}
              onChange={(e) =>
                onEditorChange({
                  ...editor,
                  condition: { ...editor.condition, field: e.target.value },
                })
              }
            />
            <NativeSelect
              className={formDialogControlClass}
              value={editor.condition.op}
              onChange={(e) =>
                onEditorChange({
                  ...editor,
                  condition: {
                    ...editor.condition,
                    op: e.target.value as EasyCondition["op"],
                  },
                })
              }
            >
              <option value="eq">{t(`${AT}.ops.eq`)}</option>
              <option value="neq">{t(`${AT}.ops.neq`)}</option>
              <option value="gt">{t(`${AT}.ops.gt`)}</option>
              <option value="lt">{t(`${AT}.ops.lt`)}</option>
              <option value="contains">{t(`${AT}.ops.contains`)}</option>
            </NativeSelect>
            <Input
              className={controlClass}
              placeholder={t(`${AT}.fields.conditionValue`)}
              value={editor.condition.value}
              onChange={(e) =>
                onEditorChange({
                  ...editor,
                  condition: { ...editor.condition, value: e.target.value },
                })
              }
            />
          </div>
        ) : null}
      </div>
      <div className={`${formDialogFieldFullClass} gap-3`}>
        <span className={formDialogFieldLabelClass}>{t(`${AT}.fields.actions`)} *</span>
        {editor.actions.map((action, index) => (
          <div
            key={index}
            className="space-y-3 rounded-[5px] border border-[color:var(--shell-border-strong)] p-3"
          >
            <div className="flex items-center gap-2">
              <NativeSelect
                className={formDialogControlClass}
                value={action.type}
                onChange={(e) => actionTypeChanged(index, e.target.value)}
              >
                <option value="notify">{t(`${AT}.actions.notify`)}</option>
                <option value="webhook">{t(`${AT}.actions.webhook`)}</option>
                <option value="erpDunningRun">{t(`${AT}.actions.erpDunningRun`)}</option>
                <option value="erpProjectStatus">{t(`${AT}.actions.erpProjectStatus`)}</option>
              </NativeSelect>
              {editor.actions.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onEditorChange({
                      ...editor,
                      actions: editor.actions.filter((_, i) => i !== index),
                    })
                  }
                >
                  {t("common.remove")}
                </Button>
              ) : null}
            </div>
            {action.type === "notify" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  className={controlClass}
                  placeholder={`${t(`${AT}.fields.notifyTitle`)} *`}
                  value={action.title}
                  onChange={(e) => updateAction(index, { ...action, title: e.target.value })}
                />
                <Input
                  className={controlClass}
                  placeholder={t(`${AT}.fields.notifyBody`)}
                  value={action.body ?? ""}
                  onChange={(e) => updateAction(index, { ...action, body: e.target.value })}
                />
              </div>
            ) : null}
            {action.type === "webhook" ? (
              <Input
                className={controlClass}
                placeholder="https://…"
                value={action.url}
                onChange={(e) => updateAction(index, { ...action, url: e.target.value })}
              />
            ) : null}
            {action.type === "erpProjectStatus" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  className={controlClass}
                  placeholder={`${t(`${AT}.fields.projectId`)} *`}
                  value={action.projectId}
                  onChange={(e) =>
                    updateAction(index, { ...action, projectId: e.target.value })
                  }
                />
                <NativeSelect
                  className={formDialogControlClass}
                  value={action.status}
                  onChange={(e) => updateAction(index, { ...action, status: e.target.value })}
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ON_HOLD">ON_HOLD</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </NativeSelect>
                <Input
                  className={controlClass}
                  placeholder={t(`${AT}.fields.note`)}
                  value={action.note ?? ""}
                  onChange={(e) => updateAction(index, { ...action, note: e.target.value })}
                />
              </div>
            ) : null}
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() =>
            onEditorChange({
              ...editor,
              actions: [...editor.actions, { type: "notify", title: "" }],
            })
          }
        >
          {t(`${AT}.addAction`)}
        </Button>
      </div>
    </InventoryFormDialogShell>
  );
}
