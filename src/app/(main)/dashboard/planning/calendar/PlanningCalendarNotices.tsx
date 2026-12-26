import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { I18nProvider, type Messages } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { PlanningNoProjectBanner } from "./PlanningNoProjectBanner";

type Translator = (key: string, vars?: Record<string, string | number>) => string;

export function PlanningNoProjectNotice({
  t,
  hasNoProject,
}: {
  t: Translator;
  hasNoProject: boolean;
}) {
  if (!hasNoProject) return null;
  return (
    <PlanningNoProjectBanner
      title={t("calendar.no_project_banner_title")}
      hint={t("calendar.no_project_hint")}
      linkLabel={t("calendar.no_project_link")}
      href={Routes.projects.list}
    />
  );
}

export function PlanningCalendarFatalError({
  locale,
  messages,
  t,
  title,
}: {
  locale: string;
  messages: Record<string, unknown>;
  t: Translator;
  title: string;
}) {
  return (
    <I18nProvider locale={locale} messages={messages as Messages}>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <ShellPageTitle title={title} />
        <Alert variant="destructive">
          <AlertTitle>{t("calendar.load_error_title")}</AlertTitle>
          <AlertDescription>{t("calendar.load_error_hint")}</AlertDescription>
        </Alert>
      </div>
    </I18nProvider>
  );
}
