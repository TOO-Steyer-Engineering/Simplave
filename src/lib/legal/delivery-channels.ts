/**
 * P2.5: Legal Runtime Delivery Channel Model
 * Spec: P2.5 Scheduled Execution, Delivery Channels & Operational Reporting
 *
 * Definiert projektkonforme Delivery-Channels für Reminder-, Escalation- und Admin-Hinweise.
 */

export type LegalDeliveryChannel =
  | "in_app_user"
  | "in_app_admin"
  | "runtime_center";

/** Mapping: source_type (hr_core_notifications) → Delivery Channel */
const SOURCE_TYPE_TO_CHANNEL: Record<string, LegalDeliveryChannel> = {
  LEGAL_RUNTIME_REMINDER_FIRST_PRIVACY_NOTICE: "in_app_user",
  LEGAL_RUNTIME_REMINDER_FIRST_TERMS: "in_app_user",
  LEGAL_RUNTIME_REMINDER_FOLLOW_UP_PRIVACY_NOTICE: "in_app_user",
  LEGAL_RUNTIME_REMINDER_FOLLOW_UP_TERMS: "in_app_user",
  LEGAL_RUNTIME_REMINDER_FINAL_PRIVACY_NOTICE: "in_app_user",
  LEGAL_RUNTIME_REMINDER_FINAL_TERMS: "in_app_user",
  LEGAL_RUNTIME_REMINDER_RUN_ADMIN: "in_app_admin",
};

/** Ermittelt den Delivery-Channel für einen source_type */
export function getDeliveryChannelForSourceType(
  sourceType: string
): LegalDeliveryChannel {
  return (
    SOURCE_TYPE_TO_CHANNEL[sourceType] ??
    (sourceType.startsWith("LEGAL_RUNTIME_") ? "in_app_admin" : "in_app_user")
  );
}

/** Alle Legal-Runtime-spezifischen Channels */
export const LEGAL_DELIVERY_CHANNELS: LegalDeliveryChannel[] = [
  "in_app_user",
  "in_app_admin",
  "runtime_center",
];
