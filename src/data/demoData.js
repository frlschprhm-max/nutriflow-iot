import { createWolffiaPondThumbnail } from '../utils/exg';

export const INITIAL_ACTUATORS = [
  { id: 'inflow', label: 'Pompa Inflow (Air Masuk)', category: 'pump', pin: 32, is_servo: false, state: false },
  { id: 'outflow', label: 'Pompa Outflow (Kuras Air)', category: 'pump', pin: 33, is_servo: false, state: false },
  { id: 'circ', label: 'Pompa Celup Sirkulasi', category: 'pump', pin: 25, is_servo: false, state: true },
  { id: 'harvestpump', label: 'Pompa Panen (Wolffia → Saringan)', category: 'pump', pin: 26, is_servo: false, state: false },
  { id: 'feedpump', label: 'Pompa Feed / Pakan Ikan', category: 'pump', pin: 27, is_servo: false, state: false },
  { id: 'growlight', label: 'Grow Light LED', category: 'lighting', pin: 14, is_servo: false, state: true },
  { id: 'heater', label: 'Lampu Pijar Pengering', category: 'lighting', pin: 12, is_servo: false, state: false },
  { id: 'aerator', label: 'Aerator Kolam Lele', category: 'pump', pin: 13, is_servo: false, state: true },
  { id: 'servo_harvest', label: 'Servo 360° Panen (Penyapu)', category: 'servo', pin: 18, is_servo: true, state: false },
  { id: 'servo_feed', label: 'Servo Pakan Ikan (SG90 Biru)', category: 'servo', pin: 23, is_servo: true, state: false },
].map((item) => ({ ...item, updated_at: new Date().toISOString() }));

export const INITIAL_SETTINGS = {
  id: 1,
  mode: 'auto',
  sensor_checks_per_day: 288,
  sensor_interval_min: 5,
  photo_per_day: 6,
  growlight_on: '06:00',
  growlight_off: '18:00',
  harvest_trigger_pct: 90,
  harvest_pump_sec: 10,
  heater_duration_min: 60,
  servo_harvest_sec: 3,
  servo_harvest_back_sec: 3,
  servo_harvest_reverse: false,
  servo_feed_open_deg: 90,
  servo_feed_close_deg: 0,
  servo_feed_sec: 3,
};

export const INITIAL_SCHEDULES = [
  { id: 1, feed_time: '07:00', duration_sec: 5, feed_type: 'pelet', label: 'Pelet Pagi', enabled: true },
  { id: 2, feed_time: '12:30', duration_sec: 8, feed_type: 'wolffia', label: 'Wolffia Siang', enabled: true },
  { id: 3, feed_time: '17:30', duration_sec: 5, feed_type: 'pelet', label: 'Pelet Sore', enabled: true },
];

export const INITIAL_FISH_INVENTORY = [
  {
    id: 1,
    batch_name: 'Kolam Lele Utama — Batch A',
    species: 'Lele Sangkuriang',
    stocked_date: '2026-10-15',
    initial_count: 150,
    current_count: 142,
    avg_weight_gram: 95,
    status: 'Sehat & Aktif',
    notes: 'Respon pakan cepat, air sirkulasi jernih.',
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    batch_name: 'Kolam Pembesaran — Batch B',
    species: 'Lele Dumbo',
    stocked_date: '2026-11-05',
    initial_count: 100,
    current_count: 98,
    avg_weight_gram: 42,
    status: 'Sehat',
    notes: 'Diberi campuran pelet + 20% bubuk Wolffia.',
    updated_at: new Date().toISOString(),
  },
];

export const INITIAL_FISH_LOGS = [
  {
    id: 1,
    fish_id: 1,
    batch_name: 'Kolam Lele Utama — Batch A',
    action_type: 'absen',
    qty_delta: 0,
    weight_kg: 0,
    note: 'Absensi pagi: ikan aktif merespons pakan otomatis.',
    created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
  },
];

export function generateDemoSensorLogs(count = 28) {
  const now = Date.now();
  const logs = [];
  for (let i = count - 1; i >= 0; i--) {
    const t = new Date(now - i * 45 * 60 * 1000);
    const wave = Math.sin((count - i) * 0.35);
    const micro = Math.cos((count - i) * 0.7);
    const turbidity = Number((33.0 + wave * 6.5 + Math.abs(micro) * 3.2).toFixed(1));
    const ammonia = Number(Math.max(0.08, turbidity * 0.0068).toFixed(3));
    logs.push({
      id: count - i,
      created_at: t.toISOString(),
      water_level: Number((23.4 + wave * 1.3 + micro * 0.4).toFixed(1)),
      turbidity,
      ammonia,
    });
  }
  return logs.reverse();
}

export function generateInitialDemoLiveScan() {
  const avgR = 58.6;
  const avgG = 153.2;
  const avgB = 50.8;
  const harvest = 91.2;
  const health = 92.8;
  return {
    id: 1001,
    created_at: new Date().toISOString(),
    image_url: createWolffiaPondThumbnail({
      harvestPct: harvest,
      healthPct: health,
      seed: 19,
    }),
    avg_r: avgR,
    avg_g: avgG,
    avg_b: avgB,
    exg_score: Number((2 * avgG - avgR - avgB).toFixed(2)),
    harvest_pct: harvest,
    health_pct: health,
    yellow_pct: Number((100 - health).toFixed(1)),
    harvest_status: 'SIAP PANEN',
  };
}
