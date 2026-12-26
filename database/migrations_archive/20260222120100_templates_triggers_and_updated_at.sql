-- =====================================================
-- TEMPLATES: Triggers für updated_at
-- =====================================================

CREATE OR REPLACE FUNCTION templates_core.templates_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_render_profiles_updated_at ON templates_core.render_profiles;
CREATE TRIGGER trg_render_profiles_updated_at
  BEFORE UPDATE ON templates_core.render_profiles
  FOR EACH ROW EXECUTE FUNCTION templates_core.templates_set_updated_at();

DROP TRIGGER IF EXISTS trg_doc_type_updated_at ON templates_core.template_document_types;
CREATE TRIGGER trg_doc_type_updated_at
  BEFORE UPDATE ON templates_core.template_document_types
  FOR EACH ROW EXECUTE FUNCTION templates_core.templates_set_updated_at();

DROP TRIGGER IF EXISTS trg_print_check_updated_at ON templates_core.print_check_profiles;
CREATE TRIGGER trg_print_check_updated_at
  BEFORE UPDATE ON templates_core.print_check_profiles
  FOR EACH ROW EXECUTE FUNCTION templates_core.templates_set_updated_at();

DROP TRIGGER IF EXISTS trg_tpl_def_updated_at ON templates_core.template_definitions;
CREATE TRIGGER trg_tpl_def_updated_at
  BEFORE UPDATE ON templates_core.template_definitions
  FOR EACH ROW EXECUTE FUNCTION templates_core.templates_set_updated_at();

DROP TRIGGER IF EXISTS trg_var_reg_updated_at ON templates_core.variable_registry;
CREATE TRIGGER trg_var_reg_updated_at
  BEFORE UPDATE ON templates_core.variable_registry
  FOR EACH ROW EXECUTE FUNCTION templates_core.templates_set_updated_at();
