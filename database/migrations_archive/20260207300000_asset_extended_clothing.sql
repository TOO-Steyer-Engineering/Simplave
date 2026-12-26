-- =====================================================
-- Migration: Extended Asset Fields, Clothing Sizes, Inventory
-- =====================================================

-- 1) Extended fields for assets (category-specific data like credit card number, SIM, license plate)
ALTER TABLE public.hr_core_assets
  ADD COLUMN IF NOT EXISTS extra_data jsonb DEFAULT '{}'::jsonb;

-- extra_data usage per category:
-- CREDIT_CARD: { "card_number_last4": "1234", "card_holder": "Max Mustermann", "card_type": "VISA", "expiry_date": "2027-12", "limit_eur": 5000, "issuing_bank": "Deutsche Bank" }
-- SIM_CARD: { "sim_number": "8949...", "phone_number": "+49...", "provider": "Telekom", "tariff": "Business M", "pin": "****", "puk": "****" }
-- VEHICLE: { "license_plate": "M-AB 1234", "vin": "WBA...", "fuel_type": "Diesel", "color": "Schwarz", "mileage_at_handover": 15000, "insurance_no": "...", "leasing_end": "2027-06-30" }
-- FUEL_CARD: { "card_number": "...", "provider": "Aral/Shell", "pin_set": true, "monthly_limit_eur": 300 }
-- CLOTHING: { "size": "L", "color": "Schwarz", "material": "..." }

COMMENT ON COLUMN public.hr_core_assets.extra_data IS 'Category-specific extended fields as JSON (credit card details, SIM info, vehicle data, etc.)';

-- 2) Seed standard asset categories (idempotent)
CREATE OR REPLACE FUNCTION public.seed_default_asset_categories()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  SELECT public.current_tenant_id() INTO v_tenant_id;
  IF v_tenant_id IS NULL THEN RETURN; END IF;

  INSERT INTO public.hr_core_asset_categories (tenant_id, code, name, requires_serial_number) VALUES
    (v_tenant_id, 'LAPTOP',       'Laptop / Notebook',         true),
    (v_tenant_id, 'DESKTOP',      'Desktop-PC',                true),
    (v_tenant_id, 'MONITOR',      'Monitor / Bildschirm',      true),
    (v_tenant_id, 'PHONE',        'Mobiltelefon / Smartphone',  true),
    (v_tenant_id, 'TABLET',       'Tablet',                     true),
    (v_tenant_id, 'SIM_CARD',     'SIM-Karte',                  false),
    (v_tenant_id, 'HEADSET',      'Headset / Kopfhörer',        false),
    (v_tenant_id, 'KEYBOARD',     'Tastatur',                   false),
    (v_tenant_id, 'MOUSE',        'Maus',                       false),
    (v_tenant_id, 'DOCKING',      'Dockingstation',             true),
    (v_tenant_id, 'VEHICLE',      'Firmenwagen',                true),
    (v_tenant_id, 'FUEL_CARD',    'Tankkarte',                  false),
    (v_tenant_id, 'CREDIT_CARD',  'Firmenkreditkarte',          false),
    (v_tenant_id, 'KEY',          'Schlüssel',                   false),
    (v_tenant_id, 'ACCESS_CARD',  'Zutrittskarte / Badge',      false),
    (v_tenant_id, 'PARKING',      'Parkausweis',                 false),
    (v_tenant_id, 'TOOL',         'Werkzeug / Spezialausrüstung', false),
    (v_tenant_id, 'PPE',          'Schutzausrüstung (PSA)',      false),
    (v_tenant_id, 'CLOTHING',     'Dienstkleidung',              false),
    (v_tenant_id, 'FURNITURE',    'Büromöbel',                   false),
    (v_tenant_id, 'SOFTWARE',     'Software-Lizenz',             false),
    (v_tenant_id, 'OTHER',        'Sonstiges',                   false)
  ON CONFLICT (tenant_id, code) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_default_asset_categories() TO authenticated;

