import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { requireRequestAccessContext } from "@/lib/server/request-context";
import { isPhoneUserAgent, PHONE_WORK_VIEW_COOKIE } from "@/lib/nav/phone-work-view";
import { Routes } from "@/lib/routes";
import { resolveEmployeeId } from "@/lib/hr/resolve-employee";
import { HeuteDayBand } from "@/components/heute/HeuteDayBand";

export const dynamic = "force-dynamic";

/** Termine und Aufgaben lädt die Spalte im Browser (Zeitzone des Geräts). */
export default async function TodayPage() {
  const { supabase, user } = await requireRequestAccessContext();
  // Am Handy „Baustelle als Start“ gewählt: gleich dorthin, ohne Umweg über die volle Ansicht.
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  if (
    cookieStore.get(PHONE_WORK_VIEW_COOKIE)?.value === "site" &&
    isPhoneUserAgent(headerStore.get("user-agent"))
  ) {
    redirect(Routes.site);
  }
  const employeeId = await resolveEmployeeId(supabase, user.id);
  return <HeuteDayBand employeeId={employeeId} />;
}
