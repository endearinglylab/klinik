import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileDown,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  ClinicSettings,
  ExpenseCategory,
  ExpenseEntry,
  Medicine,
  SinglePaymentMethod,
  Transaction,
} from '../types';
import {
  downloadTextFile,
  escapeCSV,
  formatISOToID,
  formatRupiah,
  getTodayISO,
  getTransactionPaymentSummary,
} from '../utils';
import {
  CommissionReportRow,
  exportLaporanKeuanganPdf,
} from '../utils/laporanKeuanganPdf';
import { ConfirmModal } from './Modal';

interface LaporanTabProps {
  settings: ClinicSettings;
  transactions: Transaction[];
  medicines: Medicine[];
  expenses: ExpenseEntry[];
  onSaveExpense: (payload: {
    id?: number;
    tanggalISO: string;
    kategori: ExpenseCategory;
    deskripsi: string;
    nominal: number;
    metode: SinglePaymentMethod;
    catatan?: string;
  }) => boolean;
  onDeleteExpense: (id: number) => boolean;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Belanja Obat & Herbal',
  'Gaji & Jasa Staf',
  'Operasional & Listrik/Air',
  'Sewa & Perawatan',
  'ATK & Perlengkapan',
  'Lainnya',
];

const SINGLE_METHODS: SinglePaymentMethod[] = ['Tunai', 'Transfer', 'QRIS'];

type MethodFilter = 'Semua' | 'Tunai' | 'Transfer' | 'QRIS' | 'DP' | 'BON' | 'Split';
type LapSubTab = 'labarugi' | 'pengeluaran' | 'komisi' | 'bulanan';

function transactionMatchesMethod(t: Transaction, methodFilter: MethodFilter): boolean {
  if (methodFilter === 'Semua') return true;
  if (methodFilter === 'DP') return t.status === 'DP';
  if (methodFilter === 'BON') return t.status === 'BON';
  const p = getTransactionPaymentSummary(t);
  if (methodFilter === 'Split') {
    return t.metode === 'Split' || p.methodLabel.startsWith('Split');
  }
  // Tunai / Transfer / QRIS
  if (p.entries.length > 0) {
    return p.entries.some((e) => e.metode === methodFilter);
  }
  return t.metode === methodFilter;
}

