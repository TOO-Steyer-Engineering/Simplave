-- HR+ Add-on: Qualifikationen & Schulungen
-- Qualifikationskatalog, Mitarbeiter-Qualifikationen, Schulungsmanagement

-- ============================================
-- Qualification Catalog (Qualifikationskatalog)
-- ============================================
create table if not exists public.qualification_catalog (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  
  -- Qualification Info
  code text,
  name text not null,
  description text,
  category text, -- e.g., 'Zertifikat', 'Führerschein', 'Schulung', 'Sprache', 'Software'
  
  -- Validity
  validity_months integer, -- NULL = never expires, otherwise validity period
  reminder_months integer, -- Months before expiry to remind
  
  -- Requirements
  is_mandatory boolean not null default false, -- Required for certain positions
  required_for_positions text[], -- Array of job titles that require this
  
  -- Training
  training_provider text,
  training_duration_hours integer,
  training_cost numeric,
  
  -- Flags
  is_active boolean not null default true,
  
  -- Metadata
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_qualification_catalog_tenant 
  on public.qualification_catalog(tenant_id);

alter table public.qualification_catalog enable row level security;

create policy qualification_catalog_tenant_read 
  on public.qualification_catalog for select 
  using (tenant_id = public.current_tenant_id());

create policy qualification_catalog_tenant_write 
  on public.qualification_catalog for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Employee Qualifications (Mitarbeiter-Qualifikationen)
-- ============================================
create table if not exists public.employee_qualifications (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  qualification_id uuid not null references public.qualification_catalog(id) on delete cascade,
  
  -- Qualification Details
  acquired_at date, -- When qualification was obtained
  expires_at date, -- When it expires (calculated from validity_months or manual)
  
  -- Status
  status text not null default 'VALID', -- 'VALID', 'EXPIRING', 'EXPIRED', 'PENDING'
  
  -- Certificate/Proof
  certificate_number text,
  certificate_path text, -- Storage path to certificate file
  issuing_authority text,
  
  -- Training Details
  training_date date,
  training_location text,
  training_cost numeric,
  
  -- Notes
  notes text,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_employee_qualifications_employee 
  on public.employee_qualifications(employee_id);
create index if not exists idx_employee_qualifications_expires 
  on public.employee_qualifications(expires_at) where expires_at is not null;

alter table public.employee_qualifications enable row level security;

create policy employee_qualifications_tenant_read 
  on public.employee_qualifications for select 
  using (tenant_id = public.current_tenant_id());

create policy employee_qualifications_tenant_write 
  on public.employee_qualifications for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Training Sessions (Schulungstermine)
-- ============================================
create table if not exists public.training_sessions (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  qualification_id uuid references public.qualification_catalog(id) on delete set null,
  
  -- Training Info
  title text not null,
  description text,
  
  -- Schedule
  scheduled_date date,
  scheduled_time time,
  duration_hours numeric,
  
  -- Location
  location text,
  is_online boolean not null default false,
  meeting_link text,
  
  -- Capacity
  max_participants integer,
  
  -- Trainer
  trainer_name text,
  trainer_external boolean not null default false,
  
  -- Cost
  cost_per_person numeric,
  total_cost numeric,
  
  -- Status
  status text not null default 'SCHEDULED', -- 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
  
  -- Metadata
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_training_sessions_date 
  on public.training_sessions(scheduled_date);

alter table public.training_sessions enable row level security;

create policy training_sessions_tenant_read 
  on public.training_sessions for select 
  using (tenant_id = public.current_tenant_id());

create policy training_sessions_tenant_write 
  on public.training_sessions for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Training Participants (Schulungsteilnehmer)
-- ============================================
create table if not exists public.training_participants (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  session_id uuid not null references public.training_sessions(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  
  -- Status
  status text not null default 'REGISTERED', -- 'REGISTERED', 'ATTENDED', 'NO_SHOW', 'CANCELLED'
  
  -- Result
  passed boolean,
  score numeric,
  
  -- Certificate
  certificate_issued boolean not null default false,
  certificate_issued_at timestamp with time zone,
  
  -- Notes
  notes text,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  
  unique(session_id, employee_id)
);

create index if not exists idx_training_participants_session 
  on public.training_participants(session_id);
create index if not exists idx_training_participants_employee 
  on public.training_participants(employee_id);

alter table public.training_participants enable row level security;

create policy training_participants_tenant_read 
  on public.training_participants for select 
  using (tenant_id = public.current_tenant_id());

create policy training_participants_tenant_write 
  on public.training_participants for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Grants
-- ============================================
grant select, insert, update, delete on public.qualification_catalog to authenticated;
grant select, insert, update, delete on public.employee_qualifications to authenticated;
grant select, insert, update, delete on public.training_sessions to authenticated;
grant select, insert, update, delete on public.training_participants to authenticated;
