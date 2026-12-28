import { useMemo, useState } from 'react';
import {
  Calendar,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  IdCard,
  MessageCircle,
  Printer,
  Wallet,
} from 'lucide-react';
import {
  ClinicSettings,
  Patient,
  PaymentMethod,
  PenagihanLetterData,
  PrintPayload,
  Transaction,
  TransactionStatus,
} from '../types';
import { extractDesaName, formatRupiah, getOffsetISO, getTodayISO, waFormat } from '../utils';
import {
  DEFAULT_PAYMENT_NOTE,
  exportPenagihanPdf,
  formatLongDateID,
  getDefaultNomorSurat,
} from '../utils/penagihanPdf';
import { ClinicLogo } from './ClinicLogo';
import { Modal } from './Modal';

interface KasirTabProps {
  settings: ClinicSettings;
  transactions: Transaction[];
  patients: Patient[];
  onPayTransaction: (id: number, diskon: number, metode: PaymentMethod) => void;
  onUpdateTransactionDate: (id: number, newISO: string) => boolean;
  onPrint: (payload: PrintPayload) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_FILTERS: Array<'Semua' | TransactionStatus> = [
  'Semua',
  'Belum Lunas',
  'BON',
  'Lunas',
];

export function KasirTab({
  settings,
  transactions,
  patients,
  onPayTransaction,
  onUpdateTransactionDate,
  onPrint,
  onNotify,
}: KasirTabProps) {
  const [statusFilter, setStatusFilter] = useState<'Semua' | TransactionStatus>('Semua');

  // Bayar Modal
  const [payTarget, setPayTarget] = useState<Transaction | null>(null);
  const [diskon, setDiskon] = useState(0);
  const [metode, setMetode] = useState<PaymentMethod>('Tunai');
  const [diterima, setDiterima] = useState(0);

  // Edit Tanggal Modal
  const [dateTarget, setDateTarget] = useState<Transaction | null>(null);
  const [newDateISO, setNewDateISO] = useState('');

  // WhatsApp Share Modal (aman iFrame, tidak memakai window.open)
  const [waTarget, setWaTarget] = useState<Transaction | null>(null);

  // Modal Kartu Identitas Pasien
  const [patientTarget, setPatientTarget] = useState<Transaction | null>(null);

  // Modal Surat Penagihan BON (Ekspor PDF)
  const [billTarget, setBillTarget] = useState<Transaction | null>(null);
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSuratISO, setTanggalSuratISO] = useState(getTodayISO());
  const [jatuhTempoISO, setJatuhTempoISO] = useState(getOffsetISO(7));
  const [penandaTangan, setPenandaTangan] = useState('Bagian Administrasi & Kasir');
  const [jabatanPenandaTangan, setJabatanPenandaTangan] = useState('Keuangan Klinik');
  const [catatanPembayaran, setCatatanPembayaran] = useState(DEFAULT_PAYMENT_NOTE);

  const findPatientForTransaction = (t: Transaction | null): Patient | null => {
    if (!t) return null;
    if (t.pasienNoRM) {
      const byNoRM = patients.find((p) => p.noRM === t.pasienNoRM);
      if (byNoRM) return byNoRM;
    }
    const targetName = (t.nama || '').trim().toLowerCase();
    if (!targetName) return null;
    return patients.find((p) => p.nama.trim().toLowerCase() === targetName) || null;
  };

  const selectedPatient = findPatientForTransaction(patientTarget);
  const billPatient = findPatientForTransaction(billTarget);

  const openPenagihanModal = (t: Transaction) => {
    const today = getTodayISO();
    setBillTarget(t);
    setTanggalSuratISO(today);
    setJatuhTempoISO(getOffsetISO(7));
    setNomorSurat(getDefaultNomorSurat(t, today, settings.nama));
    setPenandaTangan('Bagian Administrasi & Kasir');
    setJabatanPenandaTangan('Keuangan Klinik');
    setCatatanPembayaran(DEFAULT_PAYMENT_NOTE);
  };

  const buildLetterData = (): PenagihanLetterData | null => {
    if (!billTarget) return null;
    return {
      nomorSurat: nomorSurat.trim() || getDefaultNomorSurat(billTarget, tanggalSuratISO, settings.nama),
      tanggalSuratISO,
      jatuhTempoISO,
      penandaTangan: penandaTangan.trim() || 'Bagian Administrasi & Kasir',
      jabatanPenandaTangan: jabatanPenandaTangan.trim(),
      catatanPembayaran,
      transaction: billTarget,
      patient: billPatient,
    };
  };

