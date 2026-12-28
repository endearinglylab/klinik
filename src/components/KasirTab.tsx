import { useMemo, useState } from 'react';
import { Calendar, Copy, ExternalLink, MessageCircle, Printer, Wallet } from 'lucide-react';
import {
  ClinicSettings,
  PaymentMethod,
  PrintPayload,
  Transaction,
  TransactionStatus,
} from '../types';
import { formatRupiah, getTodayISO, waFormat } from '../utils';
import { Modal } from './Modal';

interface KasirTabProps {
  settings: ClinicSettings;
  transactions: Transaction[];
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
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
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
    </div>
  );
}
