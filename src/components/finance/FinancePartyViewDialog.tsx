"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { Routes } from "@/lib/routes";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import type { VendorFormInitial } from "@/components/finance/VendorFormDialog";
import {
  FinanceContactEmailLink,
  FinanceContactPhoneLink,
} from "@/components/finance/FinanceContactFieldLinks";
import {
  partyAddressFormIsEmpty,
  type PartyAddressesListForm,
  type PartyContactDraft,
} from "@/lib/finance/party-address";
import {
  partyCustomFieldSlug,
  type PartyCustomFieldEntry,
} from "@/lib/finance/party-custom-fields";
import {
  ModalDialogBody,
  financeViewDialogContactFieldsClass,
  financeViewDialogContentClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogLinkButton,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";

export type FinancePartyViewData =
  | ({ type: "customer" } & CustomerFormInitial)
  | ({ type: "vendor" } & VendorFormInitial);

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  party: FinancePartyViewData | null;
  canWrite?: boolean;
  onEdit?: () => void;
};

type AddressRow = {
  type: string;
  label: string | null;
  street: string;
  street2: string | null;
  postal_code: string;
  city: string;
  region: string | null;
  country_code: string;
  attention: string | null;
};

function ViewField({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return <FinanceViewDialogViewField label={label} value={value} />;
}

function addressesFromListForm(addresses: PartyAddressesListForm | null | undefined): AddressRow[] {
  return (addresses ?? [])
    .filter((entry) => !partyAddressFormIsEmpty(entry.form))
    .map((entry) => ({
      type: entry.type,
      label: entry.form.label.trim() || null,
      street: entry.form.street,
      street2: entry.form.street2 || null,
      postal_code: entry.form.postal_code,
      city: entry.form.city,
      region: entry.form.region || null,
      country_code: entry.form.country_code,
      attention: entry.form.attention || null,
    }));
}

function addressHeading(
  address: AddressRow,
  typeLabels: Record<string, string>,
): string {
  const custom = address.label?.trim();
  if (address.type === "other" && custom) return custom;
  return typeLabels[address.type] ?? address.type;
}

function PartyAddressesReadOnly({ addresses }: { addresses: AddressRow[] }) {
  const t = useT();
  const typeLabels: Record<string, string> = {
    main: t("financeParty.address.tabMain"),
    billing: t("financeParty.address.tabBilling"),
    shipping: t("financeParty.address.tabShipping"),
    other: t("financeParty.address.typeOther"),
  };
  const order = ["main", "billing", "shipping", "other"];
  const sorted = [...addresses].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{t("financeParty.sectionAddress")}</h3>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("financeParty.address.none")}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {sorted.map((address) => (
            <div
              key={`${address.type}-${address.street}-${address.postal_code}`}
              className="rounded-[5px] border border-border p-3 text-sm"
            >
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {addressHeading(address, typeLabels)}
              </p>
              {address.attention ? <p>{address.attention}</p> : null}
              <p>{address.street}</p>
              {address.street2 ? <p>{address.street2}</p> : null}
              <p>
                {address.postal_code} {address.city}
              </p>
              {address.region ? <p>{address.region}</p> : null}
              <p className="text-muted-foreground">{address.country_code}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function PrimaryContactReadOnly({ contact }: { contact: PartyContactDraft | null | undefined }) {
  const t = useT();
  if (!contact?.name?.trim()) {
    return <p className="text-sm text-muted-foreground">{t("financeContacts.none")}</p>;
  }
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium leading-relaxed">{contact.name}</p>
      {contact.role ? (
        <p className="text-xs font-medium text-muted-foreground">{contact.role}</p>
      ) : null}
      <div className={financeViewDialogContactFieldsClass}>
        <FinanceViewDialogViewField
          label={t("common.email")}
          value={<FinanceContactEmailLink email={contact.email} />}
        />
        <FinanceViewDialogViewField
          label={t("common.phone")}
          value={<FinanceContactPhoneLink phone={contact.phone} />}
        />
      </div>
    </div>
  );
}

function CustomFieldsReadOnly({ fields }: { fields: PartyCustomFieldEntry[] }) {
  const t = useT();
  const partyKind = fields.length > 0 ? "customer" : "customer";
  void partyKind;
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{t("financeParty.customFields.title")}</h3>
      <dl className="divide-y rounded-[5px] border border-border text-sm">
        {fields.map((field) => (
          <div key={field.id} className="grid gap-1 px-3 py-2 sm:grid-cols-2">
            <dt className="text-muted-foreground">{field.label}</dt>
            <dd className="font-medium">{field.value || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function FinancePartyViewDialog({
  open,
  onOpenChange,
  party,
  canWrite = false,
  onEdit,
}: Props) {
  const t = useT();

  if (!party) return null;

  const isVendor = party.type === "vendor";
  const templatePrefix = isVendor ? "vendor" : "customer";
  const customerStatusLabels: Record<string, string> = {
    active: t("financeCustomers.status.active"),
    inactive: t("financeCustomers.status.inactive"),
    blocked: t("financeCustomers.status.blocked"),
  };
  const vendorStatusLabels: Record<string, string> = {
    active: t("financeVendors.status.active"),
    inactive: t("financeVendors.status.inactive"),
    blocked: t("financeVendors.status.blocked"),
  };
  const statusLabels = isVendor ? vendorStatusLabels : customerStatusLabels;
  const addresses = addressesFromListForm(party.addresses);
  const detailHref = isVendor
    ? Routes.finance.vendor(party.id)
    : Routes.finance.customer(party.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{party.name}</DialogTitle>
              <DialogDescription>
                {isVendor ? t("financeContacts.typeVendor") : t("financeContacts.typeCustomer")}
                {" · "}
                {t("financeContacts.partyViewReadOnly")}
              </DialogDescription>
            </div>
            <Badge variant={entityStatusBadgeVariant(party.status)}>
              {statusLabels[party.status] ?? party.status}
            </Badge>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <section className={financeViewDialogFieldGridClass}>
            <ViewField
              label={
                isVendor ? t("financeVendors.vendorNumber") : t("financeCustomers.customerNumber")
              }
              value={
                isVendor
                  ? (party as VendorFormInitial).vendor_number
                  : (party as CustomerFormInitial).customer_number
              }
            />
            <ViewField label={t("common.name")} value={party.name} />
            <ViewField
              label={isVendor ? t("financeVendors.legalName") : t("financeCustomers.legalName")}
              value={party.legal_name}
            />
            <ViewField label={t("financeCustomers.vatId")} value={party.vat_id} />
            <ViewField label={t("financeParty.taxNumber")} value={party.tax_number} />
            <ViewField label={t("finance.currency")} value={party.default_currency_code} />
            <ViewField label={t("financeParty.language")} value={party.default_language_code} />
            <ViewField label={t("financeParty.paymentTerms")} value={party.payment_terms} />
          </section>

          {isVendor ? (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">{t("financeVendors.bankDetails")}</h3>
              <div className={financeViewDialogFieldGridClass}>
                <ViewField
                  label={t("financeVendors.iban")}
                  value={(party as VendorFormInitial).bank_iban}
                />
                <ViewField
                  label={t("financeVendors.bic")}
                  value={(party as VendorFormInitial).bank_bic}
                />
                <ViewField
                  label={t("financeVendors.accountHolder")}
                  value={(party as VendorFormInitial).bank_account_holder}
                />
              </div>
            </section>
          ) : null}

          <PartyAddressesReadOnly addresses={addresses} />

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{t("financeCustomers.contacts")}</h3>
            <PrimaryContactReadOnly contact={party.primaryContact} />
          </section>

          {(party.custom_fields?.length ?? 0) > 0 ? (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">{t("financeParty.customFields.title")}</h3>
              <dl className="divide-y rounded-[5px] border border-border text-sm">
                {party.custom_fields!.map((field) => (
                  <div key={field.id} className="space-y-1 px-3 py-2">
                    <div className="grid gap-1 sm:grid-cols-2">
                      <dt className="text-muted-foreground">{field.label}</dt>
                      <dd className="font-medium">{field.value || "—"}</dd>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {`{{${templatePrefix}.custom.${partyCustomFieldSlug(field.label)}}}`}
                    </p>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </ModalDialogBody>

        <DialogFooter
          className={cn(financeViewDialogFooterClass, "sm:justify-between")}
          bleed={false}
        >
          <FinanceViewDialogLinkButton href={detailHref}>
            {t("financeContacts.openFullDetail")}
          </FinanceViewDialogLinkButton>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            {canWrite && onEdit ? (
              <FinanceViewDialogPrimaryButton onClick={onEdit} icon={<Pencil aria-hidden />}>
                {t("common.edit")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
