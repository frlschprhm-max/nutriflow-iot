import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Fish,
  PackageCheck,
  Plus,
  Scale,
  Scissors,
  Trash2,
} from 'lucide-react';

export default function FishLogTab({
  fishInventory,
  fishLogs,
  onAddBatch,
  onHarvestFish,
  onCheckInFish,
  onDeleteBatch,
}) {
  const [batchName, setBatchName] = useState('');
  const [species, setSpecies] = useState('Lele Sangkuriang');
  const [initialCount, setInitialCount] = useState(100);
  const [avgWeight, setAvgWeight] = useState(25);
  const [notes, setNotes] = useState('');

  // State panen manual per batch
  const [harvestQtyMap, setHarvestQtyMap] = useState({});
  const [harvestKgMap, setHarvestKgMap] = useState({});
  const [actionToast, setActionToast] = useState('');

  const totalCurrent = fishInventory.reduce((acc, b) => acc + (Number(b.current_count) || 0), 0);
  const totalInitial = fishInventory.reduce((acc, b) => acc + (Number(b.initial_count) || 0), 0);
  const totalBiomassKg = fishInventory.reduce(
    (acc, b) => acc + ((Number(b.current_count) || 0) * (Number(b.avg_weight_gram) || 0)) / 1000,
    0
  );
  const totalHarvested = fishLogs
    .filter((l) => l.action_type === 'panen')
    .reduce((acc, l) => acc + Math.abs(Number(l.qty_delta) || 0), 0);

  const notify = (msg) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(''), 3000);
  };

  const handleCreateBatch = async (e) => {
    e.preventDefault();
    if (!batchName.trim()) return;
    await onAddBatch({
      batch_name: batchName.trim(),
      species: species.trim() || 'Lele Sangkuriang',
      stocked_date: new Date().toISOString().slice(0, 10),
      initial_count: Math.max(1, Number(initialCount) || 1),
      current_count: Math.max(1, Number(initialCount) || 1),
      avg_weight_gram: Math.max(1, Number(avgWeight) || 15),
      status: 'Sehat & Aktif',
      notes: notes.trim(),
    });
    setBatchName('');
    setNotes('');
    notify('Batch kolam ikan baru berhasil didaftarkan.');
  };

  const handleHarvest = async (batch) => {
    const qty = Math.max(1, Number(harvestQtyMap[batch.id] ?? 10));
    if (batch.current_count <= 0) return;
    const actualQty = Math.min(batch.current_count, qty);
    const estKg = Number(
      harvestKgMap[batch.id] ?? ((actualQty * Number(batch.avg_weight_gram || 80)) / 1000).toFixed(2)
    );
    await onHarvestFish(batch, actualQty, estKg);
    notify(`Panen manual ${actualQty} ekor (${estKg} kg) dari ${batch.batch_name} dicatat!`);
  };

  const handleAbsen = async (batch) => {
    await onCheckInFish(batch, `Absensi harian: populasi ${batch.current_count} ekor terpantau sehat.`);
    notify(`Absensi harian ${batch.batch_name} berhasil dicatat.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Absensi, Pendataan Ikan Kolam &amp; Panen Manual
          </h2>
          <p className="text-sm text-slate-400">
            Catat populasi ikan lele per batch kolam, lakukan absensi harian, dan kurangi stok otomatis saat panen manual ditekan.
          </p>
        </div>

        {actionToast && (
          <span className="rounded-full border border-[#7cf5c8]/40 bg-[#7cf5c8]/15 px-4 py-1.5 text-xs font-semibold text-[#b9ffe6]">
            {actionToast}
          </span>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bio-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Populasi Saat Ini</span>
            <Fish className="h-4 w-4 text-[#7cf5c8]" />
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-white">
            {totalCurrent.toLocaleString('id-ID')}{' '}
            <span className="text-sm font-normal text-[#7cf5c8]">ekor</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Dari total awal {totalInitial} ekor</div>
        </div>

        <div className="bio-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Estimasi Biomassa Kolam</span>
            <Scale className="h-4 w-4 text-[#7aa2ff]" />
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-white">
            {totalBiomassKg.toFixed(1)}{' '}
            <span className="text-sm font-normal text-[#7aa2ff]">kg</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Berdasarkan berat rata-rata ikan</div>
        </div>

        <div className="bio-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Ikan Dipanen</span>
            <PackageCheck className="h-4 w-4 text-emerald-300" />
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-emerald-300">
            {totalHarvested.toLocaleString('id-ID')}{' '}
            <span className="text-sm font-normal">ekor</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Tercatat lewat panen manual</div>
        </div>

        <div className="bio-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Batch Kolam Aktif</span>
            <ClipboardList className="h-4 w-4 text-purple-300" />
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-white">
            {fishInventory.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Kelompok budidaya terdaftar</div>
        </div>
      </div>

      {/* Daftar Batch Ikan & Tombol Panen Manual */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {fishInventory.length === 0 ? (
            <div className="bio-glass rounded-2xl p-10 text-center text-sm text-slate-400">
              Belum ada data ikan di kolam. Tambahkan batch ikan baru di panel sebelah kanan.
            </div>
          ) : (
            fishInventory.map((batch) => {
              const pctRemain =
                batch.initial_count > 0
                  ? Math.round((batch.current_count / batch.initial_count) * 100)
                  : 0;
              return (
                <div key={batch.id} className="bio-glass-strong rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-white">
                          {batch.batch_name}
                        </h3>
                        <span className="rounded-full border border-[#7cf5c8]/35 bg-[#7cf5c8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#b9ffe6]">
                          {batch.species}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        Tebar: {batch.stocked_date} · Rata-rata {batch.avg_weight_gram} g/ekor ·{' '}
                        <span className="text-emerald-300">{batch.status}</span>
                      </p>
                      {batch.notes && (
                        <p className="mt-1 text-xs text-slate-300/90">{batch.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAbsen(batch)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#7aa2ff]/40 bg-[#7aa2ff]/15 px-3 py-1.5 text-xs font-semibold text-blue-200 transition hover:bg-[#7aa2ff]/25"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Absen Sehat
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBatch(batch.id)}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                        title="Hapus batch"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Population Progress */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-300">
                        Sisa Populasi:{' '}
                        <strong className="font-display text-base text-white">
                          {batch.current_count}
                        </strong>{' '}
                        / {batch.initial_count} ekor ({pctRemain}%)
                      </span>
                      <span className="text-slate-400">
                        Estimasi {( (batch.current_count * batch.avg_weight_gram) / 1000 ).toFixed(2)} kg
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2fd9a0] to-[#7aa2ff] transition-all duration-500"
                        style={{ width: `${Math.min(100, pctRemain)}%` }}
                      />
                    </div>
                  </div>

                  {/* Fitur Panen Manual (Mengurangi Data Ikan) */}
                  <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
                    <div>
                      <label className="block text-[11px] text-slate-400">Jumlah Panen (ekor)</label>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, batch.current_count)}
                        value={harvestQtyMap[batch.id] ?? 10}
                        onChange={(e) =>
                          setHarvestQtyMap((prev) => ({ ...prev, [batch.id]: e.target.value }))
                        }
                        className="mt-1 w-28 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-[#7cf5c8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400">Berat Panen (kg)</label>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={
                          harvestKgMap[batch.id] ??
                          Number(
                            ((Number(harvestQtyMap[batch.id] ?? 10) * Number(batch.avg_weight_gram || 80)) / 1000).toFixed(2)
                          )
                        }
                        onChange={(e) =>
                          setHarvestKgMap((prev) => ({ ...prev, [batch.id]: e.target.value }))
                        }
                        className="mt-1 w-24 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-[#7cf5c8]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={batch.current_count <= 0}
                      onClick={() => handleHarvest(batch)}
                      className="bio-btn-primary ml-auto inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-40"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      {batch.current_count <= 0 ? 'Stok Habis' : 'Panen Sekarang (− Ikan)'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Form Tambah Batch Ikan + Log Riwayat */}
        <div className="space-y-5 lg:col-span-4">
          <form onSubmit={handleCreateBatch} className="bio-glass rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-white">
              Tambah Data / Tebar Bibit Ikan
            </h3>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Nama Kolam / Batch</label>
              <input
                type="text"
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="Misal: Kolam Lele Batch C"
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-[#7cf5c8]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Jenis Ikan</label>
              <input
                type="text"
                value={species}
                onChange={(e) => setSpecies(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-[#7cf5c8]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Jumlah (ekor)</label>
                <input
                  type="number"
                  min={1}
                  value={initialCount}
                  onChange={(e) => setInitialCount(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-[#7cf5c8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Berat Rata2 (g)</label>
                <input
                  type="number"
                  min={1}
                  value={avgWeight}
                  onChange={(e) => setAvgWeight(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-[#7cf5c8]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Catatan</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Kondisi bibit / ukuran tebar"
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-[#7cf5c8]"
              />
            </div>
            <button
              type="submit"
              className="bio-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Simpan Data Ikan
            </button>
          </form>

          {/* Riwayat Absensi & Panen */}
          <div className="bio-glass rounded-2xl p-5">
            <h3 className="mb-3 font-display text-base font-bold text-white">
              Riwayat Absensi &amp; Panen
            </h3>
            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {fishLogs.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada aktivitas tercatat.</p>
              ) : (
                fishLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          log.action_type === 'panen'
                            ? 'bg-emerald-400/20 text-emerald-300'
                            : 'bg-sky-400/20 text-sky-200'
                        }`}
                      >
                        {log.action_type === 'panen'
                          ? `PANEN ${log.qty_delta} EKOR (${log.weight_kg} kg)`
                          : 'ABSENSI HARIAN'}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(log.created_at).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-white">{log.batch_name}</div>
                    {log.note && <div className="mt-0.5 text-slate-400">{log.note}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
