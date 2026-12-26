-- Registry: Bautagebuch-Eintraege als Kalender-Verknuepfungsziel

INSERT INTO mail.entity_link_targets
  (entity_type, target_schema, target_table, display_column, detail_route, label_key, enabled, sort_order)
VALUES
  (
    'project_site_log_entry',
    'public',
    'project_site_log_entries',
    'events',
    NULL,
    'mail.entity.siteLogEntry',
    true,
    125
  )
ON CONFLICT (entity_type) DO UPDATE SET
  target_schema = EXCLUDED.target_schema,
  target_table = EXCLUDED.target_table,
  display_column = EXCLUDED.display_column,
  label_key = EXCLUDED.label_key,
  enabled = EXCLUDED.enabled,
  sort_order = EXCLUDED.sort_order;
