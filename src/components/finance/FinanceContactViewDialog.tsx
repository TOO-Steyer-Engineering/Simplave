"use client";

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
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";
import {
  FinanceContactEmailLink,
  FinanceContactPhoneLink,
  FinanceContactWebsiteLink,
} from "@/components/finance/FinanceContactFieldLinks";
import type { ContactDetailData } from "@/lib/finance/contact-book";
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
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact: ContactDetailData | null;
  canWrite?: boolean;
  onEdit?: () => void;
  onOpenParty?: (contact: ContactDetailData) => void;
};

export function FinanceContactViewDialog({
  open,
  onOpenChange,
  contact,
  canWrite = false,
  onEdit,
  onOpenParty,
}: Props) {
  const t = useT();
  if (!contact) return null;

  const partyTypeLabel =
    contact.partyType === "customer"
      ? t("financeContacts.typeCustomer")
      : contact.partyType === "vendor"
        ? t("financeContacts.typeVendor")
        : t("financeContacts.typeFree");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{contact.name}</DialogTitle>
              <DialogDescription>
                {partyTypeLabel}
                {" · "}
                {t("financeContacts.contactViewReadOnly")}
              </DialogDescription>
            </div>
            {contact.isPrimary && contact.partyType !== "free" ? (
              <Badge variant="default">{t("financeContacts.primaryBadge")}</Badge>
            ) : null}
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField
              label={t("common.id")}
              value={
                <span className="font-mono text-xs">{contact.contactNumber ?? "—"}</span>
              }
            />
            <FinanceViewDialogViewField
              label={t("financeCustomers.contactRole")}
              value={contact.role ?? "—"}
            />
            <FinanceViewDialogViewField
              label={t("financeContacts.partyType")}
              value={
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
              }
            />
          </div>

          <div className={financeViewDialogContactFieldsClass}>
            <FinanceViewDialogViewField
              label={t("common.email")}
              value={<FinanceContactEmailLink email={contact.email} />}
            />
            <FinanceViewDialogViewField
              label={t("common.phone")}
              value={<FinanceContactPhoneLink phone={contact.phone} />}
            />
            <FinanceViewDialogViewField
              label={t("company.profile.masterData.website")}
              value={<FinanceContactWebsiteLink website={contact.website} />}
            />
          </div>

          <FinanceViewDialogViewField
            label={t("financeContacts.linkedCompany")}
            value={
              contact.partyType !== "free" && contact.partyName && contact.partyId ? (
                <button
                  type="button"
                  className="ui-link text-left"
                  onClick={() => onOpenParty?.(contact)}
                >
                  {contact.partyName}
                </button>
              ) : contact.organization?.trim() ? (
                contact.organization
              ) : (
                "—"
              )
            }
          />

          {contact.partyType === "free" && contact.notes?.trim() ? (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                {t("financeContacts.notes")}
              </span>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{contact.notes}</p>
            </div>
          ) : null}
        </ModalDialogBody>

        <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
          <div className={cn(financeViewDialogFooterActionsClass, "w-full justify-end")}>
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
