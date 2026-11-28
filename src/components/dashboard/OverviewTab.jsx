import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Fish,
  FlaskConical,
  HelpCircle,
  Leaf,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Waves,
  Zap,
} from 'lucide-react';
import { evaluateSmartAlerts } from '../../utils/exg';

function getMetricStatus(key, val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return { label: 'Menunggu', tone: 'slate' };
  }
  const n = Number(val);
  switch (key) {
    case 'harvest_pct':
      if (n >= 80) return { label: 'Siap Panen', tone: 'emerald' };
      if (n >= 55) return { label: 'Tumbuh Baik', tone: 'cyan' };
      return { label: 'Fase Awal', tone: 'slate' };
    case 'health_pct':
      if (n >= 80) return { label: 'Hijau Segar', tone: 'emerald' };
      if (n >= 68) return { label: 'Cukup Sehat', tone: 'amber' };
      return { label: 'Perlu Nutrisi', tone: 'rose' };
    case 'water_level':
      if (n < 16 || n > 29) return { label: 'Kritis', tone: 'rose' };
      if (n < 18 || n > 27.5) return { label: 'Waspada', tone: 'amber' };
      return { label: 'Optimal', tone: 'emerald' };
    case 'turbidity':
      if (n > 85) return { label: 'Keruh Tinggi', tone: 'rose' };
      if (n > 60) return { label: 'Agak Keruh', tone: 'amber' };
      return { label: 'Jernih', tone: 'emerald' };
    case 'ammonia':
      if (n > 0.5) return { label: 'Bahaya', tone: 'rose' };
      if (n > 0.35) return { label: 'Waspada', tone: 'amber' };
      return { label: 'Aman', tone: 'emerald' };
    default:
      return { label: 'Normal', tone: 'emerald' };
  }
}

const TONE_BADGE = {
  emerald: 'border-emerald-400/35 bg-emerald-400/15 text-emerald-300',
  cyan: 'border-cyan-400/35 bg-cyan-400/15 text-cyan-300',
  amber: 'border-amber-400/35 bg-amber-400/15 text-amber-300',
  rose: 'border-rose-500/40 bg-rose-500/20 text-rose-200',
  slate: 'border-white/15 bg-white/10 text-slate-300',
};

const ALERT_STYLES = {
  critical: {
    box: 'border-rose-500/45 bg-rose-500/15 text-rose-100',
    icon: ShieldAlert,
    iconColor: 'text-rose-400',
    badge: 'KRITIS',
  },
  warning: {
    box: 'border-amber-400/45 bg-amber-400/12 text-amber-100',
    icon: AlertTriangle,
    iconColor: 'text-amber-300',
    badge: 'PERINGATAN',
  },
  success: {
    box: 'border-[#7cf5c8]/45 bg-[#7cf5c8]/12 text-[#d9fff1]',
    icon: Sparkles,
    iconColor: 'text-[#7cf5c8]',
    badge: 'SIAP PANEN',
  },
  info: {
    box: 'border-sky-400/40 bg-sky-400/10 text-sky-100',
    icon: RefreshCw,
    iconColor: 'text-sky-300',
    badge: 'INFO',
  },
  ok: {
    box: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-100',
    icon: CheckCircle2,
    iconColor: 'text-emerald-300',
    badge: 'OPTIMAL',
  },
};

