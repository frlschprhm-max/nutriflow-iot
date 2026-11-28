import { useEffect, useState } from 'react';
import {
  Camera,
  Clock,
  Cog,
  Cpu,
  Flame,
  Gauge,
  Lightbulb,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sliders,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Waves,
  Wifi,
  WifiOff,
  Wind,
} from 'lucide-react';
import CircularTimePicker from '../CircularTimePicker';

function getActuatorIcon(dev) {
  if (dev.id === 'aerator') return Wind;
  if (dev.id === 'heater') return Flame;
  if (dev.id === 'growlight') return Sun;
  if (dev.category === 'servo') return Cog;
  if (dev.category === 'lighting') return Lightbulb;
  return Waves;
}

function StatusPill({ status, onRefresh }) {
  const online = Boolean(status?.online);
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <span
          title={status?.detail || ''}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            online
              ? 'border-emerald-400/45 bg-emerald-400/15 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.25)]'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
          }`}
        >
          {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {status?.label || 'Mengecek...'}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          title="Cek ulang koneksi"
          className="rounded-lg border border-white/15 bg-white/5 p-1 text-slate-300 hover:border-[#7cf5c8]/50 hover:text-white"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      </div>
      {status?.detail && (
        <span className="text-[10px] text-slate-400">{status.detail}</span>
      )}
    </div>
  );
}

export default function ControlTab({
  actuators,
  settings,
  schedules,
  deviceIps,
  deviceStatus,
  isDemo,
  onSaveDeviceIps,
  onRefreshDeviceStatus,
  onToggleActuator,
  onSaveSettings,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
}) {
  const [mode, setMode] = useState(settings?.mode || 'auto');
  const [checksPerDay, setChecksPerDay] = useState(settings?.sensor_checks_per_day ?? 288);
  const [photoPerDay, setPhotoPerDay] = useState(settings?.photo_per_day ?? 6);
  const [growlightOn, setGrowlightOn] = useState(settings?.growlight_on || '06:00');
  const [growlightOff, setGrowlightOff] = useState(settings?.growlight_off || '18:00');
  const [harvestTriggerPct, setHarvestTriggerPct] = useState(settings?.harvest_trigger_pct ?? 90);
  const [harvestPumpSec, setHarvestPumpSec] = useState(settings?.harvest_pump_sec ?? 10);
  const [heaterDurationMin, setHeaterDurationMin] = useState(settings?.heater_duration_min ?? 60);
  const [servoHarvestSec, setServoHarvestSec] = useState(settings?.servo_harvest_sec ?? 3);
  const [servoHarvestReverse, setServoHarvestReverse] = useState(
    Boolean(settings?.servo_harvest_reverse)
  );

  const [savingSettings, setSavingSettings] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [controlError, setControlError] = useState('');
  const [servoTestMsg, setServoTestMsg] = useState('');

  // IP Settings State
  const [camIpInput, setCamIpInput] = useState(deviceIps?.esp32CamIp || 'http://192.168.1.50');
  const [mainIpInput, setMainIpInput] = useState(deviceIps?.esp32MainIp || 'http://192.168.1.51');
  const [ipSavedMsg, setIpSavedMsg] = useState('');

  // Shared 24h Circular Clock Picker target: 'feed' | 'growOn' | 'growOff' | null
  const [clockTarget, setClockTarget] = useState(null);
  const [newTime, setNewTime] = useState('09:00');
  const [newDuration, setNewDuration] = useState(5);
  const [newLabel, setNewLabel] = useState('Pakan Tambahan');

  useEffect(() => {
    if (settings) {
      setMode(settings.mode || 'auto');
      setChecksPerDay(
        settings.sensor_checks_per_day ??
          Math.max(1, Math.round(1440 / (settings.sensor_interval_min || 5)))
      );
      setPhotoPerDay(settings.photo_per_day ?? 6);
      setGrowlightOn(settings.growlight_on || '06:00');
      setGrowlightOff(settings.growlight_off || '18:00');
      setHarvestTriggerPct(settings.harvest_trigger_pct ?? 90);
      setHarvestPumpSec(settings.harvest_pump_sec ?? 10);
      setHeaterDurationMin(settings.heater_duration_min ?? 60);
      setServoHarvestSec(settings.servo_harvest_sec ?? 3);
      setServoHarvestReverse(Boolean(settings.servo_harvest_reverse));
    }
  }, [settings]);

  useEffect(() => {
    if (deviceIps) {
      setCamIpInput(deviceIps.esp32CamIp || '');
      setMainIpInput(deviceIps.esp32MainIp || '');
    }
  }, [deviceIps]);

  const computedIntervalMin = Math.max(
    1,
    Math.round(1440 / Math.max(1, Number(checksPerDay) || 1))
  );

  const buildSettingsPayload = (overrideMode = mode) => ({
    mode: overrideMode,
    sensor_checks_per_day: Math.max(1, Number(checksPerDay) || 24),
    sensor_interval_min: computedIntervalMin,
    photo_per_day: Math.max(1, Number(photoPerDay) || 1),
    growlight_on: growlightOn,
    growlight_off: growlightOff,
    harvest_trigger_pct: Math.min(100, Math.max(10, Number(harvestTriggerPct) || 90)),
    harvest_pump_sec: Math.max(1, Number(harvestPumpSec) || 10),
    heater_duration_min: Math.max(1, Number(heaterDurationMin) || 60),
    servo_harvest_sec: Math.max(1, Number(servoHarvestSec) || 3),
    servo_harvest_reverse: Boolean(servoHarvestReverse),
  });

  const handleSaveSettings = async (overrideMode = mode) => {
    setSavingSettings(true);
    setControlError('');
    try {
      await onSaveSettings(buildSettingsPayload(overrideMode));
      setSavedToast('Pengaturan tersimpan!');
      setTimeout(() => setSavedToast(''), 2500);
    } catch (err) {
      setControlError(err?.message || 'Gagal menyimpan pengaturan ke Supabase.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleModeSwitch = async (nextMode) => {
    setMode(nextMode);
    await handleSaveSettings(nextMode);
  };

  const handleSaveIps = async (e) => {
    e.preventDefault();
    const saved = onSaveDeviceIps({
      esp32CamIp: camIpInput,
      esp32MainIp: mainIpInput,
    });
    setCamIpInput(saved.esp32CamIp);
    setMainIpInput(saved.esp32MainIp);
    setIpSavedMsg('IP Tersimpan');
    setTimeout(() => setIpSavedMsg(''), 2500);
    await onRefreshDeviceStatus(saved);
  };

  const handleTestServo360 = async () => {
    await handleSaveSettings(mode);
    if (isDemo) {
      setServoTestMsg(
        `Simulasi: Putar ${servoHarvestReverse ? 'Reverse' : 'Normal'} ${servoHarvestSec}s → Balik ${servoHarvestSec}s`
      );
      setTimeout(() => setServoTestMsg(''), 3500);
      return;
    }
    if (!deviceIps?.esp32MainIp) {
      setServoTestMsg('Atur IP ESP32 Utama dulu.');
      return;
    }
    try {
      const res = await fetch(`${deviceIps.esp32MainIp}/test-servo`);
      setServoTestMsg(res.ok ? 'Perintah tes Servo 360° dikirim!' : `Gagal HTTP ${res.status}`);
    } catch {
      setServoTestMsg('ESP32 Utama offline di jaringan LAN.');
    }
    setTimeout(() => setServoTestMsg(''), 3500);
  };

  const handleToggleDevice = async (dev) => {
    setControlError('');
    try {
      if (mode === 'auto') {
        const ok = window.confirm(
          `Sistem di Mode Otomatis. Override ${dev.label} dan beralih ke Mode Manual?`
        );
        if (!ok) return;
        setMode('manual');
        await onSaveSettings(buildSettingsPayload('manual'));
      }
      await onToggleActuator(dev.id, !dev.state);
    } catch (err) {
      setControlError(err?.message || `Gagal mengubah status ${dev.label}.`);
    }
  };

  const handleAddSched = async (e) => {
    e.preventDefault();
    if (!newTime) return;
    await onAddSchedule({
      feed_time: newTime,
      duration_sec: Math.max(1, Number(newDuration) || 5),
      label: newLabel.trim() || 'Pakan Terjadwal',
    });
    setNewLabel('Pakan Terjadwal');
  };

  const clockInitial =
    clockTarget === 'growOn'
      ? growlightOn
      : clockTarget === 'growOff'
      ? growlightOff
      : newTime;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Kontrol &amp; Pengaturan Sistem
          </h2>
          <p className="text-xs text-slate-400">
            Atur IP hardware, jadwal lampu, siklus panen otomatis, servo 360°, dan kendali 10 aktuator.
          </p>
        </div>
        {savedToast && (
          <span className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-4 py-1.5 text-xs font-bold text-emerald-200">
            ✓ {savedToast}
          </span>
        )}
      </div>

      {controlError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
          {controlError}
        </div>
      )}

      {/* 1. Koneksi IP Perangkat + Status Online/Offline */}
      <form onSubmit={handleSaveIps} className="bio-glass-strong rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7cf5c8]">
            <Wifi className="h-4 w-4" />
            Koneksi IP Perangkat (LAN)
          </div>
          {ipSavedMsg && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-200">
              {ipSavedMsg}
            </span>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* ESP32-CAM */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Camera className="h-4 w-4 text-[#7cf5c8]" />
                ESP32-CAM
              </div>
              <StatusPill
                status={deviceStatus?.cam}
                onRefresh={() => onRefreshDeviceStatus()}
              />
            </div>
            <input
              type="text"
              value={camIpInput}
              onChange={(e) => setCamIpInput(e.target.value)}
              placeholder="http://192.168.1.50"
              className="mt-3 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 font-mono text-sm text-white outline-none focus:border-[#7cf5c8]"
            />
          </div>

          {/* ESP32 Utama */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Cpu className="h-4 w-4 text-[#7aa2ff]" />
                ESP32 Utama
              </div>
              <StatusPill
                status={deviceStatus?.main}
                onRefresh={() => onRefreshDeviceStatus()}
              />
            </div>
            <input
              type="text"
              value={mainIpInput}
              onChange={(e) => setMainIpInput(e.target.value)}
              placeholder="http://192.168.1.51"
              className="mt-3 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 font-mono text-sm text-white outline-none focus:border-[#7aa2ff]"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="bio-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-bold"
          >
            <Save className="h-4 w-4" />
            Simpan &amp; Cek Status IP
          </button>
        </div>
      </form>

      {/* 2. Grid Pengaturan Ringkas & Ikonik */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Card: Mode Operasi & Trigger Panen % */}
        <div className="bio-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7cf5c8]/15 text-[#7cf5c8]">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">Mode &amp; Trigger Panen</h3>
              <p className="text-[11px] text-slate-400">Pilih kontrol otomatis atau manual</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/35 p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('auto')}
              className={`rounded-lg py-2.5 text-xs font-bold transition ${
                mode === 'auto'
                  ? 'bg-gradient-to-r from-[#2fd9a0] to-[#4c7dff] text-[#04101f]'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              Otomatis
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('manual')}
              className={`rounded-lg py-2.5 text-xs font-bold transition ${
                mode === 'manual'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-[#04101f]'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              Manual
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#7cf5c8]" />
              <div>
                <div className="text-xs font-bold text-white">Ambang Panen Wolffia</div>
                <div className="text-[11px] text-slate-400">Default 90% kepadatan</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={10}
                max={100}
                value={harvestTriggerPct}
                onChange={(e) => setHarvestTriggerPct(e.target.value)}
                className="w-20 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-center font-mono text-sm font-bold text-[#7cf5c8] outline-none focus:border-[#7cf5c8]"
              />
              <span className="text-xs font-bold text-slate-400">%</span>
            </div>
          </div>
        </div>

        {/* Card: Jadwal Growlight & Lampu Pijar */}
        <div className="bio-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Sun className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Jadwal Growlight &amp; Lampu Pijar
              </h3>
              <p className="text-[11px] text-slate-400">Jam fotosintesis &amp; durasi pengeringan</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setClockTarget('growOn')}
              className="flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-left hover:border-[#7cf5c8]/50"
            >
              <div>
                <div className="text-[10px] uppercase text-slate-400">Growlight ON</div>
                <div className="font-mono text-base font-bold text-[#7cf5c8]">{growlightOn}</div>
              </div>
              <Clock className="h-4 w-4 text-[#7cf5c8]" />
            </button>

            <button
              type="button"
              onClick={() => setClockTarget('growOff')}
              className="flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-left hover:border-[#7aa2ff]/50"
            >
              <div>
                <div className="text-[10px] uppercase text-slate-400">Growlight OFF</div>
                <div className="font-mono text-base font-bold text-[#7aa2ff]">{growlightOff}</div>
              </div>
              <Clock className="h-4 w-4 text-[#7aa2ff]" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Flame className="h-4 w-4 text-amber-300" />
              <div>
                <div className="text-xs font-bold text-white">Durasi Lampu Pijar</div>
                <div className="text-[11px] text-slate-400">Default 60 menit (1 jam)</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={360}
                value={heaterDurationMin}
                onChange={(e) => setHeaterDurationMin(e.target.value)}
                className="w-20 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-center font-mono text-sm font-bold text-amber-300 outline-none focus:border-amber-300"
              />
              <span className="text-xs text-slate-400">mnt</span>
            </div>
          </div>
        </div>

        {/* Card: Siklus Harvest & Servo 360 Hitam */}
        <div className="bio-glass rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-400/15 text-purple-300">
                <Cog className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Pompa Harvest &amp; Servo 360°
                </h3>
                <p className="text-[11px] text-slate-400">
                  Pompa hisap (pompa lain mati) → Pijar → Servo 360°
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestServo360}
              className="rounded-lg border border-purple-400/40 bg-purple-400/15 px-3 py-1.5 text-[11px] font-bold text-purple-200 hover:bg-purple-400/25"
            >
              Tes Servo 360°
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <Timer className="h-3.5 w-3.5 text-[#7cf5c8]" />
                Durasi Hisap Panen
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={harvestPumpSec}
                  onChange={(e) => setHarvestPumpSec(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 font-mono text-sm font-bold text-white outline-none focus:border-[#7cf5c8]"
                />
                <span className="text-xs text-slate-400">dtk</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <RotateCw className="h-3.5 w-3.5 text-purple-300" />
                Durasi Putar Servo 360°
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={servoHarvestSec}
                  onChange={(e) => setServoHarvestSec(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 font-mono text-sm font-bold text-white outline-none focus:border-purple-300"
                />
                <span className="text-xs text-slate-400">dtk</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <RotateCcw className="h-4 w-4 text-[#7cf5c8]" />
              Arah Putar Servo 360° (Reverse)
            </div>
            <button
              type="button"
              onClick={() => setServoHarvestReverse((v) => !v)}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                servoHarvestReverse
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-white/20 bg-white/10 text-slate-200'
              }`}
            >
              {servoHarvestReverse ? 'Reverse (Terbalik)' : 'Normal'}
            </button>
          </div>

          {servoTestMsg && (
            <div className="rounded-lg border border-purple-400/35 bg-purple-400/10 px-3 py-1.5 text-[11px] text-purple-200">
              {servoTestMsg}
            </div>
          )}
        </div>

        {/* Card: Frekuensi Cek Sensor & Pemotretan */}
        <div className="bio-glass flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7aa2ff]/15 text-[#7aa2ff]">
                <Gauge className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Frekuensi Cek Sensor &amp; Foto
                </h3>
                <p className="text-[11px] text-slate-400">
                  Cek air tiap {computedIntervalMin} mnt · Foto tiap{' '}
                  {(24 / Math.max(1, Number(photoPerDay) || 1)).toFixed(1)} jam
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <label className="text-[11px] font-semibold text-slate-300">
                  Cek Sensor / Hari
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={checksPerDay}
                  onChange={(e) => setChecksPerDay(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 font-mono text-sm font-bold text-white outline-none focus:border-[#7cf5c8]"
                />
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <label className="text-[11px] font-semibold text-slate-300">
                  Foto Kamera / Hari
                </label>
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={photoPerDay}
                  onChange={(e) => setPhotoPerDay(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 font-mono text-sm font-bold text-white outline-none focus:border-[#7aa2ff]"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={savingSettings}
            onClick={() => handleSaveSettings(mode)}
            className="bio-btn-primary mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingSettings ? 'Menyimpan...' : 'Simpan Semua Pengaturan Sistem'}
          </button>
        </div>
      </div>

      {/* 3. Kendali Manual 10 Aktuator */}
      <div className="bio-glass rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Power className="h-4 w-4 text-[#7cf5c8]" />
            <h3 className="font-display text-base font-bold text-white">
              Kendali 10 Aktuator ({actuators.filter((d) => d.state).length}/{actuators.length} ON)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            {mode === 'auto' ? 'Klik untuk override ke Manual' : 'Mode Manual aktif'}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {actuators.map((dev) => {
            const Icon = getActuatorIcon(dev);
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => handleToggleDevice(dev)}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                  dev.state
                    ? 'border-[#7cf5c8]/55 bg-[#7cf5c8]/12 shadow-lg shadow-[#7cf5c8]/10'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      dev.state
                        ? 'bg-[#7cf5c8] text-[#04101f]'
                        : 'bg-white/5 text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    GPIO {dev.pin}
                  </span>
                </div>

                <div className="mt-3 text-xs font-bold leading-snug text-white">{dev.label}</div>

                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className={dev.state ? 'font-bold text-[#7cf5c8]' : 'text-slate-400'}>
                    {dev.state ? '● ON' : '○ OFF'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {dev.is_servo ? 'PWM' : 'Relay'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Jadwal Pakan Ikan */}
      <div className="bio-glass rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7cf5c8]">
          <Clock className="h-4 w-4" />
          Jadwal Pakan Ikan (Servo SG90 GPIO 23 + Pompa Feed GPIO 27)
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleAddSched}
            className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:col-span-5"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Jam (24h)</label>
                <button
                  type="button"
                  onClick={() => setClockTarget('feed')}
                  className="flex w-full items-center justify-between rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/10 px-3 py-2 font-mono text-sm font-bold text-[#b9ffe6]"
                >
                  <span>{newTime}</span>
                  <Clock className="h-4 w-4 text-[#7cf5c8]" />
                </button>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Durasi (dtk)</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#7cf5c8]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Label jadwal"
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-[#7cf5c8]"
              />
              <button
                type="submit"
                className="bio-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-4 py-2 text-xs"
              >
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </div>
          </form>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-7">
            {schedules.map((sch) => (
              <div
                key={sch.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-[#7cf5c8]/15 px-2.5 py-1 font-mono text-sm font-bold text-[#7cf5c8]">
                    {sch.feed_time}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-white">{sch.label}</div>
                    <div className="text-[10px] text-slate-400">{sch.duration_sec} detik</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleSchedule(sch.id, !sch.enabled)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      sch.enabled
                        ? 'bg-emerald-400/20 text-emerald-300'
                        : 'bg-white/5 text-slate-400'
                    }`}
                  >
                    {sch.enabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSchedule(sch.id)}
                    className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                    aria-label="Hapus"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shared 24-Hour Circular Clock Picker */}
      <CircularTimePicker
        open={Boolean(clockTarget)}
        initialValue={clockInitial}
        onClose={() => setClockTarget(null)}
        onConfirm={(val) => {
          if (clockTarget === 'growOn') setGrowlightOn(val);
          else if (clockTarget === 'growOff') setGrowlightOff(val);
          else if (clockTarget === 'feed') setNewTime(val);
          setClockTarget(null);
        }}
      />
    </div>
  );
}
