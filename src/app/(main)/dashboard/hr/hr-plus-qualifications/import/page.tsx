import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { QualImportClient } from "./QualImportClient";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function QualImportPage() {
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // HR+ check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 const { t } = await getServerTranslator();
 // Fetch qualification catalog for mapping
 const { data: catalog } = await supabase
 .from("hr_plus_qualification_catalog")
 .select("id, name, category")
 .eq("is_active", true)
 .order("name");
 // Fetch employees for mapping
 const { data: employees } = await supabase
 .from("hr_core_employees")
 .select("id, first_name, last_name, employee_number")
 .eq("is_active", true)
 .order("last_name");
 return (
 <div className="space-y-6">
<ShellPageTitle title={t("dashboard.personnel.hrPlus.qualifications.importTitle")} description="CSV-Massenimport von Mitarbeiter-Qualifikationen (HR+ Feature)" />
 <div className="ui-section p-5">
 <h2 className="font-medium mb-3">{t("dashboard.personnel.hrPlus.qualifications.importCsvFormat")}</h2>
 <p className="text-sm text-[var(--shell-text-secondary)] mb-2">
 {t("dashboard.personnel.hrPlus.qualifications.importCsvFormatDesc")}
 </p>
 <div className="bg-[var(--color-neutral-100)] rounded p-3 text-xs font-mono overflow-x-auto">
 employee_number;qualification_name;status;acquired_at;expires_at;certificate_number<br />
 1001;Erste Hilfe;VALID;2025-01-15;2027-01-15;EH-2025-001<br />
 1002;Gabelstaplerschein;VALID;2024-06-01;;GS-2024-002
 </div>
 <div className="mt-3 text-xs text-[var(--shell-text-muted)] space-y-1">
 <div><strong>{t("dashboard.personnel.hrPlus.qualifications.importFieldEmployeeNumber")}</strong> {t("dashboard.personnel.hrPlus.qualifications.importFieldEmployeeNumberHint")}</div>
 <div><strong>{t("dashboard.personnel.hrPlus.qualifications.importFieldQualificationName")}</strong> {t("dashboard.personnel.hrPlus.qualifications.importFieldQualificationNameHint")}</div>
 <div><strong>{t("dashboard.personnel.hrPlus.qualifications.importFieldStatus")}</strong> {t("dashboard.personnel.hrPlus.qualifications.importFieldStatusHint")}</div>
 <div><strong>{t("dashboard.personnel.hrPlus.qualifications.importFieldAcquiredAt")}</strong> {t("dashboard.personnel.hrPlus.qualifications.importFieldAcquiredAtHint")}</div>
 <div><strong>{t("dashboard.personnel.hrPlus.qualifications.importFieldExpiresAt")}</strong> {t("dashboard.personnel.hrPlus.qualifications.importFieldExpiresAtHint")}</div>
 <div><strong>{t("dashboard.personnel.hrPlus.qualifications.importFieldCertificateNumber")}</strong> {t("dashboard.personnel.hrPlus.qualifications.importFieldCertificateNumberHint")}</div>
 
 </div>
 <QualImportClient
 catalog={(catalog ?? []) as { id: string; name: string; category: string }[]}
 employees={(employees ?? []) as { id: string; first_name: string; last_name: string; employee_number: string }[]}
 />
 </div>
 </div>
 );
}
