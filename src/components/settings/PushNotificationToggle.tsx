"use client";

import { useCallback, useEffect, useState } from "react";
import { BellOff, BellRing, Send, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";

type PushState = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

const SW_URL = "/sw.js";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function saveSubscription(subscription: PushSubscription) {
  return fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  });
}

async function getRegistration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" });
}

/**
 * Push-Benachrichtigungen für dieses Gerät an- und abschalten. Auf dem iPhone geht das nur in der
 * App vom Home-Bildschirm (Safari → Teilen → Zum Home-Bildschirm), nicht im normalen Browser-Tab.
 */
export function PushNotificationToggle() {
  const t = useT();
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const refresh = useCallback(async () => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) {
      // iOS bietet Web Push nur Apps an, die vom Home-Bildschirm gestartet wurden.
      setState(isIos() && !isStandalone() ? "needs-install" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription && Notification.permission === "granted") {
        // Still nachmelden, damit der Server das Gerät auch nach einem Datenbank-Reset kennt.
        const response = await saveSubscription(subscription).catch(() => null);
        setState(response?.ok === false ? "off" : "on");
      } else {
        setState("off");
      }
    } catch {
      setState("off");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      // Muss direkt aus dem Tippen kommen, sonst ignoriert iOS die Abfrage.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage({ kind: "error", text: t("settings.push.notAllowed") });
        await refresh();
        return;
      }
      const keyResponse = await fetch("/api/push");
      const keyData = (await keyResponse.json().catch(() => null)) as { publicKey?: string } | null;
      if (!keyResponse.ok || !keyData?.publicKey) throw new Error(t("settings.push.enableFailed"));

      const registration = await getRegistration();
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        });
      }
      const saved = await saveSubscription(subscription);
      if (!saved.ok) {
        await subscription.unsubscribe().catch(() => false);
        throw new Error(t("settings.push.enableFailed"));
      }
      setMessage({ kind: "ok", text: t("settings.push.enabled") });
      setState("on");
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : t("settings.push.enableFailed") });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => {});
        await subscription.unsubscribe();
      }
      setMessage({ kind: "ok", text: t("settings.push.disabled") });
      setState("off");
    } catch {
      setMessage({ kind: "error", text: t("settings.push.disableFailed") });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) {
        setState("off");
        return;
      }
      const response = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      setMessage(
        response.ok
          ? { kind: "ok", text: t("settings.push.testSent") }
          : { kind: "error", text: t("settings.push.testFailed") },
      );
    } catch {
      setMessage({ kind: "error", text: t("settings.push.testFailed") });
    } finally {
      setBusy(false);
    }
  }

  const hint: Record<PushState, string> = {
    loading: t("settings.push.checking"),
    unsupported: t("settings.push.unsupported"),
    "needs-install": t("settings.push.needsInstall"),
    denied: t("settings.push.denied"),
    off: t("settings.push.offHint"),
    on: t("settings.push.onHint"),
  };

  return (
    <div className="max-w-xl space-y-3">
      <div className="flex items-center gap-2">
        <Smartphone className="size-4 text-[var(--shell-text-muted)]" aria-hidden />
        <h2 className="text-lg font-medium">{t("settings.push.title")}</h2>
        {state === "on" ? (
          <span className="ui-status ui-status--ok ml-auto">
            {t("settings.push.on")}
          </span>
        ) : null}
      </div>
      <p className="text-sm text-[var(--shell-text-secondary)]">{hint[state]}</p>

      {message ? (
        <div
          role="status"
          className={
            message.kind === "ok"
              ? "rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]"
              : "rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]"
          }
        >
          {message.text}
        </div>
      ) : null}

      {state === "off" ? (
        <Button type="button" variant="default" size="sm" onClick={() => void enable()} disabled={busy}>
          <BellRing className="size-4" aria-hidden />
          {busy ? t("settings.push.enabling") : t("settings.push.enable")}
        </Button>
      ) : null}

      {state === "on" ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void sendTest()} disabled={busy}>
            <Send className="size-4" aria-hidden />
            {t("settings.push.sendTest")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void disable()} disabled={busy}>
            <BellOff className="size-4" aria-hidden />
            {t("settings.push.turnOff")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
