import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import {
  employeeDepartmentLocationNameEmbeds,
  employeeDepartmentNameEmbed,
} from "@/lib/hr/employee-select-embeds";
import { SelfServiceHubClient, type SelfServiceHubData } from "./SelfServiceHubClient";

type EmploymentRow = {
  id: string;
  valid_from: string;
  valid_to: string | null;
  employment_kind: string;
  weekly_hours: number | null;
  job_title: string | null;
  departments: { name: string } | null;
  locations: { name: string } | null;
};

type DocumentRow = {
  id: string;
  category: string;
  title: string;
  expires_at: string | null;
};

type QualificationRow = {
  id: string;
  expires_at: string | null;
  status: string;
  qualification_catalog: { name: string } | null;
};

type ChecklistRow = {
  id: string;
  name: string;
  type: string;
  status: string;
  employee_checklist_items: { id: string; is_completed: boolean }[];
  hr_plus_employee_checklist_items?: { id: string; is_completed: boolean }[];
};

function personInitials(firstName: string | null, lastName: string | null): string {
  const first = (firstName ?? "").trim();
  const last = (lastName ?? "").trim();
  if (!first && !last) return "?";
  if (!last) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

function expiryStatus(
  expiresAt: string | null,
  now: number,
  t: (key: string, vars?: Record<string, string>) => string,
): { statusLabel: string; statusTone: "valid" | "warning" | "expired" } {
  if (!expiresAt) {
    return { statusLabel: t("common.valid"), statusTone: "valid" };
  }
  const days = Math.ceil((new Date(expiresAt).getTime() - now) / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return { statusLabel: t("common.expired"), statusTone: "expired" };
  }
  if (days <= 30) {
    return { statusLabel: t("selfService.hub.daysShort", { count: String(days) }), statusTone: "warning" };
  }
  return { statusLabel: t("common.valid"), statusTone: "valid" };
}

function checklistItems(row: ChecklistRow): { id: string; is_completed: boolean }[] {
  return row.employee_checklist_items ?? row.hr_plus_employee_checklist_items ?? [];
}

export default async function SelfServicePage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth/login");

  const { t } = await getServerTranslator();

  const { data: employee, error: empErr } = await supabase
    .from("hr_core_employees")
    .select(
      `id, first_name, last_name, email, work_email, phone, job_title, employee_number, code, status, is_active, department_id, location_id, ${employeeDepartmentLocationNameEmbeds}`,
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (empErr || !employee) {
    return (
      <div className="space-y-4">
        <ShellPageTitle title={t("selfService.title")} />
        <div className="ui-section space-y-2 p-6 text-sm text-muted-foreground">
          <p>{t("selfService.noProfile")}</p>
          <p>{t("selfService.contactHR")}</p>
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const now = Date.now();

  const [employmentsRes, documentsRes, qualificationsRes, checklistsRes, profileRes] = await Promise.all([
    supabase
      .from("hr_core_employee_employments")
      .select(`id, valid_from, valid_to, employment_kind, weekly_hours, job_title, ${employeeDepartmentNameEmbed}, locations(name)`)
      .eq("employee_id", employee.id)
      .order("valid_from", { ascending: false })
      .limit(5),
    supabase
      .from("hr_core_employee_documents")
      .select("id, category, title, expires_at")
      .eq("employee_id", employee.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("hr_plus_employee_qualifications")
      .select("id, expires_at, status, qualification_catalog(name)")
      .eq("employee_id", employee.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("hr_plus_employee_checklists")
      .select("id, name, type, status, hr_plus_employee_checklist_items(id, is_completed)")
      .eq("employee_id", employee.id)
      .in("status", ["PENDING", "IN_PROGRESS"])
      .limit(5),
    supabase
      .from("hr_core_employee_profiles")
      .select("private_email, mobile_phone, address_line1, address_line2, postal_code, city, country_code")
      .eq("employee_id", employee.id)
      .maybeSingle(),
  ]);

  const employments = (employmentsRes.data ?? []) as unknown as EmploymentRow[];
  const documents = (documentsRes.data ?? []) as DocumentRow[];
  const qualifications = (qualificationsRes.data ?? []) as unknown as QualificationRow[];
  const checklists = (checklistsRes.data ?? []) as unknown as ChecklistRow[];
  const profile = profileRes.data;

  const employeeDept = (employee as unknown as { departments: { name: string } | null }).departments?.name ?? null;
  const employeeLoc = (employee as unknown as { locations: { name: string } | null }).locations?.name ?? null;

  const currentEmployment =
    employments.find((e) => {
      const from = e.valid_from ?? "";
      const to = e.valid_to ?? "9999-12-31";
      return from <= today && today <= to;
    }) ?? employments[0];

  const expiringDocs = documents.filter((d) => d.expires_at && d.expires_at >= today && d.expires_at <= in30Days);
  const expiringQuals = qualifications.filter((q) => q.expires_at && q.expires_at >= today && q.expires_at <= in30Days);

  const contactRows =
    profile != null
      ? [
          { label: t("selfService.privateEmail"), value: profile.private_email || "—" },
          { label: t("selfService.mobile"), value: profile.mobile_phone || "—" },
          {
            label: t("selfService.address"),
            value: [profile.address_line1, profile.address_line2].filter(Boolean).join("\n") || "—",
          },
          {
            label: t("selfService.postalCity"),
            value: `${profile.postal_code ?? ""} ${profile.city ?? "—"}`.trim() || "—",
          },
          { label: t("common.country"), value: profile.country_code || "—" },
        ]
      : null;

  const employmentRows = currentEmployment
    ? [
        { label: t("selfService.position"), value: currentEmployment.job_title || "—" },
        { label: t("common.type"), value: currentEmployment.employment_kind || "—" },
        {
          label: t("selfService.weeklyHours"),
          value: currentEmployment.weekly_hours != null ? String(currentEmployment.weekly_hours) : "—",
        },
        { label: t("selfService.validFrom"), value: currentEmployment.valid_from },
        {
          label: t("selfService.validUntil"),
          value: currentEmployment.valid_to || t("selfService.unlimited"),
        },
        { label: t("hr.department"), value: currentEmployment.departments?.name || "—" },
        { label: t("hr.location"), value: currentEmployment.locations?.name || "—" },
      ]
    : null;

  const data: SelfServiceHubData = {
    profile: {
      initials: personInitials(employee.first_name, employee.last_name),
      fullName: `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim(),
      employeeNumber: employee.employee_number,
      jobTitle: employee.job_title,
      department: employeeDept,
      location: employeeLoc,
      isActive: employee.is_active,
    },
    signals: {
      expiringDocuments: expiringDocs.length,
      expiringQualifications: expiringQuals.length,
      openChecklists: checklists.length,
    },
    masterData: [
      { label: t("common.name"), value: `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim() },
      { label: t("selfService.employeeNumber"), value: employee.employee_number || "—" },
      { label: t("selfService.position"), value: employee.job_title || "—" },
      { label: t("hr.department"), value: employeeDept || "—" },
      { label: t("hr.location"), value: employeeLoc || "—" },
      { label: t("hr.email"), value: employee.work_email || "—" },
      { label: t("hr.phone"), value: employee.phone || "—" },
      {
        label: t("common.status"),
        value: employee.is_active ? t("common.active") : t("common.inactive"),
      },
    ],
    contact: contactRows,
    employment: employmentRows,
    checklists: checklists.map((cl) => {
      const items = checklistItems(cl);
      const total = items.length;
      const done = items.filter((i) => i.is_completed).length;
      return {
        id: cl.id,
        name: cl.name,
        done,
        total,
        percent: total > 0 ? Math.round((done / total) * 100) : 0,
      };
    }),
    documents: documents.map((d) => {
      const { statusLabel, statusTone } = expiryStatus(d.expires_at, now, t);
      return {
        id: d.id,
        category: d.category,
        title: d.title,
        expiresAt: d.expires_at?.slice(0, 10) ?? null,
        statusLabel,
        statusTone,
      };
    }),
    qualifications: qualifications.map((q) => {
      const fromExpiry = expiryStatus(q.expires_at, now, t);
      const statusLabel =
        q.expires_at && fromExpiry.statusTone !== "valid"
          ? fromExpiry.statusLabel
          : q.status || t("common.valid");
      const statusTone = q.expires_at ? fromExpiry.statusTone : "valid";
      return {
        id: q.id,
        name: q.qualification_catalog?.name ?? "—",
        expiresAt: q.expires_at?.slice(0, 10) ?? null,
        statusLabel,
        statusTone,
      };
    }),
  };

  return <SelfServiceHubClient data={data} employeeId={employee.id} />;
}
