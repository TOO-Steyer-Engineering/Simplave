"use client";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";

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
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogContentClass,
  formDialogPairClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import { createPartnerContact, updatePartnerContact } from "@/app/(main)/dashboard/finance/contacts/actions";
import type { ContactFormInitial } from "@/lib/finance/contact-book";
import type { PartyContactDraft } from "@/lib/finance/party-address";
import { PartySelectCombobox } from "@/components/finance/PartySelectCombobox";

export type PartyOption = { id: string; name: string };

type PartyType = "customer" | "vendor" | "free";

type PersistProps = {
  mode: "persist";
  partyType: PartyType;
  partyId?: string | null;
  customers?: PartyOption[];
  vendors?: PartyOption[];
  onSaved?: (contact?: PartyContactDraft) => void;
};

type DraftProps = {
  mode: "draft";
  partyType: "customer" | "vendor";
  initial?: PartyContactDraft | null;
  onDraftSaved: (contact: PartyContactDraft) => void;
};

type EditProps = {
  mode: "edit";
  contact: ContactFormInitial;
  customers?: PartyOption[];
  vendors?: PartyOption[];
  onSaved?: (contact?: PartyContactDraft) => void;
};

type BaseProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Erhöht z-index für verschachtelte Dialoge */
  nested?: boolean;
  title?: string;
  description?: string;
};

type Props = BaseProps & (PersistProps | DraftProps | EditProps);

const emptyForm = () => ({
  partyType: "free" as PartyType,
  partyId: "",
  name: "",
  email: "",
  phone: "",
  website: "",
  role: "",
  organization: "",
  notes: "",
  isPrimary: true,
});

function contactToForm(contact: PartyContactDraft) {
  return {
    partyType: "free" as PartyType,
    partyId: "",
    name: contact.name,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    website: contact.website ?? "",
    role: contact.role ?? "",
    organization: "",
    notes: "",
    isPrimary: true,
  };
}

function contactInitialToForm(contact: ContactFormInitial) {
  return {
    partyType: contact.partyType,
    partyId: contact.partyId ?? "",
    name: contact.name,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    website: contact.website ?? "",
    role: contact.role ?? "",
    organization: contact.organization ?? "",
    notes: contact.notes ?? "",
    isPrimary: contact.isPrimary,
  };
}

