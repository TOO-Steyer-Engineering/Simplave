"use client";

import { useRouter } from "next/navigation";
import { Copy, Mail, MapPin, Pencil, Phone, Plus, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import {
  deletePartyAddress,
  deletePartyBankAccount,
  deletePartyContact,
  loadPartyMasterData,
  savePartyAddress,
  savePartyBankAccount,
  savePartyContact,
  setDefaultPartyBankAccount,
  setPartyMainAddress,
  setPrimaryPartyContact,
  type PartyAddressRecord,
  type PartyBankAccountRecord,
  type PartyContactRecord,
  type PartyMasterData,
} from "@/app/(main)/dashboard/finance/_actions/party-master-data";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { AppTableContextRow } from "@/components/ui/list-table-row-context-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { PARTY_ADDRESS_ENTRY_TYPES, type PartyAddressEntryType, type PartyEntityType } from "@/lib/finance/party-address";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { appToast } from "@/lib/ui/app-toast";

/**
 * Adressen, Bankverbindungen und Kontakte direkt beim Lieferanten/Kunden: anlegen, bearbeiten,
 * als Standard setzen und löschen, per Knopf oder Rechtsklick (am Handy: lange drücken).
 */

type Props = { entityType: PartyEntityType; entityId: string };

/** Lädt die Stammdaten; `reload` nach jeder Änderung (und router.refresh für das Stammdaten-Formular). */
export function usePartyMasterData(entityType: PartyEntityType, entityId: string) {
  const [data, setData] = useState<PartyMasterData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!entityId) return;
    const result = await loadPartyMasterData(entityType, entityId).catch(() => null);
    if (!result || !result.ok) {
      setError(result?.error ?? "financeParty.master.loadFailed");
      return;
    }
    setError(null);
    setData(result.data);
  }, [entityType, entityId]);
  useEffect(() => {
    setData(null);
    void reload();
  }, [reload]);
  return { data, error, reload };
}

function copyText(text: string, done: string) {
  if (!navigator.clipboard) return;
  void navigator.clipboard.writeText(text).then(
    () => appToast.success(done),
    () => undefined,
  );
}

function SectionShell({
  title,
  addLabel,
  onAdd,
  canWrite,
  children,
}: {
  title: string;
  addLabel: string;
  onAdd: () => void;
  canWrite: boolean;
  children: ReactNode;
}) {
  return (
    <div className="ui-section p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {canWrite ? (
          <Button type="button" size="sm" variant="outline" onClick={onAdd} data-party-add>
            <Plus className="size-4" aria-hidden />
            {addLabel}
          </Button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function useMutation(reload: () => Promise<void>) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (action: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) => {
      setBusy(true);
      const result = await action().catch(() => ({ ok: false as const, error: "financeParty.master.saveFailed" }));
      setBusy(false);
      if (!result.ok) {
        appToast.error(t(result.error));
        return false;
      }
      appToast.success(success);
      await reload();
      router.refresh();
      return true;
    },
    [reload, router, t],
  );
  return { busy, run };
}

// ── Adressen ────────────────────────────────────────────────────────────────

type AddressDraft = Omit<PartyAddressRecord, "id"> & { id: string | null };

const emptyAddress = (type: PartyAddressEntryType): AddressDraft => ({
  id: null,
  type,
  company_name: "",
  attention: "",
  street: "",
  street2: "",
  postal_code: "",
  city: "",
  region: "",
  country_code: "DE",
});

function addressLines(a: PartyAddressRecord): string[] {
  return [
    a.company_name ?? "",
    a.attention ?? "",
    a.street,
    a.street2 ?? "",
    `${a.postal_code} ${a.city}`.trim(),
    a.region ?? "",
    a.country_code,
  ].filter((line) => line.trim().length > 0);
}

