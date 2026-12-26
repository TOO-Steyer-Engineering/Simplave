import { loadExternalSessionByCode } from "@/app/(main)/dashboard/finance/_actions/document-operations-external";
import { ExternalCollaborationResponsePanel } from "@/components/documents/ExternalCollaborationResponsePanel";
import { getServerTranslator } from "@/i18n/server";

export default async function ExternalCollaboratePage({
  params,
}: {
  params: Promise<{ sessionCode: string }>;
}) {
  const { sessionCode } = await params;
  const { t } = await getServerTranslator();
  const result = await loadExternalSessionByCode(sessionCode);

  return (
    <div className="min-h-screen bg-[var(--color-neutral-100)] flex items-center justify-center p-4">
      <ExternalCollaborationResponsePanel
        viewModel={result?.viewModel ?? null}
        sessionCode={sessionCode}
        labels={{
          title: t("operationExternal.title"),
          limitedAccess: t("operationExternal.limitedAccess"),
          provideNote: t("operationExternal.provideNote"),
          uploadEvidence: t("operationExternal.uploadEvidence"),
          confirmRequest: t("operationExternal.confirmRequest"),
          submit: t("operationExternal.submit"),
          success: t("operationExternal.success"),
          error: t("operationExternal.error"),
          expired: t("operationExternal.expired"),
          revoked: t("operationExternal.revoked"),
          closed: t("operationExternal.closed"),
          notFound: t("operationExternal.notFound"),
        }}
      />
    </div>
  );
}
