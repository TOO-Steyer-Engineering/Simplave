-- Add entity_type column to employee_change_log for differentiating entity types
ALTER TABLE public.employee_change_log ADD COLUMN IF NOT EXISTS entity_type text DEFAULT 'employee';

-- Create index for entity_type
CREATE INDEX IF NOT EXISTS idx_employee_change_log_entity_type ON public.employee_change_log(entity_type);

-- Trigger function for employee_employments changes
CREATE OR REPLACE FUNCTION public.log_employment_changes()
RETURNS trigger AS $$
DECLARE
  v_employee_id uuid;
  v_tenant_id uuid;
BEGIN
  v_employee_id := COALESCE(NEW.employee_id, OLD.employee_id);
  v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
  
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
    VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_created', NULL, 
            NEW.job_title || ' (' || NEW.valid_from || ')', auth.uid());
    RETURN NEW;
  END IF;
  
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
    VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_deleted', 
            OLD.job_title || ' (' || OLD.valid_from || ')', NULL, auth.uid());
    RETURN OLD;
  END IF;
  
  IF TG_OP = 'UPDATE' THEN
    IF OLD.job_title IS DISTINCT FROM NEW.job_title THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_job_title', OLD.job_title, NEW.job_title, auth.uid());
    END IF;
    IF OLD.valid_from IS DISTINCT FROM NEW.valid_from THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_valid_from', OLD.valid_from::text, NEW.valid_from::text, auth.uid());
    END IF;
    IF OLD.valid_to IS DISTINCT FROM NEW.valid_to THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_valid_to', OLD.valid_to::text, NEW.valid_to::text, auth.uid());
    END IF;
    IF OLD.weekly_hours IS DISTINCT FROM NEW.weekly_hours THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_weekly_hours', OLD.weekly_hours::text, NEW.weekly_hours::text, auth.uid());
    END IF;
    IF OLD.employment_kind IS DISTINCT FROM NEW.employment_kind THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'employment', v_employee_id, 'employment_kind', OLD.employment_kind, NEW.employment_kind, auth.uid());
    END IF;
    RETURN NEW;
  END IF;
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for employments
DROP TRIGGER IF EXISTS trg_log_employment_changes ON public.employee_employments;
CREATE TRIGGER trg_log_employment_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.employee_employments
  FOR EACH ROW EXECUTE FUNCTION public.log_employment_changes();

-- Trigger function for employee_documents changes
CREATE OR REPLACE FUNCTION public.log_document_changes()
RETURNS trigger AS $$
DECLARE
  v_employee_id uuid;
  v_tenant_id uuid;
BEGIN
  v_employee_id := COALESCE(NEW.employee_id, OLD.employee_id);
  v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
  
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
    VALUES (v_tenant_id, 'document', v_employee_id, 'document_created', NULL, NEW.title, auth.uid());
    RETURN NEW;
  END IF;
  
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
    VALUES (v_tenant_id, 'document', v_employee_id, 'document_deleted', OLD.title, NULL, auth.uid());
    RETURN OLD;
  END IF;
  
  IF TG_OP = 'UPDATE' THEN
    IF OLD.title IS DISTINCT FROM NEW.title THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'document', v_employee_id, 'document_title', OLD.title, NEW.title, auth.uid());
    END IF;
    IF OLD.expires_at IS DISTINCT FROM NEW.expires_at THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'document', v_employee_id, 'document_expires_at', OLD.expires_at::text, NEW.expires_at::text, auth.uid());
    END IF;
    IF OLD.category IS DISTINCT FROM NEW.category THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'document', v_employee_id, 'document_category', OLD.category, NEW.category, auth.uid());
    END IF;
    IF OLD.file_path IS DISTINCT FROM NEW.file_path THEN
      INSERT INTO public.employee_change_log(tenant_id, entity_type, entity_id, field_name, old_value, new_value, changed_by)
      VALUES (v_tenant_id, 'document', v_employee_id, 'document_file_uploaded', 
              CASE WHEN OLD.file_path IS NULL THEN 'keine' ELSE 'vorhanden' END,
              CASE WHEN NEW.file_path IS NULL THEN 'keine' ELSE 'vorhanden' END, auth.uid());
    END IF;
    RETURN NEW;
  END IF;
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for documents
DROP TRIGGER IF EXISTS trg_log_document_changes ON public.employee_documents;
CREATE TRIGGER trg_log_document_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.employee_documents
  FOR EACH ROW EXECUTE FUNCTION public.log_document_changes();
