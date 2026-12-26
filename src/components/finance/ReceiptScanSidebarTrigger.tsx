"use client";

import { Camera } from "lucide-react";
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { useReceiptScanDialog } from "@/lib/finance/receipt-scan-dialog-context";
import { useT } from "@/i18n/useT";
import { sidebarNavSectionExtraClass } from "@/lib/nav/sidebar-nav-styles";
import { cn } from "@/lib/utils";

type ReceiptScanSidebarTriggerProps = {
  variant?: "submenu" | "extra";
  label?: React.ReactNode;
};

export function ReceiptScanSidebarTrigger({
  variant = "submenu",
  label,
}: ReceiptScanSidebarTriggerProps) {
  const t = useT();
  const mounted = useClientMounted();
  const { state: sidebarState, isMobile, setOpenMobile } = useSidebar();
  const { setOpen } = useReceiptScanDialog();
  const isSidebarCollapsed = sidebarState === "collapsed";
  const title = typeof label === "string" ? label : t("nav.receiptScan");
  const isSubmenu = variant === "submenu";

  function openReceiptScan() {
    setOpen(true);
    if (isMobile) setOpenMobile(false);
  }

  const triggerLabel = label ?? t("nav.receiptScan");

  const navItemTriggerContent = (
    <>
      <Camera className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left">{triggerLabel}</span>
    </>
  );

  const triggerButtonClass = cn(
    "w-full",
    isSubmenu ? "min-w-0 flex-1 text-sm" : sidebarNavSectionExtraClass(),
  );

  if (!mounted) {
    if (isSubmenu && isSidebarCollapsed) {
      return (
        <SidebarMenuButton className="overflow-visible" aria-label={title}>
          <Camera className="size-4 shrink-0" aria-hidden="true" />
        </SidebarMenuButton>
      );
    }

    return (
      <SidebarMenuButton
        type="button"
        className={triggerButtonClass}
        title={title}
        aria-label={title}
      >
        {navItemTriggerContent}
      </SidebarMenuButton>
    );
  }

  if (isSubmenu && isSidebarCollapsed) {
    return (
      <SidebarMenuButton
        type="button"
        className="overflow-visible"
        aria-label={title}
        onClick={openReceiptScan}
      >
        <Camera className="size-4 shrink-0" aria-hidden="true" />
      </SidebarMenuButton>
    );
  }

  return (
    <SidebarMenuButton
      type="button"
      className={triggerButtonClass}
      title={title}
      aria-label={title}
      onClick={openReceiptScan}
    >
      {navItemTriggerContent}
    </SidebarMenuButton>
  );
}