-- =====================================================
-- 3) Employee Clothing Sizes (HR-Core)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.hr_core_employee_clothing_sizes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hr_core_employees(id) ON DELETE CASCADE,

  -- Standard sizes
  shirt_size text,           -- XS, S, M, L, XL, XXL, 3XL etc.
  pants_size text,           -- e.g. "50", "52", "34/32" etc.
  shoe_size text,            -- e.g. "42", "43"
  jacket_size text,          -- e.g. "50", "52", "L"
  glove_size text,           -- e.g. "8", "9", "M"
  head_size text,            -- e.g. "57", "58" (for helmets/caps)
  
  -- Additional clothing info
  safety_shoe_type text,     -- e.g. "S3", "S1P"
  hi_vis_class text,         -- e.g. "Klasse 2", "Klasse 3"
  
  notes text,
  updated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),

  UNIQUE(tenant_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_employee_clothing_employee ON public.hr_core_employee_clothing_sizes(employee_id);

ALTER TABLE public.hr_core_employee_clothing_sizes ENABLE ROW LEVEL SECURITY;

CREATE POLICY clothing_sizes_tenant_read ON public.hr_core_employee_clothing_sizes
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY clothing_sizes_tenant_write ON public.hr_core_employee_clothing_sizes
  FOR ALL USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_core_employee_clothing_sizes TO authenticated;

-- =====================================================
-- 4) Clothing Inventory / Stock Management (HR+)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.hr_plus_clothing_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- Clothing item definition
  article_code text NOT NULL,       -- e.g. "SHIRT-POLO", "JACKET-WINTER"
  article_name text NOT NULL,       -- e.g. "Poloshirt Firmenlogo", "Winterjacke"
  article_type text NOT NULL DEFAULT 'CLOTHING',  -- CLOTHING, PPE, FOOTWEAR
  size text NOT NULL,               -- XS, S, M, L, XL, XXL ...
  color text,                       -- Optional color

  -- Stock levels
  stock_quantity integer NOT NULL DEFAULT 0,   -- Current stock on hand
  min_stock_level integer DEFAULT 0,           -- Reorder threshold
  
  -- Pricing
  unit_price numeric(10,2),

  is_active boolean DEFAULT true,
  updated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_clothing_inv_tenant_article_size_color
  ON public.hr_plus_clothing_inventory (tenant_id, article_code, size, COALESCE(color, ''));

ALTER TABLE public.hr_plus_clothing_inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY clothing_inv_tenant_read ON public.hr_plus_clothing_inventory
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY clothing_inv_tenant_write ON public.hr_plus_clothing_inventory
  FOR ALL USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_plus_clothing_inventory TO authenticated;

-- =====================================================
-- 5) Clothing Issues (track what was issued to whom) (HR+)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.hr_plus_clothing_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hr_core_employees(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES public.hr_plus_clothing_inventory(id) ON DELETE CASCADE,

  quantity integer NOT NULL DEFAULT 1,
  issued_at date NOT NULL DEFAULT CURRENT_DATE,
  issued_by uuid REFERENCES auth.users(id),
  returned_at date,
  returned_quantity integer DEFAULT 0,
  condition_at_return text,  -- GOOD, FAIR, WORN, DAMAGED
  notes text,

  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clothing_issues_employee ON public.hr_plus_clothing_issues(employee_id);
CREATE INDEX IF NOT EXISTS idx_clothing_issues_item ON public.hr_plus_clothing_issues(inventory_item_id);

ALTER TABLE public.hr_plus_clothing_issues ENABLE ROW LEVEL SECURITY;

CREATE POLICY clothing_issues_tenant_read ON public.hr_plus_clothing_issues
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY clothing_issues_tenant_write ON public.hr_plus_clothing_issues
  FOR ALL USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_plus_clothing_issues TO authenticated;

-- =====================================================
-- 6) View: Clothing demand overview (sizes needed per article)
-- =====================================================
CREATE OR REPLACE VIEW public.hr_plus_v_clothing_demand AS
SELECT
  cs.tenant_id,
  cs.shirt_size,
  cs.pants_size,
  cs.shoe_size,
  cs.jacket_size,
  cs.glove_size,
  cs.head_size,
  cs.safety_shoe_type,
  e.id AS employee_id,
  e.first_name,
  e.last_name,
  e.is_active
FROM public.hr_core_employee_clothing_sizes cs
JOIN public.hr_core_employees e ON e.id = cs.employee_id
WHERE e.is_active = true;

GRANT SELECT ON public.hr_plus_v_clothing_demand TO authenticated;
