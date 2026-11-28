-- ============================================================================
-- NutriFlow Circular Aquaponics - Supabase PostgreSQL Schema & RLS Policies
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tabel Log Sensor Air Kolam (ESP32 -> Supabase)
-- Parameter: Ketinggian Air (cm - HC-SR04 GPIO 19/21), Turbidity (NTU - GPIO 35), Estimasi Amonia (ppm)
CREATE TABLE IF NOT EXISTS public.sensor_logs (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  water_level NUMERIC(6, 2) NOT NULL,
  turbidity NUMERIC(6, 2) NOT NULL,
  ammonia NUMERIC(6, 3) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sensor_logs_created_at ON public.sensor_logs (created_at DESC);

-- 2. Tabel Kontrol Aktuator (10 Perangkat sesuai Pemetaan GPIO Terbaru)
CREATE TABLE IF NOT EXISTS public.actuator_controls (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'pump',
  pin INT NOT NULL,
  is_servo BOOLEAN NOT NULL DEFAULT FALSE,
  state BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.actuator_controls (id, label, category, pin, is_servo, state) VALUES
  ('inflow',        'Pompa Inflow (Air Masuk)',             'pump',     32, FALSE, FALSE),
  ('outflow',       'Pompa Outflow (Kuras Air)',            'pump',     33, FALSE, FALSE),
  ('circ',          'Pompa Celup Sirkulasi',                'pump',     25, FALSE, TRUE),
  ('harvestpump',   'Pompa Panen (Wolffia → Saringan)',     'pump',     26, FALSE, FALSE),
  ('feedpump',      'Pompa Feed / Pakan Ikan',              'pump',     27, FALSE, FALSE),
  ('growlight',     'Grow Light LED',                       'lighting', 14, FALSE, TRUE),
  ('heater',        'Lampu Pijar Pengering',                'lighting', 12, FALSE, FALSE),
  ('aerator',       'Aerator Kolam Lele',                   'pump',     13, FALSE, TRUE),
  ('servo_harvest', 'Servo 360° Panen (Penyapu Saringan)',  'servo',    18, TRUE,  FALSE),
  ('servo_feed',    'Servo Pakan Ikan (SG90 Biru)',         'servo',    23, TRUE,  FALSE)
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  category = EXCLUDED.category,
  pin = EXCLUDED.pin,
  is_servo = EXCLUDED.is_servo;

-- 3. Tabel Jadwal Pakan Ikan Harian (Scheduler)
CREATE TABLE IF NOT EXISTS public.schedules (
  id BIGSERIAL PRIMARY KEY,
  feed_time TEXT NOT NULL,
  duration_sec INT NOT NULL DEFAULT 5,
  feed_type TEXT NOT NULL DEFAULT 'pelet' CHECK (feed_type IN ('wolffia', 'pelet')),
  label TEXT NOT NULL DEFAULT 'Pakan Harian',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS feed_type TEXT NOT NULL DEFAULT 'pelet';

INSERT INTO public.schedules (feed_time, duration_sec, feed_type, label, enabled)
SELECT v.feed_time, v.duration_sec, v.feed_type, v.label, v.enabled
FROM (VALUES
  ('07:00', 5, 'pelet',   'Pelet Pagi',   TRUE),
  ('12:30', 8, 'wolffia', 'Wolffia Siang', TRUE),
  ('17:30', 5, 'pelet',   'Pelet Sore',   TRUE)
) AS v(feed_time, duration_sec, feed_type, label, enabled)
WHERE NOT EXISTS (SELECT 1 FROM public.schedules LIMIT 1);

-- 4. Tabel Pengaturan Sistem (Mode, Jadwal Growlight, Siklus Panen & Servo 360)
CREATE TABLE IF NOT EXISTS public.settings (
  id INT PRIMARY KEY DEFAULT 1,
  mode TEXT NOT NULL DEFAULT 'auto' CHECK (mode IN ('auto', 'manual')),
  sensor_checks_per_day INT NOT NULL DEFAULT 288,
  sensor_interval_min INT NOT NULL DEFAULT 5,
  photo_per_day INT NOT NULL DEFAULT 6,
  growlight_on TEXT NOT NULL DEFAULT '06:00',
  growlight_off TEXT NOT NULL DEFAULT '18:00',
  harvest_trigger_pct NUMERIC(5, 2) NOT NULL DEFAULT 90,
  harvest_pump_sec INT NOT NULL DEFAULT 10,
  heater_duration_min INT NOT NULL DEFAULT 60,
  servo_harvest_sec NUMERIC(4, 1) NOT NULL DEFAULT 3.0,
  servo_harvest_back_sec NUMERIC(4, 1) NOT NULL DEFAULT 3.0,
  servo_harvest_reverse BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pastikan kolom baru tetap ditambahkan & mendukung desimal 0.1 detik
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS growlight_on TEXT NOT NULL DEFAULT '06:00';
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS growlight_off TEXT NOT NULL DEFAULT '18:00';
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS harvest_trigger_pct NUMERIC(5, 2) NOT NULL DEFAULT 90;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS harvest_pump_sec INT NOT NULL DEFAULT 10;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS heater_duration_min INT NOT NULL DEFAULT 60;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_harvest_sec NUMERIC(4, 1) NOT NULL DEFAULT 3.0;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_harvest_back_sec NUMERIC(4, 1) NOT NULL DEFAULT 3.0;
ALTER TABLE public.settings ALTER COLUMN servo_harvest_sec TYPE NUMERIC(4, 1) USING servo_harvest_sec::NUMERIC(4, 1);
ALTER TABLE public.settings ALTER COLUMN servo_harvest_back_sec TYPE NUMERIC(4, 1) USING servo_harvest_back_sec::NUMERIC(4, 1);
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_harvest_reverse BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS esp32_last_seen TIMESTAMPTZ;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS cam_last_seen TIMESTAMPTZ;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS cam_capture_requested BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_test_requested BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_feed_open_deg INT NOT NULL DEFAULT 90;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_feed_close_deg INT NOT NULL DEFAULT 0;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_feed_sec INT NOT NULL DEFAULT 3;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS servo_feed_test_requested BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO public.settings (
  id, mode, sensor_checks_per_day, sensor_interval_min, photo_per_day,
  growlight_on, growlight_off, harvest_trigger_pct, harvest_pump_sec,
  heater_duration_min, servo_harvest_sec, servo_harvest_reverse
)
VALUES (1, 'auto', 288, 5, 6, '06:00', '18:00', 90, 10, 60, 3, FALSE)
ON CONFLICT (id) DO NOTHING;

-- 5. Tabel Hasil Pemotretan & Analisis Visual ExG (ESP32-CAM -> Supabase)
CREATE TABLE IF NOT EXISTS public.wolffia_scans (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  image_url TEXT NOT NULL,
  avg_r NUMERIC(6, 2) NOT NULL DEFAULT 0,
  avg_g NUMERIC(6, 2) NOT NULL DEFAULT 0,
  avg_b NUMERIC(6, 2) NOT NULL DEFAULT 0,
  exg_score NUMERIC(7, 2) NOT NULL DEFAULT 0,
  harvest_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  health_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  yellow_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  harvest_status TEXT NOT NULL DEFAULT 'MASA TUMBUH'
);

CREATE INDEX IF NOT EXISTS idx_wolffia_scans_created_at ON public.wolffia_scans (created_at DESC);

-- 6. Tabel Pendataan & Absensi Ikan Kolam + Log Panen Manual
CREATE TABLE IF NOT EXISTS public.fish_inventory (
  id BIGSERIAL PRIMARY KEY,
  batch_name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT 'Lele Sangkuriang',
  stocked_date DATE NOT NULL DEFAULT CURRENT_DATE,
  initial_count INT NOT NULL DEFAULT 0,
  current_count INT NOT NULL DEFAULT 0,
  avg_weight_gram NUMERIC(6, 1) NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'Sehat',
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fish_logs (
  id BIGSERIAL PRIMARY KEY,
  fish_id BIGINT REFERENCES public.fish_inventory(id) ON DELETE CASCADE,
  batch_name TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('absen', 'panen', 'tambah', 'mortalitas')),
  qty_delta INT NOT NULL DEFAULT 0,
  weight_kg NUMERIC(6, 2) NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- GRANT PERMISSIONS (Mencegah error "permission denied for table ...")
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.sensor_logs, public.actuator_controls, public.schedules, public.settings, public.wolffia_scans TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.sensor_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actuator_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wolffia_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fish_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fish_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS auth_select_sensors ON public.sensor_logs;
CREATE POLICY auth_select_sensors ON public.sensor_logs
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS auth_all_actuators ON public.actuator_controls;
CREATE POLICY auth_all_actuators ON public.actuator_controls
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS auth_all_schedules ON public.schedules;
CREATE POLICY auth_all_schedules ON public.schedules
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS auth_all_settings ON public.settings;
CREATE POLICY auth_all_settings ON public.settings
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS auth_all_scans ON public.wolffia_scans;
CREATE POLICY auth_all_scans ON public.wolffia_scans
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS auth_all_fish_inventory ON public.fish_inventory;
CREATE POLICY auth_all_fish_inventory ON public.fish_inventory
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS auth_all_fish_logs ON public.fish_logs;
CREATE POLICY auth_all_fish_logs ON public.fish_logs
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

-- Policies untuk Anon Key (ESP32 & ESP32-CAM)
DROP POLICY IF EXISTS iot_insert_sensors ON public.sensor_logs;
CREATE POLICY iot_insert_sensors ON public.sensor_logs
  FOR INSERT TO anon WITH CHECK (TRUE);

DROP POLICY IF EXISTS iot_select_sensors ON public.sensor_logs;
CREATE POLICY iot_select_sensors ON public.sensor_logs
  FOR SELECT TO anon USING (TRUE);

DROP POLICY IF EXISTS iot_select_actuators ON public.actuator_controls;
CREATE POLICY iot_select_actuators ON public.actuator_controls
  FOR SELECT TO anon USING (TRUE);

DROP POLICY IF EXISTS iot_update_actuators ON public.actuator_controls;
CREATE POLICY iot_update_actuators ON public.actuator_controls
  FOR UPDATE TO anon USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS iot_select_schedules ON public.schedules;
CREATE POLICY iot_select_schedules ON public.schedules
  FOR SELECT TO anon USING (TRUE);

DROP POLICY IF EXISTS iot_select_settings ON public.settings;
CREATE POLICY iot_select_settings ON public.settings
  FOR SELECT TO anon USING (TRUE);

DROP POLICY IF EXISTS iot_update_settings ON public.settings;
CREATE POLICY iot_update_settings ON public.settings
  FOR UPDATE TO anon USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS iot_insert_scans ON public.wolffia_scans;
CREATE POLICY iot_insert_scans ON public.wolffia_scans
  FOR INSERT TO anon WITH CHECK (TRUE);

DROP POLICY IF EXISTS iot_select_scans ON public.wolffia_scans;
CREATE POLICY iot_select_scans ON public.wolffia_scans
  FOR SELECT TO anon USING (TRUE);

-- ============================================================================
-- SUPABASE STORAGE BUCKET: wolffia-images
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('wolffia-images', 'wolffia-images', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS storage_upload_wolffia_anon ON storage.objects;
CREATE POLICY storage_upload_wolffia_anon ON storage.objects
  FOR INSERT TO anon WITH CHECK (bucket_id = 'wolffia-images');

DROP POLICY IF EXISTS storage_upload_wolffia_auth ON storage.objects;
CREATE POLICY storage_upload_wolffia_auth ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'wolffia-images');

DROP POLICY IF EXISTS storage_delete_wolffia_auth ON storage.objects;
CREATE POLICY storage_delete_wolffia_auth ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'wolffia-images');

DROP POLICY IF EXISTS storage_read_wolffia_public ON storage.objects;
CREATE POLICY storage_read_wolffia_public ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'wolffia-images');
