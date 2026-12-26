"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/useT";
import { pickJoinAcceptRole } from "@/lib/setup/tenant-join-request";
import {
  acceptTenantJoinRequestAction,
  cancelTenantJoinRequestAction,
  rejectTenantJoinRequestAction,
  requestTenantJoinAction,
  switchActiveTenantAction,
} from "./actions";

export type TenantJoinRole = { id: string; name: string };

export type TenantJoinPanelsProps = {
  otherCompanies: Array<{
    tenantId: string;
    tenantName: string;
    hasPendingRequest: boolean;
    pendingRequestId: string | null;
  }>;
  incoming: Array<{
    requestId: string;
    requesterId: string;
    requesterDisplayName: string;
    requesterEmail: string;
  }>;
  roles: TenantJoinRole[];
  switchHint: { tenantId: string; tenantName: string } | null;
  currentTenantName: string;
};

export function TenantJoinPanels({
  otherCompanies,
  incoming,
  roles,
  switchHint,
  currentTenantName,
}: TenantJoinPanelsProps) {
  const t = useT();
  const defaultRole = useMemo(() => pickJoinAcceptRole(roles), [roles]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [roleId, setRoleId] = useState(defaultRole?.id ?? "");
  const accepting = incoming.find((row) => row.requestId === acceptingId) ?? null;

  return (
    <>
      {switchHint ? (
        <section className="space-y-2 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
          <p className="text-sm text-[var(--shell-text-primary)]">
            {t("settings.tenants.join.switchHint", { tenant: switchHint.tenantName })}
          </p>
          <form action={switchActiveTenantAction}>
            <input type="hidden" name="tenantId" value={switchHint.tenantId} />
            <Button type="submit" size="sm" variant="outline">
              {t("settings.tenants.join.switchTo", { tenant: switchHint.tenantName })}
            </Button>
          </form>
        </section>
      ) : null}

      {incoming.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t("settings.tenants.join.incomingTitle")}</h2>
          <ul className="divide-y divide-[var(--shell-border-subtle)] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
            {incoming.map((row) => (
              <li
                key={row.requestId}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="font-medium">{row.requesterDisplayName}</span>
                  <span className="text-xs text-[var(--shell-text-muted)]">
                    {row.requesterEmail}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setRoleId(defaultRole?.id ?? "");
                      setAcceptingId(row.requestId);
                    }}
                  >
                    {t("settings.tenants.join.acceptButton")}
                  </Button>
                  <form action={rejectTenantJoinRequestAction}>
                    <input type="hidden" name="requestId" value={row.requestId} />
                    <Button type="submit" size="sm" variant="outline">
                      {t("settings.tenants.join.rejectButton")}
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {otherCompanies.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t("settings.tenants.join.otherCompanies")}</h2>
          <ul className="divide-y divide-[var(--shell-border-subtle)] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
            {otherCompanies.map((company) => (
              <li
                key={company.tenantId}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="font-medium">{company.tenantName}</span>
                {company.hasPendingRequest ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--shell-text-muted)]">
                      {t("settings.tenants.join.pendingStatus")}
                    </span>
                    <form action={cancelTenantJoinRequestAction}>
                      <input type="hidden" name="requestId" value={company.pendingRequestId ?? ""} />
                      <Button type="submit" size="sm" variant="ghost">
                        {t("settings.tenants.join.cancelButton")}
                      </Button>
                    </form>
                  </div>
                ) : (
                  <form action={requestTenantJoinAction}>
                    <input type="hidden" name="tenantId" value={company.tenantId} />
                    <Button type="submit" size="sm" variant="outline">
                      {t("settings.tenants.join.requestButton")}
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Dialog
        open={Boolean(accepting)}
        onOpenChange={(open) => {
          if (!open) setAcceptingId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.tenants.join.acceptTitle")}</DialogTitle>
          </DialogHeader>
          {accepting ? (
            <form action={acceptTenantJoinRequestAction} className="space-y-3">
              <input type="hidden" name="requestId" value={accepting.requestId} />
              <input type="hidden" name="roleId" value={roleId} />
              <label className="text-sm font-medium" htmlFor="join-role">
                {t("settings.tenants.join.roleLabel")}
              </label>
              <Select value={roleId || null} onValueChange={(value) => setRoleId(value ?? "")}>
                <SelectTrigger id="join-role" size="sm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <DialogFooter>
                <Button type="submit" size="sm">
                  {t("settings.tenants.join.acceptConfirm")}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
