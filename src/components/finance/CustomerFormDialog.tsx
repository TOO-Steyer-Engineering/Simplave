"use client";

import { ModalDialogBody } from "@/components/ui/modal-dialog-body";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { createCustomer, updateCustomer } from "@/app/(main)/dashboard/finance/customers/actions";
import {
  FinancePartyAddressList,
  FinancePartyClassificationFields,
  FinancePartyCompanyFields,
  FinancePartyFormSection,
  FinancePartyPrimaryContactSection,
  formDialogBodyClass,
  formDialogContentClass,
  formDialogFooterClass,
  formDialogGridClass,
  formDialogSectionClass,
  type PartyClassification,
} from "@/components/finance/FinancePartyFormSections";
import { PartnerContactFormDialog } from "@/components/finance/PartnerContactFormDialog";
import { PartnerContactPickerDialog } from "@/components/finance/PartnerContactPickerDialog";
import { FinancePartyCustomFieldsSection } from "@/components/finance/FinancePartyCustomFieldsSection";
import {
  defaultPartyAddressesListForm,
  partyAddressListFormToInputs,
  type PartyAddressesListForm,
  type PartyContactDraft,
} from "@/lib/finance/party-address";
import {
  normalizePartyCustomFieldsForSave,
  partyCustomFieldsToDrafts,
  type PartyCustomFieldDraft,
  type PartyCustomFieldEntry,
} from "@/lib/finance/party-custom-fields";
import { loadPartyLookups, type PartyLookups } from "@/lib/finance/party-lookups";
import { resolvePartyPrimaryContactDialog } from "@/lib/finance/contact-book";

export type CustomerFormInitial = {
  id: string;
  name: string;
  legal_name: string | null;
  customer_number: string | null;
  vat_id: string | null;
  tax_number?: string | null;
  payment_terms?: string | null;
  status: string;
  default_currency_code?: string | null;
  default_language_code?: string | null;
  site_id?: string | null;
  addresses?: PartyAddressesListForm | null;
  primaryContact?: PartyContactDraft | null;
  custom_fields?: PartyCustomFieldEntry[] | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  customer?: CustomerFormInitial | null;
  /** Nach erfolgreichem Anlegen zur Detailseite navigieren (Standard: true im Create). */
  navigateOnCreate?: boolean;
};

type FormState = {
  name: string;
  legal_name: string;
  customer_number: string;
  vat_id: string;
  tax_number: string;
  classification: PartyClassification;
  addresses: PartyAddressesListForm;
  primaryContact: PartyContactDraft | null;
  customFields: PartyCustomFieldDraft[];
};

const emptyForm = (): FormState => ({
  name: "",
  legal_name: "",
  customer_number: "",
  vat_id: "",
  tax_number: "",
  classification: {
    default_currency_code: "",
    default_language_code: "",
    status: "active",
    site_id: "",
    payment_terms: "",
  },
  addresses: defaultPartyAddressesListForm(),
  primaryContact: null,
  customFields: [],
});

function customerToForm(customer: CustomerFormInitial): FormState {
  return {
    name: customer.name,
    legal_name: customer.legal_name ?? "",
    customer_number: customer.customer_number ?? "",
    vat_id: customer.vat_id ?? "",
    tax_number: customer.tax_number ?? "",
    classification: {
      default_currency_code: customer.default_currency_code ?? "",
      default_language_code: customer.default_language_code ?? "",
      status: customer.status,
      site_id: customer.site_id ?? "",
      payment_terms: customer.payment_terms ?? "",
    },
    addresses: customer.addresses ?? defaultPartyAddressesListForm(),
    primaryContact: customer.primaryContact ?? null,
    customFields: partyCustomFieldsToDrafts(customer.custom_fields ?? []),
  };
}

