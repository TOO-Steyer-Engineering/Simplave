-- Shell-Hintergrundfarbe (Einstellungen → Design), Light-Fläche App/Sidebar/Main.
-- Default bleibt das bisherige App-Grau (#f5f5f5) via App-Code, wenn null.

begin;

alter table core.company_branding
  add column if not exists background_color text;

comment on column core.company_branding.background_color is
  'Optional shell surface hex (light app/sidebar/main background). Null = app default #f5f5f5.';

alter table public.profiles
  add column if not exists ui_background_color text;

comment on column public.profiles.ui_background_color is
  'Optional user UI shell surface hex when tenant branding is not used';

commit;
