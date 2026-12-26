import Link from "next/link";
import { createClient } from "@/lib/database/server";
import { requireFinanceRoleForSequences } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { getServerTranslator } from "@/i18n/server";
import { FINANCE_SEQUENCE_TYPES } from "@/lib/sequences/constants";

export default async function FinanceSequenceTypeChooserPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: urlError } = await searchParams;
  const supabase = await createClient();
  await requireFinanceRoleForSequences(
    supabase,
    `${Routes.settings.modules.finance.sequences}?error=forbidden`
  );
  const { t } = await getServerTranslator();

  const typeLabel = (type: string) => {
    const label = t(`sequencesTypes.${type}`);
    return label === `sequencesTypes.${type}` ? type : label;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {urlError ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {urlError === "forbidden"
            ? t("financeSequences.errorForbidden")
            : urlError === "invalid_type"
              ? t("financeSequences.errorInvalidType")
              : decodeURIComponent(urlError)}
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
            {t("financeSequences.chooseDocumentTypeDesc")}
          </p>
        </div>
        <Link
          href={Routes.settings.modules.finance.sequences}
          className="text-sm font-medium text-[var(--theme-link)] hover:underline"
        >
          {t("common.back")}
        </Link>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {FINANCE_SEQUENCE_TYPES.map((tp) => (
          <li key={tp}>
            <Link
              href={Routes.settings.modules.finance.sequenceNewForType(tp)}
              className="block rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-4 py-3 text-sm font-medium transition-colors hover:border-[var(--company-primary)] hover:bg-[var(--shell-nav-hover-bg)]"
            >
              {typeLabel(tp)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
