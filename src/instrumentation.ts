/**
 * Next.js runs this once on server start.
 *
 * - Auto-Start: bereits konfigurierte Self-Hosted Docker-Container nach einem
 *   Server-/Maschinen-Neustart wieder hochfahren, damit der Nutzer NICHT erneut
 *   in den Runtime-Setup-Assistenten geschickt wird (der erscheint nur bei der
 *   echten Erstkonfiguration).
 * - P4-07: Warnung loggen, falls in Production die Stripe-Webhook-Konfiguration fehlt.
 */
export async function register() {
  // Docker-Aufrufe (child_process) gibt es nur in der Node.js-Runtime.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { ensureSelfHostedStackRunning } = await import(
        "@/lib/runtime/database-stack.server"
      );
      const result = await ensureSelfHostedStackRunning();
      if (result.started.length > 0) {
        console.info(
          `[runtime] Self-Hosted-Container automatisch gestartet: ${result.started.join(", ")}`,
        );
      } else if (
        !result.ok &&
        result.reason &&
        result.reason !== "not_self_hosted" &&
        result.reason !== "not_configured"
      ) {
        console.warn(
          `[runtime] Self-Hosted-Stack konnte nicht automatisch gestartet werden: ${result.reason}`,
        );
      }
    } catch (error) {
      console.warn("[runtime] Auto-Start des Self-Hosted-Stacks fehlgeschlagen:", error);
    }

    try {
      const { startBackupScheduler } = await import("@/lib/backup/scheduler.server");
      startBackupScheduler();
    } catch (error) {
      console.warn("[backup] Zeitgeber konnte nicht gestartet werden:", error);
    }

    try {
      const { startSiteReportReminderScheduler } = await import(
        "@/lib/site-field/site-report-reminder.server"
      );
      startSiteReportReminderScheduler();
    } catch {
      console.warn("[site-report] Erinnerung an den Tagesbericht konnte nicht gestartet werden.");
    }

    try {
      const { startTimeEntryReminderScheduler } = await import("@/lib/hr/time-entry-reminder.server");
      startTimeEntryReminderScheduler();
    } catch {
      console.warn("[time-reminder] Tägliche Erinnerung an die Arbeitszeit konnte nicht gestartet werden.");
    }

    try {
      const { startLivekitRemovalScheduler } = await import(
        "@/lib/chat/livekit-removal-scheduler.server"
      );
      startLivekitRemovalScheduler();
    } catch {
      console.warn(
        "[chat/livekit-removal] Zeitgeber konnte nicht gestartet werden.",
      );
    }
  }

  if (process.env.NODE_ENV === "production") {
    if (!process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET.length === 0) {
      console.warn(
        "[P4-07] STRIPE_WEBHOOK_SECRET is not set in production. Payment webhooks may fail or be insecure."
      );
    }
  }
}
