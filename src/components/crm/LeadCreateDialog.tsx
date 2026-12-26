"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createLeadFromDialog } from "@/app/(main)/dashboard/crm/actions";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  financePartyDialogFooterClass,
  financePartyDialogGridClass,
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/components/finance/FinancePartyFormSections";
import { formDialogFormClass, formSheetControlClass } from "@/lib/ui/dialog-form-patterns";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import type {
  CrmLeadPriority,
  CrmLeadSource,
  CrmOwnerOption,
  CrmPipelineStage,
} from "@/lib/crm/types";

const SOURCES: CrmLeadSource[] = [
  "phone",
  "email",
  "website",
  "fair",
  "referral",
  "linkedin",
  "existing_customer",
];

const PRIORITIES: CrmLeadPriority[] = ["low", "normal", "high"];

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

type FormState = {
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  industry: string;
  location: string;
  inquiry_date: string;
  source: CrmLeadSource;
  priority: CrmLeadPriority;
  stage_id: string;
  owner_user_id: string;
  notes: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  defaultStageId: string;
  defaultOwnerUserId: string;
  defaults?: { company?: string; contact_name?: string; email?: string };
};

function emptyForm(
  defaultStageId: string,
  defaultOwnerUserId: string,
  stages: CrmPipelineStage[],
  defaults?: { company?: string; contact_name?: string; email?: string },
): FormState {
  return {
    company: defaults?.company?.trim() ?? "",
    contact_name: defaults?.contact_name?.trim() ?? "",
    email: defaults?.email?.trim() ?? "",
    phone: "",
    industry: "",
    location: "",
    inquiry_date: todayIsoDate(),
    source: "website",
    priority: "normal",
    stage_id: defaultStageId || stages[0]?.id || "",
    owner_user_id: defaultOwnerUserId,
    notes: "",
  };
}

function formatLeadCreateError(message: string, t: (key: string) => string): string {
  if (message === "COMPANY_REQUIRED") return t("crm.leads.errors.companyRequired");
  if (message === "NO_STAGE") return t("crm.leads.errors.noStage");
  if (message.startsWith("CREATE_FAILED:")) {
    const detail = message.slice("CREATE_FAILED:".length).trim();
    return detail || t("crm.leads.errors.createFailed");
  }
  if (message === "CREATE_FAILED") return t("crm.leads.errors.createFailed");
  return message;
}

export function LeadCreateDialog({
  open,
  onOpenChange,
  stages,
  ownerOptions,
  defaultStageId,
  defaultOwnerUserId,
  defaults,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() =>
    emptyForm(defaultStageId, defaultOwnerUserId, stages, defaults)
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setForm(emptyForm(defaultStageId, defaultOwnerUserId, stages, defaults));
      setError(null);
    }
  }, [open, defaultStageId, defaultOwnerUserId, stages, defaults]);

  function resetAndClose() {
    setForm(emptyForm(defaultStageId, defaultOwnerUserId, stages));
    setError(null);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const company = form.company.trim();
    if (!company) {
      setError(t("crm.leads.errors.companyRequired"));
      return;
    }
    if (!form.stage_id) {
      setError(t("crm.leads.errors.noStage"));
      return;
    }

    startTransition(async () => {
      try {
        await createLeadFromDialog({
          company,
          contact_name: form.contact_name,
          email: form.email,
          phone: form.phone,
          industry: form.industry,
          location: form.location,
          inquiry_date: form.inquiry_date,
          owner_user_id: form.owner_user_id,
          source: form.source,
          priority: form.priority,
          stage_id: form.stage_id,
          notes: form.notes,
        });
        router.refresh();
        resetAndClose();
      } catch (err) {
        const message = err instanceof Error ? err.message : t("crm.leads.errors.createFailed");
        setError(formatLeadCreateError(message, t));
      }
    });
  }

  return (
    <CreateSideSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("crm.leads.newLead")}</SheetTitle>
        <SheetDescription>{t("crm.leads.newDescription")}</SheetDescription>
      </SheetHeader>
        <form onSubmit={onSubmit} className={formDialogFormClass}>
          <ModalDialogBody variant="form" inset="sheet">
            <div className={financePartyDialogGridClass}>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-company">{t("crm.leads.company")}</Label>
                <Input
                  id="lead-create-company"
                  value={form.company}
                  onChange={(e) => setForm((prev) => ({ ...prev, company: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                  required
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-contact">{t("crm.leads.contact")}</Label>
                <Input
                  id="lead-create-contact"
                  value={form.contact_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, contact_name: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-email">{t("crm.leads.email")}</Label>
                <Input
                  id="lead-create-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-phone">{t("crm.leads.phone")}</Label>
                <Input
                  id="lead-create-phone"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-industry">{t("crm.leads.industry")}</Label>
                <Input
                  id="lead-create-industry"
                  value={form.industry}
                  onChange={(e) => setForm((prev) => ({ ...prev, industry: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-location">{t("crm.leads.location")}</Label>
                <Input
                  id="lead-create-location"
                  value={form.location}
                  onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-inquiry-date">{t("crm.leads.inquiryDate")}</Label>
                <DatePicker
                  id="lead-create-inquiry-date"
                  value={form.inquiry_date}
                  onChange={(v) => setForm((prev) => ({ ...prev, inquiry_date: v }))}
                  aria-label={t("crm.leads.inquiryDate")}
                  className={cn("w-full", formSheetControlClass)}
                  required
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-source">{t("crm.leads.source")}</Label>
                <NativeSelect
                  id="lead-create-source"
                  value={form.source}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, source: e.target.value as CrmLeadSource }))
                  }
                  className={formDialogControlClass}
                >
                  {SOURCES.map((source) => (
                    <option key={source} value={source}>
                      {t(`crm.source.${source}`)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-priority">{t("crm.leads.priority")}</Label>
                <NativeSelect
                  id="lead-create-priority"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, priority: e.target.value as CrmLeadPriority }))
                  }
                  className={formDialogControlClass}
                >
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {t(`crm.priority.${priority}`)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-stage">{t("crm.leads.stage")}</Label>
                <NativeSelect
                  id="lead-create-stage"
                  value={form.stage_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, stage_id: e.target.value }))}
                  className={formDialogControlClass}
                >
                  {stages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="lead-create-owner">{t("crm.leads.owner")}</Label>
                <NativeSelect
                  id="lead-create-owner"
                  value={form.owner_user_id}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, owner_user_id: e.target.value }))
                  }
                  className={formDialogControlClass}
                >
                  {ownerOptions.map((owner) => (
                    <option key={owner.user_id} value={owner.user_id}>
                      {owner.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className={cn(formDialogFieldStackClass, "mt-4")}>
              <Label htmlFor="lead-create-notes">{t("crm.leads.notes")}</Label>
              <Textarea
                id="lead-create-notes"
                value={form.notes}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                className={formSheetControlClass}
                rows={3}
              />
            </div>
            {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}
          </ModalDialogBody>
          <SheetFooter className={financePartyDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {t("common.create")}
            </Button>
          </SheetFooter>
        </form>
    </CreateSideSheet>
  );
}
