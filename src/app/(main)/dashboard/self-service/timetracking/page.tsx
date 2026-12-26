import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { TimeTrackingMonthClient } from "./TimeTrackingMonthClient";

export default async function SelfServiceTimetrackingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { t } = await getServerTranslator();

  const { data: employee } = await supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!employee) {
    return (
      <div className="space-y-6">
        <div className="ui-section p-5">
          <p className="text-sm text-[var(--shell-text-muted)]">{t("selfService.noEmployeeProfile")}</p>
          <p className="text-sm text-[var(--shell-text-muted)] mt-2">{t("selfService.contactHR")}</p>
        </div>
        <Link href={Routes.selfService.root} className="ui-link text-sm">
          {t("selfService.backToSelfService")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TimeTrackingMonthClient employeeId={employee.id} />
    </div>
  );
}
