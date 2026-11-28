import { useEffect, useState } from 'react';
import { Check, Minus, Plus, SlidersHorizontal, X } from 'lucide-react';

export default function NumberPickerModal({
  open,
  title = 'Pilih Angka',
  unit = '',
  initialValue = 1,
  min = 1,
  max = 100,
  step = 1,
  presets = [],
  accent = 'mint', // 'mint' | 'cyan' | 'amber' | 'purple'
  onClose,
  onConfirm,
}) {
  const [val, setVal] = useState(Number(initialValue) || min);

  useEffect(() => {
    if (open) {
      const clamped = Math.min(max, Math.max(min, Number(initialValue) || min));
      setVal(clamped);
    }
  }, [open, initialValue, min, max]);

  if (!open) return null;

  const clamp = (n) => Math.min(max, Math.max(min, n));
  const bigStep = max >= 100 ? 10 : max >= 30 ? 5 : 2;

  const accentBadge =
    accent === 'amber'
      ? 'from-amber-400 to-orange-400 text-slate-950 shadow-amber-400/35'
      : accent === 'purple'
      ? 'from-purple-400 to-indigo-400 text-slate-950 shadow-purple-400/35'
      : accent === 'cyan'
      ? 'from-[#7aa2ff] to-cyan-300 text-slate-950 shadow-[#7aa2ff]/35'
      : 'from-[#2fd9a0] to-[#7cf5c8] text-[#04101f] shadow-[#7cf5c8]/40';

  const textGlow =
    accent === 'amber'
      ? 'text-amber-300'
      : accent === 'purple'
      ? 'text-purple-300'
      : accent === 'cyan'
      ? 'text-[#7aa2ff]'
      : 'text-[#7cf5c8]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="bio-glass-strong relative w-full max-w-[360px] overflow-hidden rounded-[28px] border border-[#7cf5c8]/30 p-6 shadow-2xl shadow-[#7cf5c8]/20">
        {/* Ambient top glow */}
        <div className="pointer-events-none absolute -top-16 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-[#7cf5c8]/20 blur-[55px]" />

        {/* Header */}
        <div className="relative flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
            aria-label="Batal"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1.5 text-center font-display text-sm font-bold text-white">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#7cf5c8]" />
            <span>{title}</span>
          </div>

          <button
            type="button"
            onClick={() => onConfirm(val)}
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br shadow-lg transition hover:scale-105 ${accentBadge}`}
            aria-label="Simpan angka"
          >
            <Check className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Big Glowing Readout */}
        <div className="mt-6 flex flex-col items-center">
          <div className="flex items-baseline gap-2 rounded-2xl border border-white/10 bg-black/40 px-7 py-4 shadow-[inset_0_0_24px_rgba(124,245,200,0.08)]">
            <span className={`font-mono text-5xl font-extrabold tracking-tight ${textGlow}`}>
              {val}
            </span>
            {unit && <span className="text-sm font-bold uppercase text-slate-400">{unit}</span>}
          </div>
          <span className="mt-2 text-[11px] text-slate-400">
            Rentang: {min} – {max} {unit}
          </span>
        </div>

        {/* Stepper Controls */}
        <div className="mt-5 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setVal((v) => clamp(v - bigStep))}
            className="rounded-xl border border-white/15 bg-white/5 py-2.5 font-mono text-xs font-bold text-slate-300 transition hover:border-[#7cf5c8]/45 hover:text-white"
          >
            −{bigStep}
          </button>
          <button
            type="button"
            onClick={() => setVal((v) => clamp(v - step))}
            className="flex items-center justify-center rounded-xl border border-white/20 bg-white/10 py-2.5 text-white transition hover:border-[#7cf5c8]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setVal((v) => clamp(v + step))}
            className="flex items-center justify-center rounded-xl border border-white/20 bg-white/10 py-2.5 text-white transition hover:border-[#7cf5c8]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setVal((v) => clamp(v + bigStep))}
            className="rounded-xl border border-white/15 bg-white/5 py-2.5 font-mono text-xs font-bold text-slate-300 transition hover:border-[#7cf5c8]/45 hover:text-white"
          >
            +{bigStep}
          </button>
        </div>

        {/* Interactive Slider */}
        <div className="mt-5 px-1">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={val}
            onChange={(e) => setVal(Number(e.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-[#7cf5c8]"
          />
        </div>

        {/* Quick Preset Chips */}
        {presets.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pilihan Cepat
            </div>
            <div className="grid grid-cols-3 gap-2">
              {presets.map((p) => {
                const active = val === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setVal(clamp(p))}
                    className={`rounded-xl py-2 font-mono text-xs font-bold transition ${
                      active
                        ? `bg-gradient-to-r shadow-md ${accentBadge}`
                        : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:border-[#7cf5c8]/40 hover:text-white'
                    }`}
                  >
                    {p} {unit}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
