-- =====================================================
-- MAIL: Altbestand entfernen
-- Ersetzt durch Schema `mail` (Datenmigration in 20260707100200).
-- Kein App-Code nutzt die alten RPCs/Tabellen mehr
-- (einziger Leser src/lib/plus/exports/v2/email.ts wird auf mail.* umgestellt).
-- =====================================================

BEGIN;

-- ─────────────────────────────────────────────────────
-- 1) Alte RPCs (referenzieren Enums/Tabellen -> zuerst)
-- ─────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.email_create_outbound_draft(uuid, jsonb, jsonb, text, text, jsonb, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.email_link_message(uuid, email_entity_type, uuid, jsonb);
DROP FUNCTION IF EXISTS public.email_unlink_message(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.email_archive_by_entity(email_entity_type, uuid, boolean);
DROP FUNCTION IF EXISTS public.email_manual_sync_core(uuid);
DROP FUNCTION IF EXISTS public.email_ingest_inbound_message(text, uuid, email_ingestion_method);
DROP FUNCTION IF EXISTS public.email_sync_run_plus(uuid);
DROP FUNCTION IF EXISTS public.email_send_direct_plus(uuid);
DROP FUNCTION IF EXISTS public.email_ocr_process_attachment_plus(uuid);
DROP FUNCTION IF EXISTS public.email_set_updated_at() CASCADE;

-- ─────────────────────────────────────────────────────
-- 2) Plus-Tabellen (abhaengig von Core-Tabellen -> zuerst)
-- ─────────────────────────────────────────────────────
DROP TABLE IF EXISTS public.email_fulltext_index_plus;
DROP TABLE IF EXISTS public.email_ocr_results_plus;
DROP TABLE IF EXISTS public.email_delivery_events_plus;
DROP TABLE IF EXISTS public.email_sync_jobs_plus;
DROP TABLE IF EXISTS public.email_provider_connections_plus;
DROP TABLE IF EXISTS public.email_audit_plus;

-- ─────────────────────────────────────────────────────
-- 3) Core-Tabellen
-- ─────────────────────────────────────────────────────
DROP TABLE IF EXISTS public.email_audit_core;
DROP TABLE IF EXISTS public.email_storage_backends_core;
DROP TABLE IF EXISTS public.email_settings_core;
DROP TABLE IF EXISTS public.email_outbound_drafts_core;
DROP TABLE IF EXISTS public.email_rules_core;
DROP TABLE IF EXISTS public.email_entity_links_core;
DROP TABLE IF EXISTS public.email_attachments_core;
DROP TABLE IF EXISTS public.email_messages_core;
DROP TABLE IF EXISTS public.email_mailboxes_core;

-- ─────────────────────────────────────────────────────
-- 4) Legacy-Settings-Tabellen (20260225140000)
-- ─────────────────────────────────────────────────────
DROP TABLE IF EXISTS public.mail_provider_connections;
DROP TABLE IF EXISTS public.mail_identities;
DROP TABLE IF EXISTS public.mail_settings;

-- ─────────────────────────────────────────────────────
-- 5) Alte Enums
-- ─────────────────────────────────────────────────────
DROP TYPE IF EXISTS email_provider_type;
DROP TYPE IF EXISTS email_mailbox_type;
DROP TYPE IF EXISTS email_direction;
DROP TYPE IF EXISTS email_ingestion_method;
DROP TYPE IF EXISTS email_message_status;
DROP TYPE IF EXISTS email_link_role;
DROP TYPE IF EXISTS email_entity_type;
DROP TYPE IF EXISTS email_rule_type_core;
DROP TYPE IF EXISTS email_sync_mode_core;
DROP TYPE IF EXISTS email_storage_backend;
DROP TYPE IF EXISTS email_oversize_handling;
DROP TYPE IF EXISTS email_draft_status;
DROP TYPE IF EXISTS email_audit_event_type;
DROP TYPE IF EXISTS email_sync_mode_plus;
DROP TYPE IF EXISTS email_connection_status;
DROP TYPE IF EXISTS email_job_status;
DROP TYPE IF EXISTS email_delivery_event_type;
DROP TYPE IF EXISTS email_ocr_status;

COMMIT;
