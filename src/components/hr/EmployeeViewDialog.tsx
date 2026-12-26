"use client";

import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  employeeDisplayName,
  type EmployeeViewInitial,
} from "@/lib/hr/employee-modal-types";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogLinkButton,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: EmployeeViewInitial | null;
  canWrite?: boolean;
  onEdit?: () => void;
};

const employeeViewFieldGridClass =
  "grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-6";

function formatAddress(e: EmployeeViewInitial): string {
  const parts = [
    e.address_line1,
    e.address_line2,
    [e.postal_code, e.city].filter(Boolean).join(" "),
    e.country_code,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
}

export function EmployeeViewDialog({ open, onOpenChange, employee, canWrite, onEdit }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const base = "dashboard.personnel.hrCore.employees";

  if (!employee) return null;

  const name = employeeDisplayName(employee);
  const empNo = (employee.employee_number ?? "").trim() || "—";
  const first = (employee.first_name ?? "").trim();
  const last = (employee.last_name ?? "").trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="flex min-w-0 items-center gap-3">
              {employee.photo_url ? (
                <Image
                  src={employee.photo_url}
                  alt=""
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-border"
                  unoptimized
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                  {(first?.[0] ?? "").toUpperCase()}
                  {(last?.[0] ?? "").toUpperCase()}
                </span>
              )}
              <div className="min-w-0 space-y-1">
                <DialogTitle className={financeViewDialogTitleClass}>{name}</DialogTitle>
                <DialogDescription>
                  {t("employees.title")}
                  {" · "}
                  <span className="font-mono">{empNo}</span>
                </DialogDescription>
              </div>
            </div>
            <Badge
              variant={entityStatusBadgeVariant(employee.is_active ? "active" : "blocked")}
              className="shrink-0 text-[0.65rem]"
            >
              {employee.is_active ? t("common.active") : t("common.inactive")}
            </Badge>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className="space-y-4 sm:space-y-6">
            <div>
              <h3 className="mb-1.5 text-sm font-semibold sm:mb-3">{t(`${base}.sections.core`)}</h3>
              <div className={employeeViewFieldGridClass}>
                <FinanceViewDialogViewField label={t("common.id")} value={<span className="font-mono">{empNo}</span>} />
                <FinanceViewDialogViewField label={t("common.code")} value={employee.code ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.form.loginEmail`)} value={employee.email ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.form.workEmail`)} value={employee.work_email ?? "—"} />
                <FinanceViewDialogViewField label={t("common.phone")} value={employee.phone ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.form.jobTitle`)} value={employee.job_title ?? "—"} />
                <FinanceViewDialogViewField
                  label={t(`${base}.form.birthDate`)}
                  value={employee.birth_date ? fmt.date(employee.birth_date) : "—"}
                />
                <FinanceViewDialogViewField label={t(`${base}.form.nationality`)} value={employee.nationality ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.form.status`)} value={t(`${base}.status.${employee.status}`)} />
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-sm font-semibold sm:mb-3">{t(`${base}.sections.org`)}</h3>
              <div className={employeeViewFieldGridClass}>
                <FinanceViewDialogViewField label={t(`${base}.form.department`)} value={employee.deptName} />
                <FinanceViewDialogViewField label={t(`${base}.form.location`)} value={employee.locName} />
                <FinanceViewDialogViewField label={t(`${base}.form.manager`)} value={employee.mgrLabel} />
                <FinanceViewDialogViewField label={t(`${base}.form.costCenter`)} value={employee.costCenterLabel} />
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-sm font-semibold sm:mb-3">{t(`${base}.sections.contactAddress`)}</h3>
              <div className={employeeViewFieldGridClass}>
                <FinanceViewDialogViewField label={t(`${base}.form.privateEmail`)} value={employee.private_email ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.form.mobilePhone`)} value={employee.mobile_phone ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.form.contactAddress`)} value={formatAddress(employee)} className="sm:col-span-2" />
                <FinanceViewDialogViewField
                  label={t(`${base}.form.emergencyContactName`)}
                  value={employee.emergency_contact_name ?? "—"}
                />
                <FinanceViewDialogViewField
                  label={t(`${base}.form.emergencyContactPhone`)}
                  value={employee.emergency_contact_phone ?? "—"}
                />
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-sm font-semibold sm:mb-3">{t(`${base}.sections.pay`)}</h3>
              <div className={employeeViewFieldGridClass}>
                <FinanceViewDialogViewField label={t(`${base}.sections.taxId`)} value={employee.tax_id ?? "—"} />
                <FinanceViewDialogViewField
                  label={t(`${base}.sections.socialSecurityNumber`)}
                  value={employee.social_security_number ?? "—"}
                />
                <FinanceViewDialogViewField label={t(`${base}.sections.taxClass`)} value={employee.tax_class ?? "—"} />
                <FinanceViewDialogViewField
                  label={t(`${base}.sections.churchTax`)}
                  value={employee.church_tax ? t("common.yes") : t("common.no")}
                />
                <FinanceViewDialogViewField label={t(`${base}.sections.iban`)} value={employee.bank_iban ?? "—"} />
                <FinanceViewDialogViewField label={t(`${base}.sections.bank`)} value={employee.bank_name ?? "—"} />
                <FinanceViewDialogViewField
                  label={t(`${base}.sections.vwlActive`)}
                  value={employee.vwl_participation ? t("common.yes") : t("common.no")}
                />
                <FinanceViewDialogViewField
                  label={t(`${base}.sections.pensionParticipates`)}
                  value={employee.pension_participation ? t("common.yes") : t("common.no")}
                />
                <FinanceViewDialogViewField
                  label={t(`${base}.sections.hasCompanyCar`)}
                  value={employee.company_car ? t("common.yes") : t("common.no")}
                />
              </div>
            </div>
          </div>
        </ModalDialogBody>

        <DialogFooter className={financeViewDialogFooterClass}>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            <FinanceViewDialogLinkButton href={Routes.hr.employee(employee.id)}>
              {t("financeContacts.openFullDetail")}
            </FinanceViewDialogLinkButton>
            {canWrite && onEdit ? (
              <FinanceViewDialogPrimaryButton onClick={onEdit}>
                {t("common.edit")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
