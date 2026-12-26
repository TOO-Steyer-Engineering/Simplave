-- Firmenlimit wird nicht mehr in der UI gepflegt.
-- Bestehende Installationen auf ein praktisch unbegrenztes Quota heben,
-- damit create_additional_tenant / bootstrap nicht bei 3 bzw. 10 stoppen.

update public.installation_settings
set tenant_quota = 9999,
    updated_at = now()
where singleton = true
  and tenant_quota < 9999;

alter table public.installation_settings
  alter column tenant_quota set default 9999;
