"use client";
import { Button } from "@/components/ui/button";

import * as React from "react";
import { useRouter } from "next/navigation";
import { logoutAction } from "@/app/(main)/actions/logout";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  evaluateSessionExpiry,
  secondsUntilSessionEnd,
} from "@/lib/auth/session-policy";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { useClientMounted } from "@/lib/react/use-client-mounted";

const ACTIVITY_CHANNEL = "easyerp-session-activity";
const ACTIVITY_EVENTS = [
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
  "visibilitychange",
] as const;

export type SessionIdleGuardProps = {
  disabled?: boolean;
  inactivityMinutes: number;
  timeboxHours: number;
  warningMinutes?: number;
  sessionStartedAt: string | null;
  lastActivityAt: string | null;
};

function parseTimestamp(value: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function SessionIdleGuard({
  disabled = false,
  inactivityMinutes,
  timeboxHours,
  warningMinutes = 3,
  sessionStartedAt,
  lastActivityAt,
}: SessionIdleGuardProps) {
  const t = useT();
  const router = useRouter();
  const mounted = useClientMounted();
  const [showWarning, setShowWarning] = React.useState(false);
  const [remainingSeconds, setRemainingSeconds] = React.useState<number | null>(
    null,
  );

  const lastActivityRef = React.useRef<Date>(
    parseTimestamp(lastActivityAt) ?? new Date(),
  );
  const sessionStartedRef = React.useRef<Date>(
    parseTimestamp(sessionStartedAt) ?? new Date(),
  );
  const channelRef = React.useRef<BroadcastChannel | null>(null);
  const loggingOutRef = React.useRef(false);

  const bumpActivity = React.useCallback(() => {
    lastActivityRef.current = new Date();
    channelRef.current?.postMessage({ type: "activity", at: Date.now() });
    setShowWarning(false);
  }, []);

  const performLogout = React.useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    try {
      await logoutAction();
    } catch {
      router.replace("/auth/login?reason=session_expired");
    }
  }, [router]);

  React.useEffect(() => {
    if (disabled) return;

    lastActivityRef.current = parseTimestamp(lastActivityAt) ?? new Date();
    sessionStartedRef.current = parseTimestamp(sessionStartedAt) ?? new Date();
  }, [disabled, lastActivityAt, sessionStartedAt]);

  React.useEffect(() => {
    if (disabled) return;

    if (typeof BroadcastChannel !== "undefined") {
      channelRef.current = new BroadcastChannel(ACTIVITY_CHANNEL);
      channelRef.current.onmessage = (event) => {
        if (event.data?.type === "activity" && typeof event.data.at === "number") {
          lastActivityRef.current = new Date(event.data.at);
          setShowWarning(false);
        }
      };
    }

    const onActivity = () => {
      if (document.visibilityState === "hidden") return;
      bumpActivity();
    };

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, onActivity, { passive: true });
    }

    return () => {
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, onActivity);
      }
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [disabled, bumpActivity]);

  React.useEffect(() => {
    if (disabled) return;

    const tick = () => {
      const evaluation = evaluateSessionExpiry(
        lastActivityRef.current,
        sessionStartedRef.current,
        inactivityMinutes,
        timeboxHours,
      );
      const secondsLeft = secondsUntilSessionEnd(evaluation);
      setRemainingSeconds(secondsLeft);

      if (evaluation.expired) {
        void performLogout();
        return;
      }

      setShowWarning(secondsLeft <= warningMinutes * 60);
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [
    disabled,
    inactivityMinutes,
    timeboxHours,
    warningMinutes,
    performLogout,
  ]);

  React.useEffect(() => {
    if (disabled) return;

    const heartbeat = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/session/heartbeat", { method: "POST" });
        if (!res.ok) return;
        const body = (await res.json()) as {
          expired?: boolean;
          sessionStartedAt?: string | null;
          lastActivityAt?: string | null;
        };
        if (body.expired) {
          void performLogout();
          return;
        }
        if (body.lastActivityAt) {
          const parsed = parseTimestamp(body.lastActivityAt);
          if (parsed) lastActivityRef.current = parsed;
        }
        if (body.sessionStartedAt) {
          const parsed = parseTimestamp(body.sessionStartedAt);
          if (parsed) sessionStartedRef.current = parsed;
        }
      } catch {
        // Best effort.
      }
    };

    const intervalId = window.setInterval(() => {
      void heartbeat();
    }, 5 * 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, [disabled, performLogout]);

  if (disabled || !mounted) return null;

  const minutesLeft =
    remainingSeconds == null ? warningMinutes : Math.max(1, Math.ceil(remainingSeconds / 60));

  return (
    <Dialog open={showWarning} onOpenChange={setShowWarning}>
      <DialogContent className={formDialogContentClass} showCloseButton={false}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("security.session.warningTitle")}</DialogTitle>
          <DialogDescription>
            {t("security.session.warningBody", { minutes: String(minutesLeft) })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className={cn("gap-2 sm:justify-end", formDialogFooterClass)}>
          <Button type="button" className={buttonClasses({ variant: "outline" })}
            onClick={() => void performLogout()}
          >
            {t("security.session.logoutNow")}
          </Button>
          <Button type="button" className={buttonClasses({ variant: "primary" })}
            onClick={bumpActivity}
          >
            {t("security.session.continueWorking")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