export function LaporanTab({
  settings,
  transactions,
  medicines,
  expenses,
  onSaveExpense,
  onDeleteExpense,
  onNotify,
}: LaporanTabProps) {
  const [subTab, setSubTab] = useState<LapSubTab>('labarugi');
  const [dariTgl, setDariTgl] = useState('');
  const [sampaiTgl, setSampaiTgl] = useState('');
  const [metodeFilter, setMetodeFilter] = useState<MethodFilter>('Semua');
  const [tahun, setTahun] = useState(String(new Date().getFullYear()));

  // Komisi persentase (dapat disesuaikan langsung oleh Admin)
  const [komisiJasaPct, setKomisiJasaPct] = useState(50);
  const [komisiTindakanPct, setKomisiTindakanPct] = useState(30);

  // Form Pengeluaran Operasional
  const [expEditId, setExpEditId] = useState<number | undefined>(undefined);
  const [expDate, setExpDate] = useState(() => getTodayISO());
  const [expKat, setExpKat] = useState<ExpenseCategory>('Operasional & Listrik/Air');
  const [expDesc, setExpDesc] = useState('');
  const [expNominal, setExpNominal] = useState('');
  const [expMetode, setExpMetode] = useState<SinglePaymentMethod>('Tunai');
  const [expCatatan, setExpCatatan] = useState('');
  const [expDeleteTarget, setExpDeleteTarget] = useState<ExpenseEntry | null>(null);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const d = t.isoDate || '';
      if (dariTgl && d && d < dariTgl) return false;
      if (sampaiTgl && d && d > sampaiTgl) return false;
      if (!transactionMatchesMethod(t, metodeFilter)) return false;
      return true;
    });
  }, [transactions, dariTgl, sampaiTgl, metodeFilter]);

  const filteredExpenses = useMemo(() => {
    return (expenses || []).filter((e) => {
      const d = e.tanggalISO || '';
      if (dariTgl && d && d < dariTgl) return false;
      if (sampaiTgl && d && d > sampaiTgl) return false;
      if (
        (metodeFilter === 'Tunai' ||
          metodeFilter === 'Transfer' ||
          metodeFilter === 'QRIS') &&
        e.metode !== metodeFilter
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, dariTgl, sampaiTgl, metodeFilter]);

  // Lookup hargaProduksi obat untuk transaksi lama yg belum punya snapshot hargaProduksi
  const medById = useMemo(() => new Map(medicines.map((m) => [m.id, m])), [medicines]);
  const medByName = useMemo(
    () => new Map(medicines.map((m) => [m.nama.toLowerCase(), m])),
    [medicines]
  );

  // Rekap per Obat (termasuk HPP & Laba Kotor)
  const obatStats = useMemo(() => {
    const map = new Map<string, { qty: number; nilai: number; hpp: number }>();
    let totalPenjualan = 0;
    let totalHpp = 0;

    for (const t of filteredTransactions) {
      if (Array.isArray(t.resepItems) && t.resepItems.length > 0) {
        for (const item of t.resepItems) {
          const cur = map.get(item.nama) || { qty: 0, nilai: 0, hpp: 0 };
          const qty = Number(item.qty) || 0;
          const nilai = Number(item.sub) || qty * (Number(item.harga) || 0);
          const ref = medById.get(item.id) || medByName.get(item.nama.toLowerCase());
          const unitHpp =
            item.hargaProduksi != null
              ? Math.max(0, Number(item.hargaProduksi) || 0)
              : Math.max(0, Number(ref?.hargaProduksi) || 0);
          const hpp = qty * unitHpp;
          cur.qty += qty;
          cur.nilai += nilai;
          cur.hpp += hpp;
          map.set(item.nama, cur);
          totalPenjualan += nilai;
          totalHpp += hpp;
        }
        continue;
      }
      const rinc = t.rincian || '';
      const idx = rinc.indexOf('Obat:');
      if (idx === -1) continue;
      const obatPart = rinc.slice(idx + 5).trim();
      for (const seg of obatPart.split(';')) {
        const m = seg.trim().match(/^(.+?)\s+x(\d+)/i);
        if (!m) continue;
        const namaObat = m[1].trim();
        const qty = parseInt(m[2], 10) || 0;
        const ref = medByName.get(namaObat.toLowerCase());
        const nilai = qty * (ref ? ref.harga : 0);
        const hpp = qty * Math.max(0, Number(ref?.hargaProduksi) || 0);
        const cur = map.get(namaObat) || { qty: 0, nilai: 0, hpp: 0 };
        cur.qty += qty;
        cur.nilai += nilai;
        cur.hpp += hpp;
        map.set(namaObat, cur);
        totalPenjualan += nilai;
        totalHpp += hpp;
      }
    }

    const rows = Array.from(map.entries())
      .map(([nama, d]) => ({ nama, ...d, labaKotor: d.nilai - d.hpp }))
      .sort((a, b) => b.labaKotor - a.labaKotor);
    return {
      rows,
      totalPenjualan,
      totalHpp,
      totalLabaKotor: totalPenjualan - totalHpp,
    };
  }, [filteredTransactions, medById, medByName]);

  // Ringkasan Laba Rugi & Breakdown Metode Pembayaran
  const financial = useMemo(() => {
    let kasMasuk = 0;
    let piutang = 0;
    let totalTagihan = 0;
    const byMethod: Record<SinglePaymentMethod, number> = {
      Tunai: 0,
      Transfer: 0,
      QRIS: 0,
    };

    for (const t of filteredTransactions) {
      const p = getTransactionPaymentSummary(t);
      kasMasuk += p.terbayar;
      piutang += p.sisa;
      totalTagihan += p.total;
      if (p.entries.length > 0) {
        for (const e of p.entries) {
          if (e.metode === 'Tunai' || e.metode === 'Transfer' || e.metode === 'QRIS') {
            byMethod[e.metode] += Number(e.nominal) || 0;
          }
        }
      } else if (
        (t.metode === 'Tunai' || t.metode === 'Transfer' || t.metode === 'QRIS') &&
        p.terbayar > 0
      ) {
        byMethod[t.metode] += p.terbayar;
      }
    }

    const totalPengeluaran = filteredExpenses.reduce(
      (sum, e) => sum + (Number(e.nominal) || 0),
      0
    );
    const labaBersih = kasMasuk - obatStats.totalHpp - totalPengeluaran;
    const marginBersihPct = kasMasuk > 0 ? (labaBersih / kasMasuk) * 100 : 0;

    return {
      count: filteredTransactions.length,
      totalTagihan,
      kasMasuk,
      piutang,
      totalPengeluaran,
      labaBersih,
      marginBersihPct,
      byMethod,
    };
  }, [filteredTransactions, filteredExpenses, obatStats.totalHpp]);

  // Rekap Komisi Dokter / Terapis
  const commissionRows = useMemo<CommissionReportRow[]>(() => {
    const map = new Map<
      string,
      {
        kunjungan: number;
        pendapatanJasa: number;
        pendapatanTindakan: number;
        pendapatanObat: number;
      }
    >();
    const jasaRate = Math.max(0, Math.min(100, Number(komisiJasaPct) || 0)) / 100;
    const tndRate = Math.max(0, Math.min(100, Number(komisiTindakanPct) || 0)) / 100;

    for (const t of filteredTransactions) {
      const namaDokter = (t.dokterNama || '').trim() || 'Belum Ditentukan';
      const cur = map.get(namaDokter) || {
        kunjungan: 0,
        pendapatanJasa: 0,
        pendapatanTindakan: 0,
        pendapatanObat: 0,
      };
      const jasa = Math.max(0, Number(t.biayaJasa) || 0);
      const tnd = Math.max(0, Number(t.biayaTindakan) || 0);
      const obat = (t.resepItems || []).reduce(
        (s, it) => s + (Number(it.sub) || (Number(it.harga) || 0) * (Number(it.qty) || 0)),
        0
      );
      cur.kunjungan += 1;
      cur.pendapatanJasa += jasa;
      cur.pendapatanTindakan += tnd;
      cur.pendapatanObat += obat;
      map.set(namaDokter, cur);
    }

    return Array.from(map.entries())
      .map(([nama, d]) => {
        const komisiJasa = Math.round(d.pendapatanJasa * jasaRate);
        const komisiTindakan = Math.round(d.pendapatanTindakan * tndRate);
        return {
          nama,
          ...d,
          komisiJasa,
          komisiTindakan,
          totalKomisi: komisiJasa + komisiTindakan,
        };
      })
      .sort((a, b) => b.totalKomisi - a.totalKomisi);
  }, [filteredTransactions, komisiJasaPct, komisiTindakanPct]);

  const rekapPasien = useMemo(() => {
    const map = new Map<string, { trx: number; lunas: number; bon: number }>();
    for (const t of filteredTransactions) {
      const nama = t.nama || 'Tanpa Nama';
      const cur = map.get(nama) || { trx: 0, lunas: 0, bon: 0 };
      const p = getTransactionPaymentSummary(t);
      cur.trx += 1;
      cur.lunas += p.terbayar;
      cur.bon += p.sisa;
      map.set(nama, cur);
    }
    return Array.from(map.entries()).sort(
      (a, b) => b[1].lunas + b[1].bon - (a[1].lunas + a[1].bon)
    );
  }, [filteredTransactions]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of filteredExpenses) {
      map.set(e.kategori, (map.get(e.kategori) || 0) + (Number(e.nominal) || 0));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredExpenses]);

  const rekapBulanan = useMemo(() => {
    const months = Array.from({ length: 12 }, () => ({
      trx: 0,
      lunas: 0,
      bon: 0,
      hpp: 0,
      pengeluaran: 0,
    }));
    for (const t of transactions) {
      const iso = t.isoDate || '';
      if (!iso.startsWith(`${tahun}-`)) continue;
      const m = parseInt(iso.slice(5, 7), 10) - 1;
      if (m < 0 || m > 11) continue;
      const p = getTransactionPaymentSummary(t);
      months[m].trx += 1;
      months[m].lunas += p.terbayar;
      months[m].bon += p.sisa;
      for (const it of t.resepItems || []) {
        const ref = medById.get(it.id) || medByName.get(it.nama.toLowerCase());
        const unitHpp =
          it.hargaProduksi != null
            ? Math.max(0, Number(it.hargaProduksi) || 0)
            : Math.max(0, Number(ref?.hargaProduksi) || 0);
        months[m].hpp += (Number(it.qty) || 0) * unitHpp;
      }
    }
    for (const e of expenses || []) {
      const iso = e.tanggalISO || '';
      if (!iso.startsWith(`${tahun}-`)) continue;
      const m = parseInt(iso.slice(5, 7), 10) - 1;
      if (m < 0 || m > 11) continue;
      months[m].pengeluaran += Number(e.nominal) || 0;
    }
    return {
      months,
      totTrx: months.reduce((s, d) => s + d.trx, 0),
      totLunas: months.reduce((s, d) => s + d.lunas, 0),
      totBon: months.reduce((s, d) => s + d.bon, 0),
      totHpp: months.reduce((s, d) => s + d.hpp, 0),
      totPengeluaran: months.reduce((s, d) => s + d.pengeluaran, 0),
    };
  }, [transactions, expenses, tahun, medById, medByName]);

  const periodeLabel =
    dariTgl && sampaiTgl
      ? `${formatISOToID(dariTgl)} s/d ${formatISOToID(sampaiTgl)}`
      : dariTgl
        ? `Mulai ${formatISOToID(dariTgl)}`
        : sampaiTgl
          ? `s/d ${formatISOToID(sampaiTgl)}`
          : 'Semua Tanggal';

  const exportCSV = () => {
    const lines: string[] = [
      'RINGKASAN LABA RUGI KLINIK',
      `Periode,${escapeCSV(periodeLabel)}`,
      `Filter Metode,${escapeCSV(metodeFilter)}`,
      `Pendapatan Kas Masuk,${financial.kasMasuk}`,
      `Sisa Piutang,${financial.piutang}`,
      `Penjualan Obat,${obatStats.totalPenjualan}`,
      `HPP Obat,${obatStats.totalHpp}`,
      `Laba Kotor Obat,${obatStats.totalLabaKotor}`,
      `Total Pengeluaran Operasional,${financial.totalPengeluaran}`,
      `Laba Bersih,${financial.labaBersih}`,
      `Margin Bersih (%),${financial.marginBersihPct.toFixed(1)}`,
      '',
      'RINCIAN TRANSAKSI',
      ['No Nota', 'Tanggal', 'Pasien', 'Dokter/Terapis', 'Rincian', 'Subtotal', 'Diskon', 'Total', 'Terbayar', 'Sisa', 'Metode', 'Status'].join(','),
      ...filteredTransactions.map((t) => {
        const p = getTransactionPaymentSummary(t);
        return [
          escapeCSV(t.nota),
          escapeCSV(t.tgl),
          escapeCSV(t.nama),
          escapeCSV(t.dokterNama || '-'),
          escapeCSV(t.rincian),
          p.subtotal,
          p.diskon,
          p.total,
          p.terbayar,
          p.sisa,
          escapeCSV(p.methodLabel),
          escapeCSV(t.status),
        ].join(',');
      }),
      '',
      'PENGELUARAN OPERASIONAL',
      ['Tanggal', 'Kategori', 'Deskripsi', 'Metode', 'Nominal', 'Catatan', 'Oleh'].join(','),
      ...filteredExpenses.map((e) =>
        [
          escapeCSV(formatISOToID(e.tanggalISO)),
          escapeCSV(e.kategori),
          escapeCSV(e.deskripsi),
          escapeCSV(e.metode),
          e.nominal,
          escapeCSV(e.catatan || ''),
          escapeCSV(e.oleh || ''),
        ].join(',')
      ),
      '',
      'REKAP KOMISI DOKTER / TERAPIS',
      ['Dokter/Terapis', 'Kunjungan', 'Pendapatan Jasa', 'Pendapatan Tindakan', 'Pendapatan Obat', `Komisi Jasa (${komisiJasaPct}%)`, `Komisi Tindakan (${komisiTindakanPct}%)`, 'Total Komisi'].join(','),
      ...commissionRows.map((c) =>
        [
          escapeCSV(c.nama),
          c.kunjungan,
          c.pendapatanJasa,
          c.pendapatanTindakan,
          c.pendapatanObat,
          c.komisiJasa,
          c.komisiTindakan,
          c.totalKomisi,
        ].join(',')
      ),
    ];

    downloadTextFile(
      `laporan_keuangan_lengkap_${getTodayISO()}.csv`,
      lines.join('\n'),
      'text/csv;charset=utf-8;'
    );
    onNotify('Laporan keuangan lengkap (Excel/CSV) berhasil diunduh.', 'success');
  };

  const exportPDF = () => {
    exportLaporanKeuanganPdf({
      settings,
      periodeLabel,
      metodeFilterLabel: metodeFilter,
      kasMasuk: financial.kasMasuk,
      piutang: financial.piutang,
      penjualanObat: obatStats.totalPenjualan,
      hppObat: obatStats.totalHpp,
      labaKotorObat: obatStats.totalLabaKotor,
      totalPengeluaran: financial.totalPengeluaran,
      labaBersih: financial.labaBersih,
      marginBersihPct: financial.marginBersihPct,
      komisiJasaPct,
      komisiTindakanPct,
      commissions: commissionRows,
      expenses: filteredExpenses,
      transactions: filteredTransactions,
    });
    onNotify('Laporan Laba Rugi (PDF A4) berhasil diunduh.', 'success');
  };

  const resetExpenseForm = () => {
    setExpEditId(undefined);
    setExpDate(getTodayISO());
    setExpKat('Operasional & Listrik/Air');
    setExpDesc('');
    setExpNominal('');
    setExpMetode('Tunai');
    setExpCatatan('');
  };

  const handleSaveExpense = () => {
    const ok = onSaveExpense({
      id: expEditId,
      tanggalISO: expDate || getTodayISO(),
      kategori: expKat,
      deskripsi: expDesc,
      nominal: Number(expNominal) || 0,
      metode: expMetode,
      catatan: expCatatan,
    });
    if (ok) resetExpenseForm();
  };

  const handleEditExpense = (e: ExpenseEntry) => {
    setExpEditId(e.id);
    setExpDate(e.tanggalISO);
    setExpKat(e.kategori);
    setExpDesc(e.deskripsi);
    setExpNominal(String(e.nominal));
    setExpMetode(e.metode);
    setExpCatatan(e.catatan || '');
  };

  const inputCls =
    'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const formInputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setSubTab('labarugi')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'labarugi'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Laba Rugi &amp; Ringkasan
        </button>
        <button
          type="button"
          onClick={() => setSubTab('pengeluaran')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'pengeluaran'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          Pengeluaran Operasional ({filteredExpenses.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('komisi')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'komisi'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Komisi Dokter &amp; Terapis
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bulanan')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'bulanan'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Rekap Bulanan ({tahun})
        </button>
      </div>

      {/* Filter Bar Global */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="lapDariTgl" className={labelCls}>
              Dari Tanggal
            </label>
            <input
              id="lapDariTgl"
              type="date"
              value={dariTgl}
              onChange={(e) => setDariTgl(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="lapSampaiTgl" className={labelCls}>
              Sampai Tanggal
            </label>
            <input
              id="lapSampaiTgl"
              type="date"
              value={sampaiTgl}
              onChange={(e) => setSampaiTgl(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="lapMetode" className={labelCls}>
              Metode Pembayaran
            </label>
            <select
              id="lapMetode"
              value={metodeFilter}
              onChange={(e) => setMetodeFilter(e.target.value as MethodFilter)}
              className={inputCls}
            >
              <option value="Semua">Semua Metode</option>
              <option value="Tunai">Tunai</option>
              <option value="Transfer">Transfer</option>
              <option value="QRIS">QRIS</option>
              <option value="Split">Split</option>
              <option value="DP">DP</option>
              <option value="BON">BON</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              setDariTgl('');
              setSampaiTgl('');
              setMetodeFilter('Semua');
            }}
            className="inline-flex h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCSV}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor Excel (.CSV)
          </button>
          <button
            type="button"
            onClick={exportPDF}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" />
            Ekspor PDF
          </button>
        </div>
      </div>

      {subTab === 'labarugi' && (
        <div className="space-y-5">
          {/* KPI Laba Rugi */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Kas Masuk (Termasuk DP)
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                {formatRupiah(financial.kasMasuk)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {financial.count} transaksi · Tagihan {formatRupiah(financial.totalTagihan)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Laba Kotor Obat (Penjualan − HPP)
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatRupiah(obatStats.totalLabaKotor)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Jual {formatRupiah(obatStats.totalPenjualan)} · HPP {formatRupiah(obatStats.totalHpp)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Laba Bersih (Kas − HPP − Operasional)
              </div>
              <div
                className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
                  financial.labaBersih < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatRupiah(financial.labaBersih)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Margin bersih {financial.marginBersihPct.toFixed(1)}%
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pengeluaran Operasional
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                {formatRupiah(financial.totalPengeluaran)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredExpenses.length} catatan biaya
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Sisa Piutang (BON / DP / Belum)
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
                {formatRupiah(financial.piutang)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Kas Masuk per Metode
              </div>
              <div className="space-y-1 text-xs tabular-nums">
                {SINGLE_METHODS.map((m) => (
                  <div key={m} className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">{m}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatRupiah(financial.byMethod[m])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Rekap per Pasien & Rekap Obat (with HPP & Laba Kotor) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Rekap per Pasien
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                      <th className="px-5 py-2.5">Pasien</th>
                      <th className="px-3 py-2.5 text-right">Kunjungan</th>
                      <th className="px-3 py-2.5 text-right">Terbayar</th>
                      <th className="px-5 py-2.5 text-right">Sisa Piutang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rekapPasien.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                          Belum ada transaksi pada rentang ini.
                        </td>
                      </tr>
                    ) : (
                      rekapPasien.map(([nama, d]) => (
                        <tr key={nama}>
                          <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                            {nama}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                            {d.trx}x
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                            {formatRupiah(d.lunas)}
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-xs text-red-600 dark:text-red-400 tabular-nums">
                            {formatRupiah(d.bon)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Laba Kotor Obat / Herbal (HPP vs Jual)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                      <th className="px-5 py-2.5">Obat / Herbal</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">HPP</th>
                      <th className="px-3 py-2.5 text-right">Penjualan</th>
                      <th className="px-5 py-2.5 text-right">Laba Kotor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {obatStats.rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                          Belum ada penjualan obat pada rentang ini.
                        </td>
                      </tr>
                    ) : (
                      obatStats.rows.map((d) => (
                        <tr key={d.nama}>
                          <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                            {d.nama}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                            {d.qty}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatRupiah(d.hpp)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {formatRupiah(d.nilai)}
                          </td>
                          <td
                            className={`px-5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                              d.labaKotor < 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {formatRupiah(d.labaKotor)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Rincian Transaksi */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Rincian Transaksi (Sesuai Filter)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">No. Nota</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Pasien</th>
                    <th className="px-4 py-3">Dokter / Terapis</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        Tidak ada transaksi yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((t) => {
                      const pay = getTransactionPaymentSummary(t);
                      const statusCls =
                        t.status === 'Lunas'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : t.status === 'BON'
                            ? 'text-red-700 dark:text-red-400'
                            : t.status === 'DP'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-amber-700 dark:text-amber-400';
                      return (
                        <tr key={t.id}>
                          <td className="px-5 py-2.5 font-mono text-xs font-semibold whitespace-nowrap tabular-nums">
                            {t.nota}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {t.tgl}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                            <div>{t.nama}</div>
                            <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 max-w-[260px] truncate">
                              {t.rincian || '-'}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                            {t.dokterNama || '-'}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                            {pay.methodLabel}
                          </td>
                          <td className={`px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${statusCls}`}>
                            {t.status}
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                            <div className="font-bold">{formatRupiah(pay.total)}</div>
                            {pay.sisa > 0 && pay.terbayar > 0 && (
                              <div className="text-[10px] font-normal text-red-600 dark:text-red-400">
                                Masuk {formatRupiah(pay.terbayar)} · Sisa {formatRupiah(pay.sisa)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'pengeluaran' && (
        <div className="space-y-5">
          {/* Form Tambah / Edit Pengeluaran */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {expEditId ? 'Edit Pengeluaran Operasional' : 'Catat Pengeluaran Operasional Klinik'}
            </h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="expDate" className={labelCls}>
                  Tanggal *
                </label>
                <input
                  id="expDate"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className={`${formInputCls} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="expKat" className={labelCls}>
                  Kategori *
                </label>
                <select
                  id="expKat"
                  value={expKat}
                  onChange={(e) => setExpKat(e.target.value as ExpenseCategory)}
                  className={formInputCls}
                >
                  {EXPENSE_CATEGORIES.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="expMetode" className={labelCls}>
                  Metode Bayar
                </label>
                <select
                  id="expMetode"
                  value={expMetode}
                  onChange={(e) => setExpMetode(e.target.value as SinglePaymentMethod)}
                  className={formInputCls}
                >
                  {SINGLE_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="expDesc" className={labelCls}>
                  Deskripsi Pengeluaran *
                </label>
                <input
                  id="expDesc"
                  type="text"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Contoh: Bayar token listrik, restok kasa, gaji staf..."
                  className={formInputCls}
                />
              </div>
              <div>
                <label htmlFor="expNominal" className={labelCls}>
                  Nominal (Rp) *
                </label>
                <input
                  id="expNominal"
                  type="number"
                  min={0}
                  value={expNominal}
                  onChange={(e) => setExpNominal(e.target.value)}
                  placeholder="50000"
                  className={`${formInputCls} font-mono tabular-nums`}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="expCatatan" className={labelCls}>
                  Catatan / No. Nota Supplier (Opsional)
                </label>
                <input
                  id="expCatatan"
                  type="text"
                  value={expCatatan}
                  onChange={(e) => setExpCatatan(e.target.value)}
                  placeholder="Opsional"
                  className={formInputCls}
                />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveExpense}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
              >
                {expEditId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {expEditId ? 'Perbarui Pengeluaran' : 'Simpan Pengeluaran'}
              </button>
              <button
                type="button"
                onClick={resetExpenseForm}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Ringkasan per Kategori */}
          {expenseByCategory.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {expenseByCategory.map(([kat, total]) => (
                <div
                  key={kat}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {kat}
                  </p>
                  <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatRupiah(total)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Tabel Pengeluaran */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Daftar Pengeluaran Operasional
              </h3>
              <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                Total: {formatRupiah(financial.totalPengeluaran)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Deskripsi</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3">Oleh</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        Belum ada pengeluaran operasional pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {formatISOToID(e.tanggalISO)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                          {e.kategori}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {e.deskripsi}
                          </div>
                          {e.catatan && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {e.catatan}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {e.metode}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap tabular-nums">
                          {formatRupiah(e.nominal)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {e.oleh || '-'}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditExpense(e)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpDeleteTarget(e)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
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
        </div>
      )}

      {subTab === 'komisi' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Pengaturan Persentase Komisi
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ubah persentase untuk melihat simulasi pembagian jasa dokter &amp; terapis secara otomatis.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="komJasa" className={labelCls}>
                  Komisi Jasa Konsultasi (%)
                </label>
                <input
                  id="komJasa"
                  type="number"
                  min={0}
                  max={100}
                  value={komisiJasaPct}
                  onChange={(e) =>
                    setKomisiJasaPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className={`${inputCls} w-28 font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="komTnd" className={labelCls}>
                  Komisi Tindakan / Terapi (%)
                </label>
                <input
                  id="komTnd"
                  type="number"
                  min={0}
                  max={100}
                  value={komisiTindakanPct}
                  onChange={(e) =>
                    setKomisiTindakanPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className={`${inputCls} w-28 font-mono tabular-nums`}
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Rekap Komisi &amp; Jasa per Dokter / Terapis
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">Dokter / Terapis</th>
                    <th className="px-4 py-3 text-right">Pasien</th>
                    <th className="px-4 py-3 text-right">Total Jasa</th>
                    <th className="px-4 py-3 text-right">Total Tindakan</th>
                    <th className="px-4 py-3 text-right">Total Obat</th>
                    <th className="px-4 py-3 text-right">Komisi Jasa ({komisiJasaPct}%)</th>
                    <th className="px-4 py-3 text-right">Komisi Tindakan ({komisiTindakanPct}%)</th>
                    <th className="px-5 py-3 text-right">Total Komisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {commissionRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        Belum ada data kunjungan dokter/terapis pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    commissionRows.map((c) => (
                      <tr key={c.nama} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-semibold text-slate-900 dark:text-slate-100">
                          {c.nama}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {c.kunjungan}x
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {formatRupiah(c.pendapatanJasa)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {formatRupiah(c.pendapatanTindakan)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {formatRupiah(c.pendapatanObat)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatRupiah(c.komisiJasa)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatRupiah(c.komisiTindakan)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatRupiah(c.totalKomisi)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'bulanan' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Rekap Laba Rugi Bulanan
            </h3>
            <div className="flex items-center gap-2">
              <label htmlFor="lapTahun" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Tahun
              </label>
              <input
                id="lapTahun"
                type="number"
                min={2020}
                max={2100}
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
                className={`${inputCls} w-24 font-mono tabular-nums`}
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-2.5">Bulan</th>
                  <th className="px-4 py-2.5 text-right">Trx</th>
                  <th className="px-4 py-2.5 text-right">Kas Masuk</th>
                  <th className="px-4 py-2.5 text-right">Piutang</th>
                  <th className="px-4 py-2.5 text-right">HPP Obat</th>
                  <th className="px-4 py-2.5 text-right">Pengeluaran</th>
                  <th className="px-5 py-2.5 text-right">Laba Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rekapBulanan.months.map((d, idx) => {
                  const laba = d.lunas - d.hpp - d.pengeluaran;
                  return (
                    <tr key={MONTH_NAMES[idx]}>
                      <td className="px-5 py-2 font-medium text-slate-900 dark:text-slate-100">
                        {MONTH_NAMES[idx]}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {d.trx}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-[#1b6b4a] dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatRupiah(d.lunas)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-red-600 dark:text-red-400 tabular-nums whitespace-nowrap">
                        {formatRupiah(d.bon)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatRupiah(d.hpp)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                        {formatRupiah(d.pengeluaran)}
                      </td>
                      <td
                        className={`px-5 py-2 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          laba < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {formatRupiah(laba)}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-bold dark:bg-slate-950/60">
                  <td className="px-5 py-2.5 text-xs">Total Tahun {tahun}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                    {rekapBulanan.totTrx}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-[#1b6b4a] dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    {formatRupiah(rekapBulanan.totLunas)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-red-600 dark:text-red-400 tabular-nums whitespace-nowrap">
                    {formatRupiah(rekapBulanan.totBon)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {formatRupiah(rekapBulanan.totHpp)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                    {formatRupiah(rekapBulanan.totPengeluaran)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    {formatRupiah(
                      rekapBulanan.totLunas -
                        rekapBulanan.totHpp -
                        rekapBulanan.totPengeluaran
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(expDeleteTarget)}
        title="Hapus Pengeluaran Operasional"
        description={`Yakin ingin menghapus pengeluaran "${expDeleteTarget?.deskripsi}" (${formatRupiah(expDeleteTarget?.nominal)})?`}
        onConfirm={() => {
          if (expDeleteTarget) onDeleteExpense(expDeleteTarget.id);
        }}
        onCancel={() => setExpDeleteTarget(null)}
      />
    </div>
  );
}
