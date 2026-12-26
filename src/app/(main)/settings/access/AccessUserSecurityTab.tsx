"use client";

import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import {
  deleteManagedUserAuthAccount,
  requestManagedUserPasswordRecovery,
  resetManagedUserMfa,
  revokeManagedUserSessions,
  revokeUserTenant,
  setManagedUserSuspended,
} from "./actions";

type Props = {
  user: ManagedUserDetail;
  actorUserId: string;
  activeRolesManagerCount: number;
};

export function AccessUserSecurityTab({ user, actorUserId, activeRolesManagerCount }: Props) {
  // Gäste: Passwort, 2FA, Sitzungen, Sperre und Löschen verwaltet die Stammfirma (B-13).
  if (user.guestOf) return <GuestSecurity user={user} guestOf={user.guestOf} />;
  return (
    <OwnAccountSecurity
      user={user}
      actorUserId={actorUserId}
      activeRolesManagerCount={activeRolesManagerCount}
    />
  );
}

function GuestSecurity({
  user,
  guestOf,
}: {
  user: ManagedUserDetail;
  guestOf: NonNullable<ManagedUserDetail["guestOf"]>;
}) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, pending } = useManagedUserActionRunner();
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removePending, setRemovePending] = useState(false);
  const name = user.displayName ?? user.email ?? "";
  const tenant = guestOf.tenantName;

  async function handleRemove() {
    setRemovePending(true);
    try {
      const result = await runManagedUserAction(
        () => revokeUserTenant(user.id, user.activeTenantId),
        { successMessage: t("settings.access.guest.removed"), errorMessage },
      );
      if (result.status !== "error") setRemoveOpen(false);
    } finally {
      setRemovePending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Alert>
        <AlertTitle>{t("settings.access.guest.ownerTitle", { tenant })}</AlertTitle>
        <AlertDescription className="flex flex-col gap-2">
          <span>{t("settings.access.guest.ownerText", { name, tenant })}</span>
          <ul className="list-disc pl-5">
            <li>{t("settings.access.guest.item1")}</li>
            <li>{t("settings.access.guest.item2")}</li>
            <li>{t("settings.access.guest.item3")}</li>
          </ul>
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.access.guest.removeTitle")}</CardTitle>
          <CardDescription>
            {t("settings.access.guest.removeDescription", { name, tenant })}
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
            <AlertDialogTrigger
              render={<Button type="button" variant="destructive" disabled={pending} />}
            >
              {t("settings.access.guest.removeButton")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.access.guest.removeConfirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("settings.access.guest.removeConfirmDescription", { name })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={removePending}>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={removePending}
                  onClick={() => void handleRemove()}
                >
                  {removePending ? <Spinner /> : null}
                  {t("settings.access.guest.removeConfirmAction")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>
    </div>
  );
}

function OwnAccountSecurity({ user, actorUserId, activeRolesManagerCount }: Props) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, pending, partialFailure, dismissPartialFailure } =
    useManagedUserActionRunner();

  const [recoveryPending, setRecoveryPending] = useState(false);
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null);
  const [recoveryCopied, setRecoveryCopied] = useState(false);
  const [sessionsPending, setSessionsPending] = useState(false);
  const [mfaResetOpen, setMfaResetOpen] = useState(false);
  const [mfaResetPending, setMfaResetPending] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendPending, setSuspendPending] = useState(false);
  const [unsuspendPending, setUnsuspendPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isSelf = actorUserId === user.id;
  const isLastActiveManager = user.hasRolesManage && activeRolesManagerCount <= 1;
  const protectedTarget = isSelf || isLastActiveManager;
  const protectionReason = isSelf
    ? t("settings.access.security.protectedSelf")
    : t("settings.access.security.protectedLastManager");


  async function handleRecovery() {
    setRecoveryPending(true);
    setRecoveryCopied(false);
    try {
      const result = await runManagedUserAction(() => requestManagedUserPasswordRecovery(user.id), {
        successMessage: t("settings.access.security.recoverySent"),
        recoveryLinkSuccessMessage: t("settings.access.security.recoverySent"),
        errorMessage,
      });
      if (result.status === "ok" && result.recoveryLink) {
        setRecoveryLink(result.recoveryLink);
      }
    } finally {
      setRecoveryPending(false);
    }
  }

  async function handleCopyRecoveryLink() {
    if (!recoveryLink) return;
    try {
      await navigator.clipboard.writeText(recoveryLink);
      setRecoveryCopied(true);
    } catch {
      setRecoveryCopied(false);
    }
  }

  async function handleMfaReset() {
    setMfaResetPending(true);
    try {
      const result = await runManagedUserAction(() => resetManagedUserMfa(user.id), {
        successMessage: t("settings.access.security.mfaResetSuccess"),
        errorMessage,
      });
      if (result.status !== "error") setMfaResetOpen(false);
    } finally {
      setMfaResetPending(false);
    }
  }

  async function handleRevokeSessions() {
    setSessionsPending(true);
    try {
      await runManagedUserAction(() => revokeManagedUserSessions(user.id), {
        successMessage: t("settings.access.security.sessionsRevoked"),
        errorMessage,
      });
    } finally {
      setSessionsPending(false);
    }
  }

  async function handleSuspend() {
    setSuspendPending(true);
    try {
      const result = await runManagedUserAction(() => setManagedUserSuspended(user.id, true), {
        successMessage: t("settings.access.security.suspendSuccess"),
        errorMessage,
      });
      if (result.status !== "error") setSuspendOpen(false);
    } finally {
      setSuspendPending(false);
    }
  }

  async function handleUnsuspend() {
    setUnsuspendPending(true);
    try {
      await runManagedUserAction(() => setManagedUserSuspended(user.id, false), {
        successMessage: t("settings.access.security.unsuspendSuccess"),
        errorMessage,
      });
    } finally {
      setUnsuspendPending(false);
    }
  }

  async function handleDelete() {
    setDeletePending(true);
    setDeleteError(null);
    try {
      const result = await runManagedUserAction(
        () => deleteManagedUserAuthAccount(user.id),
        { successMessage: t("settings.access.security.deleteSuccess"), errorMessage },
      );
      if (result.status === "error") {
        setDeleteError(errorMessage(result.code));
      } else {
        setDeleteOpen(false);
      }
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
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

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.access.security.recoveryTitle")}</CardTitle>
          <CardDescription>{t("settings.access.security.recoveryDescription")}</CardDescription>
        </CardHeader>
        {recoveryLink ? (
          <CardContent className="flex flex-col gap-3">
            <Alert>
              <AlertTitle>{t("settings.access.security.recoverySent")}</AlertTitle>
              <AlertDescription className="flex flex-col gap-2">
                <span>{t("settings.access.security.recoveryLinkHint")}</span>
              </AlertDescription>
            </Alert>
            <Button type="button" variant="outline" onClick={() => void handleCopyRecoveryLink()}>
              {recoveryCopied
                ? t("settings.access.security.recoveryLinkCopied")
                : t("settings.access.security.recoveryLinkCopy")}
            </Button>
          </CardContent>
        ) : null}
        <CardFooter>
          <Button type="button" onClick={handleRecovery} disabled={pending || recoveryPending}>
            {recoveryPending ? <Spinner /> : null}
            {t("settings.access.security.recoveryButton")}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.access.security.mfaResetTitle")}</CardTitle>
          <CardDescription>{t("settings.access.security.mfaResetDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm">
            {user.mfaEnrolled
              ? t("settings.access.security.mfaResetActive")
              : user.mfaHasFactors
                ? t("settings.access.security.mfaResetPending")
                : t("settings.access.security.mfaResetInactive")}
          </p>
          {isSelf ? (
            <p className="text-xs text-muted-foreground">
              {t("settings.access.security.mfaResetSelfHint")}
            </p>
          ) : null}
        </CardContent>
        <CardFooter>
          <AlertDialog open={mfaResetOpen} onOpenChange={setMfaResetOpen}>
            <AlertDialogTrigger
              render={
                <Button
                  type="button"
                  disabled={
                    (!user.mfaEnrolled && !user.mfaHasFactors) || pending || mfaResetPending
                  }
                />
              }
            >
              {t("settings.access.security.mfaResetButton")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.access.security.mfaResetConfirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {isSelf
                    ? t("settings.access.security.mfaResetConfirmDescriptionSelf")
                    : t("settings.access.security.mfaResetConfirmDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={mfaResetPending}>
                  {t("common.cancel")}
                </AlertDialogCancel>
                <AlertDialogAction
                  disabled={mfaResetPending}
                  onClick={() => void handleMfaReset()}
                >
                  {mfaResetPending ? <Spinner /> : null}
                  {t("settings.access.security.mfaResetConfirmAction")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.access.security.sessionsTitle")}</CardTitle>
          <CardDescription>{t("settings.access.security.sessionsDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Alert>
            <AlertTitle>{t("settings.access.security.jwtWarningTitle")}</AlertTitle>
            <AlertDescription>{t("settings.access.security.jwtWarningDescription")}</AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleRevokeSessions}
            disabled={pending || sessionsPending}
          >
            {sessionsPending ? <Spinner /> : null}
            {t("settings.access.security.sessionsButton")}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.access.security.suspendTitle")}</CardTitle>
          <CardDescription>{t("settings.access.security.suspendDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {protectedTarget ? (
            <p className="text-xs text-muted-foreground">{protectionReason}</p>
          ) : null}
        </CardContent>
        <CardFooter>
          {user.suspended ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleUnsuspend}
              disabled={pending || unsuspendPending}
            >
              {unsuspendPending ? <Spinner /> : null}
              {t("settings.access.security.unsuspendButton")}
            </Button>
          ) : (
            <AlertDialog open={suspendOpen} onOpenChange={setSuspendOpen}>
              <AlertDialogTrigger
                render={<Button type="button" variant="destructive" disabled={protectedTarget || pending} />}
              >
                {t("settings.access.security.suspendButton")}
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("settings.access.security.suspendConfirmTitle")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("settings.access.security.suspendConfirmDescription")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={suspendPending}>
                    {t("common.cancel")}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={suspendPending}
                    onClick={() => void handleSuspend()}
                  >
                    {suspendPending ? <Spinner /> : null}
                    {t("settings.access.security.suspendConfirmAction")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.access.security.deleteTitle")}</CardTitle>
          <CardDescription>{t("settings.access.security.deleteDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {protectedTarget ? (
            <p className="text-xs text-muted-foreground">{protectionReason}</p>
          ) : null}
        </CardContent>
        <CardFooter>
          <AlertDialog
            open={deleteOpen}
            onOpenChange={(open) => {
              setDeleteOpen(open);
              if (!open) setDeleteError(null);
            }}
          >
            <AlertDialogTrigger
              render={<Button type="button" variant="destructive" disabled={protectedTarget || pending} />}
            >
              {t("settings.access.security.deleteButton")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.access.security.deleteConfirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("settings.access.security.deleteConfirmDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              {deleteError ? (
                <Alert variant="destructive">
                  <AlertDescription>{deleteError}</AlertDescription>
                </Alert>
              ) : null}
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deletePending}>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={deletePending}
                  onClick={() => void handleDelete()}
                >
                  {deletePending ? <Spinner /> : null}
                  {t("settings.access.security.deleteConfirmAction")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>

      {user.suspended ? (
        <Badge variant="neutral" className="w-fit">
          {t("settings.access.status.suspended")}
        </Badge>
      ) : null}
    </div>
  );
}
