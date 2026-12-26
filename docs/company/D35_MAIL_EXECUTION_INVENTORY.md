# D35 Mail Execution Inventory

**Version:** 2026-03-08

## Reusable Existing Assets

| Asset | Pfad | Wiederverwendung |
|-------|------|------------------|
| Document Mail Handoff | `src/lib/company/document-mail-handoff.ts` | ✅ Payload-Basis für Execution |
| Document Delivery Context | `src/lib/company/document-delivery.ts` | ✅ Preparation/Validation Layer |
| Mail Integration (Company Defaults) | `src/lib/company/mail-integration.ts` | ✅ Signatur/Footer-Daten |
| Mail Handoff Status UI | `src/components/company/DocumentMailHandoffStatus.tsx` | ✅ Erweitern um Execution-Status |
| Delivery Summary UI | `src/components/company/DocumentDeliverySummary.tsx` | ✅ Bestehend |
| `mail_settings` | DB | ✅ mode, reply_to, logging_bcc |
| `mail_identities` | DB | ✅ from_address, reply_to, logging_address |
| `finance_plus.outbound_messages` | DB | ✅ status (draft/queued/sent/failed) – Tracking-Tabelle |
| `finance_plus.email_templates` | DB | ✅ Subject/Body-Templates pro Dokumenttyp |
| `finance_invoice_email_logs` | DB | ✅ Logging für mailto-Versand |
| `email_create_outbound_draft` | RPC | ✅ Draft-Erstellung mit BCC |

## Gaps

| Gap | Beschreibung |
|-----|--------------|
| Kein SMTP/Provider-Client | Kein Nodemailer, Resend, SendGrid o.ä. |
| Keine Queue/Worker | Kein Background-Job-Runner für Versand |
| Kein Execution-Code | Handoff-Payload wird nirgends an Versand übergeben |
| Reply-To/BCC nicht bei Versand genutzt | Nur gespeichert, nicht angewendet |
| Email-Templates nicht gerendert | `finance_plus.email_templates` nicht mit Document-Variablen verbunden |

## Conflicts / Legacy Overlaps

| Konflikt | Entscheidung |
|----------|--------------|
| Zwei Mail-Settings-Systeme (mail_settings vs. email_settings_core) | `mail_settings` ist die UI-seitig genutzte Quelle → Source of Truth |
| Zwei BCC-Quellen (tenant_settings vs. mail_settings) | `mail_settings.logging_bcc` als primäre Quelle, Fallback `tenant_settings` |
| `finance_invoice_email_logs` vs. `finance_plus.outbound_messages` | `outbound_messages` für strukturiertes Tracking, `email_logs` für Legacy-mailto |

## Target Architecture

```
Document Delivery Context (D21) → Mail Handoff (D28) → Mail Execution (D35)
                                                          ↓
                                                    prepare → queue → execute → result
                                                          ↓
                                                    finance_plus.outbound_messages (tracking)
```

Mail Execution nutzt `mail_settings` als Konfigurationsquelle, `mail_identities` für Absender/Reply-To, und `finance_plus.outbound_messages` für Status-Tracking. Kein neues Mail-Subsystem.