export function PartnerContactFormDialog(props: Props) {
  const { open, onOpenChange, nested = false, title, description } = props;
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const isDraft = props.mode === "draft";
  const isEdit = props.mode === "edit";
  const isFree = form.partyType === "free";
  const showEditPartyAssignment =
    isEdit && props.customers !== undefined && props.vendors !== undefined;
  const partyOptions =
    form.partyType === "customer"
      ? props.mode === "persist" || isEdit
        ? (props.customers ?? [])
        : []
      : props.mode === "persist" || isEdit
        ? (props.vendors ?? [])
        : [];

  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      setForm(contactInitialToForm(props.contact));
    } else if (isDraft) {
      setForm(
        props.initial?.name
          ? { ...contactToForm(props.initial), partyType: props.partyType }
          : { ...emptyForm(), partyType: props.partyType },
      );
    } else if (props.mode === "persist" && props.partyId) {
      setForm({
        ...emptyForm(),
        partyType: props.partyType === "free" ? "free" : props.partyType,
        partyId: props.partyId,
        isPrimary: true,
      });
    } else {
      setForm(emptyForm());
    }
    setError(null);
  }, [open, isDraft, isEdit, props]);

  function resetAndClose() {
    setForm(emptyForm());
    setError(null);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    if (!isDraft && !isFree && !form.partyId) return;
    setError(null);

    const draft: PartyContactDraft = {
      name,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      website: form.website.trim() || null,
      role: form.role.trim() || null,
    };

    if (isDraft) {
      props.onDraftSaved(draft);
      resetAndClose();
      return;
    }

    startTransition(async () => {
      try {
        if (isEdit) {
          await updatePartnerContact({
            originalPartyType: props.contact.partyType,
            partyType: showEditPartyAssignment ? form.partyType : props.contact.partyType,
            partyId: showEditPartyAssignment
              ? isFree
                ? null
                : form.partyId
              : props.contact.partyId,
            id: props.contact.id,
            name,
            email: draft.email,
            phone: draft.phone,
            website: draft.website,
            role: draft.role,
            organization: isFree ? form.organization.trim() || null : null,
            notes: isFree ? form.notes.trim() || null : null,
            isPrimary: isFree ? false : form.isPrimary,
          });
          props.onSaved?.({ id: props.contact.id, ...draft });
        } else {
          await createPartnerContact({
            partyType: form.partyType,
            partyId: isFree ? null : form.partyId,
            name,
            email: draft.email,
            phone: draft.phone,
            website: draft.website,
            role: draft.role,
            organization: isFree ? form.organization.trim() || null : null,
            notes: isFree ? form.notes.trim() || null : null,
            isPrimary: isFree ? false : form.isPrimary,
          });
          if (props.mode === "persist") props.onSaved?.(draft);
        }
        resetAndClose();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t("common.error"));
      }
    });
  }

  const partyRequired = !isDraft && !isFree;
  const canSubmit = Boolean(form.name.trim()) && (!partyRequired || Boolean(form.partyId));
  const dialogTitle =
    title ??
    (isEdit
      ? t("financeContacts.editContact")
      : isDraft
        ? t("financeParty.contactDialog.draftTitle")
        : t("financeContacts.createDialogTitle"));
  const dialogDescription =
    description ??
    (isEdit
      ? t("financeContacts.editDialogDescription")
      : isDraft
        ? t("financeParty.contactDialog.draftDescription")
        : t("financeContacts.createDialogDescription"));

  const showPartyTypeSelect =
    (props.mode === "persist" && !props.partyId) || showEditPartyAssignment;
  const showPartySelect =
    (props.mode === "persist" && !isFree && !props.partyId) ||
    (showEditPartyAssignment && !isFree);

  const useSideSheet = props.mode === "persist" && !nested;
  const handleOpenChange = (next: boolean) => {
    if (!next) resetAndClose();
    else onOpenChange(next);
  };
  const Footer = useSideSheet ? SheetFooter : DialogFooter;

  const formFields = (
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ModalDialogBody variant="form" inset={useSideSheet ? "sheet" : "dialog"} className={"space-y-4"}>
            {showPartyTypeSelect ? (
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="party-type">{t("financeContacts.partyType")}</Label>
                <NativeSelect
                  id="party-type"
                  value={form.partyType}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      partyType: e.target.value as PartyType,
                      partyId: "",
                    }))
                  }
                  className={formDialogControlClass}
                >
                  <option value="free">{t("financeContacts.partyFree")}</option>
                  <option value="customer">{t("financeContacts.partyCustomer")}</option>
                  <option value="vendor">{t("financeContacts.partyVendor")}</option>
                </NativeSelect>
              </div>
            ) : null}

            {showPartySelect ? (
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="party-id">{t("financeContacts.linkedCompany")}</Label>
                <PartySelectCombobox
                  id="party-id"
                  value={form.partyId}
                  onChange={(partyId) => setForm((prev) => ({ ...prev, partyId }))}
                  options={partyOptions}
                  placeholder={t("financeContacts.selectParty")}
                />
              </div>
            ) : null}

            <div className={formDialogFieldStackClass}>
              <Label htmlFor="contact-person-name">{t("common.name")}</Label>
              <Input
                id="contact-person-name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                className={cn(formDialogControlClass, formSheetControlClass)}
                required
                autoFocus
              />
            </div>
            <div className={formDialogPairClass}>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="contact-person-email">{t("common.email")}</Label>
                <Input
                  id="contact-person-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="contact-person-phone">{t("common.phone")}</Label>
                <Input
                  id="contact-person-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  className={cn(formDialogControlClass, formSheetControlClass)}
                />
              </div>
            </div>
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="contact-person-role">{t("financeCustomers.contactRole")}</Label>
              <Input
                id="contact-person-role"
                value={form.role}
                onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}
                className={cn(formDialogControlClass, formSheetControlClass)}
                placeholder={t("financeCustomers.contactRolePlaceholder")}
              />
            </div>
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="contact-person-website">{t("company.profile.masterData.website")}</Label>
              <Input
                id="contact-person-website"
                type="url"
                value={form.website}
                onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
                className={cn(formDialogControlClass, formSheetControlClass)}
                placeholder="https://"
              />
            </div>

            {(props.mode === "persist" || isEdit) && isFree ? (
              <>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="contact-organization">{t("financeContacts.organization")}</Label>
                  <Input
                    id="contact-organization"
                    value={form.organization}
                    onChange={(e) => setForm((prev) => ({ ...prev, organization: e.target.value }))}
                    className={cn(formDialogControlClass, formSheetControlClass)}
                    placeholder={t("financeContacts.organizationPlaceholder")}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <Label htmlFor="contact-notes">{t("financeContacts.notes")}</Label>
                  <Textarea
                    id="contact-notes"
                    value={form.notes}
                    onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                    className={formSheetControlClass}
                    rows={3}
                  />
                </div>
              </>
            ) : (props.mode === "persist" || isEdit) && !isFree ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.isPrimary} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isPrimary: Boolean(checked)}
                  
                  
                  ))}
                 />
                {t("financeCustomers.primaryContact")}
              </label>
            ) : null}

            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </ModalDialogBody>

          <Footer className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={pending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="default" disabled={pending || !canSubmit}>
              {pending
                ? t("common.saving")
                : isDraft
                  ? t("financeParty.contactDialog.apply")
                  : isEdit
                    ? t("common.save")
                    : t("common.create")}
            </Button>
          </Footer>
        </form>
  );

  if (useSideSheet) {
    return (
      <CreateSideSheet open={open} onOpenChange={handleOpenChange}>
        <SheetHeader className="shrink-0">
          <SheetTitle>{dialogTitle}</SheetTitle>
          <SheetDescription>{dialogDescription}</SheetDescription>
        </SheetHeader>
        {formFields}
      </CreateSideSheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(formDialogContentClass, nested && "z-[60]")}
        showCloseButton
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </DialogHeader>
        {formFields}
      </DialogContent>
    </Dialog>
  );
}
