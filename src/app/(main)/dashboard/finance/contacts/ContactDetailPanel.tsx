"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FinanceContactEmailLink,
  FinanceContactPhoneLink,
  FinanceContactWebsiteLink,
} from "@/components/finance/FinanceContactFieldLinks";
import { FinanceContactIconLinks } from "@/components/finance/FinancePartyListCells";
import { Badge } from "@/components/ui/badge";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import type { ContactDetailPayload } from "@/lib/finance/load-contact-detail.server";
import type { ContactDetailTab } from "@/lib/finance/partners-contacts-hub-url";
import { partnersCustomersHubUrl } from "@/lib/finance/partners-customers-hub-url";
import { partnersVendorsHubUrl } from "@/lib/finance/partners-vendors-hub-url";
import { updatePartnerContact } from "./actions";
import {
  CONTACT_HUB_PANEL_HEAD_CLASS,
  ContactDetailContextTabs,
} from "./ContactDetailContextTabs";

const CORE_FORM_ID = "partners-contact-detail-core";

type CoreDraft = {
  name: string;
  email: string;
  phone: string;
  website: string;
  role: string;
};

function coreDraftFromPayload(data: ContactDetailPayload): CoreDraft {
  const c = data.contact;
  return {
    name: c.name ?? "",
    email: c.email ?? "",
    phone: c.phone ?? "",
    website: c.website ?? "",
    role: c.role ?? "",
  };
}

type Props = {
  data: ContactDetailPayload | null;
  tab: ContactDetailTab;
  onTabChange: (tab: ContactDetailTab) => void;
  onBack?: () => void;
  canWrite?: boolean;
};

