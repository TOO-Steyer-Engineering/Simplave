"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { MAIL_CONNECT_OPTIONS, type MailConnectOptionId } from "@/lib/mail/provider-catalog";
import { cn } from "@/lib/utils";

import { MailProviderIcon } from "./MailProviderIcons";

type MailProviderPickerProps = {
  onSelect: (id: MailConnectOptionId) => void;
  busyId?: MailConnectOptionId | null;
  connectedId?: MailConnectOptionId | null;
  /** Hervorhebung ohne bestehende Verbindung (z. B. nach OAuth-Fehler). */
  selectedId?: MailConnectOptionId | null;
  /** Teilmenge der Katalog-Optionen (Standard: alle). */
  optionIds?: MailConnectOptionId[];
  /** "lg" = größere Kacheln/Icons, füllt die Rasterzeilen (für den Einrichtungs-Dialog). */
  size?: "default" | "lg";
  className?: string;
};

export function MailProviderPicker({
  onSelect,
  busyId,
  connectedId,
  selectedId,
  optionIds,
  size = "default",
  className,
}: MailProviderPickerProps) {
  const { t } = useI18n();
  const lg = size === "lg";

  const visibleOptions = optionIds?.length
    ? MAIL_CONNECT_OPTIONS.filter((option) => optionIds.includes(option.id))
    : MAIL_CONNECT_OPTIONS;

  return (
    <div
      className={cn(
        "grid",
        lg ? "gap-4 auto-rows-fr" : "gap-3",
        visibleOptions.length === 1 ? "mx-auto max-w-[9.5rem] grid-cols-1" : "grid-cols-2 sm:grid-cols-4",
        className,
      )}
    >
      {visibleOptions.map((option) => {
        const busy = busyId === option.id;
        const connected = connectedId === option.id;
        const selected = !connected && selectedId === option.id;
        const highlighted = connected || selected || busy;
        return (
          <button
            key={option.id}
            type="button"
            disabled={Boolean(busyId && !busy)}
            onClick={() => onSelect(option.id)}
            className={cn(
              "flex h-full flex-col items-center justify-center rounded-lg border-2 text-center transition-colors",
              lg ? "gap-3 p-5" : "gap-2 p-3",
              "hover:border-[var(--theme-brand-primary)] hover:bg-[var(--theme-brand-callout-bg)] disabled:cursor-not-allowed disabled:opacity-50",
              !highlighted && "border-border bg-card",
              selected &&
                "border-transparent bg-[var(--theme-tint)] text-[var(--theme-ink)]",
              connected &&
                "border-transparent bg-[var(--theme-tint)] text-[var(--theme-ink)]",
              busy &&
                "border-transparent bg-[var(--theme-tint)] text-[var(--theme-ink)]",
            )}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-xl bg-muted/40",
                lg ? "size-16" : "size-11",
              )}
            >
              <MailProviderIcon icon={option.icon} className={lg ? "size-10" : "size-7"} />
            </span>
            <span className={cn("font-medium leading-tight", lg ? "text-sm" : "text-xs")}>
              {t(option.labelKey)}
            </span>
            {!(connected || selected) ? (
              <span className={cn("leading-tight text-muted-foreground", lg ? "text-xs" : "text-[10px]")}>
                {t(option.subKey)}
              </span>
            ) : null}
            {connected ? (
              <span
                className={cn(
                  "font-semibold text-[var(--theme-brand-primary)]",
                  lg ? "text-xs" : "text-[10px]",
                )}
              >
                {t("mail.settings.oauthConnectedShort")}
              </span>
            ) : selected ? (
              <span
                className={cn(
                  "font-semibold text-[var(--theme-brand-primary)]",
                  lg ? "text-xs" : "text-[10px]",
                )}
              >
                {t("mail.settings.oauthSelectedShort")}
              </span>
            ) : busy ? (
              <span
                className={cn(
                  "font-semibold text-[var(--theme-brand-primary)]",
                  lg ? "text-xs" : "text-[10px]",
                )}
              >
                {t("mail.settings.connecting")}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
