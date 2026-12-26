"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { VendorFormDialog, type VendorFormInitial } from "@/components/finance/VendorFormDialog";

export function VendorDetailEditButton({ vendor }: { vendor: VendorFormInitial }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {t("common.edit")}
      </Button>
      <VendorFormDialog open={open} onOpenChange={setOpen} mode="edit" vendor={vendor} />
    </>
  );
}