  const handleExportPdf = () => {
    const data = buildLetterData();
    if (!data) return;
    try {
      const fileName = exportPenagihanPdf(settings, data);
      onNotify(`Surat penagihan berhasil diekspor: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF surat penagihan.', 'error');
    }
  };

  const filtered = useMemo(() => {
    if (statusFilter === 'Semua') return transactions;
    return transactions.filter((t) => t.status === statusFilter);
  }, [transactions, statusFilter]);

  const openPay = (t: Transaction) => {
    const subtotal = t.subtotal != null ? t.subtotal : t.total + (t.diskon || 0);
    const curDiskon = t.diskon || 0;
    const net = Math.max(0, subtotal - curDiskon);
    setPayTarget(t);
    setDiskon(curDiskon);
    setMetode(t.metode === '-' ? 'Tunai' : t.metode);
    setDiterima(net);
  };

  const paySubtotal = payTarget
    ? payTarget.subtotal != null
      ? payTarget.subtotal
      : payTarget.total + (payTarget.diskon || 0)
    : 0;
  const payNet = Math.max(0, paySubtotal - (Number(diskon) || 0));
  const payKembalian = Math.max(0, (Number(diterima) || 0) - payNet);

  const handleConfirmPay = () => {
    if (!payTarget) return;
    onPayTransaction(payTarget.id, diskon, metode);
    setPayTarget(null);
  };

  const handleSaveDate = () => {
    if (!dateTarget) return;
    const ok = onUpdateTransactionDate(dateTarget.id, newDateISO);
    if (ok) setDateTarget(null);
  };

  const buildWaMessage = (t: Transaction) =>
    `Halo ${t.nama},\nTerima kasih telah berkunjung ke *${settings.nama}*.\nNota: ${t.nota}\nTanggal: ${t.tgl}\nRincian: ${t.rincian}\nTotal: *${formatRupiah(t.total)}*\nMetode: ${t.metode}\nStatus: *${t.status}*`;

  const handleCopyWa = async (msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      onNotify('Pesan nota WhatsApp berhasil disalin.', 'success');
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Silakan salin manual dari kotak teks.', 'info');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Kasir &amp; Tagihan Pasien
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Menampilkan {filtered.length} dari {transactions.length} transaksi
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">No. Nota</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Pasien &amp; Rincian</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Belum ada transaksi pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const statusCls =
                    t.status === 'Lunas'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : t.status === 'BON'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400';

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        {t.nota}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {t.tgl}
                      </td>
                      <td className="px-4 py-3 max-w-[300px]">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {t.nama}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t.rincian || '-'}
                        </div>
                        {t.diskon > 0 && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
                            Diskon: -{formatRupiah(t.diskon)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        {formatRupiah(t.total)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {t.metode || '-'}
                      </td>
                      <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${statusCls}`}>
                        {t.status}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {t.status !== 'Lunas' && (
                            <button
                              type="button"
                              onClick={() => openPay(t)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                            >
                              <Wallet className="h-3.5 w-3.5" />
                              Bayar
                            </button>
                          )}
                          {t.status === 'BON' && (
                            <button
                              type="button"
                              onClick={() => openPenagihanModal(t)}
                              title="Buat & ekspor PDF surat penagihan BON"
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950 whitespace-nowrap shrink-0"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Surat
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPatientTarget(t)}
                            title="Lihat data lengkap / kartu identitas pasien"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            <IdCard className="h-3.5 w-3.5" />
                            Pasien
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDateTarget(t);
                              setNewDateISO(t.isoDate || getTodayISO());
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            Tgl
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrint({ kind: 'struk', transaction: t })}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Struk
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!t.hp) {
                                onNotify('Nomor WA pasien belum diisi.', 'error');
                                return;
                              }
                              setWaTarget(t);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1f9d55] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#198247] whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WA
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

      {/* Modal Pembayaran */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Pembayaran Nota ${payTarget?.nota || ''}`}
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmPay}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Konfirmasi Pembayaran
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className={labelCls}>Subtotal Awal</label>
            <input
              type="text"
              readOnly
              value={formatRupiah(paySubtotal)}
              className={`${inputCls} bg-slate-50 font-mono font-semibold dark:bg-slate-800/70 tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="bayarDiskon" className={labelCls}>
              Diskon (Rp)
            </label>
            <input
              id="bayarDiskon"
              type="number"
              min={0}
              max={paySubtotal}
              value={diskon}
              onChange={(e) => setDiskon(Math.max(0, Number(e.target.value) || 0))}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Total Bersih Tagihan</label>
            <input
              type="text"
              readOnly
              value={formatRupiah(payNet)}
              className={`${inputCls} bg-emerald-50/70 font-mono font-bold text-[#1b6b4a] dark:bg-emerald-950/40 dark:text-emerald-300 tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="bayarMetode" className={labelCls}>
              Metode Pembayaran
            </label>
            <select
              id="bayarMetode"
              value={metode}
              onChange={(e) => setMetode(e.target.value as PaymentMethod)}
              className={inputCls}
            >
              <option value="Tunai">Tunai</option>
              <option value="Transfer">Transfer</option>
              <option value="QRIS">QRIS</option>
              <option value="BON">BON (Belum Lunas)</option>
            </select>
          </div>
          {metode !== 'BON' && (
            <>
              <div>
                <label htmlFor="bayarDiterima" className={labelCls}>
                  Uang Diterima (Rp)
                </label>
                <input
                  id="bayarDiterima"
                  type="number"
                  min={0}
                  value={diterima}
                  onChange={(e) => setDiterima(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Kembalian</label>
                <input
                  type="text"
                  readOnly
                  value={formatRupiah(payKembalian)}
                  className={`${inputCls} bg-slate-50 font-mono font-bold dark:bg-slate-800/70 tabular-nums`}
                />
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Modal Ubah Tanggal Transaksi */}
      <Modal
        open={Boolean(dateTarget)}
        onClose={() => setDateTarget(null)}
        title={`Ubah Tanggal Nota ${dateTarget?.nota || ''}`}
        maxWidth="max-w-xs"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDateTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveDate}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Simpan Tanggal
            </button>
          </>
        }
      >
        <label htmlFor="editTglTrxInput" className={labelCls}>
          Pilih Tanggal Baru
        </label>
        <input
          id="editTglTrxInput"
          type="date"
          value={newDateISO}
          onChange={(e) => setNewDateISO(e.target.value)}
          className={inputCls}
        />
      </Modal>

      {/* Modal Kirim WhatsApp */}
      <Modal
        open={Boolean(waTarget)}
        onClose={() => setWaTarget(null)}
        title={`Kirim Nota via WhatsApp (${waTarget?.nama || ''})`}
        maxWidth="max-w-md"
        footer={
          waTarget && (
            <>
              <button
                type="button"
                onClick={() => handleCopyWa(buildWaMessage(waTarget))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
                Salin Pesan
              </button>
              <a
                href={`https://wa.me/${waFormat(waTarget.hp)}?text=${encodeURIComponent(
                  buildWaMessage(waTarget)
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
        {waTarget && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tujuan: <span className="font-mono font-semibold">{waTarget.hp}</span>
            </p>
            <textarea
              readOnly
              rows={7}
              value={buildWaMessage(waTarget)}
              className={`${inputCls} bg-slate-50 font-mono text-xs dark:bg-slate-950`}
            />
          </div>
        )}
      </Modal>

      {/* Modal Kartu Identitas Pasien */}
      <Modal
        open={Boolean(patientTarget)}
        onClose={() => setPatientTarget(null)}
        title="Kartu Identitas Pasien"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPatientTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            {selectedPatient && (
              <button
                type="button"
                onClick={() => {
                  const p = selectedPatient;
                  setPatientTarget(null);
                  onPrint({ kind: 'kartu', patient: p });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Kartu
              </button>
            )}
          </>
        }
      >
        {patientTarget && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border-2 border-[#1b6b4a] bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100">
              <div className="flex items-center gap-3 bg-gradient-to-r from-[#1b6b4a] to-[#0f4c35] px-4 py-3 text-white">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white p-1">
                  <ClinicLogo idSuffix="kasirIdCard" />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold tracking-tight">
                    {settings.nama}
                  </div>
                  <div className="truncate text-[11px] text-emerald-100/90">
                    {settings.info}
                  </div>
                </div>
              </div>

              <div className="p-4 text-xs">
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-dashed border-slate-300 pb-2.5 dark:border-slate-700">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    No. Rekam Medis
                  </span>
                  <span className="font-mono text-sm font-bold text-[#1b6b4a] dark:text-emerald-400">
                    {selectedPatient?.noRM || patientTarget.pasienNoRM || '-'}
                  </span>
                </div>

                {selectedPatient ? (
                  <dl className="space-y-2">
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">NIK</dt>
                      <dd className="text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {selectedPatient.nik || '-'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">Nama Lengkap</dt>
                      <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
                        {selectedPatient.nama}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">JK / Umur</dt>
                      <dd className="text-right text-slate-800 dark:text-slate-200">
                        {selectedPatient.jk || '-'} / {selectedPatient.umur || '-'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">No. HP / WA</dt>
                      <dd className="text-right font-mono text-slate-800 dark:text-slate-200">
                        {selectedPatient.hp || '-'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">Desa / Wilayah</dt>
                      <dd className="text-right text-slate-800 dark:text-slate-200">
                        {extractDesaName(selectedPatient)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">Golongan Darah</dt>
                      <dd className="text-right font-bold text-slate-900 dark:text-slate-100">
                        {selectedPatient.golDarah || '-'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-slate-100 pt-2 dark:border-slate-800">
                      <dt className="shrink-0 text-slate-500 dark:text-slate-400">Alamat</dt>
                      <dd className="text-right leading-relaxed text-slate-800 dark:text-slate-200">
                        {selectedPatient.alamat || '-'}
                      </dd>
                    </div>
                    {selectedPatient.alergi && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                        Alergi: {selectedPatient.alergi}
                      </div>
                    )}
                  </dl>
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Nama Pasien</span>
                      <span className="font-semibold">{patientTarget.nama}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">No. HP / WA</span>
                      <span className="font-mono">{patientTarget.hp || '-'}</span>
                    </div>
                    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                      Data lengkap pasien tidak ditemukan di menu Data Pasien (kemungkinan sudah dihapus).
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Surat Penagihan Otomatis (BON) & Ekspor PDF */}
      <Modal
        open={Boolean(billTarget)}
        onClose={() => setBillTarget(null)}
        title={`Surat Penagihan BON — ${billTarget?.nota || ''}`}
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setBillTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                const data = buildLetterData();
                if (!data) return;
                setBillTarget(null);
                onPrint({ kind: 'penagihan', data });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              <FileDown className="h-3.5 w-3.5" />
              Ekspor PDF
            </button>
          </>
        }
      >
        {billTarget && (
          <div className="space-y-4">
            {/* Pengaturan cepat isi surat */}
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <label htmlFor="billNomorSurat" className={labelCls}>
                  Nomor Surat
                </label>
                <input
                  id="billNomorSurat"
                  type="text"
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className={`${inputCls} font-mono text-xs`}
                />
              </div>
              <div>
                <label htmlFor="billTanggalSurat" className={labelCls}>
                  Tanggal Surat
                </label>
                <input
                  id="billTanggalSurat"
                  type="date"
                  value={tanggalSuratISO}
                  onChange={(e) => {
                    const nextISO = e.target.value;
                    setTanggalSuratISO(nextISO);
                    if (billTarget && nextISO) {
                      setNomorSurat(getDefaultNomorSurat(billTarget, nextISO, settings.nama));
                    }
                  }}
                  className={`${inputCls} text-xs`}
                />
              </div>
              <div>
                <label htmlFor="billJatuhTempo" className={labelCls}>
                  Batas Pembayaran
                </label>
                <input
                  id="billJatuhTempo"
                  type="date"
                  value={jatuhTempoISO}
                  onChange={(e) => setJatuhTempoISO(e.target.value)}
                  className={`${inputCls} text-xs`}
                />
              </div>
              <div>
                <label htmlFor="billPenandaTangan" className={labelCls}>
                  Penanda Tangan
                </label>
                <input
                  id="billPenandaTangan"
                  type="text"
                  value={penandaTangan}
                  onChange={(e) => setPenandaTangan(e.target.value)}
                  className={`${inputCls} text-xs`}
                />
              </div>
              <div className="sm:col-span-1 lg:col-span-2">
                <label htmlFor="billJabatan" className={labelCls}>
                  Jabatan
                </label>
                <input
                  id="billJabatan"
                  type="text"
                  value={jabatanPenandaTangan}
                  onChange={(e) => setJabatanPenandaTangan(e.target.value)}
                  className={`${inputCls} text-xs`}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="billCatatan" className={labelCls}>
                  Catatan / Instruksi Pembayaran
                </label>
                <textarea
                  id="billCatatan"
                  rows={2}
                  value={catatanPembayaran}
                  onChange={(e) => setCatatanPembayaran(e.target.value)}
                  className={`${inputCls} text-xs`}
                />
              </div>
            </div>

            {/* Pratinjau Surat A4 */}
            <div className="rounded-lg border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-900 shadow-sm">
              <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-3">
                <div className="h-10 w-10 shrink-0">
                  <ClinicLogo idSuffix="previewPenagihan" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-[#1b6b4a]">
                    {settings.nama}
                  </div>
                  <div className="text-[11px] text-slate-600">{settings.info}</div>
                </div>
              </div>

              <div className="mt-3 text-center font-display text-sm font-bold">
                SURAT PENAGIHAN PEMBAYARAN (BON)
              </div>

              <div className="mt-3 flex flex-wrap justify-between gap-2 text-[11px]">
                <div className="space-y-0.5">
                  <div>
                    <span className="inline-block w-16 text-slate-500">Nomor</span>:{' '}
                    <span className="font-mono font-semibold">{nomorSurat || '-'}</span>
                  </div>
                  <div>
                    <span className="inline-block w-16 text-slate-500">Lampiran</span>: 1 (satu) lembar
                  </div>
                  <div>
                    <span className="inline-block w-16 text-slate-500">Perihal</span>:{' '}
                    <strong>Pemberitahuan &amp; Penagihan Pembayaran (BON)</strong>
                  </div>
                </div>
                <div className="font-medium">{formatLongDateID(tanggalSuratISO)}</div>
              </div>

              <div className="mt-3 space-y-0.5 text-[11px]">
                <div>Kepada Yth.</div>
                <div className="font-bold">Bpk./Ibu {billPatient?.nama || billTarget.nama}</div>
                <div>No. Rekam Medis: {billPatient?.noRM || billTarget.pasienNoRM || '-'}</div>
                {billPatient?.alamat && (
                  <div>
                    Alamat: {billPatient.alamat}
                    {billPatient.desa ? ` (${extractDesaName(billPatient)})` : ''}
                  </div>
                )}
                {(billPatient?.hp || billTarget.hp) && (
                  <div>No. HP / WhatsApp: {billPatient?.hp || billTarget.hp}</div>
                )}
              </div>

              <p className="mt-3 text-[11px]">
                Dengan hormat, kami dari <strong>{settings.nama}</strong> menyampaikan
                pengingat terkait tagihan pengobatan dengan status <strong>BON</strong> berikut:
              </p>

              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-[#1b6b4a] text-white">
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Nota</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Tanggal</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Rincian</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold">
                        {billTarget.nota}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                        {billTarget.tgl}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">
                        {billTarget.rincian || '-'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono whitespace-nowrap">
                        {formatRupiah(
                          billTarget.subtotal != null
                            ? billTarget.subtotal
                            : billTarget.total + (billTarget.diskon || 0)
                        )}
                      </td>
                    </tr>
                    {billTarget.diskon > 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          className="border border-slate-300 px-2 py-1 text-right"
                        >
                          Diskon
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono text-amber-700 whitespace-nowrap">
                          - {formatRupiah(billTarget.diskon)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-red-50 font-bold text-red-700">
                      <td colSpan={3} className="border border-slate-300 px-2 py-1.5 text-right">
                        TOTAL TAGIHAN BON
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono whitespace-nowrap">
                        {formatRupiah(billTarget.total)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
                <strong>Batas Waktu Pembayaran:</strong> {formatLongDateID(jatuhTempoISO)}
              </div>

              {catatanPembayaran.trim() && (
                <p className="mt-2.5 text-[11px] text-slate-600">{catatanPembayaran.trim()}</p>
              )}

              <div className="mt-4 flex justify-end text-[11px]">
                <div className="w-48">
                  <div>{formatLongDateID(tanggalSuratISO)}</div>
                  <div>Hormat kami,</div>
                  <div className="font-bold">{settings.nama}</div>
                  <div className="h-8" />
                  <div className="border-t border-slate-300 pt-1 font-bold">
                    {penandaTangan || 'Petugas Kasir / Admin'}
                  </div>
                  {jabatanPenandaTangan && (
                    <div className="text-slate-500">{jabatanPenandaTangan}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
