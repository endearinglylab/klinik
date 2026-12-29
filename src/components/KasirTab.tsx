import { useMemo, useState } from 'react';
import {
  Calendar,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  IdCard,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ClinicSettings,
  Patient,
  PenagihanLetterData,
  PrintPayload,
  SinglePaymentMethod,
  Transaction,
  TransactionStatus,
} from '../types';
import {
  extractDesaName,
  formatRupiah,
  getOffsetISO,
  getTodayISO,
  getTransactionPaymentSummary,
  waFormat,
} from '../utils';
import {
  DEFAULT_PAYMENT_NOTE,
  exportPenagihanPdf,
  formatLongDateID,
  getDefaultNomorSurat,
} from '../utils/penagihanPdf';
import { ClinicLogo } from './ClinicLogo';
import { Modal } from './Modal';

type PayMode = 'full' | 'split' | 'dp' | 'bon';

interface SplitRow {
  id: number;
  metode: SinglePaymentMethod;
  nominal: number;
  catatan: string;
}

interface KasirTabProps {
  settings: ClinicSettings;
  transactions: Transaction[];
  patients: Patient[];
  onPayTransaction: (
    id: number,
    diskonInput: number,
    options: {
      mode: PayMode;
      lines: Array<{ metode: SinglePaymentMethod; nominal: number; catatan?: string }>;
      tanggalISO?: string;
      markRemainingAsBon?: boolean;
    }
  ) => void;
  onUpdateTransactionDate: (id: number, newISO: string) => boolean;
  onPrint: (payload: PrintPayload) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_FILTERS: Array<'Semua' | TransactionStatus> = [
  'Semua',
  'Belum Lunas',
  'DP',
  'BON',
  'Lunas',
];

const SINGLE_METHODS: SinglePaymentMethod[] = ['Tunai', 'Transfer', 'QRIS'];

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

  // Bayar Modal (Bayar Penuh / Split / DP / BON)
  const [payTarget, setPayTarget] = useState<Transaction | null>(null);
  const [payMode, setPayMode] = useState<PayMode>('full');
  const [diskon, setDiskon] = useState(0);
  const [payDateISO, setPayDateISO] = useState(getTodayISO());
  const [fullMetode, setFullMetode] = useState<SinglePaymentMethod>('Tunai');
  const [diterima, setDiterima] = useState(0);
  const [fullCatatan, setFullCatatan] = useState('');

  // Split payment rows
  const [splitRows, setSplitRows] = useState<SplitRow[]>([
    { id: 1, metode: 'Tunai', nominal: 0, catatan: '' },
    { id: 2, metode: 'QRIS', nominal: 0, catatan: '' },
  ]);

  // DP / Cicilan
  const [dpMetode, setDpMetode] = useState<SinglePaymentMethod>('Tunai');
  const [dpNominal, setDpNominal] = useState(0);
  const [dpCatatan, setDpCatatan] = useState('DP / Pembayaran sebagian');
  const [dpMarkBon, setDpMarkBon] = useState(false);

  // Edit Tanggal Modal
  const [dateTarget, setDateTarget] = useState<Transaction | null>(null);
  const [newDateISO, setNewDateISO] = useState('');

  // WhatsApp Share Modal (aman iFrame, tidak memakai window.open)
  const [waTarget, setWaTarget] = useState<Transaction | null>(null);

  // Modal Kartu Identitas Pasien
  const [patientTarget, setPatientTarget] = useState<Transaction | null>(null);

  // Modal Surat Penagihan BON / Sisa DP (Ekspor PDF)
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
  const billSummary = billTarget ? getTransactionPaymentSummary(billTarget) : null;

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
    const summary = getTransactionPaymentSummary(t);
    const defaultRemaining = summary.sisa;
    const half = Math.round(defaultRemaining / 2 / 1000) * 1000;
    const firstSplit = half > 0 && half < defaultRemaining ? half : defaultRemaining;
    const secondSplit = Math.max(0, defaultRemaining - firstSplit);

