-- Microsoft 365 (Graph) lehnte bis Oktober 2026 jeden Versand ab (MIME nicht Base64-kodiert).
-- Offene Wiederholungen solcher Versuche dürfen nach der Korrektur nicht nachträglich rausgehen:
-- Der Nutzer hat die Mail inzwischen womöglich anders verschickt. Alle Versandaufträge, die schon
-- einmal gescheitert sind und noch auf eine Wiederholung warten, werden beendet; die Mail gilt als
-- nicht gesendet und kann in Simplave bewusst neu verschickt werden.

WITH cancelled AS (
  UPDATE mail.jobs
     SET status = 'dead',
         finished_at = now(),
         locked_by = NULL,
         locked_at = NULL,
         last_error = COALESCE(last_error, '') || ' [abgebrochen: keine Wiederholung nach Graph-Korrektur]'
   WHERE job_type = 'message.send'
     AND status = 'pending'
     AND attempts >= 1
     AND last_error IS NOT NULL
  RETURNING payload->>'messageId' AS message_id
)
UPDATE mail.email_messages m
   SET send_status = 'failed'
  FROM cancelled c
 WHERE m.id::text = c.message_id
   AND m.send_status IN ('queued', 'sending');
