import { useState } from 'react';
import {
  Calculator,
  Download,
  LineChart as LineChartIcon,
  Recycle,
  Scale,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const SENSOR_SERIES = [
  { key: 'water_level', label: 'Ketinggian Air Kolam (cm)', color: '#7cf5c8' },
  { key: 'turbidity', label: 'Turbidity / Kekeruhan (NTU)', color: '#38bdf8' },
  { key: 'ammonia', label: 'Estimasi Amonia NH₃ (ppm)', color: '#f472b6' },
];

function downloadCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => JSON.stringify(row[h] ?? '')).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function HistoryCalcTab({ sensors, scans }) {
  const [selectedMetric, setSelectedMetric] = useState('all');
  const [dryWolffiaGrams, setDryWolffiaGrams] = useState(200);
  const [wolffiaRatioPct, setWolffiaRatioPct] = useState(20);

  const chartData = [...sensors]
    .reverse()
    .map((row) => ({
      time: new Date(row.created_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      water_level: Number(row.water_level),
      turbidity: Number(row.turbidity),
      ammonia: Number(row.ammonia),
    }));

  const visibleSeries =
    selectedMetric === 'all'
      ? SENSOR_SERIES
      : SENSOR_SERIES.filter((s) => s.key === selectedMetric);

  const dryWeight = Math.max(0, Number(dryWolffiaGrams) || 0);
  const ratio = Number(wolffiaRatioPct) / 100;
  const tapiokaRatio = 0.1;
  const pelletRatio = 1 - ratio - tapiokaRatio;

  const totalBatchGrams = ratio > 0 ? dryWeight / ratio : 0;
  const crushedPelletGrams = totalBatchGrams * pelletRatio;
  const tapiokaGrams = totalBatchGrams * tapiokaRatio;
  const warmWaterMl = totalBatchGrams * 0.28;
  const estWetWolffiaGrams = dryWeight * 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Grafik Data Historis &amp; Kalkulator Pakan Mandiri
          </h2>
          <p className="text-sm text-slate-400">
            Visualisasi tren ketinggian air, turbidity, estimasi amonia, ekspor CSV, dan formulasi pelet hemat biaya.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadCsv('nutriflow_sensor_logs.csv', sensors)}
            disabled={sensors.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/10 px-4 py-2 text-xs font-semibold text-[#b9ffe6] transition hover:bg-[#7cf5c8]/20 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Export Sensor CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('nutriflow_wolffia_scans.csv', scans)}
            disabled={scans.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#7aa2ff]/40 bg-[#7aa2ff]/10 px-4 py-2 text-xs font-semibold text-blue-200 transition hover:bg-[#7aa2ff]/20 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Export Panen Wolffia CSV
          </button>
        </div>
      </div>

      {/* Filter Sensor Chart */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <LineChartIcon className="h-4 w-4 text-[#7cf5c8]" />
          Tampilkan:
        </span>
        <button
          type="button"
          onClick={() => setSelectedMetric('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${selectedMetric === 'all'
            ? 'bg-[#7cf5c8] text-[#04101f]'
            : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
            }`}
        >
          Semua (3 Sensor)
        </button>
        {SENSOR_SERIES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSelectedMetric(s.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${selectedMetric === s.key
              ? 'bg-[#7cf5c8] text-[#04101f]'
              : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
              }`}
          >
            {s.label.split(' (')[0]}
          </button>
        ))}
      </div>

      {/* Charts */}
      <div
        className={`grid gap-4 ${selectedMetric === 'all' ? 'lg:grid-cols-3' : 'grid-cols-1'
          }`}
      >
        {visibleSeries.map((series) => (
          <div key={series.key} className="bio-glass rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">{series.label}</h3>
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: series.color, boxShadow: `0 0 10px ${series.color}` }}
              />
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id={`grad-${series.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={series.color} stopOpacity={0.38} />
                      <stop offset="95%" stopColor={series.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#091024',
                      borderColor: 'rgba(124,245,200,0.3)',
                      borderRadius: '12px',
                      color: '#fff',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={series.key}
                    name={series.label}
                    stroke={series.color}
                    strokeWidth={2.2}
                    fill={`url(#grad-${series.key})`}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>

      {/* Kalkulator Racikan Pakan Mandiri */}
      <div className="bio-glass-strong rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7cf5c8]/35 bg-[#7cf5c8]/15 text-[#7cf5c8]">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                Kalkulator Racikan Pakan Mandiri
              </h3>
              <p className="text-xs text-slate-400">
                Masukkan berat panen Wolffia kering dari drying rack untuk menghitung takaran adonan pelet hemat biaya.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Recycle className="h-3.5 w-3.5" />
            Estimasi Hemat Biaya Pakan: {wolffiaRatioPct}%
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:col-span-5">
            <div>
              <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Scale className="h-4 w-4 text-[#7cf5c8]" />
                Berat Panen Wolffia Kering (gram)
              </label>
              <input
                type="number"
                min={0}
                step={10}
                value={dryWolffiaGrams}
                onChange={(e) => setDryWolffiaGrams(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 font-display text-2xl font-bold text-white outline-none focus:border-[#7cf5c8]"
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Setara ± <strong>{estWetWolffiaGrams.toLocaleString('id-ID')} g</strong> Wolffia basah sebelum pengeringan lampu pijar.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Rasio Substitusi Bubuk Wolffia ({wolffiaRatioPct}%)
              </label>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[15, 20, 25, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setWolffiaRatioPct(pct)}
                    className={`rounded-xl py-2 text-xs font-bold transition ${wolffiaRatioPct === pct
                      ? 'bg-[#7cf5c8] text-[#04101f]'
                      : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
                      }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Rasio formula: {wolffiaRatioPct}% Bubuk Wolffia : {Math.round(pelletRatio * 100)}% Pelet Remuk : 10% Tepung Tapioka.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-2xl border border-[#7cf5c8]/30 bg-[#7cf5c8]/10 p-4">
              <div className="text-xs text-[#b9ffe6]">1. Bubuk Wolffia Kering ({wolffiaRatioPct}%)</div>
              <div className="mt-1 font-display text-3xl font-extrabold text-white">
                {dryWeight.toFixed(1)} <span className="text-sm font-normal text-[#7cf5c8]">gram</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">Sumber protein nabati &amp; pigmen alami.</p>
            </div>

            <div className="rounded-2xl border border-[#7aa2ff]/30 bg-[#7aa2ff]/10 p-4">
              <div className="text-xs text-blue-200">
                2. Pelet Ikan Remuk ({Math.round(pelletRatio * 100)}%)
              </div>
              <div className="mt-1 font-display text-3xl font-extrabold text-white">
                {crushedPelletGrams.toFixed(1)}{' '}
                <span className="text-sm font-normal text-[#7aa2ff]">gram</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">Giling halus sebelum dicampur merata.</p>
            </div>

            <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
              <div className="text-xs text-amber-200">3. Tepung Tapioka Perekat (10%)</div>
              <div className="mt-1 font-display text-3xl font-extrabold text-white">
                {tapiokaGrams.toFixed(1)}{' '}
                <span className="text-sm font-normal text-amber-300">gram</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                Seduh dengan ±{warmWaterMl.toFixed(0)} ml air hangat agar pelet tidak mudah hancur di air.
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4">
              <div className="text-xs text-slate-300">Total Adonan Pelet Jadi</div>
              <div className="mt-1 font-display text-3xl font-extrabold text-[#7cf5c8]">
                {totalBatchGrams.toFixed(1)}{' '}
                <span className="text-sm font-normal text-slate-300">gram</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Cetak &amp; keringkan kembali sebentar di rak lampu pijar sebelum disimpan.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
