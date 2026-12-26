"use client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { updateProject } from "@/app/(main)/dashboard/projects/actions";
import { validatePlanDateRange } from "@/lib/projects/plan-date-range";
import { LegalEntitySelector } from "@/components/company/LegalEntitySelector";
import type {
  ProjectCustomerOption,
  ProjectFinanceLinkOption,
} from "@/components/projects/ProjectCreateDialog";
import {
  filterFinanceLinkOptions,
  formatFinanceDocumentLinkLabel,
  nextFinanceLinkIdAfterCustomerChange,
} from "@/lib/finance/finance-document-subject";
import {
  formDialogBodyClass,
  formDialogContentClass,
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogGridClass,
  formDialogFullscreenFieldGridClass,
  formDialogSectionClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { ProjectPhotoField } from "@/components/projects/ProjectPhotoField";

export type ProjectFormInitial = {
  id: string;
  code: string | null;
  name: string;
  photo_url?: string | null;
  description: string | null;
  status: string;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  budget_hours: number | null;
  booked_hours?: number | null;
  is_billable: boolean;
  customer_name: string | null;
  legal_entity_id: string | null;
  legal_entity_name?: string | null;
  finance_customer_id?: string | null;
  linked_offer_id?: string | null;
  linked_offer_label?: string | null;
  linked_order_id?: string | null;
  linked_order_label?: string | null;
  updated_at?: string;
};

type Props = {
  open: boolean;
  /** Required for dialog layout; omit for page embed (Server Components cannot pass functions). */
  onOpenChange?: (open: boolean) => void;
  project: ProjectFormInitial | null;
  tenantId: string;
  customers?: ProjectCustomerOption[];
  offers?: ProjectFinanceLinkOption[];
  orders?: ProjectFinanceLinkOption[];
  canLinkFinance?: boolean;
  layout?: "dialog" | "page";
  readOnly?: boolean;
  /** Photo upload/remove; defaults to !readOnly. Overview uses projects.write OR projects.manage. */
  canEditPhoto?: boolean;
};

type FormState = {
  code: string;
  name: string;
  description: string;
  status: string;
  is_active: boolean;
  start_date: string;
  end_date: string;
  actual_start_date: string;
  actual_end_date: string;
  budget_hours: string;
  is_billable: boolean;
  customer_name: string;
  legal_entity_id: string | null;
  customerId: string;
  offerId: string;
  orderId: string;
};

function projectToForm(project: ProjectFormInitial): FormState {
  return {
    code: project.code ?? "",
    name: project.name,
    description: project.description ?? "",
    status: project.status ?? "ACTIVE",
    is_active: project.is_active,
    start_date: project.start_date ?? "",
    end_date: project.end_date ?? "",
    actual_start_date: project.actual_start_date ?? "",
    actual_end_date: project.actual_end_date ?? "",
    budget_hours: project.budget_hours != null ? String(project.budget_hours) : "",
    is_billable: project.is_billable,
    customer_name: project.customer_name ?? "",
    customerId: project.finance_customer_id ?? "",
    legal_entity_id: project.legal_entity_id,
    offerId: project.linked_offer_id ?? "",
    orderId: project.linked_order_id ?? "",
  };
}

const HR_FORM = "dashboard.personnel.hrCore.projects.form";

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  tenantId,
  customers = [],
  offers = [],
  orders = [],
  canLinkFinance = false,
  layout = "dialog",
  readOnly = false,
  canEditPhoto,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const visibleOffers = useMemo(
    () => filterFinanceLinkOptions(offers, form?.customerId ?? "", form?.offerId ?? ""),
    [offers, form?.customerId, form?.offerId],
  );
  const visibleOrders = useMemo(
    () => filterFinanceLinkOptions(orders, form?.customerId ?? "", form?.orderId ?? ""),
    [orders, form?.customerId, form?.orderId],
  );
  const financeLinksDisabled = !form?.customerId;

  useEffect(() => {
    if (open && project) {
      setForm(projectToForm(project));
      setError(null);
    }
  }, [open, project]);

  function resetAndClose() {
    setForm(null);
    setError(null);
    onOpenChange?.(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || !project || !form) return;
    const name = form.name.trim();
    if (!name) {
      setError(t("projects.create.nameRequiredError"));
      return;
    }
    const budgetParsed = form.budget_hours.trim()
      ? parseFloat(form.budget_hours)
      : null;
    if (form.budget_hours.trim() && Number.isNaN(budgetParsed)) {
      setError(t("projects.form.updateError"));
      return;
    }
    // Vorprüfung vor dem Speichern: Die Datenbank kennt seit
    // 20260727120000_projects_plan_dates_order_check.sql die Check-Constraint
    // `projects_plan_dates_order_chk`. Ohne diese Prüfung landet deren rohe,
    // unübersetzte Postgres-Meldung über `updateProject` in `err.message`
    // direkt vor den Augen des Nutzers (Abschluss-Review I2).
    if (
      form.start_date &&
      form.end_date &&
      validatePlanDateRange(form.start_date, form.end_date) === "END_BEFORE_START"
    ) {
      setError(t("projects.form.planDateOrderError"));
      return;
    }
    startTransition(async () => {
      try {
        await updateProject({
          id: project.id,
          name,
          code: form.code.trim() || null,
          description: form.description.trim() || null,
          status: form.status,
          is_active: form.is_active,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          actual_start_date: form.actual_start_date || null,
          actual_end_date: form.actual_end_date || null,
          budget_hours: budgetParsed,
          is_billable: form.is_billable,
          customer_name: (customers.find((c) => c.id === form.customerId)?.name
            ?? form.customer_name.trim()) || null,
          finance_customer_id: form.customerId || null,
          legal_entity_id: form.legal_entity_id,
          link_offer_id: canLinkFinance ? form.offerId || null : undefined,
          link_order_id: canLinkFinance ? form.orderId || null : undefined,
        });
        router.refresh();
        if (layout === "page") return;
        resetAndClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t("projects.form.updateError"));
      }
    });
  }

  if (!project || !form) return null;

  const idField = (
    <label className={formDialogFieldClass}>
      <span className={formDialogFieldLabelClass}>{t("common.id")}</span>
      <Input
        value={form.code}
        onChange={(e) => setForm((prev) => prev && { ...prev, code: e.target.value })}
        placeholder={t("projects.create.codePlaceholder")}
      />
    </label>
  );

  const fields = (
    <fieldset disabled={readOnly} className="min-w-0 space-y-4 border-0 p-0">
            <div className={cn(formDialogGridClass, formDialogFullscreenFieldGridClass)}>
              {layout === "page" ? (
                <div className="flex items-start gap-6">
                  <div className="w-10 shrink-0">
                    <ProjectPhotoField
                      projectId={project.id}
                      photoUrl={project.photo_url ?? null}
                      name={project.name}
                      canWrite={canEditPhoto ?? !readOnly}
                    />
                  </div>
                  <div className="min-w-0 flex-1">{idField}</div>
                </div>
              ) : (
                idField
              )}
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("projects.create.nameLabel")}</span>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((prev) => prev && { ...prev, name: e.target.value })}
                  required
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.customerLabel`)}</span>
                <NativeSelect
                  value={form.customerId}
                  onChange={(e) => {
                    const customerId = e.target.value;
                    const selected = customers.find((c) => c.id === customerId);
                    setForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            customerId,
                            customer_name: selected?.name ?? "",
                            offerId: nextFinanceLinkIdAfterCustomerChange(
                              offers,
                              customerId,
                              prev.offerId,
                            ),
                            orderId: nextFinanceLinkIdAfterCustomerChange(
                              orders,
                              customerId,
                              prev.orderId,
                            ),
                          }
                        : prev,
                    );
                  }}
                  className={formDialogControlClass}
                >
                  <option value="">{t("projects.form.customerOptional")}</option>
                  {customers.map((c) => {
                    const number = c.customer_number?.trim();
                    const label = number ? `${number} · ${c.name}` : c.name;
                    return (
                      <option key={c.id} value={c.id}>
                        {label}
                      </option>
                    );
                  })}
                </NativeSelect>
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.budgetHoursLabel`)}</span>
                <Input
                  type="number"
                  step="0.5"
                  value={form.budget_hours}
                  onChange={(e) =>
                    setForm((prev) => prev && { ...prev, budget_hours: e.target.value })
                  }
                />
              </label>
              <div className={formDialogDatePairClass}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.startDateLabel`)}</span>
                  <DatePicker
                    value={form.start_date}
                    onChange={(v) => setForm((prev) => prev && { ...prev, start_date: v })}
                    aria-label={t(`${HR_FORM}.startDateLabel`)}
                    className="w-full"
                  />
                </label>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.endDateLabel`)}</span>
                  <DatePicker
                    value={form.end_date}
                    onChange={(v) => setForm((prev) => prev && { ...prev, end_date: v })}
                    aria-label={t(`${HR_FORM}.endDateLabel`)}
                    className="w-full"
                  />
                </label>
              </div>
              <div className={formDialogDatePairClass}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.actualStartDateLabel`)}</span>
                  <DatePicker
                    value={form.actual_start_date}
                    onChange={(v) => setForm((prev) => prev && { ...prev, actual_start_date: v })}
                    aria-label={t(`${HR_FORM}.actualStartDateLabel`)}
                    className="w-full"
                  />
                </label>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.actualEndDateLabel`)}</span>
                  <DatePicker
                    value={form.actual_end_date}
                    onChange={(v) => setForm((prev) => prev && { ...prev, actual_end_date: v })}
                    aria-label={t(`${HR_FORM}.actualEndDateLabel`)}
                    className="w-full"
                  />
                </label>
              </div>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("common.status")}</span>
                <NativeSelect
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => prev && { ...prev, status: e.target.value })
                  }
                  className={formDialogControlClass}
                >
                  <option value="ACTIVE">{t("dashboard.overview.projectStatus.active")}</option>
                  <option value="COMPLETED">{t("dashboard.overview.projectStatus.completed")}</option>
                  <option value="ON_HOLD">{t("dashboard.overview.projectStatus.onHold")}</option>
                  <option value="CANCELLED">{t("dashboard.overview.projectStatus.cancelled")}</option>
                </NativeSelect>
              </label>
              <div className="flex flex-col justify-end gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={form.is_active}
                    onCheckedChange={(checked) =>
                      setForm((prev) => prev && { ...prev, is_active: Boolean(checked) })
                    }
                  />
                  <span>{t("projects.form.activeLabel")}</span>
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={form.is_billable}
                    onCheckedChange={(checked) =>
                      setForm((prev) => prev && { ...prev, is_billable: Boolean(checked) })
                    }
                  />
                  <span>{t(`${HR_FORM}.billableLabel`)}</span>
                </label>
              </div>
            </div>
            <label className={cn(formDialogFieldClass, formDialogSectionClass)}>
              <span className={formDialogFieldLabelClass}>{t("projects.form.descriptionLabel")}</span>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => prev && { ...prev, description: e.target.value })
                }
                rows={3}
              />
            </label>
            <div className={formDialogSectionClass}>
              <LegalEntitySelector
                id="project-edit-legal-entity"
                tenantId={tenantId}
                value={form.legal_entity_id}
                onChange={(id) =>
                  setForm((prev) => prev && { ...prev, legal_entity_id: id })
                }
              />
            </div>
            {canLinkFinance ? (
              <div className={cn(formDialogGridClass, formDialogSectionClass)}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("projects.form.linkOffer")}</span>
                  <NativeSelect
                    value={form.offerId}
                    onChange={(e) =>
                      setForm((prev) => prev && { ...prev, offerId: e.target.value })
                    }
                    className={formDialogControlClass}
                    disabled={financeLinksDisabled}
                  >
                    <option value="">
                      {financeLinksDisabled
                        ? t("projects.form.linkChooseCustomerFirst")
                        : t("projects.form.linkOptional")}
                    </option>
                    {visibleOffers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {formatFinanceDocumentLinkLabel(o.label, o.subject)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("projects.form.linkOrder")}</span>
                  <NativeSelect
                    value={form.orderId}
                    onChange={(e) =>
                      setForm((prev) => prev && { ...prev, orderId: e.target.value })
                    }
                    className={formDialogControlClass}
                    disabled={financeLinksDisabled}
                  >
                    <option value="">
                      {financeLinksDisabled
                        ? t("projects.form.linkChooseCustomerFirst")
                        : t("projects.form.linkOptional")}
                    </option>
                    {visibleOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {formatFinanceDocumentLinkLabel(o.label, o.subject)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              </div>
            ) : null}
            {error ? (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
    </fieldset>
  );

  const formEl = (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      {layout === "page" ? (
        fields
      ) : (
        <ModalDialogBody variant="form">{fields}</ModalDialogBody>
      )}
      {layout === "page" ? (
        readOnly ? null : (
          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={isPending}>
              {t("common.save")}
            </Button>
          </div>
        )
      ) : (
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending || readOnly}>
              {t("common.save")}
            </Button>
          </DialogFooter>
      )}
    </form>
  );

  if (layout === "page") {
    return (
      <section className="space-y-4">
        <h2 className="text-sm font-medium">{t("projects.form.editTitle")}</h2>
        {formEl}
      </section>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange?.(next);
      }}
    >
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("projects.form.editTitle")}</DialogTitle>
          <DialogDescription>{project.name}</DialogDescription>
        </DialogHeader>
        {formEl}
      </DialogContent>
    </Dialog>
  );
}
