import { useState } from 'react';
import { Check, Copy, Cpu, Camera, Database, Wrench } from 'lucide-react';
import esp32MainCode from '../../../firmware/esp32_nutriflow.ino?raw';
import esp32CamCode from '../../../firmware/esp32_cam_nutriflow.ino?raw';
import schemaSqlCode from '../../../supabase/schema.sql?raw';

const CODE_SOURCES = [
  {
    id: 'esp32',
    title: 'ESP32 Utama (Pinout Final + Harvest FSM + Servo 360°)',
    file: 'firmware/esp32_nutriflow.ino',
    icon: Cpu,
    desc: 'Pinout sesuai skema terbaru, siklus panen otomatis (pompa panen matikan pompa lain & growlight → lampu pijar → servo 360°), serta Static IP & CORS.',
    code: esp32MainCode,
  },
  {
    id: 'esp32cam',
    title: 'ESP32-CAM (Static IP + CORS + ExG)',
    file: 'firmware/esp32_cam_nutriflow.ino',
    icon: Camera,
    desc: 'Endpoint /capture, /stream, dan /status dengan Access-Control-Allow-Origin: *, perhitungan ExG = 2G − R − B, dan upload ke bucket wolffia-images.',
    code: esp32CamCode,
  },
  {
    id: 'sql',
    title: 'SQL Schema Supabase + Data Ikan + RLS',
    file: 'supabase/schema.sql',
    icon: Database,
    desc: 'Tabel sensor_logs, actuator_controls (10 perangkat), schedules, settings, wolffia_scans, fish_inventory, fish_logs, bucket wolffia-images, dan RLS policy.',
    code: schemaSqlCode,
  },
];

const PINOUT = [
  { pin: 'GPIO 32', role: 'Relay 1 — Pompa Inflow', type: 'Pengisi Air Masuk' },
  { pin: 'GPIO 33', role: 'Relay 2 — Pompa Outflow', type: 'Kuras Air / Pembuangan' },
  { pin: 'GPIO 25', role: 'Relay 3 — Pompa Celup Sirkulasi', type: 'Sirkulasi Bio-Filter' },
  { pin: 'GPIO 26', role: 'Relay 4 — Pompa Panen', type: 'Wolffia → Saringan' },
  { pin: 'GPIO 27', role: 'Relay 5 — Pompa Feed / Pakan', type: 'Wolffia → Kolam Lele' },
  { pin: 'GPIO 14', role: 'Relay 6 — Grow Light LED', type: 'Jadwal Terkonfigurasi' },
  { pin: 'GPIO 12', role: 'Relay 7 — Lampu Pijar Pengering', type: 'Pemanas Drying Rack' },
  { pin: 'GPIO 13', role: 'Aerator Kolam Lele', type: 'Oksigenasi Kolam' },
  { pin: 'GPIO 18', role: 'Servo 360° PWM (Hitam)', type: 'Penyapu Saringan Panen' },
  { pin: 'GPIO 23', role: 'Servo Pakan PWM (SG90 Biru)', type: 'Dispenser Pakan Ikan' },
  { pin: 'GPIO 19 / 21', role: 'Ultrasonic HC-SR04 (TRIG / ECHO)', type: 'Sensor Ketinggian Air (cm)' },
  { pin: 'GPIO 35', role: 'Sensor Turbidity (Analog ADC1)', type: 'Kekeruhan NTU & Est. NH₃' },
];

export default function HardwareCodeTab() {
  const [activeId, setActiveId] = useState('esp32');
  const [copied, setCopied] = useState(false);

  const activeSource = CODE_SOURCES.find((c) => c.id === activeId) || CODE_SOURCES[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeSource.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">
          Integrasi Hardware &amp; Kode Mikrokontroler
        </h2>
        <p className="text-sm text-slate-400">
          Salin firmware Arduino IDE dengan pemetaan GPIO final untuk ESP32, ESP32-CAM, dan skema Supabase SQL.
        </p>
      </div>

      {/* Selector Tabs */}
      <div className="grid gap-3 md:grid-cols-3">
        {CODE_SOURCES.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveId(item.id);
                setCopied(false);
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                isActive
                  ? 'border-[#7cf5c8]/60 bg-[#7cf5c8]/10 shadow-lg shadow-[#7cf5c8]/10'
                  : 'border-white/10 bg-white/[0.03] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`h-5 w-5 ${isActive ? 'text-[#7cf5c8]' : 'text-slate-400'}`} />
                <span className="font-mono text-[11px] text-slate-400">{item.file}</span>
              </div>
              <div className="mt-2 font-display text-sm font-bold text-white">{item.title}</div>
            </button>
          );
        })}
      </div>

      {/* Code Viewer */}
      <div className="bio-glass-strong overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/30 px-5 py-3.5">
          <div>
            <div className="font-mono text-xs font-semibold text-[#7cf5c8]">{activeSource.file}</div>
            <p className="mt-0.5 text-xs text-slate-400">{activeSource.desc}</p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/15 px-4 py-2 text-xs font-bold text-[#b9ffe6] transition hover:bg-[#7cf5c8]/25"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Kode Tersalin!' : 'Copy Code'}
          </button>
        </div>

        <pre className="max-h-[480px] overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
          <code>{activeSource.code}</code>
        </pre>
      </div>

      {/* Pinout Summary Table */}
      <div className="bio-glass rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
          <Wrench className="h-4 w-4 text-[#7cf5c8]" />
          Referensi Pemetaan Pin Hardware ESP32 (Sesuai Skema Final)
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {PINOUT.map((row) => (
            <div
              key={row.pin}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs"
            >
              <div className="font-mono font-bold text-[#7cf5c8]">{row.pin}</div>
              <div className="mt-1 font-semibold text-white">{row.role}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">{row.type}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
