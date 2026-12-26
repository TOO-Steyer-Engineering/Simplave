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
import { createProject } from "@/app/(main)/dashboard/projects/actions";
import { validatePlanDateRange } from "@/lib/projects/plan-date-range";
import { LegalEntitySelector } from "@/components/company/LegalEntitySelector";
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
import {
  filterFinanceLinkOptions,
  formatFinanceDocumentLinkLabel,
  nextFinanceLinkIdAfterCustomerChange,
} from "@/lib/finance/finance-document-subject";

export type ProjectCustomerOption = {
  id: string;
  name: string;
  customer_number: string | null;
};

export type ProjectFinanceLinkOption = {
  id: string;
  label: string;
  customer_id: string | null;
  subject: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantId: string;
  customers: ProjectCustomerOption[];
  offers: ProjectFinanceLinkOption[];
  orders: ProjectFinanceLinkOption[];
  canLinkFinance: boolean;
};

type FormState = {
  code: string;
  name: string;
  customerId: string;
  status: string;
  description: string;
  start_date: string;
  end_date: string;
  actual_start_date: string;
  actual_end_date: string;
  budget_hours: string;
  is_billable: boolean;
  legal_entity_id: string | null;
  offerId: string;
  orderId: string;
};

const HR_FORM = "dashboard.personnel.hrCore.projects.form";

const emptyForm = (): FormState => ({
  code: "",
  name: "",
  customerId: "",
  status: "ACTIVE",
  description: "",
  start_date: "",
  end_date: "",
  actual_start_date: "",
  actual_end_date: "",
  budget_hours: "",
  is_billable: true,
  legal_entity_id: null,
  offerId: "",
  orderId: "",
});

export function ProjectCreateDialog({
  open,
  onOpenChange,
  tenantId,
  customers,
  offers,
  orders,
  canLinkFinance,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const visibleOffers = useMemo(
    () => filterFinanceLinkOptions(offers, form.customerId, form.offerId),
    [offers, form.customerId, form.offerId],
  );
  const visibleOrders = useMemo(
    () => filterFinanceLinkOptions(orders, form.customerId, form.orderId),
    [orders, form.customerId, form.orderId],
  );
  const financeLinksDisabled = !form.customerId;

  useEffect(() => {
    if (open) {
      setForm(emptyForm());
      setError(null);
    }
  }, [open]);

  function resetAndClose() {
    setForm(emptyForm());
    setError(null);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setError(t("projects.create.nameRequiredError"));
      return;
    }
    const selectedCustomer = customers.find((c) => c.id === form.customerId);
    const budgetParsed = form.budget_hours.trim() ? parseFloat(form.budget_hours) : null;
    if (form.budget_hours.trim() && Number.isNaN(budgetParsed)) {
      setError(t("projects.form.updateError"));
      return;
    }
    // Vorprüfung vor dem Speichern: Die Datenbank kennt seit
    // 20260727120000_projects_plan_dates_order_check.sql die Check-Constraint
    // `projects_plan_dates_order_chk`. Ohne diese Prüfung landet deren rohe,
    // unübersetzte Postgres-Meldung über `createProject` in `err.message`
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
        await createProject({
          name,
          code: form.code.trim() || null,
          legal_entity_id: form.legal_entity_id,
          customer_name: selectedCustomer?.name ?? null,
          finance_customer_id: selectedCustomer?.id ?? null,
          status: form.status,
          description: form.description.trim() || null,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          actual_start_date: form.actual_start_date || null,
          actual_end_date: form.actual_end_date || null,
          budget_hours: budgetParsed,
          is_billable: form.is_billable,
          link_offer_id: canLinkFinance && form.offerId ? form.offerId : null,
          link_order_id: canLinkFinance && form.orderId ? form.orderId : null,
        });
        router.refresh();
        resetAndClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t("projects.create.createError"));
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("projects.create.title")}</DialogTitle>
          <DialogDescription>{t("projects.list.subtitle")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <ModalDialogBody variant="form">
            <div className={cn(formDialogGridClass, formDialogFullscreenFieldGridClass)}>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("projects.create.nameLabel")}</span>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder={t("projects.create.namePlaceholder")}
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("common.id")}</span>
                <Input
                  value={form.code}
                  onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                  placeholder={t("projects.create.codePlaceholder")}
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("common.status")}</span>
                <NativeSelect
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                  className={formDialogControlClass}
                >
                  <option value="ACTIVE">{t("dashboard.overview.projectStatus.active")}</option>
                  <option value="COMPLETED">{t("dashboard.overview.projectStatus.completed")}</option>
                  <option value="ON_HOLD">{t("dashboard.overview.projectStatus.onHold")}</option>
                  <option value="CANCELLED">{t("dashboard.overview.projectStatus.cancelled")}</option>
                </NativeSelect>
              </label>
              {customers.length > 0 ? (
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.customerLabel`)}</span>
                  <NativeSelect
                    value={form.customerId}
                    onChange={(e) => {
                      const customerId = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        customerId,
                        offerId: nextFinanceLinkIdAfterCustomerChange(offers, customerId, prev.offerId),
                        orderId: nextFinanceLinkIdAfterCustomerChange(orders, customerId, prev.orderId),
                      }));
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
              ) : null}
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.budgetHoursLabel`)}</span>
                <Input
                  type="number"
                  step="0.5"
                  value={form.budget_hours}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, budget_hours: e.target.value }))
                  }
                />
              </label>
              <div className={formDialogDatePairClass}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.startDateLabel`)}</span>
                  <DatePicker
                    value={form.start_date}
                    onChange={(v) => setForm((prev) => ({ ...prev, start_date: v }))}
                    aria-label={t(`${HR_FORM}.startDateLabel`)}
                    className="w-full"
                  />
                </label>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t(`${HR_FORM}.endDateLabel`)}</span>
                  <DatePicker
                    value={form.end_date}
                    onChange={(v) => setForm((prev) => ({ ...prev, end_date: v }))}
                    aria-label={t(`${HR_FORM}.endDateLabel`)}
                    className="w-full"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm self-end">
                <Checkbox
                  checked={form.is_billable}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, is_billable: Boolean(checked) }))
                  }
                />
                <span>{t(`${HR_FORM}.billableLabel`)}</span>
              </label>
            </div>

            {canLinkFinance ? (
              <div className={cn(formDialogGridClass, formDialogSectionClass)}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("projects.form.linkOffer")}</span>
                  <NativeSelect
                    value={form.offerId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, offerId: e.target.value }))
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
                      setForm((prev) => ({ ...prev, orderId: e.target.value }))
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

            <label className={cn(formDialogFieldClass, formDialogSectionClass)}>
              <span className={formDialogFieldLabelClass}>{t("projects.form.descriptionLabel")}</span>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                rows={3}
              />
            </label>

            <div className={formDialogSectionClass}>
              <LegalEntitySelector
                id="project-create-legal-entity"
                tenantId={tenantId}
                value={form.legal_entity_id}
                onChange={(id) => setForm((prev) => ({ ...prev, legal_entity_id: id }))}
              />
            </div>

            {error ? (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {t("projects.create.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
