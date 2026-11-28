import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronRight,
  Clock,
  Cog,
  Cpu,
  Fish,
  Flame,
  Gauge,
  Leaf,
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
import NumberPickerModal from '../NumberPickerModal';
import DurationMsPickerModal from '../DurationMsPickerModal';
import { requestRemoteFeedServoTest, requestRemoteServoTest } from '../../services/nutriflowApi';

function formatSecMs(totalSec) {
  const safe = Math.max(0.1, Number(totalSec) || 3);
  const s = Math.floor(safe);
  const ms = Math.round((safe - s) * 10) * 100;
  return ms > 0 ? `${s}d ${ms}ms` : `${s} dtk`;
}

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
      {status?.detail && <span className="text-[10px] text-slate-400">{status.detail}</span>}
    </div>
  );
}

const NUMBER_CONFIGS = {
  harvestTriggerPct: {
    title: 'Ambang Panen Wolffia',
    unit: '%',
    min: 50,
    max: 100,
    step: 1,
    presets: [75, 80, 85, 90, 95, 100],
    accent: 'mint',
  },
  heaterDurationMin: {
    title: 'Durasi Lampu Pijar',
    unit: 'mnt',
    min: 1,
    max: 180,
    step: 1,
    presets: [1, 15, 30, 60, 90, 120],
    accent: 'amber',
  },
  harvestPumpSec: {
    title: 'Durasi Pompa Panen',
    unit: 'dtk',
    min: 1,
    max: 60,
    step: 1,
    presets: [5, 10, 15, 20, 30, 45],
    accent: 'mint',
  },
  servoHarvestSec: {
    title: 'Putar Maju Servo 360°',
    unit: 'dtk',
    min: 0.1,
    max: 15,
    step: 0.1,
    presets: [0.5, 1.0, 1.5, 2.0, 2.5, 3.0],
    accent: 'purple',
  },
  servoHarvestBackSec: {
    title: 'Putar Mundur Servo 360°',
    unit: 'dtk',
    min: 0.1,
    max: 15,
    step: 0.1,
    presets: [0.5, 1.0, 1.5, 2.0, 2.5, 3.0],
    accent: 'purple',
  },
  servoFeedCloseDeg: {
    title: 'Derajat Tutup Servo Pakan',
    unit: '°',
    min: 0,
    max: 180,
    step: 5,
    presets: [0, 15, 30, 45, 90, 180],
    accent: 'cyan',
  },
  servoFeedOpenDeg: {
    title: 'Derajat Buka Servo Pakan',
    unit: '°',
    min: 0,
    max: 180,
    step: 5,
    presets: [45, 60, 90, 120, 150, 180],
    accent: 'mint',
  },
  servoFeedSec: {
    title: 'Durasi Buka-Tutup Pakan',
    unit: 'dtk',
    min: 1,
    max: 30,
    step: 1,
    presets: [1, 2, 3, 5, 8, 10],
    accent: 'mint',
  },
  checksPerDay: {
    title: 'Cek Sensor Air / Hari',
    unit: 'x',
    min: 12,
    max: 1440,
    options: [
      { value: 12, sublabel: '(2 jam)' },
      { value: 24, sublabel: '(1 jam)' },
      { value: 48, sublabel: '(30 mnt)' },
      { value: 96, sublabel: '(15 mnt)' },
      { value: 144, sublabel: '(10 mnt)' },
      { value: 288, sublabel: '(5 mnt)' },
      { value: 480, sublabel: '(3 mnt)' },
      { value: 720, sublabel: '(2 mnt)' },
      { value: 1440, sublabel: '(1 mnt)' },
    ],
    presets: [24, 48, 96, 144, 288, 1440],
    accent: 'cyan',
  },
  photoPerDay: {
    title: 'Foto Kamera / Hari',
    unit: 'x',
    min: 1,
    max: 24,
    step: 1,
    presets: [1, 2, 4, 6, 12, 24],
    accent: 'cyan',
  },
  feedDuration: {
    title: 'Durasi Jadwal Pakan',
    unit: 'dtk',
    min: 1,
    max: 30,
    step: 1,
    presets: [2, 3, 5, 8, 10, 15],
    accent: 'mint',
  },
};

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
  const [servoHarvestBackSec, setServoHarvestBackSec] = useState(
    settings?.servo_harvest_back_sec ?? settings?.servo_harvest_sec ?? 3
  );
  const [servoHarvestReverse, setServoHarvestReverse] = useState(
    Boolean(settings?.servo_harvest_reverse)
  );
  const [servoFeedCloseDeg, setServoFeedCloseDeg] = useState(settings?.servo_feed_close_deg ?? 0);
  const [servoFeedOpenDeg, setServoFeedOpenDeg] = useState(settings?.servo_feed_open_deg ?? 90);
  const [servoFeedSec, setServoFeedSec] = useState(settings?.servo_feed_sec ?? 3);

  const [savingSettings, setSavingSettings] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [partialSchemaWarn, setPartialSchemaWarn] = useState(false);
  const [controlError, setControlError] = useState('');
  const [servoTestMsg, setServoTestMsg] = useState('');
  const [feedTestMsg, setFeedTestMsg] = useState('');

  // IP Settings State
  const [camIpInput, setCamIpInput] = useState(deviceIps?.esp32CamIp || 'http://192.168.1.50');
  const [mainIpInput, setMainIpInput] = useState(deviceIps?.esp32MainIp || 'http://192.168.1.51');
  const [ipSavedMsg, setIpSavedMsg] = useState('');

  // Popups
  const [clockTarget, setClockTarget] = useState(null);
  const [numberTarget, setNumberTarget] = useState(null);
  const [servoDurationTarget, setServoDurationTarget] = useState(null); // 'servoHarvestSec' | 'servoHarvestBackSec' | null

  // Jadwal Pakan terpisah 2 mode: 'pelet' | 'wolffia'
  const [feedScheduleType, setFeedScheduleType] = useState('pelet');
  const [newTime, setNewTime] = useState('09:00');
  const [newDuration, setNewDuration] = useState(5);
  const [newLabel, setNewLabel] = useState('Pelet Tambahan');

  useEffect(() => {
    if (settings && !clockTarget && !numberTarget && !servoDurationTarget && !savingSettings) {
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
      setServoHarvestBackSec(settings.servo_harvest_back_sec ?? settings.servo_harvest_sec ?? 3);
      setServoHarvestReverse(Boolean(settings.servo_harvest_reverse));
      setServoFeedCloseDeg(settings.servo_feed_close_deg ?? 0);
      setServoFeedOpenDeg(settings.servo_feed_open_deg ?? 90);
      setServoFeedSec(settings.servo_feed_sec ?? 3);
    }
  }, [settings, clockTarget, numberTarget, servoDurationTarget, savingSettings]);

  useEffect(() => {
    if (deviceIps) {
      setCamIpInput(deviceIps.esp32CamIp || '');
      setMainIpInput(deviceIps.esp32MainIp || '');
    }
  }, [deviceIps]);

  const buildSettingsPayload = (overrides = {}) => {
    const nextChecks = Math.max(1, Number(overrides.checksPerDay ?? checksPerDay) || 24);
    const nextInterval = Math.max(1, Math.round(1440 / nextChecks));
    return {
      mode: overrides.mode ?? mode,
      sensor_checks_per_day: nextChecks,
      sensor_interval_min: nextInterval,
      photo_per_day: Math.max(1, Number(overrides.photoPerDay ?? photoPerDay) || 1),
      growlight_on: overrides.growlightOn ?? growlightOn,
      growlight_off: overrides.growlightOff ?? growlightOff,
      harvest_trigger_pct: Math.min(
        100,
        Math.max(10, Number(overrides.harvestTriggerPct ?? harvestTriggerPct) || 90)
      ),
      harvest_pump_sec: Math.max(1, Number(overrides.harvestPumpSec ?? harvestPumpSec) || 10),
      heater_duration_min: Math.max(1, Number(overrides.heaterDurationMin ?? heaterDurationMin) || 60),
      servo_harvest_sec: Math.max(
        0.1,
        Number((Number(overrides.servoHarvestSec ?? servoHarvestSec) || 3).toFixed(1))
      ),
      servo_harvest_back_sec: Math.max(
        0.1,
        Number((Number(overrides.servoHarvestBackSec ?? servoHarvestBackSec) || 3).toFixed(1))
      ),
      servo_harvest_reverse: Boolean(
        overrides.servoHarvestReverse !== undefined
          ? overrides.servoHarvestReverse
          : servoHarvestReverse
      ),
      servo_feed_close_deg: Math.min(
        180,
        Math.max(0, Number(overrides.servoFeedCloseDeg ?? servoFeedCloseDeg) || 0)
      ),
      servo_feed_open_deg: Math.min(
        180,
        Math.max(0, Number(overrides.servoFeedOpenDeg ?? servoFeedOpenDeg) || 90)
      ),
      servo_feed_sec: Math.max(1, Number(overrides.servoFeedSec ?? servoFeedSec) || 3),
    };
  };

  const commitSettings = async (overrides = {}) => {
    setSavingSettings(true);
    setControlError('');
    try {
      const result = await onSaveSettings(buildSettingsPayload(overrides));
      if (result?.partial) {
        setPartialSchemaWarn(true);
      } else {
        setPartialSchemaWarn(false);
        setSavedToast('Tersimpan ke Cloud!');
        setTimeout(() => setSavedToast(''), 2500);
      }
    } catch (err) {
      setControlError(err?.message || 'Gagal menyimpan pengaturan ke Supabase.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleModeSwitch = async (nextMode) => {
    setMode(nextMode);
    await commitSettings({ mode: nextMode });
  };

  const handleToggleReverse = async () => {
    const nextRev = !servoHarvestReverse;
    setServoHarvestReverse(nextRev);
    await commitSettings({ servoHarvestReverse: nextRev });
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
    await commitSettings();
    if (isDemo) {
      setServoTestMsg(
        `Simulasi: ${servoHarvestReverse ? 'Reverse' : 'Normal'} Maju ${servoHarvestSec}s → Mundur ${servoHarvestBackSec}s → OFF`
      );
      setTimeout(() => setServoTestMsg(''), 3500);
      return;
    }

    let lanOk = false;
    if (deviceIps?.esp32MainIp && deviceStatus?.main?.label !== 'Online (Cloud)') {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 2200);
        const res = await fetch(`${deviceIps.esp32MainIp}/test-servo`, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) {
          lanOk = true;
          setServoTestMsg(
            `Tes Servo 360° (Maju ${servoHarvestSec}s / Mundur ${servoHarvestBackSec}s) dikirim via LAN!`
          );
        }
      } catch {
        lanOk = false;
      }
    }

    if (!lanOk) {
      try {
        await requestRemoteServoTest();
        setServoTestMsg(
          `Tes Servo 360° (Maju ${servoHarvestSec}s / Mundur ${servoHarvestBackSec}s) dikirim via Cloud!`
        );
      } catch {
        setServoTestMsg('Jalankan schema.sql terbaru untuk tes Servo 360° via Cloud.');
      }
    }
    setTimeout(() => setServoTestMsg(''), 4000);
  };

  const handleTestFeedServo = async () => {
    await commitSettings();
    if (isDemo) {
      setFeedTestMsg(
        `Simulasi: Buka ${servoFeedOpenDeg}° selama ${servoFeedSec}s → Tutup ${servoFeedCloseDeg}°`
      );
      setTimeout(() => setFeedTestMsg(''), 3500);
      return;
    }

    let lanOk = false;
    if (deviceIps?.esp32MainIp && deviceStatus?.main?.label !== 'Online (Cloud)') {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 2200);
        const res = await fetch(`${deviceIps.esp32MainIp}/test-servo-feed`, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) {
          lanOk = true;
          setFeedTestMsg(`Tes Servo Pakan (${servoFeedOpenDeg}° → ${servoFeedCloseDeg}°) dikirim via LAN!`);
        }
      } catch {
        lanOk = false;
      }
    }

    if (!lanOk) {
      try {
        await requestRemoteFeedServoTest();
        setFeedTestMsg(`Tes Servo Pakan (${servoFeedOpenDeg}° selama ${servoFeedSec}s) dikirim via Cloud!`);
      } catch {
        setFeedTestMsg('Jalankan schema.sql terbaru untuk tes Servo Pakan via Cloud.');
      }
    }
    setTimeout(() => setFeedTestMsg(''), 4000);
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
        await commitSettings({ mode: 'manual' });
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
      feed_type: feedScheduleType,
      label:
        newLabel.trim() ||
        (feedScheduleType === 'wolffia' ? 'Pakan Wolffia' : 'Pakan Pelet'),
    });
    setNewLabel(feedScheduleType === 'wolffia' ? 'Wolffia Tambahan' : 'Pelet Tambahan');
  };

  const computedIntervalMin = Math.max(
    1,
    Math.round(1440 / Math.max(1, Number(checksPerDay) || 1))
  );

  const clockInitial =
    clockTarget === 'growOn'
      ? growlightOn
      : clockTarget === 'growOff'
      ? growlightOff
      : newTime;

  const currentNumberValue =
    numberTarget === 'harvestTriggerPct'
      ? harvestTriggerPct
      : numberTarget === 'heaterDurationMin'
      ? heaterDurationMin
      : numberTarget === 'harvestPumpSec'
      ? harvestPumpSec
      : numberTarget === 'servoHarvestSec'
      ? servoHarvestSec
      : numberTarget === 'servoHarvestBackSec'
      ? servoHarvestBackSec
      : numberTarget === 'servoFeedCloseDeg'
      ? servoFeedCloseDeg
      : numberTarget === 'servoFeedOpenDeg'
      ? servoFeedOpenDeg
      : numberTarget === 'servoFeedSec'
      ? servoFeedSec
      : numberTarget === 'checksPerDay'
      ? checksPerDay
      : numberTarget === 'photoPerDay'
      ? photoPerDay
      : newDuration;

  const activeNumberCfg = numberTarget ? NUMBER_CONFIGS[numberTarget] : null;

  const peletSchedules = schedules.filter((s) => (s.feed_type || 'pelet') === 'pelet');
  const wolffiaSchedules = schedules.filter((s) => s.feed_type === 'wolffia');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Kontrol &amp; Pengaturan Sistem
          </h2>
          <p className="text-xs text-slate-400">
            Ketuk kartu angka atau jam untuk menggulir pilihan tanpa keyboard — otomatis tersimpan ke Cloud.
          </p>
        </div>
        {savedToast && (
          <span className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-4 py-1.5 text-xs font-bold text-emerald-200 shadow-lg shadow-emerald-400/15">
            ✓ {savedToast}
          </span>
        )}
      </div>

      {partialSchemaWarn && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/45 bg-amber-400/12 p-4 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <strong>Kolom Pengaturan Baru Belum Ada di Supabase!</strong>
            <p className="mt-0.5 text-amber-200/90">
              Jalankan ulang isi file <code className="rounded bg-black/40 px-1.5 py-0.5">supabase/schema.sql</code> di Supabase SQL Editor agar seluruh settingan tersimpan permanen.
            </p>
          </div>
        </div>
      )}

      {controlError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
          {controlError}
        </div>
      )}

      {/* 1. Koneksi IP Perangkat */}
      <form onSubmit={handleSaveIps} className="bio-glass-strong rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7cf5c8]">
            <Wifi className="h-4 w-4" />
            Koneksi Perangkat (LAN &amp; Cloud)
          </div>
          {ipSavedMsg && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-200">
              {ipSavedMsg}
            </span>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Camera className="h-4 w-4 text-[#7cf5c8]" />
                ESP32-CAM
              </div>
              <StatusPill status={deviceStatus?.cam} onRefresh={() => onRefreshDeviceStatus()} />
            </div>
            <input
              type="text"
              value={camIpInput}
              onChange={(e) => setCamIpInput(e.target.value)}
              placeholder="http://10.43.71.57"
              className="mt-3 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 font-mono text-sm text-white outline-none focus:border-[#7cf5c8]"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Cpu className="h-4 w-4 text-[#7aa2ff]" />
                ESP32 Utama
              </div>
              <StatusPill status={deviceStatus?.main} onRefresh={() => onRefreshDeviceStatus()} />
            </div>
            <input
              type="text"
              value={mainIpInput}
              onChange={(e) => setMainIpInput(e.target.value)}
              placeholder="http://10.43.71.136"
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

      {/* 2. Grid Pengaturan Tap-Wheel Tanpa Keyboard */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Card: Mode & Ambang Panen Wolffia */}
        <div className="bio-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7cf5c8]/15 text-[#7cf5c8]">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">Mode &amp; Trigger Panen</h3>
              <p className="text-[11px] text-slate-400">Otomatis atau Manual</p>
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

          <button
            type="button"
            onClick={() => setNumberTarget('harvestTriggerPct')}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left transition hover:border-[#7cf5c8]/50 hover:bg-[#7cf5c8]/5"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#7cf5c8]" />
              <div>
                <div className="text-xs font-bold text-white">Ambang Panen Wolffia</div>
                <div className="text-[11px] text-slate-400">Ketuk untuk pilih % kepadatan</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-lg bg-[#7cf5c8]/15 px-3 py-1 font-mono text-base font-extrabold text-[#7cf5c8]">
                {harvestTriggerPct}%
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </div>
          </button>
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
              className="flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-left transition hover:border-[#7cf5c8]/50"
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
              className="flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-left transition hover:border-[#7aa2ff]/50"
            >
              <div>
                <div className="text-[10px] uppercase text-slate-400">Growlight OFF</div>
                <div className="font-mono text-base font-bold text-[#7aa2ff]">{growlightOff}</div>
              </div>
              <Clock className="h-4 w-4 text-[#7aa2ff]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNumberTarget('heaterDurationMin')}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left transition hover:border-amber-300/50 hover:bg-amber-400/5"
          >
            <div className="flex items-center gap-2.5">
              <Flame className="h-4 w-4 text-amber-300" />
              <div>
                <div className="text-xs font-bold text-white">Durasi Lampu Pijar</div>
                <div className="text-[11px] text-slate-400">Default 60 mnt (1 jam)</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-lg bg-amber-400/15 px-3 py-1 font-mono text-base font-extrabold text-amber-300">
                {heaterDurationMin} mnt
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Card: Pompa Harvest & Servo 360 */}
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
                  Hisap (pompa lain mati) → Pijar → Servo 360°
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestServo360}
              className="rounded-lg border border-purple-400/40 bg-purple-400/15 px-3 py-1.5 text-[11px] font-bold text-purple-200 transition hover:bg-purple-400/25"
            >
              Tes Servo 360°
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setNumberTarget('harvestPumpSec')}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-[#7cf5c8]/50"
            >
              <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-300">
                <Timer className="h-3.5 w-3.5 text-[#7cf5c8]" />
                Pompa Panen
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-[#7cf5c8]">
                  {harvestPumpSec} dtk
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setServoDurationTarget('servoHarvestSec')}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-purple-300/50"
            >
              <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-300">
                <RotateCw className="h-3.5 w-3.5 text-purple-300" />
                Servo Maju
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="font-mono text-sm font-extrabold text-purple-300">
                  {formatSecMs(servoHarvestSec)}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setServoDurationTarget('servoHarvestBackSec')}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-purple-300/50"
            >
              <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-300">
                <RotateCcw className="h-3.5 w-3.5 text-purple-300" />
                Servo Mundur
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="font-mono text-sm font-extrabold text-purple-300">
                  {formatSecMs(servoHarvestBackSec)}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <RotateCcw className="h-4 w-4 text-[#7cf5c8]" />
              Arah Putar Servo 360°
            </div>
            <button
              type="button"
              onClick={handleToggleReverse}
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

        {/* Card: Servo Pakan (SG90 Biru - Derajat & Durasi) */}
        <div className="bio-glass rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
                <Fish className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Servo Pakan SG90 (Biru)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Derajat tutup, derajat buka &amp; durasi pakan pelet
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestFeedServo}
              className="rounded-lg border border-sky-400/40 bg-sky-400/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-400/25"
            >
              Tes Servo Pakan
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setNumberTarget('servoFeedCloseDeg')}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-[#7aa2ff]/50"
            >
              <span className="text-[10px] font-semibold uppercase text-slate-400">Tutup</span>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-[#7aa2ff]">
                  {servoFeedCloseDeg}°
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setNumberTarget('servoFeedOpenDeg')}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-[#7cf5c8]/50"
            >
              <span className="text-[10px] font-semibold uppercase text-slate-400">Buka</span>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-[#7cf5c8]">
                  {servoFeedOpenDeg}°
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setNumberTarget('servoFeedSec')}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-emerald-300/50"
            >
              <span className="text-[10px] font-semibold uppercase text-slate-400">Durasi</span>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-emerald-300">
                  {servoFeedSec} dtk
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>
          </div>

          {feedTestMsg && (
            <div className="rounded-lg border border-sky-400/35 bg-sky-400/10 px-3 py-1.5 text-[11px] text-sky-200">
              {feedTestMsg}
            </div>
          )}
        </div>

        {/* Card: Frekuensi Cek Sensor & Foto (Full Width on md:col-span-2) */}
        <div className="bio-glass flex flex-col justify-between gap-4 rounded-2xl p-5 md:col-span-2 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7aa2ff]/15 text-[#7aa2ff]">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Frekuensi Log Sensor &amp; Foto Otomatis
              </h3>
              <p className="text-[11px] text-slate-400">
                Simpan data grafik tiap {computedIntervalMin} mnt · Foto otomatis tiap{' '}
                {(24 / Math.max(1, Number(photoPerDay) || 1)).toFixed(1)} jam
              </p>
            </div>
          </div>

          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setNumberTarget('checksPerDay')}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-left transition hover:border-[#7cf5c8]/50"
            >
              <div>
                <div className="text-[10px] uppercase text-slate-400">Cek Sensor / Hari</div>
                <div className="font-mono text-base font-extrabold text-[#7cf5c8]">
                  {checksPerDay}x
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => setNumberTarget('photoPerDay')}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-left transition hover:border-[#7aa2ff]/50"
            >
              <div>
                <div className="text-[10px] uppercase text-slate-400">Foto Kamera / Hari</div>
                <div className="font-mono text-base font-extrabold text-[#7aa2ff]">
                  {photoPerDay}x
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => commitSettings()}
              className="bio-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? 'Menyimpan...' : 'Simpan Semua'}
            </button>
          </div>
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

      {/* 4. Jadwal Pakan Ikan (Dipisah 2 Mode: Pakan Pelet & Pakan Wolffia) */}
      <div className="bio-glass rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7cf5c8]">
            <Clock className="h-4 w-4" />
            Jadwal Pakan Harian (2 Mode: Pakan Pelet &amp; Pakan Wolffia)
          </div>
        </div>

        {/* Form Tambah Jadwal */}
        <form
          onSubmit={handleAddSched}
          className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-4">
            <label className="mb-1 block text-[11px] text-slate-400">Pilih Mode Pakan</label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-black/35 p-1">
              <button
                type="button"
                onClick={() => {
                  setFeedScheduleType('pelet');
                  setNewLabel('Pakan Pelet');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                  feedScheduleType === 'pelet'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Fish className="h-3.5 w-3.5" />
                Pelet (Servo)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedScheduleType('wolffia');
                  setNewLabel('Pakan Wolffia');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                  feedScheduleType === 'wolffia'
                    ? 'bg-[#7cf5c8] text-[#04101f]'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Leaf className="h-3.5 w-3.5" />
                Wolffia (Pompa)
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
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

          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-400">Durasi</label>
            <button
              type="button"
              onClick={() => setNumberTarget('feedDuration')}
              className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm font-bold text-white hover:border-[#7cf5c8]/50"
            >
              <span>{newDuration} dtk</span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-400">Label</label>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label jadwal"
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-[#7cf5c8]"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="bio-btn-primary inline-flex w-full items-center justify-center gap-1 rounded-xl px-4 py-2.5 text-xs"
            >
              <Plus className="h-4 w-4" />
              Tambah
            </button>
          </div>
        </form>

        {/* 2 Kolom Jadwal: Pakan Pelet & Pakan Wolffia */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Kolom 1: Jadwal Pakan Pelet */}
          <div className="rounded-2xl border border-sky-400/25 bg-sky-400/[0.04] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                <Fish className="h-4 w-4" />
                Jadwal Pakan Pelet (Servo GPIO 23)
              </div>
              <span className="text-[11px] text-slate-400">{peletSchedules.length} jadwal</span>
            </div>
            <div className="space-y-2">
              {peletSchedules.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">Belum ada jadwal pelet.</p>
              ) : (
                peletSchedules.map((sch) => (
                  <div
                    key={sch.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-sky-400/15 px-2.5 py-1 font-mono text-sm font-bold text-sky-300">
                        {sch.feed_time}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-white">{sch.label}</div>
                        <div className="text-[10px] text-slate-400">
                          Buka servo {sch.duration_sec} detik
                        </div>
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
                ))
              )}
            </div>
          </div>

          {/* Kolom 2: Jadwal Pakan Wolffia */}
          <div className="rounded-2xl border border-[#7cf5c8]/25 bg-[#7cf5c8]/[0.04] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#7cf5c8]">
                <Leaf className="h-4 w-4" />
                Jadwal Pakan Wolffia (Pompa Feed GPIO 27)
              </div>
              <span className="text-[11px] text-slate-400">{wolffiaSchedules.length} jadwal</span>
            </div>
            <div className="space-y-2">
              {wolffiaSchedules.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">Belum ada jadwal Wolffia.</p>
              ) : (
                wolffiaSchedules.map((sch) => (
                  <div
                    key={sch.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-[#7cf5c8]/15 px-2.5 py-1 font-mono text-sm font-bold text-[#7cf5c8]">
                        {sch.feed_time}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-white">{sch.label}</div>
                        <div className="text-[10px] text-slate-400">
                          Pompa feed {sch.duration_sec} detik
                        </div>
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
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Shared 24-Hour Circular Clock Picker */}
      <CircularTimePicker
        open={Boolean(clockTarget)}
        initialValue={clockInitial}
        onClose={() => setClockTarget(null)}
        onConfirm={async (val) => {
          const target = clockTarget;
          setClockTarget(null);
          if (target === 'growOn') {
            setGrowlightOn(val);
            await commitSettings({ growlightOn: val });
          } else if (target === 'growOff') {
            setGrowlightOff(val);
            await commitSettings({ growlightOff: val });
          } else if (target === 'feed') {
            setNewTime(val);
          }
        }}
      />

      {/* Glowing Vertical Wheel Number Picker */}
      {activeNumberCfg && (
        <NumberPickerModal
          open={Boolean(numberTarget)}
          title={activeNumberCfg.title}
          unit={activeNumberCfg.unit}
          min={activeNumberCfg.min}
          max={activeNumberCfg.max}
          step={activeNumberCfg.step}
          options={activeNumberCfg.options || null}
          presets={activeNumberCfg.presets}
          accent={activeNumberCfg.accent}
          initialValue={currentNumberValue}
          onClose={() => setNumberTarget(null)}
          onConfirm={async (pickedVal) => {
            const target = numberTarget;
            setNumberTarget(null);
            if (target === 'feedDuration') {
              setNewDuration(pickedVal);
              return;
            }
            if (target === 'harvestTriggerPct') setHarvestTriggerPct(pickedVal);
            if (target === 'heaterDurationMin') setHeaterDurationMin(pickedVal);
            if (target === 'harvestPumpSec') setHarvestPumpSec(pickedVal);
            if (target === 'servoHarvestSec') setServoHarvestSec(pickedVal);
            if (target === 'servoHarvestBackSec') setServoHarvestBackSec(pickedVal);
            if (target === 'servoFeedCloseDeg') setServoFeedCloseDeg(pickedVal);
            if (target === 'servoFeedOpenDeg') setServoFeedOpenDeg(pickedVal);
            if (target === 'servoFeedSec') setServoFeedSec(pickedVal);
            if (target === 'checksPerDay') setChecksPerDay(pickedVal);
            if (target === 'photoPerDay') setPhotoPerDay(pickedVal);

            await commitSettings({ [target]: pickedVal });
          }}
        />
      )}
      {/* Dual-Wheel Detik + Milidetik Picker untuk Servo 360° */}
      <DurationMsPickerModal
        open={Boolean(servoDurationTarget)}
        title={
          servoDurationTarget === 'servoHarvestBackSec'
            ? 'Putar Mundur Servo 360°'
            : 'Putar Maju Servo 360°'
        }
        initialTotalSeconds={
          servoDurationTarget === 'servoHarvestBackSec' ? servoHarvestBackSec : servoHarvestSec
        }
        onClose={() => setServoDurationTarget(null)}
        onConfirm={async (totalSec) => {
          const target = servoDurationTarget;
          setServoDurationTarget(null);
          if (target === 'servoHarvestBackSec') setServoHarvestBackSec(totalSec);
          else setServoHarvestSec(totalSec);
          await commitSettings({ [target]: totalSec });
        }}
      />
    </div>
  );
}
