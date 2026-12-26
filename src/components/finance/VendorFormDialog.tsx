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
import {
  createVendor,
  updateVendor,
} from "@/app/(main)/dashboard/finance/finance-core-vendors/actions";
import {
  FinancePartyAddressList,
  FinancePartyBankFields,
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

export type VendorFormInitial = {
  id: string;
  vendor_number: string | null;
  name: string;
  legal_name: string | null;
  status: string;
  default_currency_code?: string | null;
  default_language_code?: string | null;
  vat_id: string | null;
  tax_number?: string | null;
  payment_terms?: string | null;
  bank_iban: string | null;
  bank_bic: string | null;
  bank_account_holder: string | null;
  created_at: string;
  addresses?: PartyAddressesListForm | null;
  primaryContact?: PartyContactDraft | null;
  custom_fields?: PartyCustomFieldEntry[] | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  vendor?: VendorFormInitial | null;
};

type FormState = {
  name: string;
  legal_name: string;
  vendor_number: string;
  vat_id: string;
  tax_number: string;
  classification: PartyClassification;
  bank_iban: string;
  bank_bic: string;
  bank_account_holder: string;
  addresses: PartyAddressesListForm;
  primaryContact: PartyContactDraft | null;
  customFields: PartyCustomFieldDraft[];
};

const emptyForm = (): FormState => ({
  name: "",
  legal_name: "",
  vendor_number: "",
  vat_id: "",
  tax_number: "",
  classification: {
    default_currency_code: "",
    default_language_code: "",
    status: "active",
    site_id: "",
    payment_terms: "",
  },
  bank_iban: "",
  bank_bic: "",
  bank_account_holder: "",
  addresses: defaultPartyAddressesListForm(),
  primaryContact: null,
  customFields: [],
});

function vendorToForm(vendor: VendorFormInitial): FormState {
  return {
    name: vendor.name,
    legal_name: vendor.legal_name ?? "",
    vendor_number: vendor.vendor_number ?? "",
    vat_id: vendor.vat_id ?? "",
    tax_number: vendor.tax_number ?? "",
    classification: {
      default_currency_code: vendor.default_currency_code ?? "",
      default_language_code: vendor.default_language_code ?? "",
      status: vendor.status,
      site_id: "",
      payment_terms: vendor.payment_terms ?? "",
    },
    bank_iban: vendor.bank_iban ?? "",
    bank_bic: vendor.bank_bic ?? "",
    bank_account_holder: vendor.bank_account_holder ?? "",
    addresses: vendor.addresses ?? defaultPartyAddressesListForm(),
    primaryContact: vendor.primaryContact ?? null,
    customFields: partyCustomFieldsToDrafts(vendor.custom_fields ?? []),
  };
}

export function VendorFormDialog({ open, onOpenChange, mode, vendor }: Props) {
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
    isEdit && vendor
      ? resolvePartyPrimaryContactDialog({
          partyType: "vendor",
          partyId: vendor.id,
          partyName: form.name || vendor.name,
          contact: form.primaryContact,
        })
      : null;

  useEffect(() => {
    if (!open) return;
    if (isEdit && vendor) {
      setForm(vendorToForm(vendor));
    } else if (!isEdit) {
      setForm(emptyForm());
    }
    setError(null);
    setContactDialogOpen(false);
    setPickerOpen(false);
    if (!lookups) {
      loadPartyLookups().then(setLookups).catch(() => undefined);
    }
  }, [open, isEdit, vendor, lookups]);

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
      vendor_number: form.vendor_number.trim() || null,
      vat_id: form.vat_id.trim() || null,
      tax_number: form.tax_number.trim() || null,
      payment_terms: form.classification.payment_terms.trim() || null,
      status: form.classification.status as "active" | "inactive" | "blocked",
      default_currency_code: form.classification.default_currency_code.trim() || null,
      default_language_code: form.classification.default_language_code.trim() || null,
      bank_iban: form.bank_iban.trim() || null,
      bank_bic: form.bank_bic.trim() || null,
      bank_account_holder: form.bank_account_holder.trim() || null,
      addresses,
      custom_fields: normalizePartyCustomFieldsForSave(form.customFields),
    };

    startTransition(async () => {
      try {
        if (isEdit && vendor) {
          await updateVendor({ id: vendor.id, ...payload });
        } else {
          const contactName = form.primaryContact?.name?.trim();
          await createVendor({
            ...payload,
            primaryContact: contactName ? form.primaryContact : null,
          });
        }
        resetAndClose();
        router.refresh();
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
              {isEdit ? t("financeVendors.editVendor") : t("financeVendors.createDialogTitle")}
            </DialogTitle>
            <DialogDescription>
              {isEdit ? t("financeVendors.subtitle") : t("financeVendors.createDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <ModalDialogBody variant="form">
              <div className={formDialogGridClass}>
                <FinancePartyFormSection title={t("financeVendors.sectionCompany")}>
                  <FinancePartyCompanyFields
                    idPrefix="vendor"
                    values={{
                      name: form.name,
                      legal_name: form.legal_name,
                      party_number: form.vendor_number,
                      vat_id: form.vat_id,
                      tax_number: form.tax_number,
                    }}
                    onChange={(company) =>
                      setForm((prev) => ({
                        ...prev,
                        name: company.name,
                        legal_name: company.legal_name,
                        vendor_number: company.party_number,
                        vat_id: company.vat_id,
                        tax_number: company.tax_number,
                      }))
                    }
                    partyNumberLabel={t("financeVendors.vendorNumber")}
                    legalNameLabel={t("financeVendors.legalName")}
                    autoFocus
                  />
                </FinancePartyFormSection>

                <FinancePartyFormSection title={t("financeParty.sectionClassification")}>
                  <FinancePartyClassificationFields
                    idPrefix="vendor"
                    values={form.classification}
                    onChange={(classification) => setForm((prev) => ({ ...prev, classification }))}
                    lookups={lookups}
                  />
                </FinancePartyFormSection>
              </div>

              <FinancePartyCustomFieldsSection
                idPrefix="vendor"
                partyKind="vendor"
                fields={form.customFields}
                onChange={(customFields) => setForm((prev) => ({ ...prev, customFields }))}
                className={formDialogSectionClass}
              />

              <FinancePartyFormSection
                title={t("financeVendors.bankDetails")}
                bordered
                className={formDialogSectionClass}
              >
                <FinancePartyBankFields
                  idPrefix="vendor"
                  values={{
                    bank_iban: form.bank_iban,
                    bank_bic: form.bank_bic,
                    bank_account_holder: form.bank_account_holder,
                  }}
                  onChange={(bank) =>
                    setForm((prev) => ({
                      ...prev,
                      bank_iban: bank.bank_iban,
                      bank_bic: bank.bank_bic,
                      bank_account_holder: bank.bank_account_holder,
                    }))
                  }
                />
              </FinancePartyFormSection>

              <FinancePartyFormSection
                title={t("financeParty.sectionAddress")}
                bordered
                className={formDialogSectionClass}
              >
                <FinancePartyAddressList
                  idPrefix="vendor"
                  entries={form.addresses}
                  onChange={(addresses) => setForm((prev) => ({ ...prev, addresses }))}
                />
              </FinancePartyFormSection>

              <FinancePartyFormSection
                title={t("financeVendors.sectionContact")}
                bordered
                className={formDialogSectionClass}
              >
                <FinancePartyPrimaryContactSection
                  contact={form.primaryContact}
                  partyLabel={t("financeContacts.partyVendor")}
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
            partyType="vendor"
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
      ) : vendor && contactDialog?.mode === "edit" ? (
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
      ) : vendor ? (
        <PartnerContactFormDialog
          mode="persist"
          partyType="vendor"
          partyId={vendor.id}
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
