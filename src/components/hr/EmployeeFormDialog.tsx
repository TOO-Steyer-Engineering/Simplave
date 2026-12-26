"use client";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { birthDateCalendarBounds, DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/useT";
import { FinancePartyFormSection } from "@/components/finance/FinancePartyFormSections";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { cn } from "@/lib/utils";
import {
  formDialogContentClass,
  formDialogControlClass,
  formDialogFieldClassName,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogSectionClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { saveEmployeeFromModal } from "@/app/(main)/dashboard/hr/hr-core-employees/modal-actions";
import type { EmployeeFormInitial } from "@/lib/hr/employee-modal-types";

type DeptLoc = { id: string; name: string };
type ManagerOption = { id: string; label: string };
type CostCenterOption = { id: string; code: string | null; name: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  employee?: EmployeeFormInitial | null;
  departments: DeptLoc[];
  locations: DeptLoc[];
  managers: ManagerOption[];
  costCenters: CostCenterOption[];
  suggestedEmployeeNumber?: string | null;
  onSaved?: (id: string) => void;
  linkUserId?: string | null;
  createPrefill?: {
    first_name: string;
    last_name: string;
    email: string;
    work_email: string;
  } | null;
};

type FormState = {
  first_name: string;
  last_name: string;
  employee_number: string;
  code: string;
  email: string;
  work_email: string;
  phone: string;
  job_title: string;
  birth_date: string;
  nationality: string;
  department_id: string;
  location_id: string;
  manager_employee_id: string;
  cost_center_id: string;
  status: string;
  is_active: boolean;
  private_email: string;
  mobile_phone: string;
  address_line1: string;
  address_line2: string;
  postal_code: string;
  city: string;
  country_code: string;
  preferred_language: string;
  emergency_contact_name: string;
  emergency_contact_relationship: string;
  emergency_contact_phone: string;
};

function emptyForm(): FormState {
  return {
    first_name: "",
    last_name: "",
    employee_number: "",
    code: "",
    email: "",
    work_email: "",
    phone: "",
    job_title: "",
    birth_date: "",
    nationality: "",
    department_id: "",
    location_id: "",
    manager_employee_id: "",
    cost_center_id: "",
    status: "ACTIVE",
    is_active: true,
    private_email: "",
    mobile_phone: "",
    address_line1: "",
    address_line2: "",
    postal_code: "",
    city: "",
    country_code: "",
    preferred_language: "",
    emergency_contact_name: "",
    emergency_contact_relationship: "",
    emergency_contact_phone: "",
  };
}

function employeeToForm(e: EmployeeFormInitial): FormState {
  return {
    first_name: e.first_name,
    last_name: e.last_name,
    employee_number: e.employee_number ?? "",
    code: e.code ?? "",
    email: e.email ?? "",
    work_email: e.work_email ?? "",
    phone: e.phone ?? "",
    job_title: e.job_title ?? "",
    birth_date: e.birth_date ?? "",
    nationality: e.nationality ?? "",
    department_id: e.department_id ?? "",
    location_id: e.location_id ?? "",
    manager_employee_id: e.manager_employee_id ?? "",
    cost_center_id: e.cost_center_id ?? "",
    status: e.status ?? "ACTIVE",
    is_active: e.is_active,
    private_email: e.private_email ?? "",
    mobile_phone: e.mobile_phone ?? "",
    address_line1: e.address_line1 ?? "",
    address_line2: e.address_line2 ?? "",
    postal_code: e.postal_code ?? "",
    city: e.city ?? "",
    country_code: e.country_code ?? "",
    preferred_language: e.preferred_language ?? "",
    emergency_contact_name: e.emergency_contact_name ?? "",
    emergency_contact_relationship: e.emergency_contact_relationship ?? "",
    emergency_contact_phone: e.emergency_contact_phone ?? "",
  };
}

export function EmployeeFormDialog({
  open,
  onOpenChange,
  mode,
  employee,
  departments,
  locations,
  managers,
  costCenters,
  suggestedEmployeeNumber = null,
  onSaved,
  linkUserId = null,
  createPrefill = null,
}: Props) {
  const t = useT();
  const router = useRouter();
  const base = "dashboard.personnel.hrCore.employees";
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (mode === "edit" && employee) {
      setForm(employeeToForm(employee));
    } else {
      const next = emptyForm();
      next.employee_number = suggestedEmployeeNumber?.trim() ?? "";
      if (createPrefill) {
        next.first_name = createPrefill.first_name;
        next.last_name = createPrefill.last_name;
        next.email = createPrefill.email;
        next.work_email = createPrefill.work_email;
      }
      setForm(next);
    }
  }, [open, mode, employee, suggestedEmployeeNumber, createPrefill]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const fd = new FormData();
    fd.set("_mode", mode);
    if (mode === "edit" && employee) fd.set("_employee_id", employee.id);
    if (mode === "create" && linkUserId) fd.set("_link_user_id", linkUserId);
    fd.set("first_name", form.first_name);
    fd.set("last_name", form.last_name);
    fd.set("employee_number", form.employee_number);
    fd.set("code", form.code);
    fd.set("email", form.email);
    fd.set("work_email", form.work_email);
    fd.set("phone", form.phone);
    fd.set("job_title", form.job_title);
    fd.set("birth_date", form.birth_date);
    fd.set("nationality", form.nationality);
    fd.set("department_id", form.department_id);
    fd.set("location_id", form.location_id);
    fd.set("manager_employee_id", form.manager_employee_id);
    fd.set("cost_center_id", form.cost_center_id);
    fd.set("status", form.status);
    if (form.is_active) fd.set("is_active", "on");
    fd.set("private_email", form.private_email);
    fd.set("mobile_phone", form.mobile_phone);
    fd.set("address_line1", form.address_line1);
    fd.set("address_line2", form.address_line2);
    fd.set("postal_code", form.postal_code);
    fd.set("city", form.city);
    fd.set("country_code", form.country_code);
    fd.set("preferred_language", form.preferred_language);
    fd.set("emergency_contact_name", form.emergency_contact_name);
    fd.set("emergency_contact_relationship", form.emergency_contact_relationship);
    fd.set("emergency_contact_phone", form.emergency_contact_phone);

    startTransition(async () => {
      const result = await saveEmployeeFromModal(fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      router.refresh();
      if (result.id) onSaved?.(result.id);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>
            {mode === "create"
              ? t(`${base}.form.newEmployee`)
              : t("common.edit")}
          </DialogTitle>
          <DialogDescription>{t(`${base}.form.requiredHint`)}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ModalDialogBody variant="form">
            {error ? (
              <p className="mb-4 text-sm text-destructive">{error}</p>
            ) : null}
            <div className="grid gap-3 sm:gap-6">
              <FinancePartyFormSection title={t(`${base}.form.masterData`)}>
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-first-name">{t(`${base}.form.firstNameRequired`)}</Label>
                    <Input
                      id="emp-first-name"
                      value={form.first_name}
                      onChange={(e) => setField("first_name", e.target.value)}
                      required
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-last-name">{t(`${base}.form.lastNameRequired`)}</Label>
                    <Input
                      id="emp-last-name"
                      value={form.last_name}
                      onChange={(e) => setField("last_name", e.target.value)}
                      required
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-number">{t(`${base}.form.personalNumber`)}</Label>
                    <Input
                      id="emp-number"
                      value={form.employee_number}
                      onChange={(e) => setField("employee_number", e.target.value)}
                      placeholder={
                        mode === "create"
                          ? (suggestedEmployeeNumber?.trim() || t(`${base}.form.placeholderEmployeeNumber`))
                          : undefined
                      }
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-code">{t(`${base}.form.code`)}</Label>
                    <Input
                      id="emp-code"
                      value={form.code}
                      onChange={(e) => setField("code", e.target.value)}
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-email">{t(`${base}.form.loginEmail`)}</Label>
                    <Input
                      id="emp-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setField("email", e.target.value)}
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-work-email">{t(`${base}.form.workEmail`)}</Label>
                    <Input
                      id="emp-work-email"
                      type="email"
                      value={form.work_email}
                      onChange={(e) => setField("work_email", e.target.value)}
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-phone">{t(`${base}.form.phone`)}</Label>
                    <Input
                      id="emp-phone"
                      value={form.phone}
                      onChange={(e) => setField("phone", e.target.value)}
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-job">{t(`${base}.form.jobTitle`)}</Label>
                    <Input
                      id="emp-job"
                      value={form.job_title}
                      onChange={(e) => setField("job_title", e.target.value)}
                      className={cn(formDialogControlClass, formSheetControlClass)}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-birth">{t(`${base}.form.birthDate`)}</Label>
                    <DatePicker
                      id="emp-birth"
                      value={form.birth_date}
                      onChange={(v) => setField("birth_date", v)}
                      aria-label={t(`${base}.form.birthDate`)}
                      className={cn(formDialogControlClass, formSheetControlClass)}
                      captionLayout="dropdown"
                      reverseYears
                      {...birthDateCalendarBounds()}
                    />
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-nationality">{t(`${base}.form.nationality`)}</Label>
                    <CountryCombobox
                      id="emp-nationality"
                      value={form.nationality}
                      onChange={(v) => setField("nationality", v)}
                      ariaLabel={t(`${base}.form.nationality`)}
                      triggerClassName={cn(formDialogFieldClassName, formSheetControlClass)}
                    />
                  </div>
                </div>
              </FinancePartyFormSection>

              <FinancePartyFormSection title={t(`${base}.form.organization`)}>
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-dept">{t(`${base}.form.department`)}</Label>
                    <NativeSelect
                      id="emp-dept"
                      value={form.department_id}
                      onChange={(e) => setField("department_id", e.target.value)}
                      className={formDialogControlClass}
                    >
                      <option value="">—</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-loc">{t(`${base}.form.location`)}</Label>
                    <NativeSelect
                      id="emp-loc"
                      value={form.location_id}
                      onChange={(e) => setField("location_id", e.target.value)}
                      className={formDialogControlClass}
                    >
                      <option value="">—</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-mgr">{t(`${base}.form.manager`)}</Label>
                    <NativeSelect
                      id="emp-mgr"
                      value={form.manager_employee_id}
                      onChange={(e) => setField("manager_employee_id", e.target.value)}
                      className={formDialogControlClass}
                    >
                      <option value="">—</option>
                      {managers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-cc">{t(`${base}.form.costCenter`)}</Label>
                    <NativeSelect
                      id="emp-cc"
                      value={form.cost_center_id}
                      onChange={(e) => setField("cost_center_id", e.target.value)}
                      className={formDialogControlClass}
                    >
                      <option value="">—</option>
                      {costCenters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code ? `${c.code} - ${c.name}` : c.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <Label htmlFor="emp-status">{t(`${base}.form.status`)}</Label>
                    <NativeSelect
                      id="emp-status"
                      value={form.status}
                      onChange={(e) => setField("status", e.target.value)}
                      className={formDialogControlClass}
                    >
                      <option value="ACTIVE">{t(`${base}.status.ACTIVE`)}</option>
                      <option value="ONBOARDING">{t(`${base}.status.ONBOARDING`)}</option>
                      <option value="OFFBOARDING">{t(`${base}.status.OFFBOARDING`)}</option>
                      <option value="INACTIVE">{t(`${base}.status.INACTIVE`)}</option>
                    </NativeSelect>
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <Checkbox
                      checked={form.is_active}
                      onCheckedChange={(checked) => setField("is_active", Boolean(checked))}
                      id="emp-active"
                    />
                    <Label htmlFor="emp-active">{t(`${base}.status.active`)}</Label>
                  </div>
                </div>
              </FinancePartyFormSection>
            </div>

            <FinancePartyFormSection
              title={t(`${base}.form.contactAddress`)}
              className={formDialogSectionClass}
            >
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-private-email">{t(`${base}.form.privateEmail`)}</Label>
                  <Input
                    id="emp-private-email"
                    value={form.private_email}
                    onChange={(e) => setField("private_email", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-mobile">{t(`${base}.form.mobilePhone`)}</Label>
                  <Input
                    id="emp-mobile"
                    value={form.mobile_phone}
                    onChange={(e) => setField("mobile_phone", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-addr1">{t(`${base}.form.addressLine1`)}</Label>
                  <Input
                    id="emp-addr1"
                    value={form.address_line1}
                    onChange={(e) => setField("address_line1", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-addr2">{t(`${base}.form.addressLine2`)}</Label>
                  <Input
                    id="emp-addr2"
                    value={form.address_line2}
                    onChange={(e) => setField("address_line2", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-postal">{t(`${base}.form.postalCode`)}</Label>
                  <Input
                    id="emp-postal"
                    value={form.postal_code}
                    onChange={(e) => setField("postal_code", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-city">{t("common.city")}</Label>
                  <Input
                    id="emp-city"
                    value={form.city}
                    onChange={(e) => setField("city", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-country">{t(`${base}.form.countryCode`)}</Label>
                  <CountryCombobox
                    id="emp-country"
                    value={form.country_code}
                    onChange={(v) => setField("country_code", v)}
                    ariaLabel={t(`${base}.form.countryCode`)}
                    triggerClassName={cn(formDialogFieldClassName, formSheetControlClass)}
                  />
                </div>
              </div>
              <p className="mt-4 text-sm font-medium">{t(`${base}.form.emergencyContact`)}</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-3 sm:gap-4">
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-ec-name">{t(`${base}.form.emergencyContactName`)}</Label>
                  <Input
                    id="emp-ec-name"
                    value={form.emergency_contact_name}
                    onChange={(e) => setField("emergency_contact_name", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-ec-rel">{t(`${base}.form.emergencyContactRelationship`)}</Label>
                  <Input
                    id="emp-ec-rel"
                    value={form.emergency_contact_relationship}
                    onChange={(e) => setField("emergency_contact_relationship", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="emp-ec-phone">{t(`${base}.form.emergencyContactPhone`)}</Label>
                  <Input
                    id="emp-ec-phone"
                    value={form.emergency_contact_phone}
                    onChange={(e) => setField("emergency_contact_phone", e.target.value)}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                  />
                </div>
              </div>
            </FinancePartyFormSection>
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={pending}>
              {t(`${base}.form.cancel`)}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={pending}>
              {pending
                ? "…"
                : mode === "create"
                  ? t(`${base}.form.createEmployee`)
                  : t(`${base}.form.save`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
