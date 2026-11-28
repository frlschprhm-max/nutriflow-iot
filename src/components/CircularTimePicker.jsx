import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';

const OUTER_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const INNER_HOURS = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function pad2(n) {
  return String(n).padStart(2, '0');
}

export default function CircularTimePicker({ open, initialValue = '07:00', onClose, onConfirm }) {
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [selecting, setSelecting] = useState('hour'); // 'hour' | 'minute'
  const [dragging, setDragging] = useState(false);
  const dialRef = useRef(null);

  useEffect(() => {
    if (open) {
      const [hStr, mStr] = (initialValue || '07:00').split(':');
      const h = Math.min(23, Math.max(0, Number(hStr) || 0));
      const m = Math.min(59, Math.max(0, Number(mStr) || 0));
      setHour(h);
      setMinute(m);
      setSelecting('hour');
    }
  }, [open, initialValue]);

  if (!open) return null;

  const isInnerHour = hour === 0 || hour >= 13;

  // Hand angle in degrees (0 deg = 12 o'clock / top)
  const angleDeg =
    selecting === 'hour'
      ? (hour % 12) * 30
      : minute * 6;

  const handLengthPx =
    selecting === 'hour'
      ? isInnerHour
        ? 66
        : 102
      : 102;

  const updateFromPointer = (clientX, clientY, commitHourSwitch = false) => {
    const dial = dialRef.current;
    if (!dial) return;
    const rect = dial.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;

    if (selecting === 'hour') {
      const idx = Math.round(deg / 30) % 12;
      const inner = dist < 84;
      const picked = inner ? INNER_HOURS[idx] : OUTER_HOURS[idx];
      setHour(picked);
      if (commitHourSwitch) {
        setSelecting('minute');
      }
    } else {
      const m = Math.round(deg / 6) % 60;
      setMinute(m);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="bio-glass-strong relative w-full max-w-[340px] overflow-hidden rounded-[28px] border border-[#7cf5c8]/30 p-6 shadow-2xl shadow-[#7cf5c8]/20">
        {/* Top Glow */}
        <div className="pointer-events-none absolute -top-16 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-[#7cf5c8]/20 blur-[55px]" />

        {/* Header: Cancel, Title, Confirm */}
        <div className="relative flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
            aria-label="Batal"
          >
            <X className="h-4 w-4" />
          </button>

          <span className="font-display text-sm font-bold tracking-wide text-[#b9ffe6]">
            Tetapkan jam
          </span>

          <button
            type="button"
            onClick={() => onConfirm(`${pad2(hour)}:${pad2(minute)}`)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#2fd9a0] to-[#7cf5c8] text-[#04101f] shadow-lg shadow-[#7cf5c8]/40 transition hover:scale-105"
            aria-label="Konfirmasi waktu"
          >
            <Check className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Digital Hour . Minute Pills */}
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelecting('hour')}
            className={`flex h-20 w-24 items-center justify-center rounded-2xl font-mono text-4xl font-extrabold transition ${
              selecting === 'hour'
                ? 'bg-gradient-to-br from-[#7cf5c8] to-[#5eead4] text-[#04101f] shadow-[0_0_28px_rgba(124,245,200,0.45)]'
                : 'border border-white/10 bg-white/[0.06] text-slate-300 hover:border-[#7cf5c8]/40'
            }`}
          >
            {pad2(hour)}
          </button>

          <span className="h-2.5 w-2.5 rounded-full bg-[#7cf5c8] shadow-[0_0_12px_#7cf5c8]" />

          <button
            type="button"
            onClick={() => setSelecting('minute')}
            className={`flex h-20 w-24 items-center justify-center rounded-2xl font-mono text-4xl font-extrabold transition ${
              selecting === 'minute'
                ? 'bg-gradient-to-br from-[#7cf5c8] to-[#7aa2ff] text-[#04101f] shadow-[0_0_28px_rgba(124,245,200,0.45)]'
                : 'border border-white/10 bg-white/[0.06] text-slate-300 hover:border-[#7cf5c8]/40'
            }`}
          >
            {pad2(minute)}
          </button>
        </div>

        {/* 24-Hour Analog Circular Dial */}
        <div className="mt-6 flex justify-center">
          <div
            ref={dialRef}
            onPointerDown={(e) => {
              setDragging(true);
              updateFromPointer(e.clientX, e.clientY, false);
            }}
            onPointerMove={(e) => {
              if (dragging) updateFromPointer(e.clientX, e.clientY, false);
            }}
            onPointerUp={(e) => {
              if (dragging) {
                setDragging(false);
                updateFromPointer(e.clientX, e.clientY, selecting === 'hour');
              }
            }}
            onPointerLeave={() => setDragging(false)}
            className="relative h-[252px] w-[252px] cursor-pointer select-none rounded-full border border-[#7cf5c8]/25 bg-[#050b1a]/90 shadow-[inset_0_0_32px_rgba(124,245,200,0.08)]"
          >
            {/* Center Dot */}
            <div className="absolute left-1/2 top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7cf5c8] shadow-[0_0_12px_#7cf5c8]" />

            {/* Clock Hand */}
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 w-[2.5px] origin-bottom rounded-full bg-gradient-to-t from-[#2fd9a0] to-[#7cf5c8] shadow-[0_0_12px_#7cf5c8] transition-all duration-150"
              style={{
                height: `${handLengthPx}px`,
                transform: `translate(-50%, -100%) rotate(${angleDeg}deg)`,
              }}
            />

            {selecting === 'hour' ? (
              <>
                {/* Outer Ring: 12, 1 .. 11 */}
                {OUTER_HOURS.map((h, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = 126 + Math.cos(rad) * 102;
                  const y = 126 + Math.sin(rad) * 102;
                  const active = hour === h;
                  return (
                    <button
                      key={`out-${h}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHour(h);
                        setSelecting('minute');
                      }}
                      style={{ left: `${x}px`, top: `${y}px` }}
                      className={`absolute z-20 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-mono text-sm font-bold transition ${
                        active
                          ? 'bg-[#7cf5c8] text-[#04101f] shadow-[0_0_18px_#7cf5c8]'
                          : 'text-slate-100 hover:bg-white/10'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}

                {/* Inner Ring: 00, 13 .. 23 */}
                {INNER_HOURS.map((h, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = 126 + Math.cos(rad) * 66;
                  const y = 126 + Math.sin(rad) * 66;
                  const active = hour === h;
                  return (
                    <button
                      key={`in-${h}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHour(h);
                        setSelecting('minute');
                      }}
                      style={{ left: `${x}px`, top: `${y}px` }}
                      className={`absolute z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-mono text-xs font-semibold transition ${
                        active
                          ? 'bg-[#7cf5c8] text-[#04101f] shadow-[0_0_16px_#7cf5c8]'
                          : 'text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {pad2(h)}
                    </button>
                  );
                })}
              </>
            ) : (
              /* Minute Ring: 00 .. 55 */
              MINUTE_MARKS.map((m, idx) => {
                const rad = ((idx * 30 - 90) * Math.PI) / 180;
                const x = 126 + Math.cos(rad) * 102;
                const y = 126 + Math.sin(rad) * 102;
                const active = minute === m;
                return (
                  <button
                    key={`min-${m}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMinute(m);
                    }}
                    style={{ left: `${x}px`, top: `${y}px` }}
                    className={`absolute z-20 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-mono text-sm font-bold transition ${
                      active
                        ? 'bg-[#7cf5c8] text-[#04101f] shadow-[0_0_18px_#7cf5c8]'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {pad2(m)}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="mt-5 text-center text-xs text-slate-400">
          {selecting === 'hour' ? 'Pilih jam (format 24 jam)' : 'Pilih menit (klik atau geser jarum)'}
        </div>
      </div>
    </div>
  );
}
