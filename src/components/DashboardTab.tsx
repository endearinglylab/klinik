import { FormEvent, useMemo, useState } from 'react';
import { Lock, Plus, Stethoscope, Trash2 } from 'lucide-react';
import { Medicine, Patient, QueueItem, Transaction } from '../types';
import { formatISOToID, formatRupiah, getTodayISO } from '../utils';
import { ConfirmModal } from './Modal';

interface DashboardTabProps {
  patients: Patient[];
  queue: QueueItem[];
  medicines: Medicine[];
  transactions: Transaction[];
  isAdmin: boolean;
  onAddQueue: (patientId: number, isoDate: string, keluhan: string) => boolean;
  onExamineQueue: (queueId: number) => void;
  onDeleteQueue: (queueId: number) => void;
  onGoToPatients: () => void;
}

export function DashboardTab({
  patients,
  queue,
  medicines,
  transactions,
  isAdmin,
  onAddQueue,
  onExamineQueue,
  onDeleteQueue,
  onGoToPatients,
}: DashboardTabProps) {
  const today = getTodayISO();
  const [queueDate, setQueueDate] = useState(today);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [keluhan, setKeluhan] = useState('');
  const [viewDate, setViewDate] = useState(today);
  const [deleteTarget, setDeleteTarget] = useState<QueueItem | null>(null);

  const activePatientId = selectedPatientId || (patients[0] ? String(patients[0].id) : '');

  const todayQueueCount = useMemo(
    () => queue.filter((a) => a.isoDate === today).length,
    [queue, today]
  );

  const lowStockCount = useMemo(
    () => medicines.filter((m) => m.stok <= 5).length,
    [medicines]
  );

  const todayRevenue = useMemo(
    () =>
      transactions
        .filter((t) => t.isoDate === today && t.status === 'Lunas')
        .reduce((sum, t) => sum + t.total, 0),
    [transactions, today]
  );

  const filteredQueue = useMemo(
    () => queue.filter((a) => a.isoDate === viewDate),
    [queue, viewDate]
  );

  const waitingCount = useMemo(
    () => filteredQueue.filter((a) => a.status !== 'Selesai').length,
    [filteredQueue]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = onAddQueue(Number(activePatientId), queueDate, keluhan);
    if (ok) {
      setKeluhan('');
      setViewDate(queueDate);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Pasien Terdaftar
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
            {patients.length}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Antrean Hari Ini
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
            {todayQueueCount}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatISOToID(today)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Stok Obat Menipis (≤5)
          </div>
          <div
            className={`mt-1.5 font-display text-2xl font-bold tracking-tight tabular-nums ${
              lowStockCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {lowStockCount}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {lowStockCount > 0 ? 'Perlu pengisian ulang' : 'Semua stok aman'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pendapatan Lunas Hari Ini
          </div>
          {isAdmin ? (
            <>
              <div className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                {formatRupiah(todayRevenue)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Transaksi berstatus Lunas
              </div>
            </>
          ) : (
            <div className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
              <Lock className="h-4 w-4" />
              Khusus Admin
            </div>
          )}
        </div>
      </div>

      {/* Add Queue Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Tambah Antrean Pasien
          </h2>
          {patients.length === 0 && (
            <button
              type="button"
              onClick={onGoToPatients}
              className="text-xs font-semibold text-[#1b6b4a] hover:underline dark:text-emerald-400"
            >
              Daftarkan pasien baru →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-2">
            <label
              htmlFor="antreanTanggal"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tanggal Antrean
            </label>
            <input
              id="antreanTanggal"
              type="date"
              value={queueDate}
              onChange={(e) => setQueueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="antreanPasienSelect"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Pilih Pasien
            </label>
            <select
              id="antreanPasienSelect"
              value={activePatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              disabled={patients.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {patients.length === 0 ? (
                <option value="">Belum ada pasien terdaftar</option>
              ) : (
                patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.noRM} - {p.nama} ({p.nik})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="antreanKeluhan"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Keluhan Singkat
            </label>
            <input
              id="antreanKeluhan"
              type="text"
              value={keluhan}
              onChange={(e) => setKeluhan(e.target.value)}
              placeholder="Contoh: Demam, batuk, kontrol tensi"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={patients.length === 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 h-[38px]"
            >
              <Plus className="h-4 w-4" />
              Tambah
            </button>
          </div>
        </div>
      </form>

      {/* Queue List */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Daftar Antrean
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {formatISOToID(viewDate)} · {filteredQueue.length} pasien · {waitingCount} menunggu
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="filterQueueDate" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Lihat tanggal
            </label>
            <input
              id="filterQueueDate"
              type="date"
              value={viewDate}
              onChange={(e) => setViewDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">No.</th>
                <th className="px-4 py-3">No. RM</th>
                <th className="px-4 py-3">NIK</th>
                <th className="px-4 py-3">Nama Pasien</th>
                <th className="px-4 py-3">Keluhan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredQueue.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Belum ada antrean pada tanggal {formatISOToID(viewDate)}.
                  </td>
                </tr>
              ) : (
                filteredQueue.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {item.noAntrean}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {item.noRM}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {item.nik || '-'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {item.nama}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {item.keluhan || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          item.status === 'Selesai'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {item.status !== 'Selesai' && (
                          <button
                            type="button"
                            onClick={() => onExamineQueue(item.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                          >
                            <Stethoscope className="h-3.5 w-3.5" />
                            Periksa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus antrean ${item.nama}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Antrean"
        description={`Yakin ingin menghapus antrean ${deleteTarget?.noAntrean} atas nama ${deleteTarget?.nama}?`}
        onConfirm={() => {
          if (deleteTarget) onDeleteQueue(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