export function CustomerFormDialog({ open, onOpenChange, mode, customer, navigateOnCreate = true }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [contactDialogOpen, setContactDialogOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lookups, setLookups] = useState<PartyLookups | null>(null);

  const isEdit = mode === "edit";
  const contactDialog =
    isEdit && customer
      ? resolvePartyPrimaryContactDialog({
          partyType: "customer",
          partyId: customer.id,
          partyName: form.name || customer.name,
          contact: form.primaryContact,
        })
      : null;

  useEffect(() => {
    if (!open) return;
    if (isEdit && customer) {
      setForm(customerToForm(customer));
    } else if (!isEdit) {
      setForm(emptyForm());
    }
    setError(null);
    setContactDialogOpen(false);
    setPickerOpen(false);
    if (!lookups) {
      loadPartyLookups().then(setLookups).catch(() => undefined);
    }
  }, [open, isEdit, customer, lookups]);

  function resetAndClose() {
    setForm(emptyForm());
    setError(null);
    setContactDialogOpen(false);
    setPickerOpen(false);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    setError(null);

    let addresses;
    try {
      addresses = partyAddressListFormToInputs(form.addresses);
    } catch {
      setError(t("financeParty.errors.addressIncomplete"));
      return;
    }

    const payload = {
      name,
      legal_name: form.legal_name.trim() || null,
      customer_number: form.customer_number.trim() || null,
      vat_id: form.vat_id.trim() || null,
      tax_number: form.tax_number.trim() || null,
      payment_terms: form.classification.payment_terms.trim() || null,
      status: form.classification.status as "active" | "inactive" | "blocked",
      default_currency_code: form.classification.default_currency_code.trim() || null,
      default_language_code: form.classification.default_language_code.trim() || null,
      site_id: form.classification.site_id.trim() || null,
      addresses,
      custom_fields: normalizePartyCustomFieldsForSave(form.customFields),
    };

    startTransition(async () => {
      try {
        if (isEdit && customer) {
          await updateCustomer({ id: customer.id, ...payload });
          resetAndClose();
          router.refresh();
        } else {
          const contactName = form.primaryContact?.name?.trim();
          const result = await createCustomer({
            ...payload,
            primaryContact: contactName ? form.primaryContact : null,
          });
          resetAndClose();
          if (navigateOnCreate) router.push(`/dashboard/finance/customers/${result.id}`);
          router.refresh();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t("common.error"));
      }
    });
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) resetAndClose();
          else onOpenChange(next);
        }}
      >
        <DialogContent className={formDialogContentClass}>
          <DialogHeader className="shrink-0">
            <DialogTitle>
              {isEdit ? t("financeCustomers.editCustomer") : t("financeCustomers.createDialogTitle")}
            </DialogTitle>
            <DialogDescription>
              {isEdit ? t("finance.customers.subtitle") : t("financeCustomers.createDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <ModalDialogBody variant="form">
              <div className={formDialogGridClass}>
                <FinancePartyFormSection title={t("financeCustomers.sectionCompany")}>
                  <FinancePartyCompanyFields
                    idPrefix="customer"
                    values={{
                      name: form.name,
                      legal_name: form.legal_name,
                      party_number: form.customer_number,
                      vat_id: form.vat_id,
                      tax_number: form.tax_number,
                    }}
                    onChange={(company) =>
                      setForm((prev) => ({
                        ...prev,
                        name: company.name,
                        legal_name: company.legal_name,
                        customer_number: company.party_number,
                        vat_id: company.vat_id,
                        tax_number: company.tax_number,
                      }))
                    }
                    partyNumberLabel={t("financeCustomers.customerNumber")}
                    legalNameLabel={t("financeCustomers.legalName")}
                    autoFocus
                  />
                </FinancePartyFormSection>

                <FinancePartyFormSection title={t("financeParty.sectionClassification")}>
                  <FinancePartyClassificationFields
                    idPrefix="customer"
                    values={form.classification}
                    onChange={(classification) => setForm((prev) => ({ ...prev, classification }))}
                    lookups={lookups}
                    showSite
                  />
                </FinancePartyFormSection>
              </div>

              <FinancePartyCustomFieldsSection
                idPrefix="customer"
                partyKind="customer"
                fields={form.customFields}
                onChange={(customFields) => setForm((prev) => ({ ...prev, customFields }))}
                className={formDialogSectionClass}
              />

              <FinancePartyFormSection
                title={t("financeParty.sectionAddress")}
                bordered
                className={formDialogSectionClass}
              >
                <FinancePartyAddressList
                  idPrefix="customer"
                  entries={form.addresses}
                  onChange={(addresses) => setForm((prev) => ({ ...prev, addresses }))}
                />
              </FinancePartyFormSection>

              <FinancePartyFormSection
                title={t("financeCustomers.sectionContact")}
                bordered
                className={formDialogSectionClass}
              >
                <FinancePartyPrimaryContactSection
                  contact={form.primaryContact}
                  partyLabel={t("financeContacts.partyCustomer")}
                  onOpenCreate={() => setContactDialogOpen(true)}
                  onPickExisting={!isEdit ? () => setPickerOpen(true) : undefined}
                  onClear={() => setForm((prev) => ({ ...prev, primaryContact: null }))}
                  allowRemove={!isEdit}
                />
              </FinancePartyFormSection>

              {error ? (
                <p className="mt-4 text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </ModalDialogBody>

            <DialogFooter className={formDialogFooterClass}>
              <Button type="button" variant="outline" onClick={resetAndClose} disabled={pending}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="default" disabled={pending || !form.name.trim()}>
                {pending ? t("common.saving") : isEdit ? t("common.save") : t("common.create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {!isEdit ? (
        <>
          <PartnerContactFormDialog
            mode="draft"
            partyType="customer"
            open={contactDialogOpen}
            onOpenChange={setContactDialogOpen}
            initial={form.primaryContact}
            nested
            onDraftSaved={(contact) => setForm((prev) => ({ ...prev, primaryContact: contact }))}
          />
          <PartnerContactPickerDialog
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            nested
            onPick={(contact) => setForm((prev) => ({ ...prev, primaryContact: contact }))}
          />
        </>
      ) : customer && contactDialog?.mode === "edit" ? (
        <PartnerContactFormDialog
          mode="edit"
          contact={contactDialog.contact}
          open={contactDialogOpen}
          onOpenChange={setContactDialogOpen}
          nested
          onSaved={(contact) => {
            if (contact) setForm((prev) => ({ ...prev, primaryContact: contact }));
            router.refresh();
          }}
        />
      ) : customer ? (
        <PartnerContactFormDialog
          mode="persist"
          partyType="customer"
          partyId={customer.id}
          open={contactDialogOpen}
          onOpenChange={setContactDialogOpen}
          nested
          onSaved={(contact) => {
            if (contact) setForm((prev) => ({ ...prev, primaryContact: contact }));
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
