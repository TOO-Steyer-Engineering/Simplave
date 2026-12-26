import { redirect } from "next/navigation";
import { I18nProvider, type Messages } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import PlanningSchedulerNoSSR from "./PlanningSchedulerNoSSR";
import { PlanningCalendarFrame } from "./PlanningCalendarFrame";
import { PlanningCalendarFatalError, PlanningNoProjectNotice } from "./PlanningCalendarNotices";
import { loadPlanningCalendarData, type SearchParams } from "./planning-calendar-load";

export default async function PlanningCalendarPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const sp: SearchParams = (await Promise.resolve(searchParams)) ?? {};
  const result = await loadPlanningCalendarData(sp);

  if (result.kind === "ok" && !result.data.canSeeOverallCalendar) {
    redirect(Routes.planning.my);
  }

  if (result.kind === "error") {
    const { locale, messages, t } = result;
    return <PlanningCalendarFatalError locale={locale} messages={messages} t={t} title={t("calendar.title")} />;
  }

  const { locale, messages, t, data } = result;
  return (
    <I18nProvider locale={locale} messages={messages as Messages}>
      <PlanningCalendarFrame>
        <PlanningNoProjectNotice t={t} hasNoProject={data.hasNoProject} />
        <PlanningSchedulerNoSSR
          locale={data.locale}
          selectedProjectId={data.selectedProjectId}
          initialView={data.initialView}
          initialDate={data.initialDate}
          people={data.people}
          entries={data.entries}
          workLines={data.workLines}
          systemTypes={data.systemTypes}
          projects={data.projects}
          costCenters={data.costCenters}
          defaultCostCenterId={data.defaultCostCenterId}
          showDepartment={data.showDepartment}
          showCompany={data.showCompany}
          showPosition={data.showPosition}
        />
      </PlanningCalendarFrame>
    </I18nProvider>
  );
}
