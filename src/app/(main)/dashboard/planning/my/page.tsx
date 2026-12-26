import { I18nProvider, type Messages } from "@/i18n/I18nProvider";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import PlanningSchedulerNoSSR from "../calendar/PlanningSchedulerNoSSR";
import { PlanningCalendarFrame } from "../calendar/PlanningCalendarFrame";
import { PlanningCalendarFatalError, PlanningNoProjectNotice } from "../calendar/PlanningCalendarNotices";
import { loadPlanningCalendarData, type SearchParams } from "../calendar/planning-calendar-load";

export default async function MyPlanningPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const sp: SearchParams = (await Promise.resolve(searchParams)) ?? {};
  const result = await loadPlanningCalendarData(sp);

  if (result.kind === "error") {
    const { locale, messages, t } = result;
    return (
      <PlanningCalendarFatalError
        locale={locale}
        messages={messages}
        t={t}
        title={t("calendar.scheduler.myPlanning")}
      />
    );
  }

  const { locale, messages, t, data } = result;
  const employeeId = data.currentEmployeeId;
  const person = employeeId ? data.people.find((p) => p.row_id === employeeId) ?? null : null;
  const personEntries = employeeId ? data.entries.filter((e) => e.employee_id === employeeId) : [];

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
        <ShellPageTitle title={t("calendar.scheduler.myPlanning")} />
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
          <div className="ui-section p-6 text-sm text-muted-foreground">
            {t("calendar.scheduler.myPlanningNoEmployee")}
          </div>
        )}
      </PlanningCalendarFrame>
    </I18nProvider>
  );
}
