-- Teams-Join-URL getrennt speichern (Graph onlineMeeting.joinUrl).

ALTER TABLE mail.calendar_events
  ADD COLUMN IF NOT EXISTS online_meeting_url text NULL;

COMMENT ON COLUMN mail.calendar_events.online_meeting_url IS
  'Microsoft Teams / Online-Meeting Join-URL (Graph onlineMeeting.joinUrl)';
