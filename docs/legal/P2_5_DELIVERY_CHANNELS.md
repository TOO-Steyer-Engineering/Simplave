# P2.5 Delivery Channels – Legal Runtime

**Spec:** p2_5_scheduled_execution_delivery_channels_operational_reporting

## Channel-Modell

| Channel | Zielgruppe | Verwendung |
|---------|------------|------------|
| in_app_user | Endnutzer | Reminder-Hinweise (first, follow_up, final) |
| in_app_admin | Tenant-Admins (legal.admin) | Run-Bestätigung, Eskalationen |
| runtime_center | Runtime-Zentrum | Reserve für zentrale Ansichten |

## Mapping: source_type → Channel

| source_type | Channel |
|-------------|---------|
| LEGAL_RUNTIME_REMINDER_FIRST_PRIVACY_NOTICE | in_app_user |
| LEGAL_RUNTIME_REMINDER_FIRST_TERMS | in_app_user |
| LEGAL_RUNTIME_REMINDER_FOLLOW_UP_* | in_app_user |
| LEGAL_RUNTIME_REMINDER_FINAL_* | in_app_user |
| LEGAL_RUNTIME_REMINDER_RUN_ADMIN | in_app_admin |
| Sonstige LEGAL_RUNTIME_* | in_app_admin (Fallback) |

## Implementierung

- `src/lib/legal/delivery-channels.ts`: `getDeliveryChannelForSourceType(sourceType)`, `LEGAL_DELIVERY_CHANNELS`
- Benachrichtigungen gehen über `hr_core_notifications` mit `source_type`; der Channel wird daraus abgeleitet
