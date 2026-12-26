-- HR+ Add-on: Onboarding/Offboarding Checklisten
-- Strukturierte Checklisten für Ein-/Austritt mit Verantwortlichen und Deadlines

-- ============================================
-- Checklist Templates (Vorlagen)
-- ============================================
create table if not exists public.checklist_templates (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  
  -- Template Info
  name text not null,
  description text,
  checklist_type text not null, -- 'ONBOARDING', 'OFFBOARDING', 'GENERAL'
  
  -- Settings
  is_default boolean not null default false, -- Auto-apply when new employee is created
  is_active boolean not null default true,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

alter table public.checklist_templates enable row level security;

create policy checklist_templates_tenant_read 
  on public.checklist_templates for select 
  using (tenant_id = public.current_tenant_id());

create policy checklist_templates_tenant_write 
  on public.checklist_templates for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Checklist Template Items (Vorlage-Aufgaben)
-- ============================================
create table if not exists public.checklist_template_items (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  template_id uuid not null references public.checklist_templates(id) on delete cascade,
  
  -- Item Info
  title text not null,
  description text,
  category text, -- e.g., 'IT', 'HR', 'Facilities', 'Training'
  
  -- Assignment
  default_assignee_role text, -- Role that should handle this by default
  
  -- Timing
  due_days_offset integer, -- Days relative to start/end date (negative = before)
  
  -- Order
  sort_order integer not null default 0,
  
  -- Flags
  is_required boolean not null default true,
  is_active boolean not null default true
);

create index if not exists idx_checklist_template_items_template 
  on public.checklist_template_items(template_id);

alter table public.checklist_template_items enable row level security;

create policy checklist_template_items_tenant_read 
  on public.checklist_template_items for select 
  using (tenant_id = public.current_tenant_id());

create policy checklist_template_items_tenant_write 
  on public.checklist_template_items for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Employee Checklists (Zugewiesene Checklisten)
-- ============================================
create table if not exists public.employee_checklists (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  template_id uuid references public.checklist_templates(id),
  
  -- Checklist Info
  name text not null,
  checklist_type text not null, -- 'ONBOARDING', 'OFFBOARDING', 'GENERAL'
  
  -- Reference Date
  reference_date date, -- Start date for onboarding, end date for offboarding
  
  -- Status
  status text not null default 'IN_PROGRESS', -- 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
  completed_at timestamp with time zone,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists idx_employee_checklists_employee 
  on public.employee_checklists(employee_id);

alter table public.employee_checklists enable row level security;

create policy employee_checklists_tenant_read 
  on public.employee_checklists for select 
  using (tenant_id = public.current_tenant_id());

create policy employee_checklists_tenant_write 
  on public.employee_checklists for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Employee Checklist Items (Einzelne Aufgaben)
-- ============================================
create table if not exists public.employee_checklist_items (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  checklist_id uuid not null references public.employee_checklists(id) on delete cascade,
  template_item_id uuid references public.checklist_template_items(id),
  
  -- Item Info
  title text not null,
  description text,
  category text,
  
  -- Assignment
  assignee_employee_id uuid references public.employees(id),
  assignee_role text,
  
  -- Timing
  due_date date,
  
  -- Status
  is_completed boolean not null default false,
  completed_at timestamp with time zone,
  completed_by uuid references auth.users(id),
  
  -- Notes
  notes text,
  
  -- Order
  sort_order integer not null default 0,
  is_required boolean not null default true
);

create index if not exists idx_employee_checklist_items_checklist 
  on public.employee_checklist_items(checklist_id);

alter table public.employee_checklist_items enable row level security;

create policy employee_checklist_items_tenant_read 
  on public.employee_checklist_items for select 
  using (tenant_id = public.current_tenant_id());

create policy employee_checklist_items_tenant_write 
  on public.employee_checklist_items for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Grants
-- ============================================
grant select, insert, update, delete on public.checklist_templates to authenticated;
grant select, insert, update, delete on public.checklist_template_items to authenticated;
grant select, insert, update, delete on public.employee_checklists to authenticated;
grant select, insert, update, delete on public.employee_checklist_items to authenticated;
