import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Camera,
  Cpu,
  Database,
  Droplets,
  Fish,
  Flame,
  Leaf,
  Play,
  Recycle,
  ShieldCheck,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';

const TYPEWRITER_PHRASES = [
  'Dari limbah lele menjadi nutrisi bernilai tinggi.',
  'Bio-filter Wolffia menyerap amonia & menjernihkan air.',
  'Deteksi panen otomatis lewat Computer Vision ExG.',
  'Hemat biaya pakan pelet 15–30% dengan ekonomi sirkular.',
];

const CYCLE_STEPS = [
  {
    num: '01',
    icon: Fish,
    title: 'Kolam Ikan Lele',
    accent: 'from-cyan-400/25 to-blue-500/25',
    desc: 'Kolam budidaya lele menghasilkan air limbah kaya nutrien organik yang dipantau level air dan kekeruhannya oleh ESP32 selama 24/7.',
  },
  {
    num: '02',
    icon: Leaf,
    title: 'Bio-Filter Wolffia',
    accent: 'from-emerald-400/25 to-teal-500/25',
    desc: 'Air limbah dialirkan ke kolam tanaman mikro Wolffia arrhiza untuk bioremediasi alami: amonia diserap dan air kembali jernih.',
  },
  {
    num: '03',
    icon: Flame,
    title: 'Panen & Drying Rack',
    accent: 'from-amber-400/25 to-orange-500/25',
    desc: 'Saat ESP32-CAM mendeteksi kepadatan ExG siap panen, pompa & servo memindahkan Wolffia ke rak pengering berpemanas lampu pijar.',
  },
  {
    num: '04',
    icon: Recycle,
    title: 'Pelet Hemat 15–30%',
    accent: 'from-violet-400/25 to-indigo-500/25',
    desc: 'Wolffia kering kaya protein dihaluskan lalu diracik bersama pelet remuk & tepung tapioka menjadi pakan ikan mandiri tanpa limbah.',
  },
];

const HARDWARE_SPECS = [
  {
    icon: Cpu,
    badge: 'Mikrokontroler Utama',
    title: 'ESP32 DevKit + Sensor Air + 10 Aktuator',
    points: [
      'Sensor Ultrasonik HC-SR04 (GPIO 19/21), Sensor Turbidity (GPIO 35), dan Estimasi Kadar Amonia NH₃.',
      'Kontrol Relay Aktif-LOW (Pompa Inflow, Outflow, Sirkulasi, Panen, Feed, Grow Light, Lampu Pijar, Aerator).',
      'Kontrol Servo 360° Hitam (GPIO 18) untuk panen Wolffia & Servo SG90 Biru (GPIO 23) untuk pakan ikan.',
    ],
  },
  {
    icon: Camera,
    badge: 'Computer Vision Node',
    title: 'ESP32-CAM + Live Capture & ExG',
    points: [
      'Mendukung Static IP & CORS sehingga tombol "Ambil Foto Sekarang" di web langsung memotret dan menampilkan stream/foto secara real-time.',
      'Perhitungan Excess Green Index (ExG = 2G − R − B) langsung di mikrokontroler untuk deteksi hijau segar vs menguning.',
      'Unggah foto JPEG ke Supabase Storage & simpan skor kepadatan panen ke PostgreSQL.',
    ],
  },
  {
    icon: Database,
    badge: 'Cloud & Telemetry',
    title: 'Supabase Real-Time + Data Populasi Ikan',
    points: [
      'PostgreSQL terstruktur (sensor_logs, actuator_controls, schedules, wolffia_scans, fish_inventory, fish_logs).',
      'Row Level Security (RLS) memisahkan akses Dashboard terautentikasi dan perangkat IoT.',
      'Absensi & pendataan populasi ikan kolam terhubung langsung dengan fitur panen manual.',
    ],
  },
];

function DecorativeStars() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <Sparkles className="animate-star-twinkle absolute left-[8%] top-20 h-5 w-5 text-[#7cf5c8]/45" />
      <Sparkles
        className="animate-star-twinkle absolute right-[10%] top-36 h-4 w-4 text-[#7aa2ff]/50"
        style={{ animationDelay: '1.2s' }}
      />
      <Sparkles
        className="animate-star-twinkle absolute left-[15%] bottom-24 h-4 w-4 text-purple-300/40"
        style={{ animationDelay: '2.4s' }}
      />
      <Sparkles
        className="animate-star-twinkle absolute right-[16%] bottom-16 h-6 w-6 text-[#7cf5c8]/35"
        style={{ animationDelay: '0.8s' }}
      />
    </div>
  );
}

