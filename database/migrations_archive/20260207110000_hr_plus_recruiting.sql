-- HR+ Add-on: Recruiting Module
-- This module is separate from Basic HR and can be purchased as an add-on

-- ============================================
-- Recruiting Pipelines (optional, for different processes)
-- ============================================
create table if not exists public.recruiting_pipelines (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  name text not null,
  description text,
  is_default boolean not null default false,
  is_active boolean not null default true,
  stages jsonb not null default '["Bewerbung", "Screening", "Interview", "Angebot", "Eingestellt", "Abgelehnt"]'::jsonb,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

alter table public.recruiting_pipelines enable row level security;

create policy recruiting_pipelines_tenant_read 
  on public.recruiting_pipelines for select 
  using (tenant_id = public.current_tenant_id());

create policy recruiting_pipelines_tenant_write 
  on public.recruiting_pipelines for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Candidates (Bewerber)
-- ============================================
create table if not exists public.candidates (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  
  -- Basic Info
  first_name text not null,
  last_name text not null,
  email text,
  phone text,
  
  -- Application Details
  position_applied text, -- Job title they applied for
  department_id uuid references public.departments(id),
  location_id uuid references public.locations(id),
  source text, -- e.g., "LinkedIn", "Website", "Referral", "Agency"
  referral_employee_id uuid references public.employees(id),
  
  -- Pipeline Status
  pipeline_id uuid references public.recruiting_pipelines(id),
  current_stage text not null default 'Bewerbung',
  status text not null default 'ACTIVE', -- ACTIVE, HIRED, REJECTED, WITHDRAWN
  
  -- Documents/Notes
  resume_path text, -- Storage path to resume
  cover_letter_path text,
  notes text,
  
  -- Salary expectations
  salary_expectation_min numeric,
  salary_expectation_max numeric,
  salary_expectation_currency text default 'EUR',
  
  -- Availability
  earliest_start_date date,
  
  -- If hired, link to employee
  hired_employee_id uuid references public.employees(id),
  hired_at timestamp with time zone,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists idx_candidates_tenant on public.candidates(tenant_id);
create index if not exists idx_candidates_status on public.candidates(status);
create index if not exists idx_candidates_stage on public.candidates(current_stage);

alter table public.candidates enable row level security;

create policy candidates_tenant_read 
  on public.candidates for select 
  using (tenant_id = public.current_tenant_id());

create policy candidates_tenant_write 
  on public.candidates for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Candidate Activities (Pipeline-Aktivitäten)
-- ============================================
create table if not exists public.candidate_activities (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  
  -- Activity Type
  activity_type text not null, -- "STAGE_CHANGE", "NOTE", "EMAIL", "INTERVIEW", "CALL", "OFFER", "REJECTION"
  
  -- Stage tracking (for STAGE_CHANGE)
  from_stage text,
  to_stage text,
  
  -- Content
  title text,
  description text,
  
  -- Interview specifics
  scheduled_at timestamp with time zone,
  interview_type text, -- "PHONE", "VIDEO", "ONSITE"
  interviewers jsonb, -- Array of employee IDs or names
  interview_result text, -- "POSITIVE", "NEGATIVE", "NEUTRAL"
  interview_notes text,
  
  -- Offer specifics
  offer_salary numeric,
  offer_start_date date,
  offer_accepted boolean,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists idx_candidate_activities_candidate on public.candidate_activities(candidate_id);
create index if not exists idx_candidate_activities_type on public.candidate_activities(activity_type);

alter table public.candidate_activities enable row level security;

create policy candidate_activities_tenant_read 
  on public.candidate_activities for select 
  using (tenant_id = public.current_tenant_id());

create policy candidate_activities_tenant_write 
  on public.candidate_activities for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Note: Default pipeline is created per-tenant at runtime
-- when the recruiting module is first accessed
-- ============================================

-- ============================================
-- Grants
-- ============================================
grant select, insert, update, delete on public.recruiting_pipelines to authenticated;
grant select, insert, update, delete on public.candidates to authenticated;
grant select, insert, update, delete on public.candidate_activities to authenticated;
