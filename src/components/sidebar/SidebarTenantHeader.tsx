"use client";

import * as React from "react";
import { Building2, Check, ChevronsUpDown, Copy, CheckCheck } from "lucide-react";
import { switchTenantForReloadAction } from "@/app/(main)/actions/switch-tenant";
import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import { TenantSwitchOverlay } from "@/components/sidebar/TenantSwitchOverlay";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type SidebarTenantHeaderProps = {
  tenants: TenantSwitcherTenant[];
  manageHref: string;
  tenantIconUrl?: string | null;
  switchLabel?: string;
  manageLabel?: string;
  tenantIdLabel?: string;
  tenantIdCopiedLabel?: string;
  triggerClassName?: string;
  menuSide?: "top" | "bottom";
};

const LABEL_COLLAPSE_HIDE = "truncate group-data-[collapsible=icon]:hidden";

const TENANT_HEADER_MENU_CLASS =
  "h-full w-full group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:w-auto";

const TENANT_HEADER_ITEM_CLASS =
  "h-full group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8";

const TENANT_HEADER_BUTTON_CLASS =
  "h-full min-h-0 rounded-[5px] py-0 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0!";

function dedupeTenants(tenants: TenantSwitcherTenant[]): TenantSwitcherTenant[] {
  const map = new Map<string, TenantSwitcherTenant>();
  for (const t of tenants) {
    const prev = map.get(t.tenantId);
    if (!prev) {
      map.set(t.tenantId, { ...t });
    } else {
      map.set(t.tenantId, {
        ...prev,
        isActive: prev.isActive || t.isActive,
        isDefault: prev.isDefault || t.isDefault,
      });
    }
  }
  return Array.from(map.values());
}

function TenantIcon({ iconUrl, name }: { iconUrl?: string | null; name: string }) {
  if (iconUrl) {
    return (
      <div className="flex aspect-square size-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-transparent group-data-[collapsible=icon]:size-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={iconUrl} alt="" className="size-full object-contain" />
      </div>
    );
  }

  return (
    <div className="flex aspect-square size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground group-data-[collapsible=icon]:size-full">
      <Building2 className="size-4" aria-hidden="true" />
    </div>
  );
}

function TenantLabel({ name }: { name: string }) {
  return (
    <span className={cn("min-w-0 flex-1 truncate text-left text-sm font-semibold", LABEL_COLLAPSE_HIDE)}>
      {name}
    </span>
  );
}

function TenantIdCopyButton({
  tenantId,
  label,
  copiedLabel,
  className,
}: {
  tenantId: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);

  const onCopy = React.useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(tenantId);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        /* ignore */
      }
    },
    [tenantId],
  );

  return (
    <button
      type="button"
      onClick={onCopy}
      title={copied ? copiedLabel : tenantId}
      aria-label={copied ? copiedLabel : `${label} ${tenantId}`}
      className={cn(
        "inline-flex shrink-0 items-center rounded-sm p-0.5 text-muted-foreground/45 transition-colors hover:bg-muted/60 hover:text-muted-foreground",
        className,
      )}
    >
      {copied ? (
        <CheckCheck className="size-2.5 text-[var(--status-ok)]" aria-hidden="true" />
      ) : (
        <Copy className="size-2.5" aria-hidden="true" />
      )}
    </button>
  );
}

