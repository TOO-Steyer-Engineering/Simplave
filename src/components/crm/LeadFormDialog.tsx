"use client";

import { updateLead } from "@/app/(main)/dashboard/crm/actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import { useT } from "@/i18n/useT";
import type { CrmLeadFormInitial, CrmLeadSource, CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";

type Props = {
  open: boolean;
  initial: CrmLeadFormInitial | null;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  onClose: () => void;
};

const SOURCES: CrmLeadSource[] = [
  "phone",
  "email",
  "website",
  "fair",
  "referral",
  "linkedin",
  "existing_customer",
];

export function LeadFormDialog({ open, initial, stages, ownerOptions, onClose }: Props) {
  const t = useT();
  if (!initial?.id) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className={formDialogContentClass} open={open}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("crm.leads.editLead")}</DialogTitle>
          <DialogDescription>{initial.company}</DialogDescription>
        </DialogHeader>
        <form action={updateLead} className={formDialogFormClass}>
          <input type="hidden" name="id" value={initial.id} />
          <ModalDialogBody variant="form">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label={t("crm.leads.company")} name="company" defaultValue={initial.company} required />
            <Field label={t("crm.leads.contact")} name="contact_name" defaultValue={initial.contact_name} />
            <Field label={t("crm.leads.email")} name="email" type="email" defaultValue={initial.email} />
            <Field label={t("crm.leads.phone")} name="phone" defaultValue={initial.phone} />
            <Field label={t("crm.leads.industry")} name="industry" defaultValue={initial.industry} />
            <Field label={t("crm.leads.location")} name="location" defaultValue={initial.location} />
            <div className="space-y-2">
              <Label htmlFor="inquiry_date">{t("crm.leads.inquiryDate")}</Label>
              <DatePicker
                id="inquiry_date"
                name="inquiry_date"
                defaultValue={initial.inquiry_date}
                aria-label={t("crm.leads.inquiryDate")}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="source">{t("crm.leads.source")}</Label>
              <select id="source" name="source" className="ui-input w-full" defaultValue={initial.source}>
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {t(`crm.source.${s}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="priority">{t("crm.leads.priority")}</Label>
              <select id="priority" name="priority" className="ui-input w-full" defaultValue={initial.priority}>
                <option value="low">{t("crm.priority.low")}</option>
                <option value="normal">{t("crm.priority.normal")}</option>
                <option value="high">{t("crm.priority.high")}</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="stage_id">{t("crm.leads.stage")}</Label>
              <select id="stage_id" name="stage_id" className="ui-input w-full" defaultValue={initial.stage_id}>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner_user_id">{t("crm.leads.owner")}</Label>
              <select
                id="owner_user_id"
                name="owner_user_id"
                className="ui-input w-full"
                defaultValue={initial.owner_user_id || ""}
              >
                <option value="">—</option>
                {ownerOptions.map((o) => (
                  <option key={o.user_id} value={o.user_id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">{t("crm.leads.notes")}</Label>
            <Textarea id="notes" name="notes" defaultValue={initial.notes} rows={3} />
          </div>
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <button type="submit" className={buttonClasses({ variant: "default", size: "sm" })}>
              {t("common.save")}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  name,
  defaultValue,
  required,
  type = "text",
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} defaultValue={defaultValue} required={required} />
    </div>
  );
}
