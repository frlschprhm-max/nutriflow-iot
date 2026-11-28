/**
 * Excess Green Index (ExG = 2G - R - B) analyzer & Smart Alert evaluator
 * Sinkron dengan algoritma pada firmware/esp32_cam_nutriflow.ino
 */

export function analyzeImageDataExG(imageData) {
  const { data, width, height } = imageData;
  const totalPixels = width * height;
  if (!totalPixels) {
    return {
      avgR: 0,
      avgG: 0,
      avgB: 0,
      exgScore: 0,
      harvestPct: 0,
      healthPct: 0,
      yellowPct: 0,
      harvestStatus: 'MASA TUMBUH',
    };
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let greenPixels = 0;
  let yellowPixels = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    sumR += r;
    sumG += g;
    sumB += b;

    const exg = 2 * g - r - b;

    if (exg > 22 && g > r + 8 && g > b + 12) {
      greenPixels++;
    } else if (r > b + 25 && g > b + 20 && Math.abs(r - g) <= 45) {
      yellowPixels++;
    }
  }

  const avgR = Number((sumR / totalPixels).toFixed(1));
  const avgG = Number((sumG / totalPixels).toFixed(1));
  const avgB = Number((sumB / totalPixels).toFixed(1));
  const exgScore = Number((2 * avgG - avgR - avgB).toFixed(2));

  const biomassPixels = greenPixels + yellowPixels;
  const coveragePct = (100 * biomassPixels) / totalPixels;

  const harvestPct = Number(Math.min(100, coveragePct * 1.18).toFixed(1));
  const healthPct = biomassPixels > 0 ? Number(((100 * greenPixels) / biomassPixels).toFixed(1)) : 0;
  const yellowPct = biomassPixels > 0 ? Number(((100 * yellowPixels) / biomassPixels).toFixed(1)) : 0;

  const harvestStatus =
    harvestPct >= 80 ? 'SIAP PANEN' : healthPct < 65 ? 'PERLU NUTRISI' : 'MASA TUMBUH';

  return {
    avgR,
    avgG,
    avgB,
    exgScore,
    harvestPct,
    healthPct,
    yellowPct,
    harvestStatus,
  };
}

export function analyzeImageElementExG(img) {
  const canvas = document.createElement('canvas');
  const maxDim = 320;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = analyzeImageDataExG(imageData);
  return {
    ...result,
    previewUrl: canvas.toDataURL('image/jpeg', 0.9),
  };
}

