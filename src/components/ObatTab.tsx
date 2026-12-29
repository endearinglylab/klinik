import { useMemo, useRef, useState } from 'react';
import { Lock, Pencil, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { Medicine, Transaction } from '../types';
import { formatRupiah } from '../utils';
import { ConfirmModal, Modal } from './Modal';

interface ObatTabProps {
  medicines: Medicine[];
  transactions: Transaction[];
  canManage: boolean;
  onSaveMedicine: (payload: {
    id?: number;
    nama: string;
    satuan: string;
    harga: number;
    stok: number;
  }) => boolean;
  onAddStock: (id: number, qty: number) => boolean;
  onDeleteMedicine: (id: number) => boolean;
}

export function ObatTab({
  medicines,
  transactions,
  canManage,
  onSaveMedicine,
  onAddStock,
  onDeleteMedicine,
}: ObatTabProps) {
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [editKode, setEditKode] = useState('');
  const [nama, setNama] = useState('');
  const [satuan, setSatuan] = useState('Strip');
  const [harga, setHarga] = useState('');
  const [stok, setStok] = useState('');
  const [search, setSearch] = useState('');

  // Stock modal
  const [stockTarget, setStockTarget] = useState<Medicine | null>(null);
  const [stockQty, setStockQty] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const usedMedicineIds = useMemo(() => {
    const s = new Set<number>();
    for (const t of transactions) {
      for (const id of t.obatIds || []) s.add(id);
    }
    return s;
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter(
      (o) =>
        o.nama.toLowerCase().includes(q) || o.kode.toLowerCase().includes(q)
    );
  }, [medicines, search]);

  const resetForm = () => {
    setEditId(undefined);
    setEditKode('');
    setNama('');
    setSatuan('Strip');
    setHarga('');
    setStok('');
  };

  const handleSave = () => {
    const ok = onSaveMedicine({
      id: editId,
      nama,
      satuan,
      harga: Number(harga) || 0,
      stok: Number(stok) || 0,
    });
    if (ok) resetForm();
  };

  const handleEdit = (o: Medicine) => {
    setEditId(o.id);
    setEditKode(o.kode);
    setNama(o.nama);
    setSatuan(o.satuan || 'Strip');
    setHarga(String(o.harga));
    setStok(String(o.stok));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAddStockConfirm = () => {
    if (!stockTarget) return;
    const ok = onAddStock(stockTarget.id, stockQty);
    if (ok) setStockTarget(null);
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      {canManage ? (
        <div
          ref={formRef}
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {editId ? `Edit Item (${editKode})` : 'Tambah Item Obat / Herbal'}
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="oNama" className={labelCls}>
                Nama Obat / Herbal *
              </label>
              <input
                id="oNama"
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Paracetamol 500mg"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="oSatuan" className={labelCls}>
                Satuan
              </label>
              <input
                id="oSatuan"
                type="text"
                value={satuan}
                onChange={(e) => setSatuan(e.target.value)}
                placeholder="Strip / Botol / Kapsul"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="oHarga" className={labelCls}>
                Harga Jual (Rp)
              </label>
              <input
                id="oHarga"
                type="number"
                min={0}
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                placeholder="10000"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="oStok" className={labelCls}>
                {editId ? 'Stok Saat Ini' : 'Stok Awal'}
              </label>
              <input
                id="oStok"
                type="number"
                min={0}
                value={stok}
                onChange={(e) => setStok(e.target.value)}
                placeholder="50"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              {editId ? 'Perbarui Item' : 'Simpan Obat'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Lock className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Mode Baca Saja: Hanya <strong>Admin</strong> yang dapat menambah, mengedit,
            atau menghapus stok obat.
          </span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Daftar Stok Obat &amp; Herbal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filtered.length} item · Stok ≤5 ditandai Menipis
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau kode..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Nama Obat / Herbal</th>
                <th className="px-4 py-3 text-right">Harga</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Belum ada data obat / herbal.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const used = usedMedicineIds.has(o.id);
                  const statusLabel =
                    o.stok === 0 ? 'Habis' : o.stok <= 5 ? 'Menipis' : 'Aman';
                  const statusCls =
                    o.stok === 0
                      ? 'text-red-700 dark:text-red-400'
                      : o.stok <= 5
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400';

                  return (
                    <tr key={o.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {o.kode}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {o.nama}
                        </span>{' '}
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          ({o.satuan})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatRupiah(o.harga)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {o.stok}
                      </td>
                      <td className={`px-4 py-3 text-xs font-semibold ${statusCls}`}>
                        {statusLabel}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {canManage ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setStockTarget(o);
                                setStockQty(10);
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Stok
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(o)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={used}
                              title={
                                used
                                  ? 'Tidak dapat dihapus karena sudah dipakai di transaksi'
                                  : 'Hapus item'
                              }
                              onClick={() => setDeleteTarget(o)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Baca saja</span>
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

      {/* Modal Tambah Stok */}
      <Modal
        open={canManage && Boolean(stockTarget)}
        onClose={() => setStockTarget(null)}
        title={`Tambah Stok: ${stockTarget?.nama || ''}`}
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setStockTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleAddStockConfirm}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Simpan Stok
            </button>
          </>
        }
      >
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Stok saat ini: <strong>{stockTarget?.stok ?? 0}</strong>{' '}
          {stockTarget?.satuan || 'Strip'}
        </p>
        <label htmlFor="tambahStokQty" className={labelCls}>
          Jumlah Stok Masuk
        </label>
        <input
          id="tambahStokQty"
          type="number"
          min={1}
          value={stockQty}
          onChange={(e) => setStockQty(Math.max(1, Number(e.target.value) || 1))}
          className={`${inputCls} font-mono tabular-nums`}
        />
      </Modal>

      <ConfirmModal
        open={canManage && Boolean(deleteTarget)}
        title="Hapus Item Obat"
        description={`Yakin ingin menghapus "${deleteTarget?.nama}" (${deleteTarget?.kode}) dari daftar stok?`}
        onConfirm={() => {
          if (canManage && deleteTarget) onDeleteMedicine(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
