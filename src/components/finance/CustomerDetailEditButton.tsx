"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { CustomerFormDialog, type CustomerFormInitial } from "@/components/finance/CustomerFormDialog";

export function CustomerDetailEditButton({ customer }: { customer: CustomerFormInitial }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {t("common.edit")}
      </Button>
      <CustomerFormDialog
        open={open}
        onOpenChange={setOpen}
        mode="edit"
        customer={customer}
        navigateOnCreate={false}
      />
    </>
  );
}
