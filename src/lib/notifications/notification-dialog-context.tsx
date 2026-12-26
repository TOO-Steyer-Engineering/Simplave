"use client";

import * as React from "react";
import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";

type NotificationDialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  otherTenantsUnreadCount: number;
  setOtherTenantsUnreadCount: (count: number) => void;
  tenants: TenantSwitcherTenant[];
  canSendInternalAnnouncement: boolean;
  composeOpen: boolean;
  setComposeOpen: (open: boolean) => void;
};

const NotificationDialogContext = React.createContext<NotificationDialogContextValue | null>(
  null,
);

export function NotificationDialogProvider({
  children,
  tenants = [],
  canSendInternalAnnouncement = false,
}: {
  children: React.ReactNode;
  tenants?: TenantSwitcherTenant[];
  canSendInternalAnnouncement?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [otherTenantsUnreadCount, setOtherTenantsUnreadCount] = React.useState(0);
  const value = React.useMemo(
    () => ({
      open,
      setOpen,
      unreadCount,
      setUnreadCount,
      otherTenantsUnreadCount,
      setOtherTenantsUnreadCount,
      tenants,
      canSendInternalAnnouncement,
      composeOpen,
      setComposeOpen,
    }),
    [
      open,
      unreadCount,
      otherTenantsUnreadCount,
      tenants,
      canSendInternalAnnouncement,
      composeOpen,
    ],
  );

  return (
    <NotificationDialogContext.Provider value={value}>{children}</NotificationDialogContext.Provider>
  );
}

export function useNotificationDialog(): NotificationDialogContextValue {
  const ctx = React.useContext(NotificationDialogContext);
  if (!ctx) {
    throw new Error("useNotificationDialog must be used within NotificationDialogProvider");
  }
  return ctx;
}
