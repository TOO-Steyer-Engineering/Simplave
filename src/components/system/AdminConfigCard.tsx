import * as React from "react";
import { getConfigureAdminSummary } from "@/lib/setup/first-setup.server";
import { AdminConfigCardClient } from "@/components/system/AdminConfigCardClient";
import { ConfigureDatabaseBlockedCard } from "@/components/system/ConfigureDatabaseBlockedCard";

type AdminConfigCardProps = {
  className?: string;
  embedded?: boolean;
  databaseReady: boolean;
};

export async function AdminConfigCard({
  className,
  embedded = false,
  databaseReady,
}: AdminConfigCardProps) {
  if (!databaseReady) {
    return (
      <ConfigureDatabaseBlockedCard
        embedded={embedded}
        className={className}
        tabId="admin"
        titleKey="configureAdmin.cardTitle"
        subtitleKey="configureAdmin.blockedSubtitle"
      />
    );
  }

  const summary = await getConfigureAdminSummary();

  return (
    <React.Suspense fallback={null}>
      <AdminConfigCardClient summary={summary} className={className} embedded={embedded} />
    </React.Suspense>
  );
}
