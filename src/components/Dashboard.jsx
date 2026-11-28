import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Camera,
  Code2,
  Droplets,
  Fish,
  Info,
  LineChart,
  LogOut,
  Menu,
  Play,
  RefreshCw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import OverviewTab from './dashboard/OverviewTab';
import ControlTab from './dashboard/ControlTab';
import WolffiaTab from './dashboard/WolffiaTab';
import FishLogTab from './dashboard/FishLogTab';
import HistoryCalcTab from './dashboard/HistoryCalcTab';
import InfoGuideTab from './dashboard/InfoGuideTab';
import HardwareCodeTab from './dashboard/HardwareCodeTab';
import {
  INITIAL_ACTUATORS,
  INITIAL_FISH_INVENTORY,
  INITIAL_FISH_LOGS,
  INITIAL_SCHEDULES,
  INITIAL_SETTINGS,
  generateDemoSensorLogs,
  generateInitialDemoLiveScan,
} from '../data/demoData';
import {
  createFishBatch,
  createSchedule,
  deleteFishBatch,
  deleteSchedule,
  deleteWolffiaScan,
  fetchDashboardData,
  insertFishLog,
  insertWolffiaScan,
  requestRemoteCamCapture,
  toggleScheduleEnabled,
  updateActuatorState,
  updateFishBatch,
  updateSystemSettings,
} from '../services/nutriflowApi';
import { analyzeBlobExG, createWolffiaPondThumbnail } from '../utils/exg';
import { checkDeviceOnline, loadDeviceIps, saveDeviceIps } from '../utils/deviceIps';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview & Monitoring', icon: Activity },
  { id: 'control', label: 'Kontrol & Pengaturan', icon: Sliders },
  { id: 'wolffia', label: 'Live ESP32-CAM & ExG', icon: Camera },
  { id: 'fish', label: 'Data & Panen Ikan', icon: Fish },
  { id: 'history', label: 'Grafik & Kalkulator Pakan', icon: LineChart },
  { id: 'info', label: 'Info & Cara Kerja', icon: Info },
  { id: 'hardware', label: 'Hardware & Kode IoT', icon: Code2 },
];

