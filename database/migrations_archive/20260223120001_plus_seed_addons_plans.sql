-- P2-01: Seed plus_addons and plus_plans from PLUS_ADDONS catalog (idempotent)
-- Addon IDs: hr_plus, finance_plus, projects_plus, email_plus, templates_plus, self_hosted_enterprise

INSERT INTO public.plus_addons (addon_id, name_i18n_key, icon_key, pricing_model)
VALUES
  ('hr_plus', 'plus.addon.hr_plus.name', 'HR', 'subscription_seats'),
  ('finance_plus', 'plus.addon.finance_plus.name', 'FINANCE', 'subscription_seats'),
  ('projects_plus', 'plus.addon.projects_plus.name', 'PROJECTS', 'subscription_seats'),
  ('email_plus', 'plus.addon.email_plus.name', 'EMAIL', 'subscription_seats'),
  ('templates_plus', 'plus.addon.templates_plus.name', 'TEMPLATES', 'subscription_seats'),
  ('self_hosted_enterprise', 'plus.addon.self_hosted_enterprise.name', 'SERVER', 'annual_license_tenant')
ON CONFLICT (addon_id) DO UPDATE SET
  name_i18n_key = EXCLUDED.name_i18n_key,
  icon_key = EXCLUDED.icon_key,
  pricing_model = EXCLUDED.pricing_model,
  updated_at = now();

-- plus_plans: subscription_seats addons
INSERT INTO public.plus_plans (addon_id, interval, price_per_seat, currency)
VALUES
  ('hr_plus', 'quarterly', 39, 'EUR'),
  ('hr_plus', 'semiannual', 72, 'EUR'),
  ('hr_plus', 'annual', 132, 'EUR'),
  ('finance_plus', 'quarterly', 45, 'EUR'),
  ('finance_plus', 'semiannual', 84, 'EUR'),
  ('finance_plus', 'annual', 156, 'EUR'),
  ('projects_plus', 'quarterly', 49, 'EUR'),
  ('projects_plus', 'semiannual', 90, 'EUR'),
  ('projects_plus', 'annual', 168, 'EUR'),
  ('email_plus', 'quarterly', 19, 'EUR'),
  ('email_plus', 'semiannual', 36, 'EUR'),
  ('email_plus', 'annual', 66, 'EUR'),
  ('templates_plus', 'quarterly', 25, 'EUR'),
  ('templates_plus', 'semiannual', 48, 'EUR'),
  ('templates_plus', 'annual', 90, 'EUR')
ON CONFLICT (addon_id, interval) DO UPDATE SET
  price_per_seat = EXCLUDED.price_per_seat,
  updated_at = now();

-- plus_plans: annual_license_tenant (self_hosted_enterprise)
INSERT INTO public.plus_plans (addon_id, interval, price_tenant, currency)
VALUES
  ('self_hosted_enterprise', 'annual', 2400, 'EUR')
ON CONFLICT (addon_id, interval) DO UPDATE SET
  price_tenant = EXCLUDED.price_tenant,
  updated_at = now();
