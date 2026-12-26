"use client";

import * as React from "react";
import { Building2, Check, ChevronDown } from "lucide-react";
import { switchTenantAction } from "@/app/(main)/actions/switch-tenant";
import { selectTriggerVariants } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type TenantSwitcherTenant = {
  tenantId: string;
  tenantName: string;
  isActive: boolean;
  isDefault: boolean;
};

const topBarSelectTriggerClassName = cn(
  selectTriggerVariants,
  "ui-topbar-select-trigger text-foreground",
);

type TenantSwitcherProps = {
  tenants: TenantSwitcherTenant[];
  manageHref: string;
};

/**
 * Kompakter Dropdown-Switcher fuer Multi-Tenant-Setups.
 * Bei nur einer Firma wird stattdessen der Firmenname statisch angezeigt
 * (kein Klick-Affordance).
 */
export function TenantSwitcher({ tenants, manageHref }: TenantSwitcherProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement | null>(null);

  // Defensiv gegen DB-Duplikate (z. B. wenn list_my_tenants noch das alte
  // UNION-Schema verwendet): pro tenantId nur einen Eintrag behalten,
  // wobei is_active/is_default ODER-verknuepft werden.
  const dedupedTenants = React.useMemo(() => {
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
  }, [tenants]);

  const active = dedupedTenants.find((t) => t.isActive) ?? dedupedTenants[0] ?? null;

  React.useEffect(() => {
    if (!open) return;
    function onDocClick(ev: MouseEvent) {
      if (!ref.current) return;
      if (ev.target instanceof Node && !ref.current.contains(ev.target)) {
        setOpen(false);
      }
    }
    function onKey(ev: KeyboardEvent) {
      if (ev.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!active) return null;

  if (dedupedTenants.length <= 1) {
    return (
      <span
        className={cn(
          topBarSelectTriggerClassName,
          "hidden max-w-[180px] cursor-default truncate text-xs font-medium text-muted-foreground sm:inline-flex",
        )}
        data-size="topbar"
        title={active.tenantName}
      >
        <Building2 className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{active.tenantName}</span>
      </span>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-size="topbar"
        className={cn(topBarSelectTriggerClassName, "max-w-[200px] text-xs font-medium")}
        title={`Aktive Firma: ${active.tenantName}`}
      >
        <Building2 className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">{active.tenantName}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute right-0 z-[1100] mt-1 w-64 overflow-hidden rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] py-1 shadow-lg"
        >
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--shell-text-muted)]">
            Firma wechseln
          </div>
          {dedupedTenants.map((tenant) => (
            <form
              key={tenant.tenantId}
              action={switchTenantAction}
              className="contents"
            >
              <input type="hidden" name="tenantId" value={tenant.tenantId} />
              <button
                type="submit"
                role="option"
                aria-selected={tenant.isActive}
                disabled={tenant.isActive}
                className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm transition-colors ${
                  tenant.isActive
                    ? "cursor-default bg-[var(--shell-muted-bg)] text-[var(--shell-text-primary)]"
                    : "text-[var(--shell-text-primary)] hover:bg-[var(--shell-nav-hover-bg)]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{tenant.tenantName}</span>
                  {tenant.isDefault ? (
                    <span className="rounded bg-[var(--shell-muted-bg)] px-1 py-0.5 text-[9px] uppercase tracking-wider text-[var(--shell-text-muted)]">
                      Default
                    </span>
                  ) : null}
                </span>
                {tenant.isActive ? (
                  <Check className="size-3.5 text-muted-foreground" aria-hidden="true" />
                ) : null}
              </button>
            </form>
          ))}
          <div className="mt-1 border-t border-[var(--shell-border-subtle)] pt-1">
            <a
              href={manageHref}
              className="block px-3 py-1.5 text-xs text-[var(--shell-text-muted)] hover:bg-[var(--shell-nav-hover-bg)] hover:text-[var(--shell-text-primary)]"
              onClick={() => setOpen(false)}
            >
              Firmen verwalten…
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