    setPayTarget(t);
    setPayMode('full');
    setDiskon(summary.diskon);
    setPayDateISO(getTodayISO());
    setFullMetode(
      t.metode === 'Transfer' || t.metode === 'QRIS' ? t.metode : 'Tunai'
    );
    setDiterima(defaultRemaining);
    setFullCatatan(summary.terbayar > 0 ? 'Pelunasan sisa tagihan' : '');
    setSplitRows([
      { id: 1, metode: 'Tunai', nominal: firstSplit, catatan: '' },
      { id: 2, metode: 'QRIS', nominal: secondSplit, catatan: '' },
    ]);
    setDpMetode('Tunai');
    setDpNominal(defaultRemaining > 0 ? Math.min(defaultRemaining, Math.max(0, half || defaultRemaining)) : 0);
    setDpCatatan(summary.terbayar > 0 ? 'Cicilan pembayaran' : 'DP awal');
    setDpMarkBon(t.status === 'BON');
  };

  const payTargetSummary = payTarget ? getTransactionPaymentSummary(payTarget) : null;
  const paySubtotal = payTargetSummary ? payTargetSummary.subtotal : 0;
  const safeDiskon = Math.min(Math.max(0, Number(diskon) || 0), paySubtotal);
  const payNet = Math.max(0, paySubtotal - safeDiskon);
  const alreadyPaid = payTargetSummary ? payTargetSummary.terbayar : 0;
  const payRemaining = Math.max(0, payNet - alreadyPaid);
  const payKembalian = Math.max(0, (Number(diterima) || 0) - payRemaining);

  const splitTotal = splitRows.reduce((s, r) => s + Math.max(0, Number(r.nominal) || 0), 0);
  const splitDiff = payRemaining - splitTotal;
  const dpAfterRemaining = Math.max(0, payRemaining - Math.max(0, Number(dpNominal) || 0));

  const addSplitRow = () => {
    const usedMethods = new Set(splitRows.map((r) => r.metode));
    const nextMethod =
      SINGLE_METHODS.find((m) => !usedMethods.has(m)) || 'Transfer';
    setSplitRows((prev) => [
      ...prev,
      {
        id: Date.now(),
        metode: nextMethod,
        nominal: Math.max(0, splitDiff),
        catatan: '',
      },
    ]);
  };

  const updateSplitRow = (id: number, patch: Partial<SplitRow>) => {
    setSplitRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeSplitRow = (id: number) => {
    setSplitRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  };

  const handleConfirmPay = () => {
    if (!payTarget) return;

    if (payMode === 'full') {
      if (payRemaining > 0 && (Number(diterima) || 0) < payRemaining) {
        onNotify('Uang diterima kurang dari sisa tagihan. Gunakan tab DP/Cicilan untuk bayar sebagian.', 'error');
        return;
      }
      onPayTransaction(payTarget.id, safeDiskon, {
        mode: 'full',
        tanggalISO: payDateISO,
        lines:
          payRemaining > 0
            ? [{ metode: fullMetode, nominal: payRemaining, catatan: fullCatatan }]
            : [],
      });
      setPayTarget(null);
      return;
    }

    if (payMode === 'split') {
      const validLines = splitRows
        .filter((r) => (Number(r.nominal) || 0) > 0)
        .map((r) => ({
          metode: r.metode,
          nominal: Math.round(Number(r.nominal) || 0),
          catatan: r.catatan,
        }));
      if (validLines.length === 0) {
        onNotify('Isi nominal minimal pada salah satu metode split payment.', 'error');
        return;
      }
      const totalEntered = validLines.reduce((s, r) => s + r.nominal, 0);
      if (totalEntered > payRemaining) {
        onNotify(`Total split (${formatRupiah(totalEntered)}) melebihi sisa tagihan (${formatRupiah(payRemaining)}).`, 'error');
        return;
      }
      onPayTransaction(payTarget.id, safeDiskon, {
        mode: totalEntered < payRemaining ? 'dp' : 'split',
        tanggalISO: payDateISO,
        lines: validLines,
      });
      setPayTarget(null);
      return;
    }

    if (payMode === 'dp') {
      const nom = Math.round(Number(dpNominal) || 0);
      if (nom <= 0) {
        onNotify('Masukkan nominal DP / cicilan yang valid (> Rp 0).', 'error');
        return;
      }
      if (nom > payRemaining) {
        onNotify(`Nominal DP melebihi sisa tagihan (${formatRupiah(payRemaining)}).`, 'error');
        return;
      }
      onPayTransaction(payTarget.id, safeDiskon, {
        mode: nom === payRemaining ? 'full' : 'dp',
        tanggalISO: payDateISO,
        markRemainingAsBon: dpMarkBon && nom < payRemaining,
        lines: [{ metode: dpMetode, nominal: nom, catatan: dpCatatan }],
      });
      setPayTarget(null);
      return;
    }

    // mode === 'bon'
    onPayTransaction(payTarget.id, safeDiskon, {
      mode: 'bon',
      tanggalISO: payDateISO,
      lines: [],
    });
    setPayTarget(null);
  };

  const handleSaveDate = () => {
    if (!dateTarget) return;
    const ok = onUpdateTransactionDate(dateTarget.id, newDateISO);
    if (ok) setDateTarget(null);
  };

  const buildWaMessage = (t: Transaction) => {
    const sum = getTransactionPaymentSummary(t);
    const lines = [
      `Halo ${t.nama},`,
      `Terima kasih telah berkunjung ke *${settings.nama}*.`,
      `Nota: ${t.nota}`,
      `Tanggal: ${t.tgl}`,
      `Rincian: ${t.rincian}`,
      `Total Tagihan: *${formatRupiah(sum.total)}*`,
    ];
    if (sum.terbayar > 0 && sum.sisa > 0) {
      lines.push(`Sudah Dibayar (DP): ${formatRupiah(sum.terbayar)}`);
      lines.push(`Sisa Tagihan: *${formatRupiah(sum.sisa)}*`);
    }
    lines.push(`Metode: ${sum.methodLabel}`);
    lines.push(`Status: *${t.status}*`);
    return lines.join('\n');
  };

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
              Menampilkan {filtered.length} dari {transactions.length} transaksi · Mendukung Tunai, Transfer, QRIS, Split Payment, DP/Cicilan &amp; BON
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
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
          <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">No. Nota</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Pasien &amp; Rincian</th>
                <th className="px-4 py-3 text-right">Total / Sisa</th>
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
                  const sum = getTransactionPaymentSummary(t);
                  const statusCls =
                    t.status === 'Lunas'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : t.status === 'BON'
                        ? 'text-red-700 dark:text-red-400'
                        : t.status === 'DP'
                          ? 'text-sky-700 dark:text-sky-400'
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
                        {sum.diskon > 0 && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
                            Diskon: -{formatRupiah(sum.diskon)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {formatRupiah(sum.total)}
                        </div>
                        {sum.terbayar > 0 && sum.sisa > 0 && (
                          <div className="mt-0.5 space-y-0.5 text-[11px]">
                            <div className="text-emerald-700 dark:text-emerald-400">
                              Masuk: {formatRupiah(sum.terbayar)}
                            </div>
                            <div className="font-semibold text-red-600 dark:text-red-400">
                              Sisa: {formatRupiah(sum.sisa)}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div>{sum.methodLabel}</div>
                        {sum.entries.length > 1 && (
                          <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                            {sum.entries.map((e) => `${e.metode} ${formatRupiah(e.nominal)}`).join(' · ')}
                          </div>
                        )}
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
                              {sum.terbayar > 0 ? 'Cicil / Lunas' : 'Bayar'}
                            </button>
                          )}
                          {(t.status === 'BON' || t.status === 'DP') && (
                            <button
                              type="button"
                              onClick={() => openPenagihanModal(t)}
                              title="Buat & ekspor PDF surat penagihan sisa tagihan"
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

      {/* Modal Pembayaran: Full / Split Payment / DP & Cicilan / BON */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Pembayaran Nota ${payTarget?.nota || ''}`}
        maxWidth="max-w-lg"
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
              {payMode === 'full'
                ? 'Konfirmasi Lunas'
                : payMode === 'split'
                  ? 'Simpan Split Payment'
                  : payMode === 'dp'
                    ? 'Simpan DP / Cicilan'
                    : 'Catat sebagai BON'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Ringkasan Angka */}
          <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/60 tabular-nums">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Subtotal</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {formatRupiah(paySubtotal)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Bersih</div>
              <div className="font-mono font-bold text-[#1b6b4a] dark:text-emerald-400">
                {formatRupiah(payNet)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Sudah Dibayar</div>
              <div className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                {formatRupiah(alreadyPaid)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Sisa Tagihan</div>
              <div className="font-mono font-bold text-red-600 dark:text-red-400">
                {formatRupiah(payRemaining)}
              </div>
            </div>
          </div>

          {/* Diskon & Tanggal Bayar */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bayarDiskon" className={labelCls}>
                Diskon Nota (Rp)
              </label>
              <input
                id="bayarDiskon"
                type="number"
                min={0}
                max={paySubtotal}
                value={diskon}
                onChange={(e) => {
                  const nextDisk = Math.max(0, Number(e.target.value) || 0);
                  setDiskon(nextDisk);
                  const nextNet = Math.max(0, paySubtotal - Math.min(nextDisk, paySubtotal));
                  const nextRem = Math.max(0, nextNet - alreadyPaid);
                  if (payMode === 'full') setDiterima(nextRem);
                }}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="bayarTgl" className={labelCls}>
                Tanggal Pembayaran
              </label>
              <input
                id="bayarTgl"
                type="date"
                value={payDateISO}
                onChange={(e) => setPayDateISO(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Riwayat Pembayaran Sebelumnya */}
          {payTargetSummary && payTargetSummary.entries.length > 0 && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900/60 dark:bg-sky-950/30">
              <div className="mb-1.5 text-[11px] font-bold text-sky-800 dark:text-sky-300">
                Riwayat Pembayaran Masuk ({payTargetSummary.entries.length})
              </div>
              <ul className="space-y-1 text-xs tabular-nums">
                {payTargetSummary.entries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                    <span>
                      {entry.tgl} · <strong>{entry.metode}</strong>
                      {entry.catatan ? ` (${entry.catatan})` : ''}
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatRupiah(entry.nominal)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Mode Pembayaran */}
          <div>
            <div className={labelCls}>Pilih Skema Pembayaran</div>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 sm:grid-cols-4 dark:bg-slate-800">
              {(
                [
                  { id: 'full', label: 'Bayar Penuh' },
                  { id: 'split', label: 'Split Payment' },
                  { id: 'dp', label: 'DP / Cicilan' },
                  { id: 'bon', label: 'Catat BON' },
                ] as Array<{ id: PayMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPayMode(m.id);
                    if (m.id === 'full') setDiterima(payRemaining);
                  }}
                  className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                    payMode === m.id
                      ? 'bg-[#1b6b4a] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Konten Bayar Penuh */}
          {payMode === 'full' && (
            <div className="space-y-3 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div>
                <label htmlFor="bayarMetode" className={labelCls}>
                  Metode Pembayaran
                </label>
                <select
                  id="bayarMetode"
                  value={fullMetode}
                  onChange={(e) => setFullMetode(e.target.value as SinglePaymentMethod)}
                  className={inputCls}
                >
                  {SINGLE_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </div>
              <div>
                <label htmlFor="bayarFullNote" className={labelCls}>
                  Catatan (Opsional)
                </label>
                <input
                  id="bayarFullNote"
                  type="text"
                  value={fullCatatan}
                  onChange={(e) => setFullCatatan(e.target.value)}
                  placeholder="Misal: No. referensi transfer / pelunasan"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {/* Konten Split Payment */}
          {payMode === 'split' && (
            <div className="space-y-3 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kombinasi Metode Pembayaran
                </span>
                <button
                  type="button"
                  onClick={addSplitRow}
                  className="inline-flex items-center gap-1 rounded-md border border-[#1b6b4a]/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#1b6b4a] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <Plus className="h-3 w-3" />
                  Tambah Baris
                </button>
              </div>
              <div className="space-y-2">
                {splitRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-[110px_1fr_auto] items-center gap-2"
                  >
                    <select
                      value={row.metode}
                      onChange={(e) =>
                        updateSplitRow(row.id, {
                          metode: e.target.value as SinglePaymentMethod,
                        })
                      }
                      className={`${inputCls} py-1.5 text-xs`}
                    >
                      {SINGLE_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={row.nominal}
                      onChange={(e) =>
                        updateSplitRow(row.id, {
                          nominal: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      placeholder="Nominal Rp"
                      className={`${inputCls} py-1.5 font-mono text-xs tabular-nums`}
                    />
                    <button
                      type="button"
                      disabled={splitRows.length <= 1}
                      onClick={() => removeSplitRow(row.id)}
                      aria-label="Hapus baris split"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950/60 tabular-nums">
                <span>
                  Total Split:{' '}
                  <strong className="font-mono">{formatRupiah(splitTotal)}</strong>
                </span>
                {splitDiff === 0 ? (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Pas (Status: Lunas)
                  </span>
                ) : splitDiff > 0 ? (
                  <span className="font-semibold text-sky-700 dark:text-sky-400">
                    Sisa {formatRupiah(splitDiff)} (Tersimpan sebagai DP)
                  </span>
                ) : (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    Lebih {formatRupiah(Math.abs(splitDiff))}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Konten DP / Cicilan */}
          {payMode === 'dp' && (
            <div className="space-y-3 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="dpMetode" className={labelCls}>
                    Metode DP / Cicilan
                  </label>
                  <select
                    id="dpMetode"
                    value={dpMetode}
                    onChange={(e) => setDpMetode(e.target.value as SinglePaymentMethod)}
                    className={inputCls}
                  >
                    {SINGLE_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dpNominal" className={labelCls}>
                    Nominal Dibayar (Rp)
                  </label>
                  <input
                    id="dpNominal"
                    type="number"
                    min={0}
                    max={payRemaining}
                    value={dpNominal}
                    onChange={(e) => setDpNominal(Math.max(0, Number(e.target.value) || 0))}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[0.25, 0.5, 0.75].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDpNominal(Math.round((payRemaining * pct) / 1000) * 1000)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {Math.round(pct * 100)}% ({formatRupiah(Math.round((payRemaining * pct) / 1000) * 1000)})
                  </button>
                ))}
              </div>
              <div>
                <label htmlFor="dpCatatan" className={labelCls}>
                  Catatan Cicilan / DP
                </label>
                <input
                  id="dpCatatan"
                  type="text"
                  value={dpCatatan}
                  onChange={(e) => setDpCatatan(e.target.value)}
                  className={inputCls}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={dpMarkBon}
                  onChange={(e) => setDpMarkBon(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1b6b4a] focus:ring-[#1b6b4a]"
                />
                Catat sisa tagihan ({formatRupiah(dpAfterRemaining)}) dengan status <strong>BON</strong>
              </label>
            </div>
          )}

          {/* Konten BON */}
          {payMode === 'bon' && (
            <div className="rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
              <div className="font-bold">Catat Tagihan sebagai BON (Belum Lunas)</div>
              <p className="mt-1 leading-relaxed">
                Sisa tagihan sebesar <strong className="font-mono">{formatRupiah(payRemaining)}</strong>{' '}
                akan dicatat sebagai piutang pasien (BON). Anda dapat langsung membuat Surat Penagihan
                PDF dari tombol <strong>Surat</strong> di tabel kasir.
              </p>
            </div>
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
              rows={8}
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

      {/* Modal Surat Penagihan Otomatis (BON / Sisa DP) & Ekspor PDF */}
      <Modal
        open={Boolean(billTarget)}
        onClose={() => setBillTarget(null)}
        title={`Surat Penagihan ${billTarget?.status === 'DP' ? 'Sisa DP' : 'BON'} — ${billTarget?.nota || ''}`}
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
        {billTarget && billSummary && (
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
                SURAT PENAGIHAN PEMBAYARAN ({billTarget.status === 'DP' ? 'SISA DP' : 'BON'})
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
                    <strong>Pemberitahuan &amp; Penagihan {billSummary.terbayar > 0 ? 'Sisa Tagihan' : 'Pembayaran (BON)'}</strong>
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
                pengingat terkait tagihan pengobatan dengan status <strong>{billTarget.status}</strong> berikut:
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
                        {formatRupiah(billSummary.subtotal)}
                      </td>
                    </tr>
                    {billSummary.diskon > 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          className="border border-slate-300 px-2 py-1 text-right"
                        >
                          Diskon
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono text-amber-700 whitespace-nowrap">
                          - {formatRupiah(billSummary.diskon)}
                        </td>
                      </tr>
                    )}
                    {billSummary.terbayar > 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          className="border border-slate-300 px-2 py-1 text-right"
                        >
                          Sudah Dibayar (DP / Cicilan)
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono text-emerald-700 whitespace-nowrap">
                          - {formatRupiah(billSummary.terbayar)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-red-50 font-bold text-red-700">
                      <td colSpan={3} className="border border-slate-300 px-2 py-1.5 text-right">
                        {billSummary.terbayar > 0 ? 'SISA TAGIHAN YANG HARUS DIBAYAR' : 'TOTAL TAGIHAN BON'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono whitespace-nowrap">
                        {formatRupiah(billSummary.terbayar > 0 ? billSummary.sisa : billSummary.total)}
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
