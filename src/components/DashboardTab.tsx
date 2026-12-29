import { FormEvent, Fragment, ReactNode, useMemo, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Lock,
  MessageCircle,
  Monitor,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import {
  ClinicSettings,
  DashboardSectionId,
  MedicalRecord,
  Medicine,
  Patient,
  QueueItem,
  Transaction,
} from '../types';
import {
  DEFAULT_DASHBOARD_SECTIONS,
  daysBetweenISO,
  formatISOToID,
  formatRupiah,
  getTodayISO,
  getTransactionPaymentSummary,
  normalizeOrder,
  waFormat,
} from '../utils';
import { ConfirmModal, Modal } from './Modal';

interface DashboardTabProps {
  settings: ClinicSettings;
  patients: Patient[];
  queue: QueueItem[];
  records: MedicalRecord[];
  medicines: Medicine[];
  transactions: Transaction[];
  isAdmin: boolean;
  calledQueueId: number | null;
  onCallQueue: (id: number) => void;
  onOpenTV: () => void;
  onCompleteFollowUp: (recordId: number) => void;
  onAddQueue: (patientId: number, isoDate: string, keluhan: string) => boolean;
  onExamineQueue: (queueId: number) => void;
  onDeleteQueue: (queueId: number) => void;
  onGoToPatients: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  sectionOrder?: DashboardSectionId[];
}

export function DashboardTab({
  settings,
  patients,
  queue,
  records,
  medicines,
  transactions,
  isAdmin,
  calledQueueId,
  onCallQueue,
  onOpenTV,
  onCompleteFollowUp,
  onAddQueue,
  onExamineQueue,
  onDeleteQueue,
  onGoToPatients,
  onNotify,
  sectionOrder,
}: DashboardTabProps) {
  const today = getTodayISO();
  const [queueDate, setQueueDate] = useState(today);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [keluhan, setKeluhan] = useState('');
  const [viewDate, setViewDate] = useState(today);
  const [deleteTarget, setDeleteTarget] = useState<QueueItem | null>(null);
  const [followUpFilter, setFollowUpFilter] = useState<'urgent' | 'all'>('urgent');
  const [waFollowUpTarget, setWaFollowUpTarget] = useState<{
    record: MedicalRecord;
    patient: Patient | null;
  } | null>(null);

  const isPatientQueuedOnDate = useMemo(() => {
    const dayQueue = queue.filter((a) => a.isoDate === queueDate);
    const nikSet = new Set(dayQueue.map((a) => a.nik).filter(Boolean));
    const idSet = new Set(dayQueue.map((a) => a.pasienId).filter(Boolean));
    const rmSet = new Set(dayQueue.map((a) => a.noRM).filter(Boolean));
    return (p: Patient) =>
      (p.nik ? nikSet.has(p.nik) : false) || idSet.has(p.id) || rmSet.has(p.noRM);
  }, [queue, queueDate]);

  // Sembunyikan pasien yang sudah masuk antrean pada tanggal terpilih
  const availablePatients = useMemo(
    () => patients.filter((p) => !isPatientQueuedOnDate(p)),
    [patients, isPatientQueuedOnDate]
  );

  const normalizedSearch = patientSearch.trim().toLowerCase();

  const matchedAvailablePatients = useMemo(() => {
    if (!normalizedSearch) return availablePatients;
    return availablePatients.filter(
      (p) =>
        p.nama.toLowerCase().includes(normalizedSearch) ||
        (p.nik || '').toLowerCase().includes(normalizedSearch) ||
        (p.noRM || '').toLowerCase().includes(normalizedSearch)
    );
  }, [availablePatients, normalizedSearch]);

  // Cek apakah pencarian cocok dengan pasien yang sudah diantrekan agar pesan informatif
  const searchMatchesQueuedCount = useMemo(() => {
    if (!normalizedSearch || matchedAvailablePatients.length > 0) return 0;
    return patients.filter(
      (p) =>
        isPatientQueuedOnDate(p) &&
        (p.nama.toLowerCase().includes(normalizedSearch) ||
          (p.nik || '').toLowerCase().includes(normalizedSearch) ||
          (p.noRM || '').toLowerCase().includes(normalizedSearch))
    ).length;
  }, [normalizedSearch, matchedAvailablePatients.length, patients, isPatientQueuedOnDate]);

  const activePatientId = useMemo(() => {
    if (
      selectedPatientId &&
      matchedAvailablePatients.some((p) => String(p.id) === selectedPatientId)
    ) {
      return selectedPatientId;
    }
    return matchedAvailablePatients[0] ? String(matchedAvailablePatients[0].id) : '';
  }, [selectedPatientId, matchedAvailablePatients]);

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
      transactions.reduce((sum, t) => {
        const pay = getTransactionPaymentSummary(t);
        if (pay.entries.length > 0) {
          return (
            sum +
            pay.entries
              .filter((e) => (e.tanggalISO || t.isoDate) === today)
              .reduce((s, e) => s + e.nominal, 0)
          );
        }
        return t.isoDate === today ? sum + pay.terbayar : sum;
      }, 0),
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

  // Daftar pengingat kontrol ulang (belum selesai)
  const allPendingFollowUps = useMemo(() => {
    return records
      .filter((r) => Boolean(r.followUpDateISO) && !r.followUpDone)
      .map((r) => {
        const daysLeft = daysBetweenISO(today, r.followUpDateISO || today);
        const patient =
          patients.find((p) => p.noRM === r.noRM) ||
          patients.find((p) => p.nama.toLowerCase() === r.nama.toLowerCase()) ||
          null;
        return { record: r, patient, daysLeft };
      })
      .sort((a, b) => (a.record.followUpDateISO || '').localeCompare(b.record.followUpDateISO || ''));
  }, [records, patients, today]);

  const urgentFollowUpCount = useMemo(
    () => allPendingFollowUps.filter((x) => x.daysLeft <= 0).length,
    [allPendingFollowUps]
  );

  const visibleFollowUps = useMemo(() => {
    if (followUpFilter === 'all') return allPendingFollowUps;
    return allPendingFollowUps.filter((x) => x.daysLeft <= 7);
  }, [allPendingFollowUps, followUpFilter]);

  const buildFollowUpWaMessage = (r: MedicalRecord) => {
    const tglKontrol = r.followUpDateISO ? formatISOToID(r.followUpDateISO) : '-';
    const noteLine = r.followUpNote ? `\nCatatan dokter: ${r.followUpNote}` : '';
    return `Halo Bpk./Ibu ${r.nama},\nKami dari *${settings.nama}* mengingatkan jadwal *kontrol ulang* Anda pada tanggal *${tglKontrol}*.${noteLine}\nDiagnosa kunjungan sebelumnya: ${r.a || '-'}\nMohon konfirmasi kehadiran atau datang sesuai jadwal praktik kami. Terima kasih & semoga sehat selalu.`;
  };

  const handleCopyFollowUpWa = async (msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      onNotify('Pesan pengingat kontrol WhatsApp disalin.', 'success');
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Salin manual dari kotak teks.', 'info');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activePatientId) return;
    const ok = onAddQueue(Number(activePatientId), queueDate, keluhan);
    if (ok) {
      setKeluhan('');
      setPatientSearch('');
      setSelectedPatientId('');
      setViewDate(queueDate);
    }
  };

  const orderedSections = normalizeOrder<DashboardSectionId>(
    sectionOrder ?? settings.dashboardSections,
    DEFAULT_DASHBOARD_SECTIONS
  );

  const sectionMap: Record<DashboardSectionId, ReactNode> = {
    kpi: (
      /* KPI Row */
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
    ),
    form_antrean: (
      /* Add Queue Form */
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
              onChange={(e) => {
                setQueueDate(e.target.value);
                setSelectedPatientId('');
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="antreanCariPasien"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Cari Pasien (Nama / NIK)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="antreanCariPasien"
                type="text"
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setSelectedPatientId('');
                }}
                placeholder="Ketik nama, NIK, No. RM..."
                disabled={patients.length === 0}
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {patientSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setPatientSearch('');
                    setSelectedPatientId('');
                  }}
                  aria-label="Hapus pencarian pasien"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="antreanPasienSelect"
              className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <span>Pilih Pasien</span>
              <span className="font-normal text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {normalizedSearch
                  ? `${matchedAvailablePatients.length} cocok`
                  : `${availablePatients.length} tersedia`}
              </span>
            </label>
            <select
              id="antreanPasienSelect"
              value={activePatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              disabled={matchedAvailablePatients.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {patients.length === 0 ? (
                <option value="">Belum ada pasien terdaftar</option>
              ) : availablePatients.length === 0 ? (
                <option value="">Semua pasien sudah diantrekan</option>
              ) : matchedAvailablePatients.length === 0 ? (
                <option value="">
                  {searchMatchesQueuedCount > 0
                    ? 'Pasien sudah diantrekan pada tanggal ini'
                    : 'Pasien tidak ditemukan'}
                </option>
              ) : (
                matchedAvailablePatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.noRM} - {p.nama} ({p.nik})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-2">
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
              placeholder="Demam, batuk..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={!activePatientId}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 h-[38px]"
            >
              <Plus className="h-4 w-4" />
              Tambah
            </button>
          </div>
        </div>
      </form>
    ),
    daftar_antrean: (
      /* Queue List */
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenTV}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#0f4c35] transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0"
            >
              <Monitor className="h-3.5 w-3.5" />
              Buka Layar TV
            </button>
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
                filteredQueue.map((item) => {
                  const isCalled = calledQueueId === item.id && item.status !== 'Selesai';
                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isCalled
                          ? 'bg-emerald-50/75 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {item.noAntrean}
                        {isCalled && (
                          <div className="font-sans text-[10px] font-bold uppercase tracking-wide text-[#1b6b4a] dark:text-emerald-400">
                            Dipanggil
                          </div>
                        )}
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
                            <>
                              <button
                                type="button"
                                onClick={() => onCallQueue(item.id)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                  isCalled
                                    ? 'border-[#1b6b4a] bg-emerald-100 text-[#0f4c35] dark:border-emerald-500 dark:bg-emerald-900/50 dark:text-emerald-200'
                                    : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-950'
                                }`}
                              >
                                <BellRing className="h-3.5 w-3.5" />
                                Panggil
                              </button>
                              <button
                                type="button"
                                onClick={() => onExamineQueue(item.id)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                              >
                                <Stethoscope className="h-3.5 w-3.5" />
                                Periksa
                              </button>
                            </>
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    ),
    followup: (
      /* Pengingat Kontrol Ulang / Follow-Up */
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[#1b6b4a] dark:text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Pengingat Kontrol Ulang (Follow-Up)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {allPendingFollowUps.length} jadwal aktif · {urgentFollowUpCount} jatuh tempo / terlewat
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setFollowUpFilter('urgent')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                followUpFilter === 'urgent'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              7 Hari Kedepan
            </button>
            <button
              type="button"
              onClick={() => setFollowUpFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                followUpFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Semua ({allPendingFollowUps.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">Tgl Kontrol</th>
                <th className="px-4 py-3">Pasien</th>
                <th className="px-4 py-3">Diagnosa &amp; Catatan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleFollowUps.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Tidak ada jadwal kontrol ulang pada rentang ini. Atur jadwal kontrol pada menu Pemeriksaan &amp; RM.
                  </td>
                </tr>
              ) : (
                visibleFollowUps.map(({ record: r, patient: p, daysLeft }) => {
                  const statusLabel =
                    daysLeft < 0
                      ? `Terlewat ${Math.abs(daysLeft)} hari`
                      : daysLeft === 0
                        ? 'Hari Ini'
                        : `H-${daysLeft}`;
                  const statusCls =
                    daysLeft < 0
                      ? 'text-red-700 dark:text-red-400'
                      : daysLeft === 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400';
                  const alreadyQueuedToday =
                    p &&
                    queue.some(
                      (a) => a.isoDate === today && (a.pasienId === p.id || a.noRM === p.noRM)
                    );
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        {formatISOToID(r.followUpDateISO || '')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {r.nama}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {r.noRM} · {p?.hp || 'Tanpa HP'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-[260px]">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {r.a || '-'}
                        </div>
                        {r.followUpNote && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {r.followUpNote}
                          </div>
                        )}
                      </td>
                      <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${statusCls}`}>
                        {statusLabel}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {p && !alreadyQueuedToday && (
                            <button
                              type="button"
                              onClick={() => {
                                onAddQueue(
                                  p.id,
                                  today,
                                  r.followUpNote ? `Kontrol ulang: ${r.followUpNote}` : 'Kontrol ulang'
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Antrekan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (!p?.hp) {
                                onNotify('Nomor WA pasien belum diisi di menu Data Pasien.', 'error');
                                return;
                              }
                              setWaFollowUpTarget({ record: r, patient: p });
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1f9d55] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#198247] whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WA
                          </button>
                          <button
                            type="button"
                            onClick={() => onCompleteFollowUp(r.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Selesai
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    ),
  };

  return (
    <div className="space-y-5">
      {orderedSections.map((id) => (
        <Fragment key={id}>{sectionMap[id]}</Fragment>
      ))}

      {/* Modal Kirim WA Pengingat Kontrol */}
      <Modal
        open={Boolean(waFollowUpTarget)}
        onClose={() => setWaFollowUpTarget(null)}
        title={`Pengingat Kontrol WhatsApp — ${waFollowUpTarget?.record.nama || ''}`}
        maxWidth="max-w-md"
        footer={
          waFollowUpTarget && (
            <>
              <button
                type="button"
                onClick={() =>
                  handleCopyFollowUpWa(buildFollowUpWaMessage(waFollowUpTarget.record))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
                Salin Pesan
              </button>
              <a
                href={`https://wa.me/${waFormat(waFollowUpTarget.patient?.hp || '')}?text=${encodeURIComponent(
                  buildFollowUpWaMessage(waFollowUpTarget.record)
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1f9d55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#198247]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka WhatsApp
              </a>
            </>
          )
        }
      >
        {waFollowUpTarget && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tujuan:{' '}
              <span className="font-mono font-semibold">
                {waFollowUpTarget.patient?.hp || '-'}
              </span>
            </p>
            <textarea
              readOnly
              rows={7}
              value={buildFollowUpWaMessage(waFollowUpTarget.record)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}
      </Modal>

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
