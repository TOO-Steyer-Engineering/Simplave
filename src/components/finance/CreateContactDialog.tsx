"use client";

import { PartnerContactFormDialog, type PartyOption } from "@/components/finance/PartnerContactFormDialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: PartyOption[];
  vendors: PartyOption[];
};

export function CreateContactDialog({ open, onOpenChange, customers, vendors }: Props) {
  return (
    <PartnerContactFormDialog
      mode="persist"
      partyType="free"
      open={open}
      onOpenChange={onOpenChange}
      customers={customers}
      vendors={vendors}
    />
  );
}

export type { PartyOption };
