-- Design-Einstellung: Scrollbars global ein-/ausblenden (Scrollen bleibt aktiv)
ALTER TABLE core.company_branding
ADD COLUMN IF NOT EXISTS show_scrollbars boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN core.company_branding.show_scrollbars IS
  'When false, native/custom scrollbars are hidden app-wide; scrolling remains enabled.';

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS ui_show_scrollbars boolean;

COMMENT ON COLUMN public.profiles.ui_show_scrollbars IS
  'User-scoped scrollbar visibility when no tenant context is available.';