export default function Dashboard({ session, isDemo, onLogout, onSwitchToAuth }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [deviceIps, setDeviceIps] = useState(() => loadDeviceIps());
  const [deviceStatus, setDeviceStatus] = useState({
    cam: { online: false, label: 'Mengecek...' },
    main: { online: false, label: 'Mengecek...' },
  });

  const [sensors, setSensors] = useState(() => (isDemo ? generateDemoSensorLogs(28) : []));
  const [scans, setScans] = useState(() => (isDemo ? [generateInitialDemoLiveScan()] : []));
  const [actuators, setActuators] = useState(() => (isDemo ? INITIAL_ACTUATORS : []));
  const [schedules, setSchedules] = useState(() => (isDemo ? INITIAL_SCHEDULES : []));
  const [settings, setSettings] = useState(() => (isDemo ? INITIAL_SETTINGS : null));
  const [fishInventory, setFishInventory] = useState(() =>
    isDemo ? INITIAL_FISH_INVENTORY : []
  );
  const [fishLogs, setFishLogs] = useState(() => (isDemo ? INITIAL_FISH_LOGS : []));

  const [loading, setLoading] = useState(!isDemo);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [apiError, setApiError] = useState('');
  const [demoAnomaly, setDemoAnomaly] = useState(null);

  const refreshDeviceStatus = useCallback(
    async (ipsOverride = null) => {
      const target = ipsOverride || deviceIps;
      const [camLan, mainLan] = await Promise.all([
        checkDeviceOnline(target.esp32CamIp),
        checkDeviceOnline(target.esp32MainIp),
      ]);

      // Cloud heartbeat: aktif jika esp32_last_seen / cam_last_seen diperbarui dalam 45 detik terakhir
      const nowMs = Date.now();
      const cloudWindowMs = 45 * 1000;
      const lastEspSeen =
        !isDemo && settings?.esp32_last_seen ? new Date(settings.esp32_last_seen).getTime() : 0;
      const lastCamSeen =
        !isDemo && settings?.cam_last_seen ? new Date(settings.cam_last_seen).getTime() : 0;

      const mainStatus = mainLan.online
        ? mainLan
        : lastEspSeen && nowMs - lastEspSeen < cloudWindowMs
        ? { online: true, label: 'Online (Cloud)', detail: 'Terhubung via Supabase' }
        : mainLan;

      const camStatus = camLan.online
        ? camLan
        : lastCamSeen && nowMs - lastCamSeen < cloudWindowMs
        ? { online: true, label: 'Online (Cloud)', detail: 'Terhubung via Supabase' }
        : camLan;

      setDeviceStatus({ cam: camStatus, main: mainStatus });
    },
    [deviceIps, isDemo, settings]
  );

  useEffect(() => {
    refreshDeviceStatus();
    const timer = setInterval(() => refreshDeviceStatus(), 15000);
    return () => clearInterval(timer);
  }, [refreshDeviceStatus]);

  const loadSupabaseData = useCallback(async () => {
    if (isDemo) return;
    try {
      const data = await fetchDashboardData();
      setSensors(data.sensors);
      setScans(data.scans);
      setActuators(data.actuators.length > 0 ? data.actuators : INITIAL_ACTUATORS);
      setSchedules(data.schedules);
      setSettings(data.settings || INITIAL_SETTINGS);
      if (!data.fishSchemaMissing) {
        setFishInventory(data.fishInventory);
        setFishLogs(data.fishLogs);
      }
      setSchemaMissing(data.schemaMissing);
      setApiError(data.schemaMissing ? '' : data.error || '');
    } catch (err) {
      setApiError(err?.message || 'Gagal mengambil data dari Supabase.');
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) {
      setLoading(false);
      return;
    }
    loadSupabaseData();
    const timer = setInterval(loadSupabaseData, 8000);
    return () => clearInterval(timer);
  }, [isDemo, loadSupabaseData]);

  // Live sensor simulation tick in Demo Mode
  useEffect(() => {
    if (!isDemo) return;
    const timer = setInterval(() => {
      setSensors((prev) => {
        const last = prev[0] || { water_level: 23.2, turbidity: 34, ammonia: 0.23 };
        const nextLevel =
          demoAnomaly === 'water_low'
            ? Number((13.4 + Math.random() * 1.1).toFixed(1))
            : Number(
                Math.max(19.5, Math.min(26.5, last.water_level + (Math.random() - 0.5) * 0.5)).toFixed(1)
              );

        const nextTurbidity =
          demoAnomaly === 'ammonia'
            ? Number((88 + Math.random() * 12).toFixed(1))
            : Number(
                Math.max(18, Math.min(54, last.turbidity + (Math.random() - 0.5) * 2.5)).toFixed(1)
              );

        const nextAmmonia =
          demoAnomaly === 'ammonia'
            ? Number(Math.max(0.62, nextTurbidity * 0.0072).toFixed(3))
            : Number(Math.max(0.08, nextTurbidity * 0.0068).toFixed(3));

        const nextEntry = {
          id: Date.now(),
          created_at: new Date().toISOString(),
          water_level: nextLevel,
          turbidity: nextTurbidity,
          ammonia: nextAmmonia,
        };
        return [nextEntry, ...prev.slice(0, 59)];
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [isDemo, demoAnomaly]);

  const handleSaveDeviceIps = (ips) => {
    const saved = saveDeviceIps(ips);
    setDeviceIps(saved);
    return saved;
  };

  const handleSimulateAlert = (type) => {
    setDemoAnomaly(type);
    setSensors((prev) => {
      const base = prev[0] || { water_level: 23, turbidity: 35, ammonia: 0.23 };
      const injected = {
        ...base,
        id: Date.now(),
        created_at: new Date().toISOString(),
        turbidity: type === 'ammonia' ? 92.4 : base.turbidity,
        ammonia: type === 'ammonia' ? 0.665 : base.ammonia,
        water_level: type === 'water_low' ? 13.8 : base.water_level,
      };
      return [injected, ...prev];
    });
  };

  const handleResetSimulation = () => {
    setDemoAnomaly(null);
    setSensors(generateDemoSensorLogs(28));
  };

  const handleToggleActuator = async (id, nextState) => {
    const cycleWaitMs =
      id === 'servo_harvest' && nextState
        ? (Number(settings?.servo_harvest_sec ?? 3) + Number(settings?.servo_harvest_back_sec ?? 3) + 2) *
          1000
        : id === 'servo_feed' && nextState
        ? (Number(settings?.servo_feed_sec ?? 3) + 2) * 1000
        : 0;

    if (isDemo) {
      setActuators((prev) =>
        prev.map((a) => (a.id === id ? { ...a, state: nextState, updated_at: new Date().toISOString() } : a))
      );
      if (cycleWaitMs > 0) {
        setTimeout(() => {
          setActuators((prev) =>
            prev.map((a) => (a.id === id ? { ...a, state: false, updated_at: new Date().toISOString() } : a))
          );
        }, Math.max(1500, cycleWaitMs - 1500));
      }
      return;
    }

    // Kirim langsung lewat LAN (instan) + sinkronkan ke Supabase Cloud
    if (deviceIps?.esp32MainIp && deviceStatus?.main?.label !== 'Online (Cloud)') {
      fetch(`${deviceIps.esp32MainIp}/actuator?id=${encodeURIComponent(id)}&state=${nextState ? 1 : 0}`).catch(
        () => {}
      );
    }
    await updateActuatorState(id, nextState);
    await loadSupabaseData();

    // Setelah siklus maju-mundur servo 360 atau pakan selesai di ESP32, refresh UI agar panel kembali OFF
    if (cycleWaitMs > 0) {
      setTimeout(() => {
        loadSupabaseData();
      }, cycleWaitMs + 1500);
    }
  };

  const handleSaveSettings = async (nextSettings) => {
    if (isDemo) {
      setSettings((prev) => ({ ...prev, ...nextSettings }));
      return { partial: false };
    }
    if (deviceIps?.esp32MainIp && nextSettings?.mode) {
      fetch(`${deviceIps.esp32MainIp}/mode?value=${encodeURIComponent(nextSettings.mode)}`).catch(() => {});
    }
    // Update state optimis agar tidak mental ke nilai lama saat mengetik/memilih angka
    setSettings((prev) => ({ ...(prev || {}), ...nextSettings }));
    const res = await updateSystemSettings(nextSettings);
    await loadSupabaseData();
    return res;
  };

  const handleAddSchedule = async (payload) => {
    if (isDemo) {
      setSchedules((prev) => [...prev, { id: Date.now(), ...payload, enabled: true }]);
      return;
    }
    await createSchedule(payload);
    await loadSupabaseData();
  };

  const handleToggleSchedule = async (id, enabled) => {
    if (isDemo) {
      setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
      return;
    }
    await toggleScheduleEnabled(id, enabled);
    await loadSupabaseData();
  };

  const handleDeleteSchedule = async (id) => {
    if (isDemo) {
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      return;
    }
    await deleteSchedule(id);
    await loadSupabaseData();
  };

  const harvestThreshold = Number(settings?.harvest_trigger_pct ?? 90);

  const handleCaptureNow = async () => {
    if (isDemo) {
      const avgR = Number((54 + Math.random() * 14).toFixed(1));
      const avgG = Number((138 + Math.random() * 22).toFixed(1));
      const avgB = Number((46 + Math.random() * 12).toFixed(1));
      const exgScore = Number((2 * avgG - avgR - avgB).toFixed(2));
      const harvestPct = Number((78 + Math.random() * 20).toFixed(1));
      const healthPct = Number((84 + Math.random() * 13).toFixed(1));
      const yellowPct = Number((100 - healthPct).toFixed(1));
      const status = harvestPct >= harvestThreshold ? 'SIAP PANEN' : 'MASA TUMBUH';

      const newScan = {
        id: Date.now(),
        created_at: new Date().toISOString(),
        image_url: createWolffiaPondThumbnail({
          harvestPct,
          healthPct,
          seed: Math.floor(Math.random() * 900) + 1,
        }),
        avg_r: avgR,
        avg_g: avgG,
        avg_b: avgB,
        exg_score: exgScore,
        harvest_pct: harvestPct,
        health_pct: healthPct,
        yellow_pct: yellowPct,
        harvest_status: status,
      };
      setScans((prev) => [newScan, ...prev]);
      return;
    }

    const camIp = deviceIps.esp32CamIp;
    const prevTopId = scans[0]?.id;
    const useCloudDirect = deviceStatus?.cam?.label === 'Online (Cloud)';

    // 1. Coba panggil langsung lewat LAN hanya jika tidak sedang dalam mode Cloud-only
    if (camIp && !useCloudDirect) {
      try {
        const ctrl = new AbortController();
        const timeout = setTimeout(() => ctrl.abort(), 2200);
        const res = await fetch(`${camIp}/capture?t=${Date.now()}`, { signal: ctrl.signal });
        clearTimeout(timeout);

        if (res.ok) {
          const blob = await res.blob();
          const analyzed = await analyzeBlobExG(blob);

          const hdrExg = res.headers.get('X-ExG-Score');
          const hdrHarv = res.headers.get('X-Harvest-Pct');
          const hdrHealth = res.headers.get('X-Health-Pct');
          const hdrStatus = res.headers.get('X-Harvest-Status');

          const resolvedHarvest = hdrHarv ? Number(hdrHarv) : analyzed.harvestPct;
          const resolvedStatus =
            hdrStatus || (resolvedHarvest >= harvestThreshold ? 'SIAP PANEN' : analyzed.harvestStatus);

          const newLiveScan = {
            id: Date.now(),
            created_at: new Date().toISOString(),
            image_url: analyzed.previewUrl,
            avg_r: analyzed.avgR,
            avg_g: analyzed.avgG,
            avg_b: analyzed.avgB,
            exg_score: hdrExg ? Number(hdrExg) : analyzed.exgScore,
            harvest_pct: resolvedHarvest,
            health_pct: hdrHealth ? Number(hdrHealth) : analyzed.healthPct,
            yellow_pct: analyzed.yellowPct,
            harvest_status: resolvedStatus,
          };

          setScans((prev) => [newLiveScan, ...prev]);
          refreshDeviceStatus();
          setTimeout(() => {
            loadSupabaseData();
          }, 1500);
          return;
        }
      } catch {
        // LAN diblokir HTTPS / beda jaringan -> lanjut via Cloud Remote Capture
      }
    }

    // 2. Cloud Remote Capture via Supabase (tunggu hingga 28 detik agar flash + upload selesai tuntas)
    await requestRemoteCamCapture();
    for (let i = 0; i < 14; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const latestData = await fetchDashboardData();
      if (latestData.scans.length > 0 && latestData.scans[0].id !== prevTopId) {
        setScans(latestData.scans);
        return;
      }
    }
    throw new Error(
      'Waktu tunggu habis (28 dtk). Cek apakah ESP32-CAM terhubung WiFi & Serial Monitor tidak error.'
    );
  };

  const handleDeleteHistoryScan = async (id) => {
    setScans((prev) => prev.filter((s) => s.id !== id));
    if (!isDemo) {
      try {
        await deleteWolffiaScan(id);
      } catch {
        // ignore if local-only snapshot
      }
    }
  };

  const handleClearAllHistory = async () => {
    const historyToDelete = scans.slice(1);
    setScans((prev) => (prev.length > 0 ? [prev[0]] : []));
    if (!isDemo) {
      for (const item of historyToDelete) {
        try {
          await deleteWolffiaScan(item.id);
        } catch {
          // continue
        }
      }
    }
  };

  const handleAddBatch = async (batchPayload) => {
    if (isDemo) {
      const created = {
        id: Date.now(),
        ...batchPayload,
        updated_at: new Date().toISOString(),
      };
      setFishInventory((prev) => [...prev, created]);
      setFishLogs((prev) => [
        {
          id: Date.now() + 1,
          fish_id: created.id,
          batch_name: created.batch_name,
          action_type: 'tambah',
          qty_delta: created.initial_count,
          weight_kg: 0,
          note: `Tebar bibit baru sebanyak ${created.initial_count} ekor.`,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }

    const created = await createFishBatch(batchPayload);
    await insertFishLog({
      fish_id: created.id,
      batch_name: created.batch_name,
      action_type: 'tambah',
      qty_delta: created.initial_count,
      weight_kg: 0,
      note: `Tebar bibit baru sebanyak ${created.initial_count} ekor.`,
    });
    await loadSupabaseData();
  };

  const handleHarvestFish = async (batch, qtyHarvested, weightKg) => {
    const nextCount = Math.max(0, Number(batch.current_count) - qtyHarvested);
    if (isDemo) {
      setFishInventory((prev) =>
        prev.map((b) =>
          b.id === batch.id
            ? {
                ...b,
                current_count: nextCount,
                status: nextCount === 0 ? 'Sudah Dipanen Habis' : b.status,
                updated_at: new Date().toISOString(),
              }
            : b
        )
      );
      setFishLogs((prev) => [
        {
          id: Date.now(),
          fish_id: batch.id,
          batch_name: batch.batch_name,
          action_type: 'panen',
          qty_delta: -qtyHarvested,
          weight_kg: weightKg,
          note: `Panen manual: -${qtyHarvested} ekor (${weightKg} kg). Sisa kolam: ${nextCount} ekor.`,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }

    await updateFishBatch(batch.id, {
      current_count: nextCount,
      status: nextCount === 0 ? 'Sudah Dipanen Habis' : batch.status,
    });
    await insertFishLog({
      fish_id: batch.id,
      batch_name: batch.batch_name,
      action_type: 'panen',
      qty_delta: -qtyHarvested,
      weight_kg: weightKg,
      note: `Panen manual: -${qtyHarvested} ekor (${weightKg} kg). Sisa kolam: ${nextCount} ekor.`,
    });
    await loadSupabaseData();
  };

  const handleCheckInFish = async (batch, note) => {
    if (isDemo) {
      setFishLogs((prev) => [
        {
          id: Date.now(),
          fish_id: batch.id,
          batch_name: batch.batch_name,
          action_type: 'absen',
          qty_delta: 0,
          weight_kg: 0,
          note,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }

    await insertFishLog({
      fish_id: batch.id,
      batch_name: batch.batch_name,
      action_type: 'absen',
      qty_delta: 0,
      weight_kg: 0,
      note,
    });
    await loadSupabaseData();
  };

  const handleDeleteBatch = async (id) => {
    if (isDemo) {
      setFishInventory((prev) => prev.filter((b) => b.id !== id));
      return;
    }
    await deleteFishBatch(id);
    await loadSupabaseData();
  };

  const selectTab = (id) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const liveScan = scans[0] || null;
  const historyScans = scans.slice(1);

  return (
    <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="bio-glass-strong relative hidden w-72 shrink-0 flex-col justify-between border-r border-white/10 p-5 lg:flex">
        <Sparkles className="animate-star-twinkle pointer-events-none absolute bottom-24 right-5 h-5 w-5 text-[#7cf5c8]/30" />

        <div>
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7cf5c8]/45 bg-[#7cf5c8]/15 text-[#7cf5c8] shadow-lg shadow-[#7cf5c8]/20">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-bold text-white">NutriFlow</div>
              <div className="text-[11px] text-slate-400">Akuaponik Sirkular IoT</div>
            </div>
          </div>

          <div
            className={`mt-5 rounded-xl border px-3.5 py-2.5 text-xs ${
              isDemo
                ? 'border-[#7cf5c8]/40 bg-[#7cf5c8]/10 text-[#b9ffe6]'
                : 'border-sky-400/35 bg-sky-400/10 text-sky-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              <Play className="h-3.5 w-3.5" />
              {isDemo ? 'Mode Simulasi Demo' : 'Supabase Live Terhubung'}
            </div>
            <div className="mt-1 truncate text-[11px] opacity-80">
              {isDemo ? 'Data simulasi interaktif aktif' : session?.user?.email || 'Authenticated'}
            </div>
          </div>

          <nav className="mt-6 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? 'bg-gradient-to-r from-[#2fd9a0]/25 to-[#4c7dff]/20 text-white ring-1 ring-[#7cf5c8]/45 shadow-md shadow-[#7cf5c8]/10'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#7cf5c8]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          {isDemo && (
            <button
              type="button"
              onClick={onSwitchToAuth}
              className="w-full rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/10 px-3.5 py-2.5 text-xs font-semibold text-[#b9ffe6] transition hover:bg-[#7cf5c8]/20"
            >
              Login Akun Supabase Real
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-rose-400/40 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            {isDemo ? 'Keluar Mode Demo' : 'Keluar (Logout)'}
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="bio-glass-strong sticky top-0 z-30 flex items-center justify-between border-b border-white/10 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#7cf5c8]/40 bg-[#7cf5c8]/15 text-[#7cf5c8]">
            <Droplets className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-base font-bold text-white">NutriFlow</div>
            <div className="text-[10px] text-[#7cf5c8]">
              {isDemo ? 'Mode Demo Simulasi' : 'Supabase Live'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-lg border border-white/15 bg-white/5 p-2 text-white"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="bio-glass-strong fixed inset-x-0 top-[57px] z-30 border-b border-white/15 p-4 lg:hidden">
          <div className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active ? 'bg-[#7cf5c8]/20 text-white' : 'text-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4 text-[#7cf5c8]" />
                  {item.label}
                </button>
              );
            })}
            <div className="pt-2">
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-slate-200"
              >
                <LogOut className="h-4 w-4" />
                {isDemo ? 'Keluar Mode Demo' : 'Logout'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-5">
          {!isDemo && schemaMissing && (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-xs text-amber-100">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <strong className="text-sm text-white">Tabel Database Supabase Belum Dibuat</strong>
                  <p className="mt-1 text-amber-200/90">
                    Jalankan isi file <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/schema.sql</code> di Supabase SQL Editor agar seluruh tabel dan bucket Storage aktif.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('hardware')}
                  className="rounded-xl bg-amber-400 px-3.5 py-2 font-bold text-slate-950"
                >
                  Lihat SQL Schema
                </button>
              </div>
            </div>
          )}

          {!isDemo && apiError && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={loadSupabaseData}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1 font-semibold hover:bg-white/20"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </button>
            </div>
          )}

          {loading ? (
            <div className="bio-glass flex min-h-[320px] items-center justify-center rounded-2xl text-sm text-slate-300">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin text-[#7cf5c8]" />
              Memuat telemetri NutriFlow dari Supabase...
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab
                  sensors={sensors}
                  scans={scans}
                  actuators={actuators}
                  settings={settings}
                  fishInventory={fishInventory}
                  isDemo={isDemo}
                  onSimulateAlert={handleSimulateAlert}
                  onResetSimulation={handleResetSimulation}
                  onNavigateTab={selectTab}
                />
              )}

              {activeTab === 'control' && (
                <ControlTab
                  actuators={actuators}
                  settings={settings}
                  schedules={schedules}
                  deviceIps={deviceIps}
                  deviceStatus={deviceStatus}
                  isDemo={isDemo}
                  onSaveDeviceIps={handleSaveDeviceIps}
                  onRefreshDeviceStatus={refreshDeviceStatus}
                  onToggleActuator={handleToggleActuator}
                  onSaveSettings={handleSaveSettings}
                  onAddSchedule={handleAddSchedule}
                  onToggleSchedule={handleToggleSchedule}
                  onDeleteSchedule={handleDeleteSchedule}
                />
              )}

              {activeTab === 'wolffia' && (
                <WolffiaTab
                  liveScan={liveScan}
                  historyScans={historyScans}
                  isDemo={isDemo}
                  esp32CamIp={deviceIps.esp32CamIp}
                  camStatus={deviceStatus.cam}
                  harvestThreshold={harvestThreshold}
                  onRefreshCamStatus={() => refreshDeviceStatus()}
                  onCaptureNow={handleCaptureNow}
                  onDeleteHistoryScan={handleDeleteHistoryScan}
                  onClearAllHistory={handleClearAllHistory}
                  onNavigateTab={selectTab}
                />
              )}

              {activeTab === 'fish' && (
                <FishLogTab
                  fishInventory={fishInventory}
                  fishLogs={fishLogs}
                  onAddBatch={handleAddBatch}
                  onHarvestFish={handleHarvestFish}
                  onCheckInFish={handleCheckInFish}
                  onDeleteBatch={handleDeleteBatch}
                />
              )}

              {activeTab === 'history' && <HistoryCalcTab sensors={sensors} scans={scans} />}

              {activeTab === 'info' && <InfoGuideTab onNavigateTab={selectTab} />}

              {activeTab === 'hardware' && <HardwareCodeTab />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
