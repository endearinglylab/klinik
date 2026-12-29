import { useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { Medicine, Transaction } from '../types';
import {
  downloadTextFile,
  escapeCSV,
  formatRupiah,
  getTodayISO,
  getTransactionPaymentSummary,
} from '../utils';

interface LaporanTabProps {
  transactions: Transaction[];
  medicines: Medicine[];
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

export function LaporanTab({ transactions, medicines, onNotify }: LaporanTabProps) {
  const [dariTgl, setDariTgl] = useState('');
  const [sampaiTgl, setSampaiTgl] = useState('');
  const [tahun, setTahun] = useState(String(new Date().getFullYear()));

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      const d = t.isoDate || '';
      if (dariTgl && d && d < dariTgl) return false;
      if (sampaiTgl && d && d > sampaiTgl) return false;
      return true;
    });
  }, [transactions, dariTgl, sampaiTgl]);

  const totals = useMemo(() => {
    let lunas = 0;
    let bon = 0;
    for (const t of filtered) {
      const p = getTransactionPaymentSummary(t);
      lunas += p.terbayar;
      bon += p.sisa;
    }
    return { lunas, bon, count: filtered.length };
  }, [filtered]);

  const rekapPasien = useMemo(() => {
    const map = new Map<string, { trx: number; lunas: number; bon: number }>();
    for (const t of filtered) {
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
  }, [filtered]);

  const rekapObat = useMemo(() => {
    const map = new Map<string, { qty: number; nilai: number }>();
    for (const t of filtered) {
      if (Array.isArray(t.resepItems) && t.resepItems.length > 0) {
        for (const item of t.resepItems) {
          const cur = map.get(item.nama) || { qty: 0, nilai: 0 };
          const qty = Number(item.qty) || 0;
          const nilai = Number(item.sub) || qty * (Number(item.harga) || 0);
          cur.qty += qty;
          cur.nilai += nilai;
          map.set(item.nama, cur);
        }
        continue;
      }
      // Fallback parsing teks rincian untuk data backup versi lama
      const rinc = t.rincian || '';
      const idx = rinc.indexOf('Obat:');
      if (idx === -1) continue;
      const obatPart = rinc.slice(idx + 5).trim();
      for (const seg of obatPart.split(';')) {
        const m = seg.trim().match(/^(.+?)\s+x(\d+)/i);
        if (!m) continue;
        const namaObat = m[1].trim();
        const qty = parseInt(m[2], 10) || 0;
        const ref = medicines.find(
          (o) => o.nama.toLowerCase() === namaObat.toLowerCase()
        );
        const cur = map.get(namaObat) || { qty: 0, nilai: 0 };
        cur.qty += qty;
        cur.nilai += qty * (ref ? ref.harga : 0);
        map.set(namaObat, cur);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1].qty - a[1].qty);
  }, [filtered, medicines]);

  const rekapBulanan = useMemo(() => {
    const months = Array.from({ length: 12 }, () => ({
      trx: 0,
      lunas: 0,
      bon: 0,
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
    }
    const totTrx = months.reduce((s, d) => s + d.trx, 0);
    const totLunas = months.reduce((s, d) => s + d.lunas, 0);
    const totBon = months.reduce((s, d) => s + d.bon, 0);
    return { months, totTrx, totLunas, totBon };
  }, [transactions, tahun]);

  const exportCSV = () => {
    const rows = [
      ['No Nota', 'Tanggal', 'Pasien', 'Rincian', 'Subtotal', 'Diskon', 'Total', 'Terbayar', 'Sisa', 'Metode', 'Status'].join(','),
      ...filtered.map((t) => {
        const p = getTransactionPaymentSummary(t);
        return [
          escapeCSV(t.nota),
          escapeCSV(t.tgl),
          escapeCSV(t.nama),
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
    ].join('\n');
    downloadTextFile(
      `laporan_keuangan_${getTodayISO()}.csv`,
      rows,
      'text/csv;charset=utf-8;'
    );
    onNotify('Laporan keuangan (.CSV) berhasil diunduh.', 'success');
  };

  const inputCls =
    'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="lapDariTgl"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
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
            <label
              htmlFor="lapSampaiTgl"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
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
          <button
            type="button"
            onClick={() => {
              setDariTgl('');
              setSampaiTgl('');
            }}
            className="inline-flex h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <button
          type="button"
          onClick={exportCSV}
          className="inline-flex h-[32px] items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Ekspor CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Kas Masuk (Termasuk DP)
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
            {formatRupiah(totals.lunas)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sisa Piutang (BON / DP / Belum)
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {formatRupiah(totals.bon)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Transaksi
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totals.count}
          </div>
        </div>
      </div>

      {/* Rekap per Pasien & Rekap per Obat */}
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
                  <th className="px-3 py-2.5 text-right">Lunas</th>
                  <th className="px-5 py-2.5 text-right">BON/Belum</th>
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
              Rekap Penjualan Obat / Herbal
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-2.5">Nama Obat / Herbal</th>
                  <th className="px-4 py-2.5 text-right">Qty Terjual</th>
                  <th className="px-5 py-2.5 text-right">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rekapObat.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      Belum ada penjualan obat pada rentang ini.
                    </td>
                  </tr>
                ) : (
                  rekapObat.map(([nama, d]) => (
                    <tr key={nama}>
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {nama}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        {d.qty}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatRupiah(d.nilai)}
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
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">No. Nota</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Pasien</th>
                <th className="px-4 py-3">Rincian</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada transaksi pada rentang tanggal ini.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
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
                        {t.nama}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 max-w-[260px]">
                        {t.rincian || '-'}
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

      {/* Rekap Bulanan per Tahun */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Rekap Keuangan Bulanan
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
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-2.5">Bulan</th>
                <th className="px-4 py-2.5 text-right">Transaksi</th>
                <th className="px-4 py-2.5 text-right">Lunas</th>
                <th className="px-4 py-2.5 text-right">BON / Belum</th>
                <th className="px-5 py-2.5 text-right">Total Nilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rekapBulanan.months.map((d, idx) => (
                <tr key={MONTH_NAMES[idx]}>
                  <td className="px-5 py-2 font-medium text-slate-900 dark:text-slate-100">
                    {MONTH_NAMES[idx]}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {d.trx}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                    {formatRupiah(d.lunas)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs text-red-600 dark:text-red-400 tabular-nums">
                    {formatRupiah(d.bon)}
                  </td>
                  <td className="px-5 py-2 text-right font-mono text-xs font-semibold tabular-nums">
                    {formatRupiah(d.lunas + d.bon)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold dark:bg-slate-950/60">
                <td className="px-5 py-2.5 text-xs">Total Tahun {tahun}</td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                  {rekapBulanan.totTrx}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                  {formatRupiah(rekapBulanan.totLunas)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs text-red-600 dark:text-red-400 tabular-nums">
                  {formatRupiah(rekapBulanan.totBon)}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums">
                  {formatRupiah(rekapBulanan.totLunas + rekapBulanan.totBon)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
