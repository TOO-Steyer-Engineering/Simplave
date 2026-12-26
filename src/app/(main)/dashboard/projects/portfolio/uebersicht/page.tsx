import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { buildPortfolioTimelineWindow } from "@/lib/projects/portfolio-timeline-window";
import { loadPortfolioTimelineData } from "./_lib/load-portfolio-timeline-data";
import { PortfolioTimelineClient } from "./PortfolioTimelineClient";
import { resolveTimelineMonths } from "./portfolio-timeline-url";

export default async function PortfolioUebersichtPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const { t } = await getServerTranslator();
  const months = resolveTimelineMonths(sp, new Date());
  const axis = buildPortfolioTimelineWindow(months.from, months.to)!;
  const { rows, truncated } = await loadPortfolioTimelineData(months.from, months.to);
  const supabase = await createClient();
  const canManage = await hasPermission(supabase, "projects.manage");

  return (
    // Browse-Rahmen wie auf den übrigen Listenseiten: Der Seiten-Scroll der
    // Shell wird gesperrt, gescrollt wird nur im Tabellenkörper. Nur so bleibt
    // der Monatskopf beim Scrollen stehen (Abschluss-Review I1) — Muster:
    // PipelineBoardClient.tsx (ShellPageTitle innerhalb des Rahmens).
    <ListBrowsePageFrame className="gap-4">
      <ShellPageTitle
        title={t("projectPortfolio.timeline.title")}
        description={t("projectPortfolio.timeline.subtitle")}
      />
      {/*
        Kein key hier (mehr) — ein Remount bei Zeitraumwechsel würde zwar den
        internen `items`-State auffrischen, aber auch den global gerenderten
        `Toaster` (app-ui-providers.tsx liegt außerhalb dieses Teilbaums) und
        das Popover-Innenleben unberührt lassen bzw. im Fall des Popovers
        dessen Zustand zerstören: ein offener Rückgängig-Toast bliebe nach dem
        Remount sichtbar, aber `setItems` griffe ins Leere (Review Fix-Runde 2,
        IMPORTANT N1), und das Zeitraum-Popover würde bei jeder Monatswahl
        schließen (IMPORTANT N2). `PortfolioTimelineClient` synchronisiert
        `items` deshalb selbst über einen Effekt auf `rows` und verwirft dabei
        gezielt offene Toasts dieser Seite (siehe dort).
      */}
      <PortfolioTimelineClient
        rows={rows}
        axis={axis}
        truncated={truncated}
        canManage={canManage}
      />
    </ListBrowsePageFrame>
  );
}
