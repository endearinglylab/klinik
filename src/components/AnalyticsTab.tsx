import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Download,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  MedicalRecord,
  Medicine,
  Patient,
  QueueItem,
  Transaction,
} from '../types';
import {
  downloadTextFile,
  escapeCSV,
  formatISOToID,
  formatRupiah,
  formatVitalSignsLine,
  getOffsetISO,
  getTodayISO,
  getTransactionPaymentSummary,
  inferServiceFeeType,
} from '../utils';

interface AnalyticsTabProps {
  patients: Patient[];
  queue: QueueItem[];
  records: MedicalRecord[];
  medicines: Medicine[];
  transactions: Transaction[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type RangeMode = 'harian' | '7d' | '30d' | 'bulan' | 'kustom';

const PIE_COLORS = ['#1b6b4a', '#0284c7', '#d97706', '#7c3aed', '#dc2626', '#0d9488'];

function formatShortDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function parseAgeNumber(umur: string): number | null {
  const m = String(umur || '').match(/(\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n >= 0 && n <= 130 ? n : null;
}

function listDatesBetween(startISO: string, endISO: string): string[] {
  const result: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startISO) || !/^\d{4}-\d{2}-\d{2}$/.test(endISO)) {
    return result;
  }
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const cur = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  let guard = 0;
  while (cur <= end && guard < 180) {
    const iso = `${cur.getUTCFullYear()}-${String(cur.getUTCMonth() + 1).padStart(2, '0')}-${String(
      cur.getUTCDate()
    ).padStart(2, '0')}`;
    result.push(iso);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }
  return result;
}

function shortRupiah(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(val);
}

export function AnalyticsTab({
  patients,
  queue,
  records,
  medicines,
  transactions,
  onNotify,
}: AnalyticsTabProps) {
  const today = getTodayISO();
  const [mode, setMode] = useState<RangeMode>('7d');
  const [selectedDay, setSelectedDay] = useState(today);
  const [customStart, setCustomStart] = useState(getOffsetISO(-13));
  const [customEnd, setCustomEnd] = useState(today);

  const { startISO, endISO, rangeLabel } = useMemo(() => {
    if (mode === 'harian') {
      return {
        startISO: selectedDay,
        endISO: selectedDay,
        rangeLabel: `Harian: ${formatISOToID(selectedDay)}`,
      };
    }
    if (mode === '7d') {
      return {
        startISO: getOffsetISO(-6),
        endISO: today,
        rangeLabel: '7 Hari Terakhir',
      };
    }
    if (mode === '30d') {
      return {
        startISO: getOffsetISO(-29),
        endISO: today,
        rangeLabel: '30 Hari Terakhir',
      };
    }
    if (mode === 'bulan') {
      const monthStart = `${today.slice(0, 7)}-01`;
      return {
        startISO: monthStart,
        endISO: today,
        rangeLabel: `Bulan Ini (${today.slice(0, 7)})`,
      };
    }
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    return {
      startISO: s,
      endISO: e,
      rangeLabel: `${formatISOToID(s)} – ${formatISOToID(e)}`,
    };
  }, [mode, selectedDay, customStart, customEnd, today]);

  // Pertama kali pasien berkunjung berdasarkan rekam medis / antrean
  const firstVisitMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of records) {
      if (!r.noRM || !r.isoDate) continue;
      const cur = map.get(r.noRM);
      if (!cur || r.isoDate < cur) map.set(r.noRM, r.isoDate);
    }
    for (const a of queue) {
      if (!a.noRM || !a.isoDate) continue;
      const cur = map.get(a.noRM);
      if (!cur || a.isoDate < cur) map.set(a.noRM, a.isoDate);
    }
    return map;
  }, [records, queue]);

  const inRange = (iso?: string) => Boolean(iso && iso >= startISO && iso <= endISO);

  const rangeRecords = useMemo(
    () => records.filter((r) => inRange(r.isoDate)),
    [records, startISO, endISO]
  );

  const rangeQueue = useMemo(
    () => queue.filter((a) => inRange(a.isoDate)),
    [queue, startISO, endISO]
  );

  const rangeTransactions = useMemo(
    () => transactions.filter((t) => inRange(t.isoDate)),
    [transactions, startISO, endISO]
  );

  // KPI utama
  const kpi = useMemo(() => {
    let totalTagihan = 0;
    let totalKasMasuk = 0;
    let totalPiutang = 0;
    let jasaReguler = 0;
    let jasaOnline = 0;
    let jasaLainnya = 0;
    let totalTindakan = 0;
    let totalObat = 0;
    let countDP = 0;
    let countBON = 0;
    let countLunas = 0;

    for (const t of rangeTransactions) {
      const pSum = getTransactionPaymentSummary(t);
      totalTagihan += pSum.total;
      totalKasMasuk += pSum.terbayar;
      totalPiutang += pSum.sisa;

      if (t.status === 'Lunas') countLunas += 1;
      else if (t.status === 'DP') countDP += 1;
      else if (t.status === 'BON') countBON += 1;

      const biayaJasa = Math.max(0, Number(t.biayaJasa) || 0);
      const jenis = inferServiceFeeType(biayaJasa, t.jenisLayanan);
      if (jenis === 'Reguler') jasaReguler += biayaJasa;
      else if (jenis === 'Online') jasaOnline += biayaJasa;
      else jasaLainnya += biayaJasa;

      const tnd =
        t.biayaTindakan != null
          ? Number(t.biayaTindakan) || 0
          : (t.tindakanItems || []).reduce((s, it) => s + (Number(it.sub) || 0), 0);
      totalTindakan += tnd;

      const obatVal = (t.resepItems || []).reduce(
        (s, it) => s + (Number(it.sub) || (Number(it.harga) || 0) * (Number(it.qty) || 0)),
        0
      );
      totalObat += obatVal;
    }

    const totalKunjungan = Math.max(rangeRecords.length, rangeQueue.length);
    const uniquePatients = new Set<string>();
    for (const r of rangeRecords) if (r.noRM) uniquePatients.add(r.noRM);
    for (const a of rangeQueue) if (a.noRM) uniquePatients.add(a.noRM);

    let pasienBaru = 0;
    let pasienLama = 0;
    for (const noRM of uniquePatients) {
      const firstISO = firstVisitMap.get(noRM);
      if (firstISO && firstISO >= startISO && firstISO <= endISO) {
        pasienBaru += 1;
      } else {
        pasienLama += 1;
      }
    }

    const arpu =
      rangeTransactions.length > 0
        ? Math.round(totalTagihan / rangeTransactions.length)
        : 0;
    const collectionRate =
      totalTagihan > 0 ? Math.round((totalKasMasuk / totalTagihan) * 100) : 0;

    return {
      totalTagihan,
      totalKasMasuk,
      totalPiutang,
      jasaReguler,
      jasaOnline,
      jasaLainnya,
      totalTindakan,
      totalObat,
      totalKunjungan,
      uniqueCount: uniquePatients.size,
      pasienBaru,
      pasienLama,
      arpu,
      collectionRate,
      countLunas,
      countDP,
      countBON,
      lowStock: medicines.filter((m) => m.stok <= 5).length,
      pendingFollowUp: records.filter((r) => Boolean(r.followUpDateISO) && !r.followUpDone).length,
    };
  }, [
    rangeTransactions,
    rangeRecords,
    rangeQueue,
    firstVisitMap,
    startISO,
    endISO,
    medicines,
    records,
  ]);

  // Tren harian (kunjungan + kas masuk + piutang)
  const dailyTrendData = useMemo(() => {
    const dates = listDatesBetween(startISO, endISO);
    const byDate = new Map<
      string,
      { iso: string; label: string; pasien: number; kasMasuk: number; piutang: number }
    >();
    for (const iso of dates) {
      byDate.set(iso, {
        iso,
        label: formatShortDate(iso),
        pasien: 0,
        kasMasuk: 0,
        piutang: 0,
      });
    }

    const visitSetByDate = new Map<string, Set<string>>();
    for (const r of rangeRecords) {
      if (!byDate.has(r.isoDate)) continue;
      if (!visitSetByDate.has(r.isoDate)) visitSetByDate.set(r.isoDate, new Set());
      visitSetByDate.get(r.isoDate)!.add(r.noRM || String(r.id));
    }
    for (const a of rangeQueue) {
      if (!byDate.has(a.isoDate)) continue;
      if (!visitSetByDate.has(a.isoDate)) visitSetByDate.set(a.isoDate, new Set());
      visitSetByDate.get(a.isoDate)!.add(a.noRM || String(a.id));
    }
    for (const [iso, set] of visitSetByDate.entries()) {
      const row = byDate.get(iso);
      if (row) row.pasien = set.size;
    }

    for (const t of rangeTransactions) {
      const row = byDate.get(t.isoDate);
      if (!row) continue;
      const pSum = getTransactionPaymentSummary(t);
      row.kasMasuk += pSum.terbayar;
      row.piutang += pSum.sisa;
    }

    return Array.from(byDate.values());
  }, [startISO, endISO, rangeRecords, rangeQueue, rangeTransactions]);

  // Komposisi sumber pendapatan
  const revenueSourceData = useMemo(() => {
    return [
      { name: 'Jasa Reguler', value: kpi.jasaReguler },
      { name: 'Jasa Online', value: kpi.jasaOnline },
      { name: 'Jasa Lainnya', value: kpi.jasaLainnya },
      { name: 'Tindakan / Lab', value: kpi.totalTindakan },
      { name: 'Obat & Herbal', value: kpi.totalObat },
    ].filter((d) => d.value > 0);
  }, [kpi]);

  // Metode pembayaran riil (berdasarkan uang masuk di pembayaran[])
  const paymentMethodData = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of rangeTransactions) {
      const pSum = getTransactionPaymentSummary(t);
      if (pSum.entries.length > 0) {
        for (const e of pSum.entries) {
          map.set(e.metode, (map.get(e.metode) || 0) + (Number(e.nominal) || 0));
        }
      } else if (pSum.terbayar > 0) {
        const key =
          t.metode === 'Transfer' || t.metode === 'QRIS' ? t.metode : 'Tunai';
        map.set(key, (map.get(key) || 0) + pSum.terbayar);
      }
      if (pSum.sisa > 0) {
        const label = t.status === 'BON' ? 'Sisa BON' : t.status === 'DP' ? 'Sisa DP' : 'Belum Dibayar';
        map.set(label, (map.get(label) || 0) + pSum.sisa);
      }
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [rangeTransactions]);

  // Top Diagnosa (multi-line split)
  const topDiagnoses = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rangeRecords) {
      const lines = (r.a || '')
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const diag of lines) {
        const shortName = diag.length > 34 ? diag.slice(0, 34) + '…' : diag;
        map.set(shortName, (map.get(shortName) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([name, jumlah]) => ({ name, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 8);
  }, [rangeRecords]);

  // Top Keluhan pasien dari antrean & subjektif
  const topComplaints = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of rangeQueue) {
      const raw = (a.keluhan || '').trim();
      if (!raw || raw === '-') continue;
      const clean = raw.length > 34 ? raw.slice(0, 34) + '…' : raw;
      map.set(clean, (map.get(clean) || 0) + 1);
    }
    if (map.size === 0) {
      for (const r of rangeRecords) {
        const firstLine = (r.s || '')
          .split(/\n+/)
          .map((s) => s.replace(/^-\s*/, '').trim())
          .find(Boolean);
        if (!firstLine) continue;
        const clean = firstLine.length > 34 ? firstLine.slice(0, 34) + '…' : firstLine;
        map.set(clean, (map.get(clean) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([name, jumlah]) => ({ name, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6);
  }, [rangeQueue, rangeRecords]);

  // Top Obat & Herbal
  const topMedicines = useMemo(() => {
    const map = new Map<string, { qty: number; nilai: number }>();
    for (const r of rangeRecords) {
      for (const item of r.resepItems || []) {
        const cur = map.get(item.nama) || { qty: 0, nilai: 0 };
        const qty = Number(item.qty) || 0;
        const nilai = Number(item.sub) || qty * (Number(item.harga) || 0);
        cur.qty += qty;
        cur.nilai += nilai;
        map.set(item.nama, cur);
      }
    }
    return Array.from(map.entries())
      .map(([name, d]) => ({
        name: name.length > 26 ? name.slice(0, 26) + '…' : name,
        qty: d.qty,
        nilai: d.nilai,
      }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
  }, [rangeRecords]);

  // Top Tindakan & Cek Lab Cepat
  const topProcedures = useMemo(() => {
    const map = new Map<string, { qty: number; nilai: number }>();
    for (const r of rangeRecords) {
      for (const item of r.tindakanItems || []) {
        const cur = map.get(item.nama) || { qty: 0, nilai: 0 };
        const qty = Number(item.qty) || 1;
        const nilai = Number(item.sub) || qty * (Number(item.harga) || 0);
        cur.qty += qty;
        cur.nilai += nilai;
        map.set(item.nama, cur);
      }
    }
    return Array.from(map.entries())
      .map(([name, d]) => ({
        name: name.length > 26 ? name.slice(0, 26) + '…' : name,
        qty: d.qty,
        nilai: d.nilai,
      }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
  }, [rangeRecords]);

  // Demografi pasien (seluruh data pasien terdaftar)
  const demographyData = useMemo(() => {
    const ageBuckets: Record<string, number> = {
      'Anak (0-12)': 0,
      'Remaja (13-25)': 0,
      'Dewasa (26-50)': 0,
      'Lansia (51+)': 0,
    };
    let male = 0;
    let female = 0;
    for (const p of patients) {
      if (p.jk === 'Perempuan') female += 1;
      else male += 1;
      const age = parseAgeNumber(p.umur);
      if (age == null) continue;
      if (age <= 12) ageBuckets['Anak (0-12)'] += 1;
      else if (age <= 25) ageBuckets['Remaja (13-25)'] += 1;
      else if (age <= 50) ageBuckets['Dewasa (26-50)'] += 1;
      else ageBuckets['Lansia (51+)'] += 1;
    }
    return {
      gender: [
        { name: 'Laki-laki', value: male },
        { name: 'Perempuan', value: female },
      ].filter((d) => d.value > 0),
      ages: Object.entries(ageBuckets).map(([name, jumlah]) => ({ name, jumlah })),
    };
  }, [patients]);

  // Tabel analisa harian detail (menggunakan selectedDay)
  const dailyDetailRows = useMemo(() => {
    const dayRecords = records.filter((r) => r.isoDate === selectedDay);
    return dayRecords.map((r) => {
      const trx = r.trxId ? transactions.find((t) => t.id === r.trxId) : undefined;
      const paySum = trx ? getTransactionPaymentSummary(trx) : null;
      const firstISO = firstVisitMap.get(r.noRM);
      const isNew = firstISO === selectedDay;
      const qMatch = queue.find(
        (a) => a.isoDate === selectedDay && a.noRM === r.noRM
      );
      return {
        record: r,
        trx,
        paySum,
        isNew,
        keluhanQueue: qMatch?.keluhan || '',
      };
    });
  }, [records, transactions, queue, firstVisitMap, selectedDay]);

  const exportDailyCSV = () => {
    const rows = [
      [
        'Tanggal',
        'No RM',
        'Nama Pasien',
        'Baru/Lama',
        'Keluhan',
        'Tanda Vital',
        'Diagnosa',
        'Tindakan',
        'Obat',
        'Total Tagihan',
        'Terbayar',
        'Sisa',
        'Metode',
        'Status',
      ].join(','),
      ...dailyDetailRows.map(({ record: r, trx, paySum, isNew, keluhanQueue }) =>
        [
          escapeCSV(r.tgl),
          escapeCSV(r.noRM),
          escapeCSV(r.nama),
          isNew ? 'Baru' : 'Lama',
          escapeCSV(keluhanQueue || r.s.replace(/\n/g, ' ')),
          escapeCSV(formatVitalSignsLine(r)),
          escapeCSV(r.a.replace(/\n/g, '; ')),
          escapeCSV(r.tindakanText || '-'),
          escapeCSV(r.resepText || '-'),
          paySum?.total ?? r.biayaJasa,
          paySum?.terbayar ?? 0,
          paySum?.sisa ?? 0,
          escapeCSV(paySum?.methodLabel || '-'),
          escapeCSV(trx?.status || 'Belum ditagih'),
        ].join(',')
      ),
    ].join('\n');
    downloadTextFile(
      `analisa_harian_${selectedDay}.csv`,
      rows,
      'text/csv;charset=utf-8;'
    );
    onNotify(`Analisa harian ${formatISOToID(selectedDay)} (.CSV) berhasil diunduh.`, 'success');
  };

  const inputCls =
    'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

  return (
    <div className="space-y-5">
      {/* Header & Filter Periode */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Dashboard KPI Eksekutif &amp; Analisa Harian
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Periode aktif: <strong className="text-slate-700 dark:text-slate-200">{rangeLabel}</strong> · Data terhubung langsung ke Antrean, RM, Tindakan, Obat &amp; Kasir
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { key: 'harian', label: 'Harian' },
                { key: '7d', label: '7 Hari' },
                { key: '30d', label: '30 Hari' },
                { key: 'bulan', label: 'Bulan Ini' },
                { key: 'kustom', label: 'Kustom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMode(opt.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === opt.key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {mode === 'harian' && (
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className={inputCls}
            />
          )}

          {mode === 'kustom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className={inputCls}
              />
              <span className="text-xs text-slate-400">s/d</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className={inputCls}
              />
            </div>
          )}
        </div>
      </div>

      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Kunjungan Pasien</span>
            <Users className="h-4 w-4 text-[#1b6b4a] dark:text-emerald-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {kpi.totalKunjungan}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpi.pasienBaru} pasien baru · {kpi.pasienLama} pasien lama
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Kas Masuk (Terbayar)</span>
            <Wallet className="h-4 w-4 text-[#1b6b4a] dark:text-emerald-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
            {formatRupiah(kpi.totalKasMasuk)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpi.collectionRate}% dari total tagihan {formatRupiah(kpi.totalTagihan)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Rata-rata Nilai Nota (ARPU)</span>
            <TrendingUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatRupiah(kpi.arpu)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpi.countLunas} lunas · {kpi.countDP} DP · {kpi.countBON} BON
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Sisa Piutang (DP / BON)</span>
            <Activity className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {formatRupiah(kpi.totalPiutang)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpi.pendingFollowUp} kontrol aktif · {kpi.lowStock} obat menipis
          </div>
        </div>
      </div>

      {/* Tren Harian & Sumber Pendapatan */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Tren Kunjungan &amp; Pendapatan Harian
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan kas masuk, sisa piutang, dan jumlah pasien datang
              </p>
            </div>
            <BarChart3 className="h-4 w-4 text-slate-400" />
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dailyTrendData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  yAxisId="rp"
                  tickFormatter={(v) => shortRupiah(Number(v) || 0)}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  width={52}
                />
                <YAxis
                  yAxisId="cnt"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  width={34}
                />
                <Tooltip
                  formatter={(val, name) => {
                    const num = Number(val) || 0;
                    if (name === 'Pasien Datang') return [`${num} pasien`, String(name)];
                    return [formatRupiah(num), String(name)];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="rp" dataKey="kasMasuk" name="Kas Masuk" fill="#1b6b4a" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="rp" dataKey="piutang" name="Sisa Piutang" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Line
                  yAxisId="cnt"
                  type="monotone"
                  dataKey="pasien"
                  name="Pasien Datang"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Komposisi Pendapatan
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Jasa Reguler vs Online vs Tindakan vs Obat
          </p>
          {revenueSourceData.length === 0 ? (
            <div className="flex h-[240px] items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada data pendapatan pada periode ini.
            </div>
          ) : (
            <>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={revenueSourceData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {revenueSourceData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatRupiah(Number(val) || 0)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                {revenueSourceData.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatRupiah(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Diagnosa, Obat, Tindakan & Metode Pembayaran */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Diagnosa Terbanyak
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Pola penyakit pasien pada periode {rangeLabel}
          </p>
          {topDiagnoses.length === 0 ? (
            <div className="flex h-[240px] items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada diagnosa pada periode ini.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topDiagnoses} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={150}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip formatter={(v) => [`${v} kasus`, 'Jumlah']} />
                  <Bar dataKey="jumlah" fill="#1b6b4a" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Obat &amp; Herbal Terlaris (Qty)
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Total item obat keluar dari resep pemeriksaan
          </p>
          {topMedicines.length === 0 ? (
            <div className="flex h-[240px] items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada pemakaian obat pada periode ini.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topMedicines} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={150}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    formatter={(v, _n, props) => [
                      `${v} unit (${formatRupiah(props?.payload?.nilai || 0)})`,
                      'Terjual',
                    ]}
                  />
                  <Bar dataKey="qty" fill="#0284c7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Tindakan &amp; Cek Lab Terpopuler
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Cek asam urat, gula darah, kolesterol, nebulizer, dll
          </p>
          {topProcedures.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada tindakan tercatat pada periode ini.
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProcedures} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={150}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    formatter={(v, _n, props) => [
                      `${v}x (${formatRupiah(props?.payload?.nilai || 0)})`,
                      'Frekuensi',
                    ]}
                  />
                  <Bar dataKey="qty" fill="#d97706" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Metode Pembayaran &amp; Status Piutang
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Berdasarkan uang riil masuk (termasuk Split &amp; DP)
          </p>
          {paymentMethodData.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada transaksi pada periode ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentMethodData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {paymentMethodData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatRupiah(Number(val) || 0)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 text-xs">
                {paymentMethodData.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatRupiah(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Keluhan Terbanyak & Demografi */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Keluhan Utama Pasien
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Ringkasan keluhan masuk dari antrean &amp; anamnesis
          </p>
          {topComplaints.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada catatan keluhan pada periode ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topComplaints.map((c, idx) => {
                const maxVal = topComplaints[0]?.jumlah || 1;
                const pct = Math.max(8, Math.round((c.jumlah / maxVal) * 100));
                return (
                  <div key={`${c.name}-${idx}`} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {c.name}
                      </span>
                      <span className="font-mono font-semibold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                        {c.jumlah}x
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#1b6b4a] dark:bg-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Demografi Pasien Terdaftar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribusi kelompok umur &amp; jenis kelamin ({patients.length} pasien)
              </p>
            </div>
            <UserCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demographyData.ages} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} width={32} />
                <Tooltip formatter={(v) => [`${v} pasien`, 'Jumlah']} />
                <Bar dataKey="jumlah" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            {demographyData.gender.map((g) => (
              <span key={g.name} className="tabular-nums">
                <strong>{g.name}:</strong> {g.value} pasien (
                {patients.length ? Math.round((g.value / patients.length) * 100) : 0}%)
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Analisa Harian Detail per Tanggal */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Rincian Analisa Harian Pasien
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {formatISOToID(selectedDay)} · {dailyDetailRows.length} pasien diperiksa
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className={inputCls}
            />
            <button
              type="button"
              onClick={exportDailyCSV}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">Pasien</th>
                <th className="px-4 py-3">Keluhan &amp; TTV</th>
                <th className="px-4 py-3">Diagnosa (A)</th>
                <th className="px-4 py-3">Tindakan &amp; Obat</th>
                <th className="px-4 py-3 text-right">Biaya</th>
                <th className="px-5 py-3">Status Bayar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyDetailRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    Belum ada pemeriksaan pada tanggal {formatISOToID(selectedDay)}.
                  </td>
                </tr>
              ) : (
                dailyDetailRows.map(({ record: r, trx, paySum, isNew, keluhanQueue }) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 align-top">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {r.nama}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {r.noRM} ·{' '}
                        <span
                          className={
                            isNew
                              ? 'font-sans font-semibold text-sky-700 dark:text-sky-400'
                              : 'font-sans text-slate-500 dark:text-slate-400'
                          }
                        >
                          {isNew ? 'Pasien Baru' : 'Pasien Lama'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 align-top max-w-[260px]">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {keluhanQueue || r.s.replace(/\n/g, ' ') || '-'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {formatVitalSignsLine(r)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-pre-line align-top">
                      {r.a || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 align-top max-w-[250px]">
                      {r.tindakanText && (
                        <div>
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            Tindakan:
                          </span>{' '}
                          {r.tindakanText}
                        </div>
                      )}
                      <div>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Obat:
                        </span>{' '}
                        {r.resepText || '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs align-top whitespace-nowrap tabular-nums">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {formatRupiah(paySum?.total ?? r.biayaJasa)}
                      </div>
                      {paySum && paySum.sisa > 0 && (
                        <div className="text-[11px] text-red-600 dark:text-red-400">
                          Sisa {formatRupiah(paySum.sisa)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs align-top whitespace-nowrap">
                      <div
                        className={`font-semibold ${
                          trx?.status === 'Lunas'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : trx?.status === 'DP'
                              ? 'text-sky-700 dark:text-sky-400'
                              : trx?.status === 'BON'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {trx?.status || 'Belum ada nota'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {paySum?.methodLabel || '-'}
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
  );
}
