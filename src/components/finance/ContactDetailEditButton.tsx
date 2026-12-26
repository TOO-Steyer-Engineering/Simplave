"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import {
  PartnerContactFormDialog,
  type PartyOption,
} from "@/components/finance/PartnerContactFormDialog";
import type { ContactFormInitial } from "@/lib/finance/contact-book";

export function ContactDetailEditButton({
  contact,
  customers,
  vendors,
}: {
  contact: ContactFormInitial;
  customers?: PartyOption[];
  vendors?: PartyOption[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {t("common.edit")}
      </Button>
      <PartnerContactFormDialog
        mode="edit"
        contact={contact}
        customers={customers}
        vendors={vendors}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
