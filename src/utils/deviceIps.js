const CAM_IP_KEY = 'nutriflow_esp32_cam_ip';
const MAIN_IP_KEY = 'nutriflow_esp32_main_ip';

export const DEFAULT_DEVICE_IPS = {
  esp32CamIp: 'http://192.168.1.50',
  esp32MainIp: 'http://192.168.1.51',
};

export function normalizeDeviceUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withProto.replace(/\/+$/, '');
}

export function loadDeviceIps() {
  try {
    const cam = localStorage.getItem(CAM_IP_KEY);
    const main = localStorage.getItem(MAIN_IP_KEY);
    return {
      esp32CamIp: cam !== null ? cam : DEFAULT_DEVICE_IPS.esp32CamIp,
      esp32MainIp: main !== null ? main : DEFAULT_DEVICE_IPS.esp32MainIp,
    };
  } catch {
    return { ...DEFAULT_DEVICE_IPS };
  }
}

export function saveDeviceIps({ esp32CamIp, esp32MainIp }) {
  const normalizedCam = normalizeDeviceUrl(esp32CamIp);
  const normalizedMain = normalizeDeviceUrl(esp32MainIp);
  try {
    localStorage.setItem(CAM_IP_KEY, normalizedCam);
    localStorage.setItem(MAIN_IP_KEY, normalizedMain);
  } catch {
    // ignore storage quota issues
  }
  return {
    esp32CamIp: normalizedCam,
    esp32MainIp: normalizedMain,
  };
}

export async function checkDeviceOnline(baseUrl, timeoutMs = 5500) {
  const url = normalizeDeviceUrl(baseUrl);
  if (!url) {
    return { online: false, label: 'IP Kosong', detail: 'Masukkan IP perangkat' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const started = performance.now();
  try {
    const res = await fetch(`${url}/status?t=${Date.now()}`, { signal: ctrl.signal });
    clearTimeout(timer);
    const ms = Math.round(performance.now() - started);
    if (res.ok) {
      let json = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }
      return {
        online: true,
        label: 'Online',
        detail: `${ms} ms`,
        data: json,
      };
    }
    return { online: false, label: `Offline (HTTP ${res.status})`, detail: 'Cek endpoint' };
  } catch {
    clearTimeout(timer);
    const isHttpsPage =
      typeof window !== 'undefined' &&
      window.location?.protocol === 'https:' &&
      url.startsWith('http://');
    return {
      online: false,
      label: 'Offline',
      detail: isHttpsPage
        ? 'Diblokir HTTPS (Izinkan Insecure Content)'
        : 'Tidak terjangkau di LAN',
    };
  }
}