export function SidebarTenantHeader({
  tenants,
  manageHref,
  tenantIconUrl,
  switchLabel = "Firma wechseln",
  manageLabel = "Firmen verwalten…",
  tenantIdLabel = "ID",
  tenantIdCopiedLabel = "Kopiert",
  triggerClassName,
  menuSide = "bottom",
}: SidebarTenantHeaderProps) {
  const dedupedTenants = React.useMemo(() => dedupeTenants(tenants), [tenants]);
  const active = dedupedTenants.find((t) => t.isActive) ?? dedupedTenants[0] ?? null;

  const [switchTarget, setSwitchTarget] = React.useState<{ id: string; name: string } | null>(null);

  const onTenantSwitch = React.useCallback(
    (tenantId: string) => {
      if (switchTarget) return;
      const target = dedupedTenants.find((tenant) => tenant.tenantId === tenantId);
      setSwitchTarget({ id: tenantId, name: target?.tenantName ?? "" });
      void switchTenantForReloadAction(tenantId)
        .then((result) => {
          if (result.ok) {
            // Voller Neuladen: alle Daten kommen sicher aus der neuen Firma, und eine
            // Seite ohne Rechte dort leitet wie gewohnt weiter. Das Overlay bleibt bis dahin.
            window.location.reload();
            return;
          }
          window.location.assign(`/?error=${encodeURIComponent(result.error)}`);
        })
        .catch(() => window.location.reload());
    },
    [dedupedTenants, switchTarget],
  );

  // Notbremse: hängt der Wechsel, lädt die App neu statt die Sperre stehen zu lassen.
  React.useEffect(() => {
    if (!switchTarget) return;
    const timer = window.setTimeout(() => window.location.assign("/"), 20_000);
    return () => window.clearTimeout(timer);
  }, [switchTarget]);

  const overlayName = switchTarget?.name ?? null;

  if (!active) return null;

  const tenantTooltip = active.tenantName;

  if (dedupedTenants.length <= 1) {
    return (
      <SidebarMenu className={TENANT_HEADER_MENU_CLASS}>
        <SidebarMenuItem className={TENANT_HEADER_ITEM_CLASS}>
          {/* render={<div />}: Bei genau einem Mandanten ist dieser Kopf nicht
              anklickbar (cursor-default, kein onClick) und dient nur als
              Layout-Container. Als <button> haette er den ebenfalls als
              <button> gerenderten Kopier-Knopf verschachtelt — ungueltiges
              HTML, das React als Hydration-Fehler auf jeder Seite meldete. */}
          <SidebarMenuButton
            render={<div />}
            tooltip={tenantTooltip}
            className={cn(
              TENANT_HEADER_BUTTON_CLASS,
              "cursor-default hover:bg-transparent",
              triggerClassName,
            )}
          >
            <TenantIcon iconUrl={tenantIconUrl} name={active.tenantName} />
            <TenantLabel name={active.tenantName} />
            <TenantIdCopyButton
              tenantId={active.tenantId}
              label={tenantIdLabel}
              copiedLabel={tenantIdCopiedLabel}
              className={LABEL_COLLAPSE_HIDE}
            />
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  return (
    <>
      <TenantSwitchOverlay tenantName={overlayName} />
      <SidebarMenu className={TENANT_HEADER_MENU_CLASS}>
        <SidebarMenuItem className={TENANT_HEADER_ITEM_CLASS}>
          <DropdownMenu>
            <DropdownMenuTrigger
              id="sidebar-tenant-menu-trigger"
              render={
                <SidebarMenuButton
                  tooltip={tenantTooltip}
                  className={cn(
                    TENANT_HEADER_BUTTON_CLASS,
                    "data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground",
                    triggerClassName,
                  )}
                />
              }
            >
              <TenantIcon iconUrl={tenantIconUrl} name={active.tenantName} />
              <TenantLabel name={active.tenantName} />
              <ChevronsUpDown
                className={cn("ml-auto size-4 shrink-0", LABEL_COLLAPSE_HIDE)}
                aria-hidden="true"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-[--radix-popper-anchor-width] min-w-56 rounded-lg"
              align="start"
              side={menuSide}
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{switchLabel}</span>
                  <TenantIdCopyButton
                    tenantId={active.tenantId}
                    label={tenantIdLabel}
                    copiedLabel={tenantIdCopiedLabel}
                  />
                </DropdownMenuLabel>
                {dedupedTenants.map((tenant) => (
                  <DropdownMenuItem
                    key={tenant.tenantId}
                    disabled={tenant.isActive || switchTarget != null}
                    onClick={() => onTenantSwitch(tenant.tenantId)}
                    className="flex w-full items-center justify-between gap-2"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{tenant.tenantName}</span>
                      {tenant.isDefault ? (
                        <span className="rounded bg-muted px-1 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                          Default
                        </span>
                      ) : null}
                    </span>
                    {tenant.isActive ? (
                      <Check className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    ) : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem render={<a href={manageHref} />}>{manageLabel}</DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  );
}
