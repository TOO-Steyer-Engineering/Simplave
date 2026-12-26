import type { FinanceSteeringExternalDeliveryPreferencesRow } from "./finance-steering-a11a-preferences";
import {
  financeSteeringExternalEmailEligibleForFrequency,
  financeSteeringExternalPushEligibleForFrequency,
} from "./finance-steering-a11a-channel-contract";
import type { FinanceSteeringNotificationKind } from "./finance-steering-notification-model";

/**
 * A12c: single immediate external mirror channel per in-app delivery (push preferred when eligible;
 * otherwise email immediate) to avoid duplicate urgent pings across channels.
 */
export function financeSteeringExternalResolveImmediateMirrorChannel(args: {
  kind: FinanceSteeringNotificationKind;
  tenantEmailAllowed: boolean;
  tenantPushAllowed: boolean;
  prefs: FinanceSteeringExternalDeliveryPreferencesRow;
}): "push" | "email" | null {
  const pushPrefsOk = args.prefs.push_enabled && args.prefs.push_frequency === "immediate";
  const pushEligible =
    args.tenantPushAllowed &&
    pushPrefsOk &&
    financeSteeringExternalPushEligibleForFrequency(args.kind, args.prefs.push_frequency);

  if (pushEligible) return "push";

  const emailImmediate =
    args.tenantEmailAllowed &&
    args.prefs.email_enabled &&
    args.prefs.email_frequency === "immediate" &&
    financeSteeringExternalEmailEligibleForFrequency(args.kind, "immediate");

  if (emailImmediate) return "email";

  return null;
}
