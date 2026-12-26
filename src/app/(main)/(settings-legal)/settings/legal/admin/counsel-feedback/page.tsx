import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { getCounselFeedbackRegisterAction, getExternalReviewCyclesAction } from "@/lib/legal/actions";
import { LegalCounselFeedbackAdminClient } from "./LegalCounselFeedbackAdminClient";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.counselFeedback.title",
    "legal.settings.adminUi.pages.counselFeedback.description",
  );
}

export default async function LegalCounselFeedbackAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ jurisdiction?: string; cycle?: string; status?: string; priority?: string }>;
}) {
  const { t } = await getServerTranslator();
  const params = await searchParams;
  const jurisdictionFilter = params.jurisdiction ?? null;
  const cycleFilter = params.cycle ?? null;
  const statusFilter = params.status ?? null;
  const priorityFilter = params.priority ?? null;
  const [feedback, cycles] = await Promise.all([
    getCounselFeedbackRegisterAction(jurisdictionFilter, cycleFilter, statusFilter, priorityFilter),
    getExternalReviewCyclesAction(jurisdictionFilter),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
                <span className="text-[var(--shell-text-muted)]">|</span>
        <Link href={Routes.legal.admin.externalReview} className="ui-link">
          {t("legal.settings.externalReview")}
        </Link>
      </div>
      <p className="text-2xl font-bold">{t("legal.settings.counselFeedback")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        {t("legal.settings.feedbackType")}, {t("legal.settings.feedbackStatus")}, {t("legal.settings.requiresChange")}
      </p>
      <LegalCounselFeedbackAdminClient
        feedback={feedback}
        cycles={cycles}
        jurisdictionFilter={jurisdictionFilter}
        cycleFilter={cycleFilter}
        statusFilter={statusFilter}
        priorityFilter={priorityFilter}
      />
    </div>
  );
}
