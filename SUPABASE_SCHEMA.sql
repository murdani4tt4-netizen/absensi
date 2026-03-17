-- ================================================
-- ABSENSISKU PRO — DATABASE SCHEMA
-- Jalankan di Supabase SQL Editor
-- ================================================

-- 1. COMPANIES (Multi-tenant)
CREATE TABLE IF NOT EXISTS companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT DEFAULT '',
  logo_url TEXT DEFAULT '',
  lat FLOAT DEFAULT 0,
  lng FLOAT DEFAULT 0,
  radius_meters INT DEFAULT 100,
  work_start TIME DEFAULT '08:00',
  work_end TIME DEFAULT '17:00',
  late_tolerance_minutes INT DEFAULT 15,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. EMPLOYEES
CREATE TABLE IF NOT EXISTS employees (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  nik TEXT NOT NULL,
  name TEXT NOT NULL,
  position TEXT DEFAULT '',
  department TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  status TEXT DEFAULT 'active' CHECK (status IN ('active','inactive','on_leave')),
  qr_secret TEXT DEFAULT gen_random_uuid()::TEXT,
  registered_devices JSONB DEFAULT '[]',
  work_schedule JSONB DEFAULT '{"days":[1,2,3,4,5]}',
  leave_balance INT DEFAULT 12,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employees_company ON employees(company_id);
CREATE INDEX IF NOT EXISTS idx_employees_nik ON employees(nik);

-- 3. ATTENDANCES
CREATE TABLE IF NOT EXISTS attendances (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  date DATE NOT NULL,
  check_in TIMESTAMPTZ,
  check_out TIMESTAMPTZ,
  check_in_photo TEXT DEFAULT '',
  check_out_photo TEXT DEFAULT '',
  check_in_lat FLOAT,
  check_in_lng FLOAT,
  check_out_lat FLOAT,
  check_out_lng FLOAT,
  check_in_device TEXT DEFAULT '',
  check_out_device TEXT DEFAULT '',
  check_in_method TEXT DEFAULT 'camera',
  check_out_method TEXT DEFAULT 'camera',
  status TEXT DEFAULT 'present' CHECK (
    status IN ('present','late','absent','leave','holiday')
  ),
  late_minutes INT DEFAULT 0,
  overtime_minutes INT DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(employee_id, date)
);

CREATE INDEX IF NOT EXISTS idx_att_company_date ON attendances(company_id, date);
CREATE INDEX IF NOT EXISTS idx_att_employee ON attendances(employee_id);

-- 4. LEAVES (Izin & Cuti)
CREATE TABLE IF NOT EXISTS leaves (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  type TEXT CHECK (type IN ('sick','annual','permission','wfh','other')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INT DEFAULT 1,
  reason TEXT NOT NULL,
  attachment_url TEXT DEFAULT '',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leaves_company ON leaves(company_id);

-- 5. LICENSES (Sistem lisensi untuk dijual)
CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  license_key TEXT UNIQUE NOT NULL,
  company_name TEXT NOT NULL DEFAULT '',
  buyer_email TEXT NOT NULL DEFAULT '',
  buyer_phone TEXT DEFAULT '',
  tier TEXT DEFAULT 'starter' CHECK (tier IN ('starter','pro','enterprise')),
  status TEXT DEFAULT 'active' CHECK (status IN ('active','expired','revoked','suspended')),
  max_employees INT DEFAULT 25,
  domain_bound TEXT DEFAULT '',
  device_fingerprint TEXT DEFAULT '',
  activated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 year'),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  watermark_id TEXT DEFAULT ''
);

-- ================================================
-- ROW LEVEL SECURITY (RLS)
-- ================================================
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE licenses ENABLE ROW LEVEL SECURITY;

-- Policies: Allow all (gunakan auth lebih ketat di produksi)
CREATE POLICY "Allow all" ON companies FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON employees FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON attendances FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON leaves FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON licenses FOR ALL USING (true) WITH CHECK (true);

-- ================================================
-- STORAGE BUCKETS
-- ================================================
-- Jalankan ini di Storage > New Bucket:
-- Nama: attendance-photos
-- Public: true
-- File size limit: 5MB
-- Allowed types: image/jpeg, image/png, image/webp

-- ================================================
-- SAMPLE DATA (Opsional — hapus di produksi)
-- ================================================
-- INSERT INTO licenses (id, license_key, company_name, buyer_email, tier, max_employees, expires_at)
-- VALUES ('demo_001', 'ABSN-PRO-2026-DEMO1-DEMO2', 'PT Demo Perusahaan', 'demo@demo.com', 'pro', 100, NOW() + INTERVAL '1 year');

-- ================================================
-- UPGRADE: Kolom tambahan untuk versi universal
-- ================================================

-- Tambah kolom org_mode ke companies (jika belum ada)
ALTER TABLE companies ADD COLUMN IF NOT EXISTS org_mode TEXT DEFAULT 'office';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS academic_year TEXT DEFAULT '2025/2026';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS semester TEXT DEFAULT 'Ganjil';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS shift_config JSONB DEFAULT '[]';

-- Tambah kolom ke employees untuk berbagai mode
ALTER TABLE employees ADD COLUMN IF NOT EXISTS parent_name TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS parent_phone TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS birth_date DATE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS shift TEXT DEFAULT '';

-- Tambah kolom ke attendances untuk absen pulang & fitur baru
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS early_leave_minutes INT DEFAULT 0;
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS session_label TEXT DEFAULT '';
ALTER TABLE attendances ADD COLUMN IF NOT EXISTS shift TEXT DEFAULT '';
-- Ubah status enum agar mendukung 'alpha'
ALTER TABLE attendances DROP CONSTRAINT IF EXISTS attendances_status_check;
ALTER TABLE attendances ADD CONSTRAINT attendances_status_check 
  CHECK (status IN ('present','late','absent','leave','holiday','alpha'));

-- UPGRADE: Radius bebas tanpa batas atas
-- 999999 = mode bebas (absensi dari mana saja)
-- Hapus constraint lama jika ada, ganti INT biasa tanpa batas
ALTER TABLE companies ALTER COLUMN radius_meters TYPE INT;
COMMENT ON COLUMN companies.radius_meters IS 'Radius dalam meter. 999999 = mode bebas tanpa batasan lokasi.';