export default function OverviewTab({
  sensors,
  scans,
  actuators,
  settings,
  fishInventory,
  isDemo,
  onSimulateAlert,
  onResetSimulation,
  onNavigateTab,
}) {
  const latestSensor = sensors[0] || null;
  const latestScan = scans[0] || null;
  const previousScan = scans[1] || null;
  const harvestThreshold = Number(settings?.harvest_trigger_pct ?? 90);

  const alerts = evaluateSmartAlerts(latestSensor, latestScan, previousScan, harvestThreshold);

  const totalFishCount = (fishInventory || []).reduce(
    (sum, b) => sum + (Number(b.current_count) || 0),
    0
  );

  const metrics = [
    {
      key: 'harvest_pct',
      label: 'Kesiapan Panen Wolffia',
      value: latestScan ? `${latestScan.harvest_pct}` : '--',
      unit: '%',
      target: `Target Panen ≥ ${harvestThreshold}%`,
      pct: latestScan ? Math.min(100, latestScan.harvest_pct) : 0,
      icon: Sparkles,
    },
    {
      key: 'health_pct',
      label: 'Kesehatan Warna Wolffia',
      value: latestScan ? `${latestScan.health_pct}` : '--',
      unit: '%',
      target: 'Optimal ≥ 80% Hijau Segar',
      pct: latestScan ? Math.min(100, latestScan.health_pct) : 0,
      icon: Leaf,
    },
    {
      key: 'water_level',
      label: 'Ketinggian Air Kolam',
      value: latestSensor ? Number(latestSensor.water_level).toFixed(1) : '--',
      unit: 'cm',
      target: 'Aman: 18 – 27 cm',
      pct: latestSensor ? Math.min(100, (latestSensor.water_level / 35) * 100) : 0,
      icon: Waves,
    },
    {
      key: 'turbidity',
      label: 'Turbidity / Kekeruhan',
      value: latestSensor ? Number(latestSensor.turbidity).toFixed(1) : '--',
      unit: 'NTU',
      target: 'Aman: < 60 NTU',
      pct: latestSensor ? Math.min(100, (latestSensor.turbidity / 120) * 100) : 0,
      icon: Droplets,
    },
    {
      key: 'ammonia',
      label: 'Estimasi Amonia (NH₃)',
      value: latestSensor ? Number(latestSensor.ammonia).toFixed(2) : '--',
      unit: 'ppm',
      target: 'Korelasi Turbidity (< 0.35 ppm)',
      pct: latestSensor ? Math.min(100, (latestSensor.ammonia / 1.0) * 100) : 0,
      icon: FlaskConical,
    },
  ];

  const activeDevices = actuators.filter((a) => a.state);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Overview &amp; Monitoring Real-Time
          </h2>
          <p className="text-sm text-slate-400">
            Pembaruan terakhir:{' '}
            <span className="text-slate-200">
              {latestSensor
                ? new Date(latestSensor.created_at).toLocaleString('id-ID')
                : 'Belum ada data'}
            </span>
          </p>
        </div>

        {isDemo && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onSimulateAlert('ammonia')}
              className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              Simulasi Amonia Tinggi
            </button>
            <button
              onClick={() => onSimulateAlert('water_low')}
              className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              Simulasi Air Surut
            </button>
            <button
              onClick={onResetSimulation}
              className="rounded-xl border border-[#7cf5c8]/35 bg-[#7cf5c8]/10 px-3 py-1.5 text-xs font-semibold text-[#b9ffe6] transition hover:bg-[#7cf5c8]/20"
            >
              Reset Normal
            </button>
          </div>
        )}
      </div>

      {/* 5 Main KPI Cards + 1 Ecosystem & Fish Summary Card = 6 Balanced Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          const status = getMetricStatus(m.key, m.value === '--' ? null : m.value);
          return (
            <div
              key={m.key}
              className="bio-glass bio-glow-card group relative overflow-hidden rounded-2xl p-5 transition hover:border-[#7cf5c8]/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7cf5c8]/25 bg-[#7cf5c8]/10 text-[#7cf5c8]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('info')}
                    title="Pelajari cara kerja sensor ini"
                    className="rounded-full border border-white/10 bg-white/5 p-1 text-slate-400 transition hover:border-[#7cf5c8]/50 hover:text-[#7cf5c8]"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                  </button>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_BADGE[status.tone]}`}
                  >
                    {status.label}
                  </span>
                </div>
              </div>

              <div className="mt-4 text-xs font-medium text-slate-400">{m.label}</div>
              <div className="mt-1 flex items-baseline gap-1.5 font-display text-3xl font-bold text-white">
                {m.value}
                <span className="text-sm font-medium text-[#7cf5c8]">{m.unit}</span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2fd9a0] to-[#7aa2ff] transition-all duration-500"
                  style={{ width: `${Math.max(4, Math.min(100, m.pct))}%` }}
                />
              </div>
              <div className="mt-2 text-[11px] text-slate-400">{m.target}</div>
            </div>
          );
        })}

        {/* Ecosystem & Fish Population Summary Card */}
        <div className="bio-glass-strong bio-glow-card flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7cf5c8]">
                Status Sistem &amp; Kolam
              </span>
              <Zap className="h-4 w-4 text-[#7cf5c8]" />
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <div className="font-display text-xl font-bold text-white">
                Mode {settings?.mode === 'manual' ? 'Manual' : 'Otomatis'}
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#7aa2ff]/35 bg-[#7aa2ff]/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200">
                <Fish className="h-3 w-3" />
                {totalFishCount} ekor
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              {activeDevices.length} dari {actuators.length} aktuator aktif · Populasi kolam terdata.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => onNavigateTab('control')}
              className="rounded-xl border border-[#7cf5c8]/35 bg-[#7cf5c8]/10 py-2 text-xs font-semibold text-[#b9ffe6] transition hover:bg-[#7cf5c8]/20"
            >
              Kontrol Alat
            </button>
            <button
              onClick={() => onNavigateTab('fish')}
              className="rounded-xl border border-[#7aa2ff]/35 bg-[#7aa2ff]/10 py-2 text-xs font-semibold text-blue-200 transition hover:bg-[#7aa2ff]/20"
            >
              Data &amp; Panen Ikan
            </button>
          </div>
        </div>
      </div>

      {/* Panel Smart Alert / Peringatan Dini */}
      <div className="bio-glass-strong rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-[#7cf5c8]" />
            <h3 className="font-display text-lg font-bold text-white">
              Panel Smart Alert &amp; Peringatan Dini
            </h3>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
            {alerts.length} status terdeteksi
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {alerts.map((alert) => {
            const st = ALERT_STYLES[alert.severity] || ALERT_STYLES.info;
            const Icon = st.icon;
            return (
              <div key={alert.id} className={`rounded-xl border p-4 ${st.box}`}>
                <div className="flex items-start gap-3">
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${st.iconColor}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] font-bold tracking-wider">
                        {st.badge}
                      </span>
                      <h4 className="font-semibold text-white">{alert.title}</h4>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">{alert.message}</p>
                    <p className="mt-2 text-[11px] font-medium text-white/80">
                      Rekomendasi: {alert.action}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
