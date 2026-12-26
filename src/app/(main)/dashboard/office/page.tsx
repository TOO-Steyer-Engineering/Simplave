import { Suspense } from "react";
import { getServerTranslator } from "@/i18n/server";
import { OfficeWorkspace } from "@/components/office/OfficeWorkspace";

export default async function OfficePage() {
  const { t } = await getServerTranslator();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Suspense
        fallback={
          <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>
        }
      >
        <OfficeWorkspace />
      </Suspense>
    </div>
  );
}