export function ContactDetailPanel({
  data,
  tab,
  onTabChange,
  onBack,
  canWrite = false,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const baseline = useMemo(
    () => (data ? coreDraftFromPayload(data) : null),
    [data],
  );
  const [draft, setDraft] = useState<CoreDraft | null>(baseline);

  useEffect(() => {
    setDraft(baseline);
    setSaveError(null);
  }, [baseline]);

  if (!data || !draft || !baseline) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyTitle>{t("finance.partners.selectContact")}</EmptyTitle>
          <EmptyDescription>{t("finance.partners.selectContactHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const { contact } = data;
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const showSaveBar = canWrite && tab === "core";

  const partyTypeLabel =
    contact.partyType === "customer"
      ? t("financeContacts.typeCustomer")
      : contact.partyType === "vendor"
        ? t("financeContacts.typeVendor")
        : t("financeContacts.typeFree");

  const partyHref =
    contact.partyType === "customer" && contact.partyId
      ? partnersCustomersHubUrl({ customerId: contact.partyId, detailTab: "core" })
      : contact.partyType === "vendor" && contact.partyId
        ? partnersVendorsHubUrl({ vendorId: contact.partyId, detailTab: "core" })
        : null;

  function patchDraft<K extends keyof CoreDraft>(key: K, value: CoreDraft[K]) {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function handleSave() {
    if (!canWrite || !draft || !dirty) return;
    setSaveError(null);
    startTransition(async () => {
      try {
        await updatePartnerContact({
          originalPartyType: contact.partyType,
          partyType: contact.partyType,
          partyId: contact.partyId,
          id: contact.id,
          name: draft.name,
          email: draft.email || null,
          phone: draft.phone || null,
          website: draft.website || null,
          role: draft.role || null,
          organization: contact.organization,
          notes: contact.notes,
          isPrimary: contact.isPrimary,
        });
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : t("common.error"));
      }
    });
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <header className={CONTACT_HUB_PANEL_HEAD_CLASS}>
        {onBack ? (
          <BackButton aria-label={t("common.back")} onClick={onBack} />
        ) : null}
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">
          {draft.name || contact.name}
        </h2>
        {(draft.email.trim() || draft.phone.trim() || draft.website.trim()) ? (
          <FinanceContactIconLinks
            email={draft.email}
            phone={draft.phone}
            website={draft.website}
            className="shrink-0"
          />
        ) : null}
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <div className="mb-4">
          <ContactDetailContextTabs placement="panel" tab={tab} onTabChange={onTabChange} />
        </div>

        {tab === "core" ? (
          canWrite ? (
            <form
              id={CORE_FORM_ID}
              className="ui-section p-4"
              onSubmit={(event) => {
                event.preventDefault();
                handleSave();
              }}
            >
              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.id")}</span>
                  <p className="font-mono text-xs font-medium leading-8">
                    {contact.contactNumber ?? "—"}
                  </p>
                </div>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.name")}</span>
                  <Input
                    required
                    value={draft.name}
                    onChange={(e) => patchDraft("name", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.email")}</span>
                  <Input
                    type="email"
                    value={draft.email}
                    onChange={(e) => patchDraft("email", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">{t("common.phone")}</span>
                  <Input
                    value={draft.phone}
                    onChange={(e) => patchDraft("phone", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("company.profile.masterData.website")}
                  </span>
                  <Input
                    value={draft.website}
                    onChange={(e) => patchDraft("website", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeCustomers.contactRole")}
                  </span>
                  <Input
                    value={draft.role}
                    onChange={(e) => patchDraft("role", e.target.value)}
                  />
                </label>
                <div className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeContacts.partyType")}
                  </span>
                  <p className="font-medium leading-8">
                    <Badge
                      variant={
                        contact.partyType === "free"
                          ? "neutral"
                          : contact.partyType === "customer"
                            ? "default"
                            : "secondary"
                      }
                    >
                      {partyTypeLabel}
                    </Badge>
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeContacts.linkedCompany")}
                  </span>
                  <p className="font-medium leading-8">
                    {partyHref && contact.partyName ? (
                      <Link href={partyHref} className="ui-link">
                        {contact.partyName}
                      </Link>
                    ) : contact.organization?.trim() ? (
                      contact.organization
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
                {contact.partyType !== "free" ? (
                  <div className="space-y-1">
                    <span className="text-[var(--shell-text-muted)]">
                      {t("financeContacts.primaryBadge")}
                    </span>
                    <p className="font-medium leading-8">
                      {contact.isPrimary ? (
                        <Badge variant="default">{t("financeContacts.primaryBadge")}</Badge>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                ) : null}
              </div>
            </form>
          ) : (
            <div className="ui-section p-4">
              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-[var(--shell-text-muted)]">{t("common.id")}</span>
                  <p className="font-mono text-xs font-medium">{contact.contactNumber ?? "—"}</p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">{t("common.name")}</span>
                  <p className="font-medium">{contact.name}</p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">{t("common.email")}</span>
                  <p className="font-medium">
                    <FinanceContactEmailLink email={contact.email} />
                  </p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">{t("common.phone")}</span>
                  <p className="font-medium">
                    <FinanceContactPhoneLink phone={contact.phone} />
                  </p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">
                    {t("company.profile.masterData.website")}
                  </span>
                  <p className="font-medium">
                    <FinanceContactWebsiteLink website={contact.website} />
                  </p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeCustomers.contactRole")}
                  </span>
                  <p className="font-medium">{contact.role ?? "—"}</p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeContacts.partyType")}
                  </span>
                  <p className="font-medium">
                    <Badge
                      variant={
                        contact.partyType === "free"
                          ? "neutral"
                          : contact.partyType === "customer"
                            ? "default"
                            : "secondary"
                      }
                    >
                      {partyTypeLabel}
                    </Badge>
                  </p>
                </div>
                <div>
                  <span className="text-[var(--shell-text-muted)]">
                    {t("financeContacts.linkedCompany")}
                  </span>
                  <p className="font-medium">
                    {partyHref && contact.partyName ? (
                      <Link href={partyHref} className="ui-link">
                        {contact.partyName}
                      </Link>
                    ) : contact.organization?.trim() ? (
                      contact.organization
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
                {contact.partyType !== "free" ? (
                  <div>
                    <span className="text-[var(--shell-text-muted)]">
                      {t("financeContacts.primaryBadge")}
                    </span>
                    <p className="font-medium">
                      {contact.isPrimary ? (
                        <Badge variant="default">{t("financeContacts.primaryBadge")}</Badge>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          )
        ) : null}

        {tab === "notes" ? (
          <div className="ui-section p-4">
            {contact.partyType === "free" && contact.notes?.trim() ? (
              <p className="whitespace-pre-wrap text-sm">{contact.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{t("financeContacts.notes")}: —</p>
            )}
          </div>
        ) : null}
      </div>
      {showSaveBar ? (
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-4 py-3">
          {saveError ? (
            <p className="mr-auto text-sm text-destructive" role="alert">
              {saveError}
            </p>
          ) : null}
          <Button
            type="submit"
            form={CORE_FORM_ID}
            size="sm"
            disabled={!dirty || pending}
          >
            {pending ? t("common.saving") : t("common.save")}
          </Button>
        </footer>
      ) : null}
    </section>
  );
}
