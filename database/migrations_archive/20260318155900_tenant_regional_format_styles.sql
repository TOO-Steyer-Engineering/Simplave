-- Regional display preferences (tenant-wide; independent of session UI language override).

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS regional_date_style text DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS regional_time_style text DEFAULT 'short';

UPDATE public.tenant_settings
SET regional_date_style = 'medium'
WHERE regional_date_style IS NULL OR regional_date_style NOT IN ('short', 'medium', 'long');

UPDATE public.tenant_settings
SET regional_time_style = 'short'
WHERE regional_time_style IS NULL OR regional_time_style NOT IN ('short', 'medium');

ALTER TABLE public.tenant_settings
  ALTER COLUMN regional_date_style SET DEFAULT 'medium',
  ALTER COLUMN regional_date_style SET NOT NULL;

ALTER TABLE public.tenant_settings
  ALTER COLUMN regional_time_style SET DEFAULT 'short',
  ALTER COLUMN regional_time_style SET NOT NULL;

COMMENT ON COLUMN public.tenant_settings.regional_date_style IS 'Intl dateStyle: short | medium | long (tenant formatting default).';
COMMENT ON COLUMN public.tenant_settings.regional_time_style IS 'Intl timeStyle: short | medium (tenant formatting default).';

ALTER TABLE public.tenant_settings
  DROP CONSTRAINT IF EXISTS tenant_settings_regional_date_style_check;

ALTER TABLE public.tenant_settings
  ADD CONSTRAINT tenant_settings_regional_date_style_check
  CHECK (regional_date_style IN ('short', 'medium', 'long'));

ALTER TABLE public.tenant_settings
  DROP CONSTRAINT IF EXISTS tenant_settings_regional_time_style_check;

ALTER TABLE public.tenant_settings
  ADD CONSTRAINT tenant_settings_regional_time_style_check
  CHECK (regional_time_style IN ('short', 'medium'));