export function PartyAddressesSection({ entityType, entityId }: Props) {
  const t = useT();
  const { data, reload } = usePartyMasterData(entityType, entityId);
  const { busy, run } = useMutation(reload);
  const [draft, setDraft] = useState<AddressDraft | null>(null);
  const [deleting, setDeleting] = useState<PartyAddressRecord | null>(null);
  const canWrite = Boolean(data?.canWrite);
  const typeLabel = (type: string) =>
    ({
      main: t("financeParty.address.tabMain"),
      billing: t("financeParty.address.tabBilling"),
      shipping: t("financeParty.address.tabShipping"),
      other: t("financeParty.address.typeOther"),
    })[type] ?? type;

  function nextFreeType(): PartyAddressEntryType {
    const used = new Set((data?.addresses ?? []).map((a) => a.type));
    return (["main", "billing", "shipping"] as const).find((type) => !used.has(type)) ?? "other";
  }

  function actionsFor(address: PartyAddressRecord): AppContextMenuAction[] {
    return [
      { id: "edit", label: t("financeParty.master.edit"), icon: <Pencil />, hidden: !canWrite, onSelect: () => setDraft({ ...address }) },
      {
        id: "main",
        label: t("financeParty.master.setMainAddress"),
        icon: <Star />,
        hidden: !canWrite || address.type === "main",
        onSelect: () => void run(() => setPartyMainAddress(entityType, entityId, address.id), t("financeParty.master.saved")),
      },
      {
        id: "copy",
        label: t("financeParty.master.copyAddress"),
        icon: <Copy />,
        separatorBefore: true,
        onSelect: () => copyText(addressLines(address).join("\n"), t("financeParty.master.copied")),
      },
      {
        id: "map",
        label: t("financeParty.master.openMap"),
        icon: <MapPin />,
        onSelect: () =>
          window.open(
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLines(address).join(", "))}`,
            "_blank",
            "noopener",
          ),
      },
      {
        id: "delete",
        label: t("financeParty.master.delete"),
        icon: <Trash2 />,
        variant: "destructive",
        separatorBefore: true,
        hidden: !canWrite,
        onSelect: () => setDeleting(address),
      },
    ];
  }

  return (
    <SectionShell
      title={t("financeParty.master.addresses")}
      addLabel={t("financeParty.address.addAddress")}
      canWrite={canWrite}
      onAdd={() => setDraft(emptyAddress(nextFreeType()))}
    >
      {!data ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeParty.master.loading")}</p>
      ) : data.addresses.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeParty.address.none")}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-party-addresses>
          {data.addresses.map((address) => (
            <AppContextMenuSurface
              key={address.id}
              actions={actionsFor(address)}
              render={
                <div
                  className="group relative cursor-default rounded-[5px] border border-border p-3 text-sm select-text hover:bg-muted/30"
                  onDoubleClick={() => canWrite && setDraft({ ...address })}
                  data-party-address={address.type}
                />
              }
            >
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {typeLabel(address.type)}
                {address.type === "main" ? <Badge variant="secondary">{t("financeParty.master.default")}</Badge> : null}
              </p>
              {addressLines(address).map((line, index) => (
                <p key={index} className="m-0">
                  {line}
                </p>
              ))}
              {canWrite ? (
                <button
                  type="button"
                  className="absolute top-2 right-2 rounded p-1 text-[var(--shell-text-muted)] opacity-70 hover:bg-muted hover:opacity-100"
                  aria-label={t("financeParty.master.edit")}
                  onClick={() => setDraft({ ...address })}
                >
                  <Pencil className="size-3.5" aria-hidden />
                </button>
              ) : null}
            </AppContextMenuSurface>
          ))}
        </div>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && !busy && setDraft(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("financeParty.master.editAddress") : t("financeParty.address.addAddress")}</DialogTitle>
          </DialogHeader>
          {draft ? (
            <form
              id="party-address-form"
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void run(
                  () => savePartyAddress({ ...draft, entityType, entityId }),
                  t("financeParty.master.saved"),
                ).then((ok) => ok && setDraft(null));
              }}
            >
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pa-type">{t("financeParty.master.addressType")}</Label>
                <NativeSelect
                  id="pa-type"
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value as PartyAddressEntryType })}
                >
                  {PARTY_ADDRESS_ENTRY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {typeLabel(type)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pa-company">{t("financeParty.master.companyOrLabel")}</Label>
                <Input id="pa-company" value={draft.company_name ?? ""} onChange={(e) => setDraft({ ...draft, company_name: e.target.value })} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pa-attention">{t("financeParty.address.attention")}</Label>
                <Input
                  id="pa-attention"
                  value={draft.attention ?? ""}
                  placeholder={t("financeParty.address.attentionPlaceholder")}
                  onChange={(e) => setDraft({ ...draft, attention: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pa-street">{t("financeParty.address.street")} *</Label>
                <Input id="pa-street" required value={draft.street} onChange={(e) => setDraft({ ...draft, street: e.target.value })} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pa-street2">{t("financeParty.address.street2")}</Label>
                <Input id="pa-street2" value={draft.street2 ?? ""} onChange={(e) => setDraft({ ...draft, street2: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pa-postal">{t("financeParty.address.postalCode")} *</Label>
                <Input id="pa-postal" required value={draft.postal_code} onChange={(e) => setDraft({ ...draft, postal_code: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pa-city">{t("financeParty.address.city")} *</Label>
                <Input id="pa-city" required value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pa-region">{t("financeParty.address.region")}</Label>
                <Input id="pa-region" value={draft.region ?? ""} onChange={(e) => setDraft({ ...draft, region: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pa-country">{t("financeParty.address.country")} *</Label>
                <CountryCombobox
                  id="pa-country"
                  value={draft.country_code}
                  onChange={(next) => setDraft({ ...draft, country_code: next })}
                  ariaLabel={t("financeParty.address.country")}
                />
              </div>
            </form>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="party-address-form" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FinanceStatusConfirmDialog
        open={deleting !== null}
        busy={busy}
        title={t("financeParty.master.deleteAddressTitle")}
        description={deleting ? addressLines(deleting).join(", ") : ""}
        confirmLabel={t("financeParty.master.delete")}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void run(() => deletePartyAddress(entityType, entityId, deleting.id), t("financeParty.master.deleted")).then(
            () => setDeleting(null),
          );
        }}
      />
    </SectionShell>
  );
}

// ── Bankverbindungen ─────────────────────────────────────────────────────────

type BankDraft = Omit<PartyBankAccountRecord, "id"> & { id: string | null };

const emptyBank = (): BankDraft => ({
  id: null,
  label: "",
  iban: "",
  bic: "",
  account_holder: "",
  bank_name: "",
  currency_code: "",
  is_default: false,
});

function formatIban(iban: string): string {
  return iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();
}

export function PartyBankAccountsSection({ entityType, entityId }: Props) {
  const t = useT();
  const { data, reload } = usePartyMasterData(entityType, entityId);
  const { busy, run } = useMutation(reload);
  const [draft, setDraft] = useState<BankDraft | null>(null);
  const [deleting, setDeleting] = useState<PartyBankAccountRecord | null>(null);
  const canWrite = Boolean(data?.canWrite);

  function actionsFor(account: PartyBankAccountRecord): AppContextMenuAction[] {
    return [
      { id: "edit", label: t("financeParty.master.edit"), icon: <Pencil />, hidden: !canWrite, onSelect: () => setDraft({ ...account }) },
      {
        id: "default",
        label: t("financeParty.master.setDefault"),
        icon: <Star />,
        hidden: !canWrite || account.is_default,
        onSelect: () => void run(() => setDefaultPartyBankAccount(entityType, entityId, account.id), t("financeParty.master.saved")),
      },
      {
        id: "copy-iban",
        label: t("financeParty.master.copyIban"),
        icon: <Copy />,
        separatorBefore: true,
        onSelect: () => copyText(account.iban, t("financeParty.master.copied")),
      },
      {
        id: "copy-all",
        label: t("financeParty.master.copyBank"),
        icon: <Copy />,
        onSelect: () =>
          copyText(
            [account.account_holder, formatIban(account.iban), account.bic, account.bank_name].filter(Boolean).join("\n"),
            t("financeParty.master.copied"),
          ),
      },
      {
        id: "delete",
        label: t("financeParty.master.delete"),
        icon: <Trash2 />,
        variant: "destructive",
        separatorBefore: true,
        hidden: !canWrite,
        onSelect: () => setDeleting(account),
      },
    ];
  }

  return (
    <SectionShell
      title={t("financeParty.master.bankAccounts")}
      addLabel={t("financeParty.master.addBank")}
      canWrite={canWrite}
      onAdd={() => setDraft(emptyBank())}
    >
      {!data ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeParty.master.loading")}</p>
      ) : data.bankAccounts.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeParty.master.noBank")}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2" data-party-banks>
          {data.bankAccounts.map((account) => (
            <AppContextMenuSurface
              key={account.id}
              actions={actionsFor(account)}
              render={
                <div
                  className="relative cursor-default rounded-[5px] border border-border p-3 text-sm select-text hover:bg-muted/30"
                  onDoubleClick={() => canWrite && setDraft({ ...account })}
                  data-party-bank={account.is_default ? "default" : "other"}
                />
              }
            >
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {account.label || account.bank_name || t("financeParty.master.bankAccount")}
                {account.currency_code ? <span className="font-normal normal-case">· {account.currency_code}</span> : null}
                {account.is_default ? <Badge variant="secondary">{t("financeParty.master.default")}</Badge> : null}
              </p>
              <p className="m-0 font-mono text-[13px]">{formatIban(account.iban)}</p>
              {account.bic ? <p className="m-0 text-xs text-[var(--shell-text-secondary)]">BIC {account.bic}</p> : null}
              {account.account_holder ? (
                <p className="m-0 text-xs text-[var(--shell-text-secondary)]">
                  {t("financeParty.master.holder")}: {account.account_holder}
                </p>
              ) : null}
              {canWrite ? (
                <button
                  type="button"
                  className="absolute top-2 right-2 rounded p-1 text-[var(--shell-text-muted)] opacity-70 hover:bg-muted hover:opacity-100"
                  aria-label={t("financeParty.master.edit")}
                  onClick={() => setDraft({ ...account })}
                >
                  <Pencil className="size-3.5" aria-hidden />
                </button>
              ) : null}
            </AppContextMenuSurface>
          ))}
        </div>
      )}
      {entityType === "vendor" ? (
        <p className="mt-3 mb-0 text-xs text-[var(--shell-text-muted)]">{t("financeParty.master.bankDefaultHint")}</p>
      ) : null}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && !busy && setDraft(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("financeParty.master.editBank") : t("financeParty.master.addBank")}</DialogTitle>
          </DialogHeader>
          {draft ? (
            <form
              id="party-bank-form"
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void run(() => savePartyBankAccount({ ...draft, entityType, entityId }), t("financeParty.master.saved")).then(
                  (ok) => ok && setDraft(null),
                );
              }}
            >
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pb-iban">IBAN *</Label>
                <Input
                  id="pb-iban"
                  required
                  autoComplete="off"
                  value={draft.iban}
                  onChange={(e) => setDraft({ ...draft, iban: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pb-bic">BIC</Label>
                <Input id="pb-bic" value={draft.bic ?? ""} onChange={(e) => setDraft({ ...draft, bic: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pb-currency">{t("financeParty.master.currency")}</Label>
                <CurrencyCombobox
                  id="pb-currency"
                  allowEmpty
                  value={draft.currency_code ?? ""}
                  onChange={(next) => setDraft({ ...draft, currency_code: next })}
                  ariaLabel={t("financeParty.master.currency")}
                />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pb-holder">{t("financeParty.master.holder")}</Label>
                <Input
                  id="pb-holder"
                  value={draft.account_holder ?? ""}
                  onChange={(e) => setDraft({ ...draft, account_holder: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pb-bank">{t("financeParty.master.bankName")}</Label>
                <Input id="pb-bank" value={draft.bank_name ?? ""} onChange={(e) => setDraft({ ...draft, bank_name: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pb-label">{t("financeParty.address.label")}</Label>
                <Input
                  id="pb-label"
                  value={draft.label ?? ""}
                  placeholder={t("financeParty.master.bankLabelPlaceholder")}
                  onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <Checkbox checked={draft.is_default} onCheckedChange={(v) => setDraft({ ...draft, is_default: v === true })} />
                {t("financeParty.master.useAsDefault")}
              </label>
            </form>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="party-bank-form" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FinanceStatusConfirmDialog
        open={deleting !== null}
        busy={busy}
        title={t("financeParty.master.deleteBankTitle")}
        description={deleting ? formatIban(deleting.iban) : ""}
        confirmLabel={t("financeParty.master.delete")}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void run(() => deletePartyBankAccount(entityType, entityId, deleting.id), t("financeParty.master.deleted")).then(
            () => setDeleting(null),
          );
        }}
      />
    </SectionShell>
  );
}

// ── Kontakte ────────────────────────────────────────────────────────────────

type ContactDraft = Omit<PartyContactRecord, "id"> & { id: string | null };

const emptyContact = (): ContactDraft => ({
  id: null,
  name: "",
  salutation: "",
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  mobile: "",
  role: "",
  department: "",
  notes: "",
  is_primary: false,
});

export function PartyContactsSection({ entityType, entityId }: Props) {
  const t = useT();
  const { data, reload } = usePartyMasterData(entityType, entityId);
  const { busy, run } = useMutation(reload);
  const [draft, setDraft] = useState<ContactDraft | null>(null);
  const [deleting, setDeleting] = useState<PartyContactRecord | null>(null);
  const canWrite = Boolean(data?.canWrite);

  function actionsFor(contact: PartyContactRecord): AppContextMenuAction[] {
    return [
      { id: "edit", label: t("financeParty.master.edit"), icon: <Pencil />, hidden: !canWrite, onSelect: () => setDraft({ ...contact }) },
      {
        id: "primary",
        label: t("financeParty.master.setPrimaryContact"),
        icon: <Star />,
        hidden: !canWrite || contact.is_primary,
        onSelect: () => void run(() => setPrimaryPartyContact(entityType, entityId, contact.id), t("financeParty.master.saved")),
      },
      {
        id: "mail",
        label: t("financeParty.master.writeMail"),
        icon: <Mail />,
        separatorBefore: true,
        hidden: !contact.email,
        onSelect: () => {
          window.location.href = `mailto:${contact.email}`;
        },
      },
      {
        id: "call",
        label: t("financeParty.master.call"),
        icon: <Phone />,
        hidden: !(contact.mobile || contact.phone),
        onSelect: () => {
          window.location.href = `tel:${(contact.mobile || contact.phone || "").replace(/\s+/g, "")}`;
        },
      },
      {
        id: "copy-mail",
        label: t("financeParty.master.copyEmail"),
        icon: <Copy />,
        hidden: !contact.email,
        onSelect: () => copyText(contact.email ?? "", t("financeParty.master.copied")),
      },
      {
        id: "delete",
        label: t("financeParty.master.delete"),
        icon: <Trash2 />,
        variant: "destructive",
        separatorBefore: true,
        hidden: !canWrite,
        onSelect: () => setDeleting(contact),
      },
    ];
  }

  return (
    <SectionShell
      title={t("financeCustomers.contacts")}
      addLabel={t("financeCustomers.addContact")}
      canWrite={canWrite}
      onAdd={() => setDraft(emptyContact())}
    >
      {!data ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeParty.master.loading")}</p>
      ) : data.contacts.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeContacts.none")}</p>
      ) : (
        <Table data-party-contacts>
          <TableHeader>
            <TableRow>
              <TableHead>{t("financeParty.master.contactName")}</TableHead>
              <TableHead>{t("financeParty.master.role")}</TableHead>
              <TableHead>{t("financeParty.master.email")}</TableHead>
              <TableHead>{t("financeParty.master.phone")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.contacts.map((contact) => (
              <AppTableContextRow
                key={contact.id}
                contextMenuActions={actionsFor(contact)}
                className={canWrite ? "cursor-pointer" : undefined}
                onClick={() => canWrite && setDraft({ ...contact })}
              >
                <TableCell className="font-medium">
                  {contact.name}
                  {contact.is_primary ? (
                    <Badge variant="secondary" className="ml-2">
                      {t("financeParty.master.primary")}
                    </Badge>
                  ) : null}
                </TableCell>
                <TableCell>{[contact.role, contact.department].filter(Boolean).join(" · ") || "—"}</TableCell>
                <TableCell>
                  {contact.email ? (
                    <a className="ui-link" href={`mailto:${contact.email}`} onClick={(e) => e.stopPropagation()}>
                      {contact.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  {contact.mobile || contact.phone ? (
                    <a
                      className="ui-link"
                      href={`tel:${(contact.mobile || contact.phone || "").replace(/\s+/g, "")}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {contact.mobile || contact.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {canWrite ? <Pencil className="ml-auto size-3.5 text-[var(--shell-text-muted)]" aria-hidden /> : null}
                </TableCell>
              </AppTableContextRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && !busy && setDraft(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("financeParty.master.editContact") : t("financeCustomers.addContact")}</DialogTitle>
          </DialogHeader>
          {draft ? (
            <form
              id="party-contact-form"
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const name = draft.name?.trim() || [draft.first_name, draft.last_name].filter((v) => v?.trim()).join(" ");
                void run(
                  () => savePartyContact({ ...draft, name, entityType, entityId }),
                  t("financeParty.master.saved"),
                ).then((ok) => ok && setDraft(null));
              }}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="pc-salutation">{t("financeParty.master.salutation")}</Label>
                <Input id="pc-salutation" value={draft.salutation ?? ""} onChange={(e) => setDraft({ ...draft, salutation: e.target.value })} />
              </div>
              <div className="hidden sm:block" />
              <div className="grid gap-1.5">
                <Label htmlFor="pc-first">{t("financeParty.master.firstName")}</Label>
                <Input
                  id="pc-first"
                  value={draft.first_name ?? ""}
                  onChange={(e) => setDraft({ ...draft, first_name: e.target.value, name: draft.id ? draft.name : "" })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pc-last">{t("financeParty.master.lastName")}</Label>
                <Input
                  id="pc-last"
                  value={draft.last_name ?? ""}
                  onChange={(e) => setDraft({ ...draft, last_name: e.target.value, name: draft.id ? draft.name : "" })}
                />
              </div>
              {draft.id ? (
                <div className="grid gap-1.5 sm:col-span-2">
                  <Label htmlFor="pc-name">{t("financeParty.master.displayName")} *</Label>
                  <Input id="pc-name" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                </div>
              ) : null}
              <div className="grid gap-1.5">
                <Label htmlFor="pc-role">{t("financeParty.master.role")}</Label>
                <Input id="pc-role" value={draft.role ?? ""} onChange={(e) => setDraft({ ...draft, role: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pc-dept">{t("financeParty.master.department")}</Label>
                <Input id="pc-dept" value={draft.department ?? ""} onChange={(e) => setDraft({ ...draft, department: e.target.value })} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pc-email">{t("financeParty.master.email")}</Label>
                <Input
                  id="pc-email"
                  type="email"
                  value={draft.email ?? ""}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pc-phone">{t("financeParty.master.phone")}</Label>
                <Input id="pc-phone" type="tel" value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pc-mobile">{t("financeParty.master.mobile")}</Label>
                <Input id="pc-mobile" type="tel" value={draft.mobile ?? ""} onChange={(e) => setDraft({ ...draft, mobile: e.target.value })} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="pc-notes">{t("financeParty.master.notes")}</Label>
                <Textarea id="pc-notes" rows={2} value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <Checkbox checked={draft.is_primary} onCheckedChange={(v) => setDraft({ ...draft, is_primary: v === true })} />
                {t("financeParty.master.setPrimaryContact")}
              </label>
            </form>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="party-contact-form" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FinanceStatusConfirmDialog
        open={deleting !== null}
        busy={busy}
        title={t("financeParty.master.deleteContactTitle", { name: deleting?.name ?? "" })}
        description={t("financeParty.master.deleteContactDescription")}
        confirmLabel={t("financeParty.master.delete")}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void run(() => deletePartyContact(entityType, entityId, deleting.id), t("financeParty.master.deleted")).then(() =>
            setDeleting(null),
          );
        }}
      />
    </SectionShell>
  );
}
