import { useEffect, useRef, useState } from 'react';
import { Check, Timer, X } from 'lucide-react';

const ITEM_HEIGHT = 46;
const SEC_LIST = Array.from({ length: 16 }, (_, i) => i); // 0 .. 15 detik
const MS_LIST = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900]; // 0 .. 900 ms

export default function DurationMsPickerModal({
  open,
  title = 'Atur Durasi Servo',
  initialTotalSeconds = 3.0,
  onClose,
  onConfirm,
}) {
  const secRef = useRef(null);
  const msRef = useRef(null);
  const secTimerRef = useRef(null);
  const msTimerRef = useRef(null);

  const splitSeconds = (total) => {
    const safe = Math.max(0.1, Math.min(15.9, Number(total) || 3));
    const whole = Math.floor(safe);
    const msRaw = Math.round((safe - whole) * 10) * 100;
    const ms = msRaw >= 1000 ? 900 : msRaw;
    return { sec: Math.min(15, whole), ms };
  };

  const [secIdx, setSecIdx] = useState(() => splitSeconds(initialTotalSeconds).sec);
  const [msIdx, setMsIdx] = useState(() =>
    Math.max(0, MS_LIST.indexOf(splitSeconds(initialTotalSeconds).ms))
  );

  const scrollWheel = (ref, idx, smooth = true) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: smooth ? 'smooth' : 'auto' });
  };

  useEffect(() => {
    if (!open) return;
    const { sec, ms } = splitSeconds(initialTotalSeconds);
    const sIdx = Math.max(0, SEC_LIST.indexOf(sec));
    const mIdx = Math.max(0, MS_LIST.indexOf(ms));
    setSecIdx(sIdx);
    setMsIdx(mIdx);
    requestAnimationFrame(() => {
      scrollWheel(secRef, sIdx, false);
      scrollWheel(msRef, mIdx, false);
    });
  }, [open, initialTotalSeconds]);

  if (!open) return null;

  const selectedSec = SEC_LIST[secIdx] ?? 0;
  const selectedMs = MS_LIST[msIdx] ?? 0;

  const handleScroll = (ref, listLength, setIdx, timerRef) => {
    const el = ref.current;
    if (!el) return;
    const raw = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(listLength - 1, raw));
    setIdx(clamped);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
    }, 90);
  };

  const handleConfirm = () => {
    // Minimal 100 ms (0.1 detik) jika detik=0 dan ms=0
    const total = Number(Math.max(0.1, selectedSec + selectedMs / 1000).toFixed(1));
    onConfirm(total);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="bio-glass-strong relative w-full max-w-[360px] overflow-hidden rounded-[28px] border border-purple-400/35 p-6 shadow-2xl shadow-purple-500/20">
        <div className="pointer-events-none absolute -top-16 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-purple-400/20 blur-[55px]" />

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

          <div className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
            <Timer className="h-4 w-4 text-purple-300" />
            <span>{title}</span>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-[#7cf5c8] text-[#04101f] shadow-lg shadow-purple-400/35 transition hover:scale-105"
            aria-label="Simpan"
          >
            <Check className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Summary Readout */}
        <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/35 py-2 font-mono text-lg font-extrabold text-white">
          <span className="text-purple-300">{selectedSec} dtk</span>
          <span className="text-slate-500">+</span>
          <span className="text-[#7cf5c8]">{selectedMs} ms</span>
        </div>

        {/* Dual Vertical Drum Wheels: Detik | Milidetik */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {/* Wheel 1: Detik */}
          <div>
            <div className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Detik (0–15)
            </div>
            <div className="relative h-[230px] overflow-hidden rounded-2xl border border-white/10 bg-[#050b1a]/90">
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-[#050b1a] to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-[#050b1a] to-transparent" />
              <div className="pointer-events-none absolute inset-x-1.5 top-1/2 z-10 h-[46px] -translate-y-1/2 rounded-xl border border-purple-400/45 bg-purple-400/10" />

              <div
                ref={secRef}
                onScroll={() => handleScroll(secRef, SEC_LIST.length, setSecIdx, secTimerRef)}
                className="h-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                <div style={{ height: `${ITEM_HEIGHT * 2}px` }} />
                {SEC_LIST.map((s, idx) => {
                  const active = idx === secIdx;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSecIdx(idx);
                        scrollWheel(secRef, idx);
                      }}
                      style={{ height: `${ITEM_HEIGHT}px` }}
                      className={`flex w-full snap-center items-center justify-center gap-1 font-mono transition ${
                        active
                          ? 'scale-110 text-xl font-extrabold text-purple-300'
                          : 'text-sm text-slate-500 opacity-50'
                      }`}
                    >
                      <span>{s}</span>
                      <span className="text-[11px]">dtk</span>
                    </button>
                  );
                })}
                <div style={{ height: `${ITEM_HEIGHT * 2}px` }} />
              </div>
            </div>
          </div>

          {/* Wheel 2: Milidetik */}
          <div>
            <div className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Milidetik (0–900)
            </div>
            <div className="relative h-[230px] overflow-hidden rounded-2xl border border-white/10 bg-[#050b1a]/90">
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-[#050b1a] to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-[#050b1a] to-transparent" />
              <div className="pointer-events-none absolute inset-x-1.5 top-1/2 z-10 h-[46px] -translate-y-1/2 rounded-xl border border-[#7cf5c8]/45 bg-[#7cf5c8]/10" />

              <div
                ref={msRef}
                onScroll={() => handleScroll(msRef, MS_LIST.length, setMsIdx, msTimerRef)}
                className="h-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                <div style={{ height: `${ITEM_HEIGHT * 2}px` }} />
                {MS_LIST.map((ms, idx) => {
                  const active = idx === msIdx;
                  return (
                    <button
                      key={ms}
                      type="button"
                      onClick={() => {
                        setMsIdx(idx);
                        scrollWheel(msRef, idx);
                      }}
                      style={{ height: `${ITEM_HEIGHT}px` }}
                      className={`flex w-full snap-center items-center justify-center gap-1 font-mono transition ${
                        active
                          ? 'scale-110 text-xl font-extrabold text-[#7cf5c8]'
                          : 'text-sm text-slate-500 opacity-50'
                      }`}
                    >
                      <span>{ms}</span>
                      <span className="text-[11px]">ms</span>
                    </button>
                  );
                })}
                <div style={{ height: `${ITEM_HEIGHT * 2}px` }} />
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          Pilih Detik di kiri &amp; Milidetik di kanan (minimal 100 ms)
        </p>
      </div>
    </div>
  );
}