export function analyzeBlobExG(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        const res = analyzeImageElementExG(img);
        URL.revokeObjectURL(objectUrl);
        resolve(res);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

export function analyzeFileExG(file) {
  return analyzeBlobExG(file);
}

/**
 * Generates deterministic realistic SVG bio-filter pond image for demo scans
 */
export function createWolffiaPondThumbnail({ harvestPct, healthPct, seed = 1 }) {
  const count = Math.round(55 + (harvestPct / 100) * 200);
  const yellowRatio = Math.max(0, Math.min(1, (100 - healthPct) / 100));
  let dots = '';

  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  for (let i = 0; i < count; i++) {
    const cx = (8 + rand() * 304).toFixed(1);
    const cy = (8 + rand() * 174).toFixed(1);
    const rx = (4 + rand() * 8.5).toFixed(1);
    const ry = (3 + rand() * 6.5).toFixed(1);
    const isYellow = rand() < yellowRatio * 1.15;
    const fill = isYellow
      ? `hsl(${46 + Math.round(rand() * 14)}, 76%, ${48 + Math.round(rand() * 12)}%)`
      : `hsl(${134 + Math.round(rand() * 22)}, ${65 + Math.round(rand() * 20)}%, ${36 + Math.round(rand() * 18)}%)`;
    dots += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${(0.75 + rand() * 0.25).toFixed(2)}" />`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190">
    <defs>
      <radialGradient id="water" cx="50%" cy="50%" r="70%">
        <stop offset="0%" stop-color="#0d2a2d"/>
        <stop offset="100%" stop-color="#051018"/>
      </radialGradient>
    </defs>
    <rect width="320" height="190" fill="url(#water)"/>
    ${dots}
    <rect x="0" y="0" width="320" height="190" fill="none" stroke="rgba(124,245,200,0.22)" stroke-width="2"/>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function evaluateSmartAlerts(latestSensor, latestScan, previousScan, harvestThreshold = 90) {
  const alerts = [];

  if (!latestSensor) {
    return [
      {
        id: 'no-data',
        severity: 'info',
        title: 'Menunggu Telemetri Sensor',
        message: 'Belum ada data pembacaan dari ESP32. Pastikan perangkat terhubung ke WiFi & Supabase.',
        action: 'Periksa koneksi ESP32 atau aktifkan Mode Simulasi Demo.',
      },
    ];
  }

  const { water_level, turbidity, ammonia } = latestSensor;

  if (ammonia > 0.5) {
    alerts.push({
      id: 'ammonia-high',
      severity: 'critical',
      title: `Estimasi Amonia Tinggi (${Number(ammonia).toFixed(2)} ppm)`,
      message: 'Estimasi kadar amonia melewati batas aman (> 0.50 ppm) berdasarkan kekeruhan limbah organik.',
      action: 'Aktifkan Pompa Outflow & tingkatkan sirkulasi menuju kolam bio-filter Wolffia.',
    });
  } else if (ammonia > 0.35) {
    alerts.push({
      id: 'ammonia-warn',
      severity: 'warning',
      title: `Estimasi Amonia Meningkat (${Number(ammonia).toFixed(2)} ppm)`,
      message: 'Mendekati batas atas optimal bioremediasi (> 0.35 ppm).',
      action: 'Pantau aliran Pompa Sirkulasi dan kurangi pakan sementara.',
    });
  }

  if (water_level < 16) {
    alerts.push({
      id: 'water-low',
      severity: 'critical',
      title: `Ketinggian Air Kolam Surut (${Number(water_level).toFixed(1)} cm)`,
      message: 'Level air berada di bawah batas minimum aman (< 16 cm).',
      action: 'Nyalakan Pompa Air Masuk (Inflow) untuk mencegah pompa sirkulasi berjalan kering.',
    });
  } else if (water_level > 29) {
    alerts.push({
      id: 'water-high',
      severity: 'warning',
      title: `Ketinggian Air Berlebih (${Number(water_level).toFixed(1)} cm)`,
      message: 'Volume air kolam mendekati batas luapan (> 29 cm).',
      action: 'Aktifkan Pompa Air Keluar (Outflow) untuk menstabilkan ketinggian air.',
    });
  }

  if (turbidity > 85) {
    alerts.push({
      id: 'turbidity-high',
      severity: 'warning',
      title: `Kekeruhan Air Tinggi (${Number(turbidity).toFixed(1)} NTU)`,
      message: 'Padatan tersuspensi tinggi menandakan akumulasi sisa pakan & kotoran lele.',
      action: 'Periksa filter mekanis dan tingkatkan sirkulasi ke bio-filter Wolffia.',
    });
  }

  if (latestScan) {
    if (latestScan.health_pct < 68) {
      alerts.push({
        id: 'wolffia-health-low',
        severity: 'warning',
        title: `Kesehatan Warna Wolffia Menurun (${latestScan.health_pct}%)`,
        message: 'Terdeteksi peningkatan daun menguning (nilai ExG menurun).',
        action: 'Nyalakan Growlight dan pastikan suplai air bernutrisi dari kolam lele lancar.',
      });
    } else if (previousScan && latestScan.health_pct < previousScan.health_pct - 10) {
      alerts.push({
        id: 'wolffia-drop',
        severity: 'warning',
        title: 'Penurunan Kesehatan Wolffia Mendadak',
        message: `Kesehatan turun dari ${previousScan.health_pct}% menjadi ${latestScan.health_pct}%.`,
        action: 'Periksa intensitas Growlight dan suplai nutrisi air kolam bio-filter.',
      });
    }

    if (latestScan.harvest_pct >= harvestThreshold) {
      alerts.push({
        id: 'wolffia-harvest-ready',
        severity: 'success',
        title: `Wolffia Siap Panen (${latestScan.harvest_pct}% ≥ ${harvestThreshold}%)`,
        message: `Nilai ExG ${latestScan.exg_score} memicu siklus panen otomatis (Pompa Panen → Lampu Pijar → Servo 360°).`,
        action: 'Pantau rak pengering dan wadah hasil panen Wolffia kering.',
      });
    }
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'all-nominal',
      severity: 'ok',
      title: 'Semua Parameter Ekosistem Optimal',
      message: 'Ketinggian air, kekeruhan, estimasi amonia, dan pertumbuhan Wolffia berada di zona aman.',
      action: 'Sistem berjalan stabil sesuai target ekonomi sirkular.',
    });
  }

  return alerts;
}
