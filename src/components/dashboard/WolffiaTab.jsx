import { useState } from 'react';
import {
  Camera,
  Eye,
  HelpCircle,
  Leaf,
  Radio,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyzeFileExG } from '../../utils/exg';

export default function WolffiaTab({
  liveScan,
  historyScans,
  isDemo,
  esp32CamIp,
  camStatus,
  harvestThreshold = 90,
  onRefreshCamStatus,
  onCaptureNow,
  onDeleteHistoryScan,
  onClearAllHistory,
  onNavigateTab,
}) {
  const [viewMode, setViewMode] = useState('snapshot'); // 'snapshot' | 'stream'
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState('');
  const [labResult, setLabResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const latest = liveScan || {
    avg_r: 0,
    avg_g: 0,
    avg_b: 0,
    exg_score: 0,
    harvest_pct: 0,
    health_pct: 0,
    yellow_pct: 0,
    harvest_status: 'BELUM ADA FOTO',
    image_url: '',
    created_at: null,
  };

  const allScansForChart = [...historyScans].reverse();
  if (liveScan) allScansForChart.push(liveScan);

  const chartData = allScansForChart.map((s) => ({
    time: new Date(s.created_at).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    harvest: Number(s.harvest_pct),
    health: Number(s.health_pct),
  }));

  const handleTriggerCapture = async () => {
    setCapturing(true);
    setCaptureError('');
    try {
      await onCaptureNow();
      setViewMode('snapshot');
    } catch (err) {
      setCaptureError(
        err?.message ||
          'Gagal menghubungi ESP32-CAM. Pastikan IP lokal ESP32-CAM benar & berada di jaringan WiFi yang sama.'
      );
    } finally {
      setCapturing(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalyzing(true);
    try {
      const res = await analyzeFileExG(file);
      setLabResult(res);
    } finally {
      setAnalyzing(false);
    }
  };

  const streamUrl = esp32CamIp ? `${esp32CamIp}/stream` : '';
  const camOnline = Boolean(camStatus?.online);

  return (
    <div className="space-y-6">
      {/* Header + Status Online/Offline ESP32-CAM */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold text-white">
              Live ESP32-CAM &amp; Analisis ExG
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold ${
                camOnline
                  ? 'border-emerald-400/45 bg-emerald-400/15 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.25)]'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              {camOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              ESP32-CAM {camStatus?.label || 'Offline'}
            </span>
            <button
              type="button"
              onClick={onRefreshCamStatus}
              title="Cek status ESP32-CAM"
              className="rounded-full border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:border-[#7cf5c8]/50 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('info')}
              title="Cara kerja ExG"
              className="rounded-full border border-white/15 bg-white/5 p-1.5 text-slate-400 hover:border-[#7cf5c8]/50 hover:text-[#7cf5c8]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            IP Kamera:{' '}
            <code className="rounded bg-white/10 px-2 py-0.5 font-mono text-[#7cf5c8]">
              {esp32CamIp || 'Belum diatur'}
            </code>{' '}
            ·{' '}
            <button
              type="button"
              onClick={() => onNavigateTab('control')}
              className="inline-flex items-center gap-1 font-semibold text-[#7aa2ff] hover:underline"
            >
              <Settings className="h-3 w-3" />
              Ubah IP
            </button>
          </p>
        </div>

        <button
          type="button"
          disabled={capturing}
          onClick={handleTriggerCapture}
          className="bio-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm disabled:opacity-60"
        >
          <Camera className="h-4 w-4" />
          {capturing ? 'Memotret...' : 'Ambil Foto Sekarang'}
        </button>
      </div>

      {captureError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
          {captureError}
        </div>
      )}

      {/* Tampilan Langsung + Skor ExG */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="bio-glass-strong overflow-hidden rounded-2xl lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/35 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#7cf5c8] shadow-[0_0_10px_#7cf5c8]" />
              <span className="font-display text-sm font-bold text-white">
                Tampilan Langsung Kolam Wolffia
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('snapshot')}
                className={`rounded-md px-3 py-1 font-semibold transition ${
                  viewMode === 'snapshot'
                    ? 'bg-[#7cf5c8] text-[#04101f]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Foto Terbaru
              </button>
              <button
                type="button"
                onClick={() => setViewMode('stream')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold transition ${
                  viewMode === 'stream'
                    ? 'bg-[#7aa2ff] text-[#04101f]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Radio className="h-3 w-3" />
                Live Stream
              </button>
            </div>
          </div>

          <div className="relative aspect-[16/10] w-full bg-[#030711]">
            {viewMode === 'stream' && !isDemo && streamUrl ? (
              <img
                src={streamUrl}
                alt="Live MJPEG Stream ESP32-CAM"
                className="h-full w-full object-cover"
              />
            ) : latest.image_url ? (
              <img
                src={latest.image_url}
                alt="Foto Terbaru Wolffia"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-slate-400">
                <Camera className="mb-2 h-10 w-10 text-slate-600" />
                Klik <strong>Ambil Foto Sekarang</strong> untuk memotret kolam Wolffia.
              </div>
            )}

            {latest.harvest_status && latest.image_url && (
              <span
                className={`absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-bold shadow-lg backdrop-blur ${
                  latest.harvest_status === 'SIAP PANEN'
                    ? 'bg-[#7cf5c8]/90 text-[#04101f]'
                    : latest.harvest_status === 'PERLU NUTRISI'
                    ? 'bg-rose-500/90 text-white'
                    : 'bg-slate-900/85 text-white ring-1 ring-white/20'
                }`}
              >
                {latest.harvest_status}
              </span>
            )}

            {viewMode === 'stream' && isDemo && (
              <div className="absolute bottom-3 right-3 rounded-lg border border-amber-400/40 bg-black/70 px-3 py-1.5 text-[11px] text-amber-200 backdrop-blur">
                Mode Demo: Stream MJPEG aktif saat terhubung ke IP ESP32-CAM asli ({esp32CamIp}).
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-2.5 text-xs text-slate-400">
            <span>
              {latest.created_at
                ? new Date(latest.created_at).toLocaleString('id-ID')
                : 'Belum ada foto'}
            </span>
            <span>Foto baru memindahkan foto ini ke History</span>
          </div>
        </div>

        {/* Panel Metrik ExG */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="bio-glass rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Kesiapan Panen Wolffia
              </span>
              <Sparkles className="h-4 w-4 text-[#7cf5c8]" />
            </div>
            <div className="mt-2 font-display text-4xl font-extrabold text-white">
              {latest.harvest_pct}%
            </div>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2fd9a0] via-[#7cf5c8] to-[#7aa2ff] transition-all duration-700"
                style={{ width: `${Math.min(100, latest.harvest_pct)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Trigger panen otomatis aktif pada kepadatan ≥ {harvestThreshold}%.
            </p>
          </div>

          <div className="bio-glass rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Kesehatan Warna (Hijau vs Menguning)
              </span>
              <Leaf className="h-4 w-4 text-emerald-300" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-4xl font-extrabold text-emerald-300">
                {latest.health_pct}%
              </span>
              <span className="text-xs text-amber-300">
                Kuning: {latest.yellow_pct ?? (100 - latest.health_pct).toFixed(1)}%
              </span>
            </div>
            <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-[#7cf5c8]"
                style={{ width: `${Math.min(100, latest.health_pct)}%` }}
              />
              <div
                className="h-full bg-amber-400/80"
                style={{ width: `${Math.max(0, 100 - latest.health_pct)}%` }}
              />
            </div>
          </div>

          <div className="bio-glass-strong rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7aa2ff]">
                Skor ExG (2G − R − B)
              </span>
              <Eye className="h-4 w-4 text-[#7aa2ff]" />
            </div>
            <div className="mt-1 font-display text-3xl font-extrabold text-[#7cf5c8]">
              {Number(latest.exg_score) > 0 ? `+${latest.exg_score}` : latest.exg_score}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs">
              <div className="rounded-lg border border-rose-400/25 bg-rose-400/10 py-1.5 text-rose-200">
                R: {latest.avg_r}
              </div>
              <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/15 py-1.5 text-emerald-200">
                G: {latest.avg_g}
              </div>
              <div className="rounded-lg border border-sky-400/25 bg-sky-400/10 py-1.5 text-sky-200">
                B: {latest.avg_b}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* History Pemotretan (Kosong di awal & dapat dihapus) */}
      <div className="bio-glass rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              History Pemotretan ESP32-CAM
            </h3>
            <p className="text-xs text-slate-400">
              Foto sebelumnya otomatis berpindah ke sini saat foto baru diambil.
            </p>
          </div>
          {historyScans.length > 0 && (
            <button
              type="button"
              onClick={onClearAllHistory}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Semua ({historyScans.length})
            </button>
          )}
        </div>

        {historyScans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center text-sm text-slate-400">
            Belum ada history pemotretan.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {historyScans.map((scan) => (
              <div
                key={scan.id}
                className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition hover:border-[#7cf5c8]/40"
              >
                <div className="relative aspect-[16/10] bg-black/40">
                  <img
                    src={scan.image_url}
                    alt={`History Wolffia ${scan.id}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold backdrop-blur ${
                      scan.harvest_status === 'SIAP PANEN'
                        ? 'bg-[#7cf5c8]/90 text-[#04101f]'
                        : scan.harvest_status === 'PERLU NUTRISI'
                        ? 'bg-rose-500/85 text-white'
                        : 'bg-slate-900/80 text-slate-200 ring-1 ring-white/20'
                    }`}
                  >
                    {scan.harvest_status}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryScan(scan.id)}
                    title="Hapus foto ini"
                    className="absolute right-2.5 top-2.5 rounded-lg border border-rose-500/40 bg-black/70 p-1.5 text-rose-300 backdrop-blur transition hover:bg-rose-500 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-2 p-3.5 text-xs">
                  <div className="text-[11px] text-slate-400">
                    {new Date(scan.created_at).toLocaleString('id-ID')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="rounded-lg bg-white/5 px-2 py-1">
                      <span className="block text-[10px] text-slate-400">ExG Score</span>
                      <strong className="font-mono text-[#7cf5c8]">{scan.exg_score}</strong>
                    </div>
                    <div className="rounded-lg bg-white/5 px-2 py-1">
                      <span className="block text-[10px] text-slate-400">Kepadatan</span>
                      <strong className="text-white">{scan.harvest_pct}%</strong>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tren + Uji Sampel Lokal */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="bio-glass rounded-2xl p-6 lg:col-span-8">
          <h3 className="mb-4 font-display text-lg font-bold text-white">
            Tren Pertumbuhan Kepadatan &amp; Kesehatan Warna
          </h3>
          {chartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Ambil minimal 1 foto untuk melihat grafik tren ExG.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="gradHarvest" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7cf5c8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#7cf5c8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradHealth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7aa2ff" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#7aa2ff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#091024',
                      borderColor: 'rgba(124,245,200,0.3)',
                      borderRadius: '12px',
                      color: '#fff',
                    }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="harvest"
                    name="Kepadatan Panen (%)"
                    stroke="#7cf5c8"
                    strokeWidth={2.5}
                    fill="url(#gradHarvest)"
                  />
                  <Area
                    type="monotone"
                    dataKey="health"
                    name="Kesehatan Warna (%)"
                    stroke="#7aa2ff"
                    strokeWidth={2.5}
                    fill="url(#gradHealth)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bio-glass flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
          <div>
            <h3 className="font-display text-lg font-bold text-white">Uji Sampel ExG Lokal</h3>
            <p className="mt-1 text-xs text-slate-400">
              Uji foto lokal dengan <code className="text-[#7cf5c8]">ExG = 2G − R − B</code>.
            </p>
            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#7cf5c8]/40 bg-[#7cf5c8]/5 p-5 text-center transition hover:bg-[#7cf5c8]/10">
              <Upload className="h-6 w-6 text-[#7cf5c8]" />
              <span className="mt-2 text-xs font-semibold text-white">
                {analyzing ? 'Menganalisis...' : 'Pilih Foto Sampel'}
              </span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          {labResult && (
            <div className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-black/30 p-3 text-xs">
              <img
                src={labResult.previewUrl}
                alt="Sampel ExG"
                className="h-24 w-full rounded-lg object-cover"
              />
              <div className="flex justify-between">
                <span className="text-slate-400">Skor ExG:</span>
                <strong className="font-mono text-[#7cf5c8]">{labResult.exgScore}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Kepadatan:</span>
                <strong className="text-white">{labResult.harvestPct}%</strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