function TiltCard({ children, className = '' }) {
  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mx', `${x}px`);
    e.currentTarget.style.setProperty('--my', `${y}px`);
    const rx = ((y / rect.height - 0.5) * -8).toFixed(2);
    const ry = ((x / rect.width - 0.5) * 8).toFixed(2);
    e.currentTarget.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
  };

  const handleLeave = (e) => {
    e.currentTarget.style.transform = '';
  };

  return (
    <div onMouseMove={handleMove} onMouseLeave={handleLeave} className={`tilt-card bio-glow-card rounded-2xl p-6 ${className}`}>
      {children}
    </div>
  );
}

export default function LandingPage({ onOpenAuth, onEnterDemo }) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [liveTelemetry, setLiveTelemetry] = useState({
    level: '23.4',
    turbidity: '32.5',
    ammonia: '0.22',
    exg: '92',
  });

  useEffect(() => {
    const current = TYPEWRITER_PHRASES[phraseIdx];
    let delay = deleting ? 22 : 48;

    if (!deleting && charIdx === current.length) {
      delay = 1900;
    } else if (deleting && charIdx === 0) {
      delay = 320;
    }

    const timer = setTimeout(() => {
      if (!deleting && charIdx === current.length) {
        setDeleting(true);
      } else if (deleting && charIdx === 0) {
        setDeleting(false);
        setPhraseIdx((prev) => (prev + 1) % TYPEWRITER_PHRASES.length);
      } else {
        setCharIdx((prev) => prev + (deleting ? -1 : 1));
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [charIdx, deleting, phraseIdx]);

  useEffect(() => {
    const interval = setInterval(() => {
      const turb = 31 + (Math.random() - 0.5) * 6;
      setLiveTelemetry({
        level: (23.4 + (Math.random() - 0.5) * 1.4).toFixed(1),
        turbidity: turb.toFixed(1),
        ammonia: (turb * 0.0068).toFixed(2),
        exg: String(Math.round(91 + (Math.random() - 0.5) * 4)),
      });
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative z-10 min-h-screen">
      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#040711]/75 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#7cf5c8]/45 bg-[#7cf5c8]/15 text-[#7cf5c8] shadow-lg shadow-[#7cf5c8]/25">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white">NutriFlow</span>
              <span className="ml-2 hidden rounded-full border border-[#7cf5c8]/30 bg-[#7cf5c8]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#7cf5c8] sm:inline-block">
                Bio-IoT v2.5
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <button onClick={() => scrollTo('siklus')} className="transition hover:text-[#7cf5c8]">
              Cara Kerja
            </button>
            <button onClick={() => scrollTo('ekonomi')} className="transition hover:text-[#7cf5c8]">
              Ekonomi Sirkular
            </button>
            <button onClick={() => scrollTo('hardware')} className="transition hover:text-[#7cf5c8]">
              Spesifikasi Hardware
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onEnterDemo}
              className="hidden rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#7cf5c8]/50 hover:text-white sm:inline-flex sm:items-center sm:gap-1.5"
            >
              <Play className="h-3.5 w-3.5 text-[#7cf5c8]" />
              Demo Simulasi
            </button>
            <button
              onClick={onOpenAuth}
              className="bio-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:px-5 sm:text-sm"
            >
              Masuk
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex min-h-[86vh] flex-col items-center justify-center px-4 pb-16 pt-10 text-center">
        <DecorativeStars />

        {/* Luminous rotating conic aura */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[min(640px,92vw)] w-[min(640px,92vw)] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full bg-gradient-to-tr from-[#7cf5c8]/30 via-[#4c7dff]/25 to-purple-500/30 blur-[105px]" />

        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#7cf5c8]/40 bg-[#7cf5c8]/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#b9ffe6] shadow-lg shadow-[#7cf5c8]/20 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-[#7cf5c8]" />
          AKUAPONIK SIRKULAR CERDAS · ESP32 + ESP32-CAM + EXG
        </div>

        <h1 className="font-display text-6xl font-extrabold tracking-tighter sm:text-8xl lg:text-9xl">
          <span className="bio-text-gradient drop-shadow-[0_0_40px_rgba(124,245,200,0.38)]">
            NutriFlow
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-lg font-medium text-slate-200 sm:text-2xl">
          Tempat air, ikan lele, dan tanaman mikro <em className="not-italic text-[#7cf5c8]">Wolffia</em> saling menghidupi tanpa limbah.
        </p>

        <div className="mt-4 min-h-[2rem] font-mono text-sm text-[#7cf5c8] drop-shadow-[0_0_12px_rgba(124,245,200,0.45)] sm:text-base">
          <span>{TYPEWRITER_PHRASES[phraseIdx].slice(0, charIdx)}</span>
          <span className="ml-1 inline-block h-4 w-0.5 animate-pulse bg-[#7cf5c8] align-middle" />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <button
            onClick={onOpenAuth}
            className="bio-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm sm:text-base"
          >
            Masuk Dashboard IoT
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            onClick={onEnterDemo}
            className="inline-flex items-center gap-2 rounded-full border border-[#7cf5c8]/45 bg-[#7cf5c8]/10 px-6 py-3.5 text-sm font-semibold text-[#b9ffe6] shadow-lg shadow-[#7cf5c8]/15 backdrop-blur-md transition hover:border-[#7cf5c8] hover:bg-[#7cf5c8]/20 sm:text-base"
          >
            <Play className="h-4 w-4 fill-current" />
            Masuk sebagai Akun Demo
          </button>
        </div>

        {/* Live telemetry preview pills */}
        <div className="mt-12 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Level Air Kolam', val: liveTelemetry.level, unit: 'cm' },
            { label: 'Turbidity Optik', val: liveTelemetry.turbidity, unit: 'NTU' },
            { label: 'Est. Amonia NH₃', val: liveTelemetry.ammonia, unit: 'ppm' },
            { label: 'Sehat Wolffia', val: liveTelemetry.exg, unit: '%' },
          ].map((item, idx) => (
            <div
              key={item.label}
              style={{ animationDelay: `${idx * 0.4}s` }}
              className="bio-glass bio-glow-card animate-float rounded-2xl px-4 py-3 text-left"
            >
              <div className="text-[11px] uppercase tracking-wider text-slate-400">{item.label}</div>
              <div className="mt-1 flex items-baseline gap-1 font-display text-2xl font-bold text-[#b9ffe6]">
                {item.val}
                <span className="text-xs font-normal text-[#7cf5c8]/80">{item.unit}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Marquee Ticker */}
      <div className="overflow-hidden border-y border-white/10 bg-white/[0.03] backdrop-blur">
        <div className="flex w-max animate-marquee whitespace-nowrap py-3.5 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
          {[
            'ESP32 Telemetry',
            'ESP32-CAM Live Capture',
            'Excess Green ExG',
            'Bioremediasi Wolffia',
            'Kolam Ikan Lele',
            'Drying Rack Lampu Pijar',
            'Hemat Pakan 15-30%',
            'Supabase Realtime',
            'ESP32 Telemetry',
            'ESP32-CAM Live Capture',
            'Excess Green ExG',
            'Bioremediasi Wolffia',
            'Kolam Ikan Lele',
            'Drying Rack Lampu Pijar',
            'Hemat Pakan 15-30%',
            'Supabase Realtime',
          ].map((tag, i) => (
            <span key={i} className="mx-7 inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7cf5c8] shadow-[0_0_8px_#7cf5c8]" />
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Section 1: Siklus Sirkular */}
      <section id="siklus" className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <DecorativeStars />
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#7cf5c8]">
            Arsitektur Ekosistem Tertutup
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Satu siklus. <span className="bio-text-gradient">Nol limbah.</span>
          </h2>
          <p className="mt-3 text-base text-slate-300 sm:text-lg">
            Empat tahap terintegrasi mengubah limbah amonia budidaya lele menjadi suplemen pakan pelet berprotein tinggi.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CYCLE_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <TiltCard key={step.num} className="relative overflow-hidden">
                <span className="absolute right-5 top-4 font-display text-3xl font-extrabold text-white/10">
                  {step.num}
                </span>
                <div
                  className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${step.accent} text-[#7cf5c8] ring-1 ring-white/20`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-bold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300/90">{step.desc}</p>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* Section 2: Keunggulan Ekonomi Sirkular */}
      <section id="ekonomi" className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="bio-glass-strong bio-glow-card overflow-hidden rounded-3xl p-8 sm:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Recycle className="h-3.5 w-3.5" />
                Keunggulan Ekonomi Sirkular
              </div>
              <h2 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
                Tekan biaya pakan <span className="text-[#7cf5c8]">15% hingga 30%</span> secara berkelanjutan.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Biaya pakan komersial mendominasi hingga 70% pengeluaran budidaya ikan lele. Dengan mengonversi limbah nitrogen menjadi biomassa <em>Wolffia</em> (protein nabati hingga ~40% berat kering), NutriFlow memutus ketergantungan penuh pada pelet pabrik sekaligus menjaga kualitas air kolam tetap jernih.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Sun, text: 'Growlight otomatis menstabilkan fotosintesis Wolffia' },
                  { icon: Flame, text: 'Drying rack lampu pijar mengeringkan hasil panen higienis' },
                  { icon: Activity, text: 'Deteksi dini kekeruhan & estimasi amonia cegah keracunan ikan' },
                  { icon: ShieldCheck, text: 'Mode Otomatis & Override Manual kapan saja dari web' },
                ].map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#7cf5c8]" />
                      <span className="text-xs leading-relaxed text-slate-300">{item.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { val: '15–30%', label: 'Efisiensi Biaya Pakan Pelet', accent: 'text-[#7cf5c8]' },
                { val: '10', label: 'Aktuator Pompa, Aerator & Servo', accent: 'text-[#7aa2ff]' },
                { val: 'ExG', label: 'Algoritma Visi Komputer 2G−R−B', accent: 'text-emerald-300' },
                { val: '0%', label: 'Limbah Cair Terbuang Sia-sia', accent: 'text-purple-300' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bio-glass flex flex-col justify-between rounded-2xl p-5"
                >
                  <div className={`font-display text-3xl font-extrabold sm:text-4xl ${stat.accent}`}>
                    {stat.val}
                  </div>
                  <div className="mt-3 text-xs font-medium text-slate-300">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Spesifikasi Hardware */}
      <section id="hardware" className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <DecorativeStars />
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#7aa2ff]">
            Arsitektur Perangkat Keras &amp; Cloud
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-5xl">
            Ditenagai <span className="bio-text-gradient">IoT Presisi.</span>
          </h2>
          <p className="mt-3 text-base text-slate-300">
            Integrasi mulus antara simpul sensor-aktuator ESP32, visi komputer ESP32-CAM berkemampuan LAN IP + CORS, dan infrastruktur Supabase.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {HARDWARE_SPECS.map((hw) => {
            const Icon = hw.icon;
            return (
              <TiltCard key={hw.title} className="flex flex-col">
                <div className="mb-4 flex items-center justify-between">
                  <span className="rounded-full border border-[#7cf5c8]/30 bg-[#7cf5c8]/10 px-3 py-1 text-[11px] font-semibold text-[#7cf5c8]">
                    {hw.badge}
                  </span>
                  <Icon className="h-5 w-5 text-[#7aa2ff]" />
                </div>
                <h3 className="font-display text-xl font-bold text-white">{hw.title}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                  {hw.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Zap className="mt-1 h-3.5 w-3.5 shrink-0 text-[#7cf5c8]" />
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
        <div className="bio-glass-strong bio-glow-card relative overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12">
          <DecorativeStars />
          <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-96 rounded-full bg-[#7cf5c8]/25 blur-[95px]" />
          <h2 className="font-display text-3xl font-bold text-white sm:text-5xl">
            Siap mengendalikan <span className="bio-text-gradient">ekosistem NutriFlow?</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
            Masuk menggunakan akun Supabase Anda untuk monitoring hardware langsung, atau coba seluruh fitur secara instan dengan Mode Simulasi Demo.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3.5">
            <button
              onClick={onOpenAuth}
              className="bio-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm sm:text-base"
            >
              Buka Portal Login
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={onEnterDemo}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-[#7cf5c8]/60 hover:bg-white/10 sm:text-base"
            >
              <Play className="h-4 w-4 text-[#7cf5c8]" />
              Masuk sebagai Akun Demo
            </button>
          </div>
        </div>

        <footer className="mt-10 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} NutriFlow · Sistem Akuaponik Sirkular Cerdas Berbasis IoT &amp; Computer Vision ExG
        </footer>
      </section>
    </div>
  );
}
