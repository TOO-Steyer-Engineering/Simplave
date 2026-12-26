import { loadPortalTouchpointByCode } from "@/app/(main)/dashboard/finance/_actions/document-operations-portal";
import { ExternalPortalTouchpointPanel } from "@/components/documents/ExternalPortalTouchpointPanel";
import { getServerTranslator } from "@/i18n/server";

export default async function ExternalPortalPage({
  params,
}: {
  params: Promise<{ portalCode: string }>;
}) {
  const { portalCode } = await params;
  const { t } = await getServerTranslator();
  const result = await loadPortalTouchpointByCode(portalCode);

  return (
    <div className="min-h-screen bg-[var(--color-neutral-100)] flex items-center justify-center p-4">
      <ExternalPortalTouchpointPanel
        touchpoint={result?.touchpoint ?? null}
        visibleStatuses={result?.visibleStatuses ?? []}
        allowedActions={result?.allowedActions ?? []}
        threads={[]}
        labels={{
          title: t("operationPortal.title"),
          limitedAccess: t("operationPortal.limitedAccess"),
          visibleStatuses: t("operationPortal.visibleStatusesLabel"),
          openThreads: t("operationPortal.openThreads"),
          requests: t("operationPortal.acknowledgeRequest"),
          artifacts: t("operationPortal.submitArtifact"),
          postMessage: t("operationPortal.postMessage"),
          submitArtifact: t("operationPortal.submitArtifact"),
          acknowledgeRequest: t("operationPortal.acknowledgeRequest"),
          empty: t("operationPortal.empty"),
        }}
      />
    </div>
  );
}
