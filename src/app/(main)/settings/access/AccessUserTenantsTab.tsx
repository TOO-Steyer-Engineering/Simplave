"use client";

import { XIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/useT";
import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import { grantUserTenant, revokeUserTenant } from "./actions";

type Props = {
  user: ManagedUserDetail;
};

export function AccessUserTenantsTab({ user }: Props) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, pending, partialFailure, dismissPartialFailure } =
    useManagedUserActionRunner();

  async function handleGrant(tenantId: string) {
    const tenant = user.assignableTenants.find((item) => item.tenantId === tenantId);
    await runManagedUserAction(() => grantUserTenant(user.id, tenantId), {
      successMessage: t("settings.access.actions.tenantGranted", {
        tenant: tenant?.tenantName ?? tenantId,
      }),
      errorMessage,
    });
  }

  async function handleRevoke(tenantId: string) {
    const tenant = user.tenantMemberships.find((item) => item.tenantId === tenantId);
    await runManagedUserAction(() => revokeUserTenant(user.id, tenantId), {
      successMessage: t("settings.access.actions.tenantRevoked", {
        tenant: tenant?.tenantName ?? tenantId,
      }),
      errorMessage,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {partialFailure ? (
        <Alert variant="destructive">
          <AlertTitle>{t("settings.access.errors.partialFailureTitle")}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{partialFailure.message}</span>
            <Button type="button" variant="ghost" size="sm" onClick={dismissPartialFailure}>
              {t("common.close")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {t("settings.access.tenants.title")}
          </h3>
          <p className="text-xs text-muted-foreground">{t("settings.access.tenants.hint")}</p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label={t("settings.access.tenants.title")}
        >
          {user.tenantMemberships.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("settings.access.tenants.none")}</p>
          ) : (
            user.tenantMemberships.map((membership) => (
              <Badge key={membership.tenantId} variant="outline" className="gap-1 py-0.5 pr-1">
                <span className="truncate">{membership.tenantName}</span>
                {membership.isHome ? (
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {t("settings.access.tenants.homeBadge")}
                  </span>
                ) : null}
                {membership.canRevoke ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="size-4 rounded-full p-0 hover:bg-destructive/10 hover:text-destructive"
                    aria-label={t("settings.access.actions.removeTenantLabel", {
                      tenant: membership.tenantName,
                    })}
                    disabled={pending}
                    onClick={() => handleRevoke(membership.tenantId)}
                  >
                    <XIcon />
                  </Button>
                ) : null}
              </Badge>
            ))
          )}
        </div>

        <Select
          value={null}
          disabled={pending || user.assignableTenants.length === 0}
          onValueChange={(value) => {
            if (!value) return;
            void handleGrant(value);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-56"
            aria-label={t("settings.access.tenants.addPlaceholder")}
          >
            <SelectValue placeholder={t("settings.access.tenants.addPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {user.assignableTenants.map((tenant) => (
                <SelectItem key={tenant.tenantId} value={tenant.tenantId}>
                  {tenant.tenantName}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </section>
    </div>
  );
}
