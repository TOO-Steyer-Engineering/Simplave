"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";

import { SupportTicketCreateDialog } from "@/components/support/SupportTicketCreateDialog";
import { SupportTicketsListClient } from "@/components/support/SupportTicketsListClient";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import type { SupportTicketRow } from "@/lib/support/support-ticket-types";

type Props = {
  tickets: SupportTicketRow[];
  showSuccess?: boolean;
};

function buildPrefilledMessage(
  t: (key: string, values?: Record<string, string>) => string,
  params: {
    query?: string | null;
    type?: string | null;
    addonId?: string | null;
    licenseKey?: string | null;
    email?: string | null;
  },
): { message: string; type: string; module: string } {
  if (params.type === "license_unbind_request") {
    const parts = [
      t("support.tickets.new.descriptionLicenseUnbindIntro"),
      "",
      params.addonId
        ? t("support.tickets.new.descriptionLicenseUnbindAddon", { addonId: params.addonId })
        : "",
      params.licenseKey
        ? t("support.tickets.new.descriptionLicenseUnbindLicenseKey", {
            licenseKeyMasked: params.licenseKey,
          })
        : "",
      params.email ? t("support.tickets.new.descriptionLicenseUnbindEmail", { email: params.email }) : "",
    ];
    return {
      message: parts.filter(Boolean).join("\n"),
      type: "license_unbind_request",
      module: "other",
    };
  }

  if (params.query) {
    return {
      message: t("support.tickets.new.descriptionQuestionNoHit", { query: params.query }),
      type: "question",
      module: "other",
    };
  }

  return { message: "", type: "question", module: "other" };
}

export function SupportTicketsPageClient({ tickets, showSuccess }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const createParam = searchParams.get("create");
  const queryParam = searchParams.get("q");
  const typeParam = searchParams.get("type");
  const addonIdParam = searchParams.get("addon_id");
  const licenseKeyParam = searchParams.get("license_key_masked");
  const emailParam = searchParams.get("user_email");

  const prefilled = useMemo(
    () =>
      buildPrefilledMessage(t, {
        query: queryParam,
        type: typeParam,
        addonId: addonIdParam,
        licenseKey: licenseKeyParam,
        email: emailParam,
      }),
    [t, queryParam, typeParam, addonIdParam, licenseKeyParam, emailParam],
  );

  const [createOpen, setCreateOpen] = useState(createParam === "1");

  const handleCreateOpenChange = (open: boolean) => {
    setCreateOpen(open);
    if (!open && createParam === "1") {
      router.replace("/support/tickets");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col space-y-6">
      {showSuccess ? (
        <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] p-4 text-[var(--status-ok-fg)]">
          {t("support.tickets.submit_success")}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ShellPageTitle title={t("support.tickets.title")} />
        <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1 size-4" />
          {t("support.tickets.new.title")}
        </Button>
      </div>

      <SupportTicketsListClient tickets={tickets} onCreateClick={() => setCreateOpen(true)} />

      <SupportTicketCreateDialog
        open={createOpen}
        onOpenChange={handleCreateOpenChange}
        initialMessage={prefilled.message}
        ticketType={prefilled.type}
        ticketModule={prefilled.module}
      />
    </div>
  );
}
