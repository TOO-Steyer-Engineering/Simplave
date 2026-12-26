-- SDEWC: db-lint „unused parameter“ für p_entity_primary_link / p_entity_secondary_links
-- Signatur unverändert (kein Breaking Change). Tabelle email_outbound_drafts_core hat (Stand Mail-Core-Migration)
-- keine Spalten für Entity-Links — Parameter bleiben API-reserviert; minimale Referenz nur für Lint.

begin;

create or replace function public.email_create_outbound_draft(
  p_mailbox_id uuid,
  p_to_addresses jsonb,
  p_cc_addresses jsonb,
  p_subject text,
  p_body text,
  p_attachment_refs jsonb,
  p_entity_primary_link jsonb,
  p_entity_secondary_links jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_mailbox record;
  v_draft_id uuid;
  v_bcc jsonb;
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    raise exception 'No tenant context';
  end if;

  select id, logging_address, default_from_address
  into v_mailbox
  from public.email_mailboxes_core
  where id = p_mailbox_id and tenant_id = v_tenant_id;

  if v_mailbox.id is null then
    raise exception 'Mailbox not found';
  end if;

  v_bcc := jsonb_build_array(v_mailbox.logging_address);

  -- Explizite Referenz der reservierten JSONb-Parameter (noch keine Persistenz in email_outbound_drafts_core).
  perform jsonb_typeof(p_entity_primary_link);
  perform jsonb_typeof(p_entity_secondary_links);

  insert into public.email_outbound_drafts_core (
    tenant_id, created_by_user_id, mailbox_id, from_address,
    to_addresses, cc_addresses, bcc_addresses, subject, body_plaintext,
    attachment_refs, must_include_logging_address, logging_address,
    preview_required, status
  ) values (
    v_tenant_id,
    auth.uid(),
    p_mailbox_id,
    coalesce(v_mailbox.default_from_address, ''),
    coalesce(p_to_addresses, '[]'::jsonb),
    coalesce(p_cc_addresses, '[]'::jsonb),
    v_bcc,
    coalesce(p_subject, ''),
    p_body,
    coalesce(p_attachment_refs, '[]'::jsonb),
    true,
    v_mailbox.logging_address,
    true,
    'created'
  )
  returning id into v_draft_id;

  return jsonb_build_object(
    'draft_id', v_draft_id,
    'logging_address', v_mailbox.logging_address,
    'open_in_client', jsonb_build_object('mailto', 'mailto:?bcc=' || v_mailbox.logging_address)
  );
end;
$$;

grant execute on function public.email_create_outbound_draft(uuid, jsonb, jsonb, text, text, jsonb, jsonb, jsonb) to authenticated;

commit;
