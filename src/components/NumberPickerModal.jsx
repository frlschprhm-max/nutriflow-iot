import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react';

const ITEM_HEIGHT = 48; // px per wheel row

export default function NumberPickerModal({
  open,
  title = 'Pilih Angka',
  unit = '',
  initialValue = 1,
  min = 1,
  max = 100,
  step = 1,
  options = null, // Optional curated array of { value, sublabel? }
  presets = [],
  accent = 'mint', // 'mint' | 'cyan' | 'amber' | 'purple'
  onClose,
  onConfirm,
}) {
  const wheelRef = useRef(null);
  const scrollTimerRef = useRef(null);

  const decimals = step < 1 ? 1 : 0;

  const items = useMemo(() => {
    if (Array.isArray(options) && options.length > 0) {
      return options.map((opt) =>
        typeof opt === 'object' ? opt : { value: opt, sublabel: '' }
      );
    }
    const list = [];
    const totalSteps = Math.round((max - min) / step);
    for (let i = 0; i <= totalSteps; i++) {
      const v = Number((min + i * step).toFixed(decimals));
      if (v <= max + 1e-6) {
        list.push({ value: v, sublabel: '' });
      }
    }
    return list;
  }, [options, min, max, step, decimals]);

  const findClosestIndex = (targetVal) => {
    let bestIdx = 0;
    let bestDiff = Infinity;
    items.forEach((item, idx) => {
      const diff = Math.abs(item.value - Number(targetVal));
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = idx;
      }
    });
    return bestIdx;
  };

  const [selectedIdx, setSelectedIdx] = useState(() => findClosestIndex(initialValue));

  const scrollToIndex = (idx, smooth = true) => {
    const el = wheelRef.current;
    if (!el) return;
    const clampedIdx = Math.max(0, Math.min(items.length - 1, idx));
    el.scrollTo({
      top: clampedIdx * ITEM_HEIGHT,
      behavior: smooth ? 'smooth' : 'auto',
    });
    setSelectedIdx(clampedIdx);
  };

  useEffect(() => {
    if (!open) return;
    const idx = findClosestIndex(initialValue);
    setSelectedIdx(idx);
    requestAnimationFrame(() => {
      scrollToIndex(idx, false);
    });
  }, [open, initialValue, items.length]);

  if (!open) return null;

  const currentItem = items[selectedIdx] || items[0];

  const handleWheelScroll = () => {
    const el = wheelRef.current;
    if (!el) return;
    const rawIdx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clampedIdx = Math.max(0, Math.min(items.length - 1, rawIdx));
    if (clampedIdx !== selectedIdx) {
      setSelectedIdx(clampedIdx);
    }
    clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      el.scrollTo({ top: clampedIdx * ITEM_HEIGHT, behavior: 'smooth' });
    }, 90);
  };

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
      ? 'text-amber-300 drop-shadow-[0_0_12px_rgba(252,211,77,0.45)]'
      : accent === 'purple'
      ? 'text-purple-300 drop-shadow-[0_0_12px_rgba(216,180,254,0.45)]'
      : accent === 'cyan'
      ? 'text-[#7aa2ff] drop-shadow-[0_0_12px_rgba(122,162,255,0.45)]'
      : 'text-[#7cf5c8] drop-shadow-[0_0_12px_rgba(124,245,200,0.45)]';

  const rangeMin = items[0]?.value ?? min;
  const rangeMax = items[items.length - 1]?.value ?? max;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="bio-glass-strong relative w-full max-w-[350px] overflow-hidden rounded-[28px] border border-[#7cf5c8]/30 p-6 shadow-2xl shadow-[#7cf5c8]/20">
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

          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#7cf5c8]" />
              <span>{title}</span>
            </div>
            <span className="mt-0.5 text-[10px] text-slate-400">
              Batas: {rangeMin} – {rangeMax} {unit}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onConfirm(currentItem.value)}
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br shadow-lg transition hover:scale-105 ${accentBadge}`}
            aria-label="Konfirmasi"
          >
            <Check className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Vertical Wheel Drum (Time-Wheel Straight Version) */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => scrollToIndex(selectedIdx - 1)}
            disabled={selectedIdx <= 0}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-slate-200 transition hover:border-[#7cf5c8]/50 disabled:opacity-30"
            aria-label="Kurangi"
          >
            <ChevronUp className="h-5 w-5" />
          </button>

          <div className="relative h-[240px] w-48 overflow-hidden rounded-2xl border border-white/10 bg-[#050b1a]/90 shadow-[inset_0_0_28px_rgba(0,0,0,0.65)]">
            {/* Top & Bottom Fade Masks */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 bg-gradient-to-b from-[#050b1a] via-[#050b1a]/80 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-[#050b1a] via-[#050b1a]/80 to-transparent" />

            {/* Center Highlight Bar */}
            <div className="pointer-events-none absolute inset-x-2 top-1/2 z-10 h-[48px] -translate-y-1/2 rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/10 shadow-[0_0_20px_rgba(124,245,200,0.12)]" />

            {/* Scrollable Snap List */}
            <div
              ref={wheelRef}
              onScroll={handleWheelScroll}
              className="h-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
              {/* Top padding = 2 rows */}
              <div style={{ height: `${ITEM_HEIGHT * 2}px` }} />

              {items.map((item, idx) => {
                const dist = Math.abs(idx - selectedIdx);
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => scrollToIndex(idx)}
                    style={{ height: `${ITEM_HEIGHT}px` }}
                    className={`flex w-full snap-center items-center justify-center gap-1.5 font-mono transition-all duration-150 ${
                      isSelected
                        ? `scale-110 text-2xl font-extrabold ${textGlow}`
                        : dist === 1
                        ? 'scale-95 text-base font-semibold text-slate-300 opacity-70'
                        : 'scale-90 text-sm text-slate-500 opacity-40'
                    }`}
                  >
                    <span>{decimals > 0 ? item.value.toFixed(decimals) : item.value}</span>
                    <span className="text-xs font-semibold opacity-80">{unit}</span>
                    {item.sublabel && (
                      <span className="ml-1 text-[10px] font-sans font-normal text-slate-400">
                        {item.sublabel}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Bottom padding = 2 rows */}
              <div style={{ height: `${ITEM_HEIGHT * 2}px` }} />
            </div>
          </div>

          <button
            type="button"
            onClick={() => scrollToIndex(selectedIdx + 1)}
            disabled={selectedIdx >= items.length - 1}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-slate-200 transition hover:border-[#7cf5c8]/50 disabled:opacity-30"
            aria-label="Tambah"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>

        {/* Presets */}
        {presets.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pilihan Cepat
            </div>
            <div className="grid grid-cols-3 gap-2">
              {presets.map((p) => {
                const active = currentItem.value === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => scrollToIndex(findClosestIndex(p))}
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

        <p className="mt-4 text-center text-[11px] text-slate-400">
          Gulir ke atas/bawah atau ketuk angka untuk memilih
        </p>
      </div>
    </div>
  );
}
