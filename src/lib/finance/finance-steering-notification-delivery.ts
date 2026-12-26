import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/database/server";
import type { FinanceSteeringProactiveSignal } from "./finance-steering-alert-rules";
import {
  FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE,
  financeSteeringCooldownHoursForSeverity,
  financeSteeringInAppCategoryForKind,
  financeSteeringNotificationContextKey,
  financeSteeringNotificationKindForSignal,
  type FinanceSteeringNotificationContext,
  type FinanceSteeringNotificationPayloadV1,
} from "./finance-steering-notification-model";
import { resolveFinanceSteeringNotificationRecipientUserIds } from "./finance-steering-notification-recipients";
import { financeSteeringShouldSkipInAppDelivery } from "./finance-steering-a11c-delivery-guards";
import {
  financeSteeringFetchSuppressionRow,
  financeSteeringIsDismissed,
  financeSteeringIsInCooldown,
  financeSteeringUpsertSuppressionAfterDelivery,
} from "./finance-steering-notification-suppression";
import { financeSteeringFetchWorkflowStatusForOwnerSignal } from "./finance-steering-workflow";
import {
  financeSteeringMaybeEnqueueExternalEmailAfterInApp,
  financeSteeringPrefetchExternalPrefsForDelivery,
  financeSteeringTenantExternalEmailAllowedAdmin,
  financeSteeringTenantExternalPushAllowedAdmin,
} from "./finance-steering-a11a-external-delivery";
import { normalizeFinanceSteeringExternalPreferencesRow } from "./finance-steering-a11a-preferences";
import type { FinanceSteeringExternalDeliveryPreferencesRow } from "./finance-steering-a11a-preferences";

type Translate = (key: string, vars?: Record<string, string>) => string;

/**
 * Persists in-app notifications (hr_core_notifications) for active A9 signals with cooldown / dismiss rules.
 * Uses service role to insert for recipients (incl. finance.manage escalation); caller must be server-only with trusted tenant.
 */
export async function deliverFinanceSteeringAlertNotifications(args: {
  userSupabase: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  signals: readonly FinanceSteeringProactiveSignal[];
  context: FinanceSteeringNotificationContext;
  t: Translate;
  managerUserIds: ReadonlySet<string>;
}): Promise<{ delivered: number; skipped: number }> {
  let delivered = 0;
  let skipped = 0;

  let service:
    | Awaited<ReturnType<typeof createServiceRoleClient>>
    | null = null;
  try {
    service = await createServiceRoleClient();
  } catch {
    return { delivered: 0, skipped: args.signals.length };
  }

  const nowMs = Date.now();

  let externalPrefsMap: Map<string, FinanceSteeringExternalDeliveryPreferencesRow> | null = null;
  let tenantExternalEmailAllowed = false;
  let tenantExternalPushAllowed = false;
  if (service) {
    const recipientIds = new Set<string>();
    for (const signal of args.signals) {
      const rec = await resolveFinanceSteeringNotificationRecipientUserIds(
        args.userSupabase,
        args.tenantId,
        args.actorUserId,
        signal
      );
      for (const id of rec) recipientIds.add(id);
    }
    const [emailGov, pushGov] = await Promise.all([
      financeSteeringTenantExternalEmailAllowedAdmin(service, args.tenantId),
      financeSteeringTenantExternalPushAllowedAdmin(service, args.tenantId),
    ]);
    tenantExternalEmailAllowed = emailGov;
    tenantExternalPushAllowed = pushGov;
    externalPrefsMap = await financeSteeringPrefetchExternalPrefsForDelivery(
      service,
      args.tenantId,
      [...recipientIds]
    );
  }

  for (const signal of args.signals) {
    const contextKey = financeSteeringNotificationContextKey(args.context, signal);
    const cooldownH = financeSteeringCooldownHoursForSeverity(signal.severity);
    const recipients = await resolveFinanceSteeringNotificationRecipientUserIds(
      args.userSupabase,
      args.tenantId,
      args.actorUserId,
      signal
    );

    for (const userId of recipients) {
      const isMgr = args.managerUserIds.has(userId);
      const kind = financeSteeringNotificationKindForSignal(signal.severity, isMgr);
      const category = financeSteeringInAppCategoryForKind(kind);

      const existing = await financeSteeringFetchSuppressionRow(
        service,
        args.tenantId,
        userId,
        signal.ruleId,
        contextKey
      );
      const suppressionDismissActive = Boolean(
        existing && financeSteeringIsDismissed(existing.dismiss_until, nowMs)
      );
      const suppressionCooldownActive = Boolean(
        existing && financeSteeringIsInCooldown(existing.last_delivered_at, cooldownH, nowMs)
      );
      const workflowStatus =
        service !== null
          ? await financeSteeringFetchWorkflowStatusForOwnerSignal(
              service,
              args.tenantId,
              userId,
              signal.ruleId,
              contextKey
            )
          : null;
      if (
        financeSteeringShouldSkipInAppDelivery({
          suppressionDismissActive,
          suppressionCooldownActive,
          workflowStatus,
        })
      ) {
        skipped += 1;
        continue;
      }

      const title = args.t(signal.titleKey, signal.bodyParams);
      const body = args.t(signal.bodyKey, signal.bodyParams);
      const payload: FinanceSteeringNotificationPayloadV1 = {
        v: 1,
        ruleId: signal.ruleId,
        contextKey,
        context: args.context,
        kind,
        titleKey: signal.titleKey,
        bodyKey: signal.bodyKey,
        bodyParams: signal.bodyParams,
      };

      const { error } = await service.from("hr_core_notifications").insert({
        tenant_id: args.tenantId,
        user_id: userId,
        category,
        title,
        body,
        link: signal.actionHref ?? null,
        source_type: FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE,
        source_id: null,
        payload: payload as unknown as Record<string, unknown>,
      });
      if (error) {
        skipped += 1;
        continue;
      }

      const deliveredAt = new Date().toISOString();
      await financeSteeringUpsertSuppressionAfterDelivery(
        service,
        args.tenantId,
        userId,
        signal.ruleId,
        contextKey,
        deliveredAt
      );
      delivered += 1;

      if (service && externalPrefsMap) {
        const prefs =
          externalPrefsMap.get(userId) ??
          normalizeFinanceSteeringExternalPreferencesRow(null, args.tenantId, userId);
        await financeSteeringMaybeEnqueueExternalEmailAfterInApp({
          service,
          tenantId: args.tenantId,
          userId,
          kind,
          context: args.context,
          contextKey,
          ruleId: signal.ruleId,
          signalTitleResolved: title,
          signalBodyResolved: body,
          link: signal.actionHref ?? null,
          tenantEmailAllowed: tenantExternalEmailAllowed,
          tenantPushAllowed: tenantExternalPushAllowed,
          prefs,
          deliveredAtIso: deliveredAt,
        });
      }
    }
  }

  return { delivered, skipped };
}
