import { redirect } from "next/navigation";
import { I18nProvider, type Messages } from "@/i18n/I18nProvider";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Routes } from "@/lib/routes";
import PlanningSchedulerNoSSR from "../../PlanningSchedulerNoSSR";
import { PlanningCalendarFrame } from "../../PlanningCalendarFrame";
import { PlanningCalendarFatalError, PlanningNoProjectNotice } from "../../PlanningCalendarNotices";
import { loadPlanningCalendarData, type SearchParams } from "../../planning-calendar-load";

export default async function PlanningPersonCalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ employeeId: string }> | { employeeId: string };
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const { employeeId } = await Promise.resolve(params);
  const sp: SearchParams = (await Promise.resolve(searchParams)) ?? {};
  const result = await loadPlanningCalendarData(sp);

  if (
    result.kind === "ok" &&
    !result.data.canSeeOverallCalendar &&
    employeeId !== result.data.currentEmployeeId
  ) {
    redirect(Routes.planning.my);
  }

  if (result.kind === "error") {
    const { locale, messages, t } = result;
    return <PlanningCalendarFatalError locale={locale} messages={messages} t={t} title={t("calendar.title")} />;
  }

  const { locale, messages, t, data } = result;
  const person = data.people.find((p) => p.row_id === employeeId) ?? null;
  const personEntries = data.entries.filter((e) => e.employee_id === employeeId);
  const personName = person?.display_name ?? employeeId;

  return (
    <I18nProvider locale={locale} messages={messages as Messages}>
      <PlanningCalendarFrame
        personMeta={
          person
            ? {
                department: data.showDepartment ? person.department_name : null,
                company: data.showCompany ? person.company_name : null,
                position: data.showPosition ? person.job_title : null,
              }
            : undefined
        }
      >
        <ShellPageTitle title={`${t("calendar.scheduler.personView")}: ${personName}`} />
        <PlanningNoProjectNotice t={t} hasNoProject={data.hasNoProject} />
        {person ? (
          <PlanningSchedulerNoSSR
            locale={data.locale}
            selectedProjectId={data.selectedProjectId}
            initialView={data.initialView}
            initialDate={data.initialDate}
            people={[person]}
            entries={personEntries}
            workLines={data.workLines}
            systemTypes={data.systemTypes}
            projects={data.projects}
            costCenters={data.costCenters}
            defaultCostCenterId={data.defaultCostCenterId}
            showDepartment={data.showDepartment}
            showCompany={data.showCompany}
            showPosition={data.showPosition}
            enablePersonLinks={false}
          />
        ) : (
          <div className="ui-section p-6 text-sm text-muted-foreground">{t("calendar.scheduler.personNotFound")}</div>
        )}
      </PlanningCalendarFrame>
    </I18nProvider>
  );
}
