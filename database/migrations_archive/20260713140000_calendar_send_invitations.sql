-- Kalender: Einladungen optional beim Push zum Provider

ALTER TABLE mail.calendar_events
  ADD COLUMN IF NOT EXISTS send_invitations boolean NOT NULL DEFAULT true;
