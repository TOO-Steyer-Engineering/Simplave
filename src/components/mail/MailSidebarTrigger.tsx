"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { financePartyDialogContentClass } from "@/components/finance/FinancePartyFormSections";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { useT } from "@/i18n/useT";
import { sidebarNavSectionExtraClass } from "@/lib/nav/sidebar-nav-styles";
import { Routes } from "@/lib/routes";
import type { MailAccount } from "@/lib/mail/types";
import { cn } from "@/lib/utils";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";

type MailSidebarTriggerProps = {
  variant?: "submenu" | "extra";
  label?: React.ReactNode;
};

export function MailSidebarTrigger({
  variant = "submenu",
  label,
}: MailSidebarTriggerProps) {
  const t = useT();
  const mounted = useClientMounted();
  const { state: sidebarState } = useSidebar();
  const isSidebarCollapsed = sidebarState === "collapsed";
  const title = typeof label === "string" ? label : t("nav.mail");
  const isSubmenu = variant === "submenu";

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<MailAccount[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshAccounts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/mail/accounts", { cache: "no-store" });
      if (!res.ok) {
        setAccounts([]);
        setLoadError(res.status === 503 ? t("mail.noAccountsHint") : t("common.error"));
        return;
      }
      const data = (await res.json()) as { accounts: MailAccount[] };
      setAccounts(data.accounts ?? []);
    } catch {
      setAccounts([]);
      setLoadError(t("common.error"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) void refreshAccounts();
  }

  const triggerLabel = label ?? t("nav.mail");

  const navItemTriggerContent = (
    <>
      <Mail className="size-4 shrink-0" aria-hidden="true" />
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
          <Mail className="size-4 shrink-0" aria-hidden="true" />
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

  const hasAccounts = (accounts?.length ?? 0) > 0;

  const dialogBody = loading ? (
    <CardContentSkeleton className="mx-auto max-w-sm border-0 bg-transparent shadow-none" />
  ) : hasAccounts ? (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <p className="text-sm text-muted-foreground">{t("nav.mailInbox")}</p>
      <Button
        variant="default"
        size="sm"
        nativeButton={false}
        render={<Link href={Routes.mail.root} onClick={() => setOpen(false)} />}
      >
        {t("mail.activity.openMail")}
      </Button>
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link href={Routes.mail.settings} onClick={() => setOpen(false)} />}
      >
        {t("mail.goToSettings")}
      </Button>
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link href={Routes.mail.settingsCleanup} onClick={() => setOpen(false)} />}
      >
        {t("mail.settings.cleanupTitle")}
      </Button>
    </div>
  ) : (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="text-sm text-muted-foreground">{t("mail.noAccounts")}</p>
      <p className="max-w-md text-sm text-muted-foreground">
        {loadError ?? t("mail.noAccountsHint")}
      </p>
      <Button
        variant="default"
        size="sm"
        nativeButton={false}
        render={<Link href={Routes.mail.settings} onClick={() => setOpen(false)} />}
      >
        {t("mail.goToSettings")}
      </Button>
    </div>
  );

  const dialog = (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        nativeButton
        render={
          isSubmenu && isSidebarCollapsed ? (
            <SidebarMenuButton className="overflow-visible" aria-label={title} />
          ) : (
            <SidebarMenuButton
              type="button"
              className={triggerButtonClass}
              title={title}
              aria-label={title}
            />
          )
        }
      >
        {isSubmenu && isSidebarCollapsed ? (
          <Mail className="size-4 shrink-0" aria-hidden="true" />
        ) : (
          navItemTriggerContent
        )}
      </DialogTrigger>

      <DialogContent className={financePartyDialogContentClass}>
        <DialogHeader className="shrink-0 space-y-1">
          <DialogTitle>{t("mail.title")}</DialogTitle>
        </DialogHeader>
        <ModalDialogBody variant="form">
        {dialogBody}
        </ModalDialogBody>
      </DialogContent>
    </Dialog>
  );

  return dialog;
}
