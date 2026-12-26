"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { generateDunningDraft } from "@/lib/ai/generate-dunning-draft";
import { dunningDraftsForCustomer } from "@/lib/ai/dunning-drafts-for-customer";
import { summarizeDunningLevelAvailability } from "@/lib/ai/dunning-queue-briefing";
import { useT } from "@/i18n/useT";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import { AiDraftReviewList } from "./AiDraftReviewList";
import { MailHandoffCard } from "./task/MailHandoffCard";
import type { AiDraftView } from "./ai-draft-view";

export type DunningCustomerOption = {
  customerId: string;
  customerName: string;
  openCount: number;
  suggestedNextLevel: number;
  sentDunningCount: number;
  maxSentDunningLevel: number;
};

const ERROR_KEYS = [
  "forbidden",
  "ai_disabled_for_tenant",
  "customer_required",
  "no_dunning_items",
  "llm_disabled",
  "llm_not_internal_host",
  "llm_timeout",
  "llm_network",
] as const;

function dunningLevelKey(level: number): string {
  return `dashboard.aiAssistant.dunning.levels.${level}` as const;
}

export function AiDunningPanel({
  customers,
  drafts,
  hideIntro = false,
}: {
  customers: DunningCustomerOption[];
  drafts: AiDraftView[];
  hideIntro?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const levelAvailability = useMemo(
    () => summarizeDunningLevelAvailability(customers),
    [customers],
  );
  const [selectedLevel, setSelectedLevel] = useState<number>(
    () => levelAvailability[0]?.level ?? 1,
  );
  const filteredCustomers = useMemo(
    () => customers.filter((customer) => customer.suggestedNextLevel === selectedLevel),
    [customers, selectedLevel],
  );
  const [customerId, setCustomerId] = useState(() => filteredCustomers[0]?.customerId ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [handoff, setHandoff] = useState<{
    draftId: string;
    customerId: string;
    dunningLevel: number;
    customerName: string;
  } | null>(null);

  useEffect(() => {
    if (
      levelAvailability.length > 0 &&
      !levelAvailability.some((entry) => entry.level === selectedLevel)
    ) {
      setSelectedLevel(levelAvailability[0]!.level);
    }
  }, [levelAvailability, selectedLevel]);

  useEffect(() => {
    if (filteredCustomers.length === 0) {
      setCustomerId("");
      return;
    }
    if (!filteredCustomers.some((customer) => customer.customerId === customerId)) {
      setCustomerId(filteredCustomers[0]!.customerId);
    }
  }, [filteredCustomers, customerId]);

  const selectedCustomer = customers.find((customer) => customer.customerId === customerId);
  const level = selectedCustomer?.suggestedNextLevel ?? selectedLevel;
  const visibleDrafts = useMemo(
    () => dunningDraftsForCustomer(drafts, customerId),
    [drafts, customerId],
  );

  const prepareInput = useMemo(
    () =>
      handoff
        ? {
            kind: "dunning" as const,
            customerId: handoff.customerId,
            dunningLevel: handoff.dunningLevel,
            draftId: handoff.draftId,
            customerName: handoff.customerName,
          }
        : null,
    [handoff],
  );

  function resolveError(code: string) {
    if ((ERROR_KEYS as readonly string[]).includes(code)) {
      return t(`dashboard.aiAssistant.dunning.errors.${code}`);
    }
    return t("dashboard.aiAssistant.shared.errorPrefix", { error: code });
  }

  function generate() {
    setMessage(null);
    setIsError(false);
    setHandoff(null);
    startTransition(async () => {
      const res = await generateDunningDraft({ customerId, level });
      if (!res.ok) {
        setIsError(true);
        setMessage(resolveError(res.error));
        setHandoff(null);
        return;
      }
      const customer = customers.find((c) => c.customerId === customerId);
      setHandoff({
        draftId: res.draftId,
        customerId,
        dunningLevel: level,
        customerName: customer?.customerName ?? "",
      });
      setMessage(t("dashboard.aiAssistant.shared.draftCreated"));
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {hideIntro ? null : (
        <div>
          <h2 className="text-lg font-semibold">{t("dashboard.aiAssistant.dunning.title")}</h2>
          <p className="text-sm text-[var(--shell-text-secondary)]">
            {t("dashboard.aiAssistant.dunning.description")}
          </p>
        </div>
      )}

      {customers.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">
          {t("dashboard.aiAssistant.dunning.emptyCustomers")}
        </p>
      ) : (
        <div className="space-y-4">
          <div className={formDialogFieldStackClass}>
            <span className="block text-xs font-medium text-[var(--shell-text-primary)]">
              {t("dashboard.aiAssistant.dunning.availableLevelsLabel")}
            </span>
            <div className="flex flex-wrap gap-2">
              {levelAvailability.map((entry) => (
                <Button
                  key={entry.level}
                  type="button"
                  size="sm"
                  variant={selectedLevel === entry.level ? "default" : "outline"}
                  className="h-8 max-w-full whitespace-normal text-left"
                  onClick={() => setSelectedLevel(entry.level)}
                >
                  <span>{t(dunningLevelKey(entry.level))}</span>
                  <span className="ml-1 tabular-nums text-[11px] opacity-80">
                    ({entry.customerCount})
                  </span>
                </Button>
              ))}
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <p className="text-sm text-[var(--shell-text-muted)]">
              {t("dashboard.aiAssistant.dunning.noCustomersForLevel")}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className={`md:col-span-2 ${formDialogFieldStackClass}`}>
                <label className="block text-xs font-medium text-[var(--shell-text-primary)]">
                  {t("dashboard.aiAssistant.dunning.customerLabel")}
                </label>
                <NativeSelect
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setHandoff(null);
                  }}
                  className={formDialogControlClass}
                >
                  {filteredCustomers.map((customer) => (
                    <option key={customer.customerId} value={customer.customerId}>
                      {t("dashboard.aiAssistant.dunning.customerOption", {
                        name: customer.customerName,
                        count: customer.openCount,
                      })}
                    </option>
                  ))}
                </NativeSelect>
                {selectedCustomer ? (
                  <p className="text-xs text-muted-foreground">
                    {t("dashboard.aiAssistant.dunning.autoLevelHint", {
                      level: selectedCustomer.suggestedNextLevel,
                      levelLabel: t(dunningLevelKey(selectedCustomer.suggestedNextLevel)),
                    })}
                  </p>
                ) : null}
              </div>
              <div className={cn(formDialogFieldStackClass, "justify-end md:pt-6")}>
                <Button
                  variant="default"
                  size="sm"
                  type="button"
                  disabled={pending || !customerId}
                  onClick={generate}
                >
                  {pending
                    ? t("dashboard.aiAssistant.dunning.generating")
                    : t("dashboard.aiAssistant.dunning.generate")}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {message ? (
        <p className={`text-sm ${isError ? "text-[var(--status-bad-fg)]" : "text-[var(--status-ok-fg)]"}`}>
          {message}
        </p>
      ) : null}

      {prepareInput && prepareInput.customerId === customerId ? (
        <MailHandoffCard
          prepareInput={prepareInput}
          onDecline={() => setHandoff(null)}
          onOpened={() => setHandoff(null)}
        />
      ) : null}

      <AiDraftReviewList
        drafts={visibleDrafts}
        emptyLabel={t("dashboard.aiAssistant.dunning.emptyDraftsForCustomer")}
      />
    </div>
  );
}
