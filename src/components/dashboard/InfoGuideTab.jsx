import {
  Camera,
  Cpu,
  Droplets,
  Flame,
  FlaskConical,
  Info,
  Leaf,
  Recycle,
  Waves,
} from 'lucide-react';

const GUIDE_CARDS = [
  {
    icon: FlaskConical,
    badge: 'Estimasi Berbasis Korelasi Optik',
    title: 'Bagaimana Estimasi Kadar Amonia (NH₃) Bekerja?',
    accent: 'text-pink-300 border-pink-400/30 bg-pink-400/10',
    body: [
      'Di sistem NutriFlow, pengukuran amonia (ppm) tidak memakai probe ion-selektif mahal yang rentan rusak di kolam lele. ESP32 memperkirakan kadar amonia dari pembacaan Sensor Turbidity (kekeruhan air pada GPIO 35).',
      'Pada kolam tertutup, sisa pakan dan feses ikan lele meningkatkan partikel organik tersuspensi (NTU) yang terdekomposisi menjadi Total Ammonia Nitrogen (TAN/NH₃). Firmware memakai model korelasi linear terkalibrasi: ammonia_est = turbidity_ntu × 0.0068.',
      'Saat estimasi amonia melewati 0.50 ppm, Mode Otomatis memicu Pompa Outflow (GPIO 33) & Sirkulasi (GPIO 25) agar air dialirkan ke bio-filter Wolffia.',
    ],
  },
  {
    icon: Droplets,
    badge: 'Sensor Optik Inframerah (GPIO 35)',
    title: 'Turbidity / Kekeruhan Air (NTU)',
    accent: 'text-sky-300 border-sky-400/30 bg-sky-400/10',
    body: [
      'Sensor turbidity memancarkan cahaya inframerah menembus sampel air menuju fototransistor penerima. Semakin banyak partikel koloid atau kotoran lele, semakin besar cahaya yang terhambur.',
      'Tegangan analog ADC (0–4095) dikonversi ke skala Nephelometric Turbidity Units (0–120 NTU). Air di bawah 60 NTU menandakan bio-filter Wolffia bekerja efektif.',
    ],
  },
  {
    icon: Waves,
    badge: 'Sensor Ultrasonik HC-SR04 (GPIO 19 & 21)',
    title: 'Ketinggian Air Kolam (cm)',
    accent: 'text-[#7cf5c8] border-[#7cf5c8]/30 bg-[#7cf5c8]/10',
    body: [
      'Sensor HC-SR04 (Trig GPIO 19, Echo GPIO 21) memancarkan gelombang ultrasonik 40 kHz dan mengukur waktu pantulan gema dari permukaan air.',
      'Jika air surut (< 18 cm), Pompa Inflow (GPIO 32) otomatis aktif; jika berlebih (> 28 cm), Pompa Outflow (GPIO 33) aktif.',
    ],
  },
  {
    icon: Camera,
    badge: 'Computer Vision (ESP32-CAM AI Thinker)',
    title: 'Excess Green Index (ExG = 2G − R − B) & Live Capture',
    accent: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10',
    body: [
      'ESP32-CAM mengekstrak kanal Merah (R), Hijau (G), dan Biru (B) pada setiap piksel. Rumus ExG = 2G − R − B menonjolkan klorofil hijau segar dibanding latar air maupun daun yang menguning.',
      'Jika kepadatan mencapai ambang panen (default 90%, bisa diubah di menu Kontrol), ESP32 otomatis menjalankan siklus pemanenan penuh.',
    ],
  },
  {
    icon: Flame,
    badge: 'Otomasi Panen Bertahap & Servo 360°',
    title: 'Urutan Siklus Panen Wolffia Otomatis',
    accent: 'text-amber-300 border-amber-400/30 bg-amber-400/10',
    body: [
      '1) Pengisapan (default 10 detik): Pompa Panen (GPIO 26) aktif menghisap Wolffia ke saringan; selama fase ini seluruh pompa lain dan Grow Light LED wajib mati.',
      '2) Pengeringan (default 60 menit / 1 jam): Pompa panen mati, pompa sirkulasi & growlight kembali normal, dan Lampu Pijar Pengering (GPIO 12) menyala.',
      '3) Penyapuan Servo 360° (GPIO 18): Setelah lampu pijar mati, servo 360° berputar maju selama durasi yang diatur untuk menjatuhkan Wolffia kering ke wadah lalu berputar balik ke posisi awal.',
    ],
  },
  {
    icon: Cpu,
    badge: 'Jadwal Growlight & Servo Pakan SG90',
    title: 'Kontrol Pencahayaan & Pakan Ikan',
    accent: 'text-purple-300 border-purple-400/30 bg-purple-400/10',
    body: [
      'Grow Light LED (GPIO 14) menyala mengikuti jadwal jam ON/OFF yang diatur dengan Clock Picker 24 jam (default 06:00 – 18:00).',
      'Saat jam pakan tiba, Servo Pakan SG90 Biru (GPIO 23) dan Pompa Feed (GPIO 27) aktif sesuai durasi detik yang dikonfigurasi.',
    ],
  },
];

export default function InfoGuideTab({ onNavigateTab }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7cf5c8]/30 bg-[#7cf5c8]/10 px-3 py-1 text-xs font-semibold text-[#b9ffe6]">
            <Info className="h-3.5 w-3.5" />
            Dokumentasi Cara Kerja Sensor &amp; Siklus Otomasi
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            Bagaimana Sistem NutriFlow Bekerja?
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('overview')}
          className="rounded-xl border border-[#7cf5c8]/35 bg-[#7cf5c8]/10 px-4 py-2 text-xs font-semibold text-[#b9ffe6] transition hover:bg-[#7cf5c8]/20"
        >
          ← Kembali ke Overview
        </button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {GUIDE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bio-glass bio-glow-card flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${card.accent}`}>
                    {card.badge}
                  </span>
                  <Icon className="h-5 w-5 text-[#7cf5c8]" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">{card.title}</h3>
                <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
                  {card.body.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bio-glass-strong flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/15 text-[#7cf5c8]">
            <Recycle className="h-6 w-6" />
          </div>
          <div>
            <h4 className="font-display text-base font-bold text-white">
              Siap Menyesuaikan Pengaturan Lapangan?
            </h4>
            <p className="text-xs text-slate-300">
              Ubah durasi pompa panen, lampu pijar, arah Servo 360°, dan IP kamera di menu Kontrol.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('control')}
            className="rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-[#7cf5c8]/50"
          >
            Buka Pengaturan
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('wolffia')}
            className="bio-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <Leaf className="h-3.5 w-3.5" />
            Live ESP32-CAM
          </button>
        </div>
      </div>
    </div>
  );
}
