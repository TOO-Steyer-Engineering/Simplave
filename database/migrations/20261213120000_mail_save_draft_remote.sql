-- Beleg als Entwurf ins Postfach legen (Outlook/Apple Mail am Handy und PC):
-- Job message.save_draft für den Mail-Dienst und neue gemerkte Versandwege.

create or replace function mail.queue_save_draft(p_message_id uuid) returns bigint
  language plpgsql security definer
  set search_path to 'mail', 'public'
as $$
declare
  v_tenant_id uuid;
  v_account_id uuid;
  v_job_id bigint;
begin
  v_tenant_id := mail.current_tenant_id();
  if v_tenant_id is null then raise exception 'No tenant context'; end if;

  select account_id into v_account_id
    from mail.email_messages
   where id = p_message_id and tenant_id = v_tenant_id and direction = 'outbound' and is_draft;
  if v_account_id is null then
    raise exception 'Draft not found';
  end if;

  insert into mail.jobs (tenant_id, account_id, job_type, payload, priority, max_attempts)
  values (v_tenant_id, v_account_id, 'message.save_draft', jsonb_build_object('messageId', p_message_id), 10, 3)
  returning id into v_job_id;

  return v_job_id;
end;
$$;

revoke all on function mail.queue_save_draft(uuid) from public;
grant execute on function mail.queue_save_draft(uuid) to authenticated, service_role;

alter table public.profiles drop constraint if exists profiles_finance_send_mode_check;
alter table public.profiles
  add constraint profiles_finance_send_mode_check
  check (finance_send_mode is null or finance_send_mode in ('simplave', 'external', 'draft', 'share'));

comment on column public.profiles.finance_send_mode is
  'Gemerkter Weg beim Senden von Belegen: simplave (Mailfenster), draft (Entwurf ins Postfach), share (Teilen am Handy) oder external (.eml). Null = jedes Mal fragen.';

notify pgrst, 'reload schema';
