import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Package,
  Pencil,
  Pill,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { Medicine, MedicinePackage, MedicinePackageItem, Transaction } from '../types';
import { formatRupiah } from '../utils';
import { ConfirmModal, Modal } from './Modal';

interface ObatTabProps {
  medicines: Medicine[];
  medicinePackages: MedicinePackage[];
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
  onSavePackage: (payload: {
    id?: number;
    nama: string;
    keterangan?: string;
    hargaPaket?: number;
    items: MedicinePackageItem[];
  }) => boolean;
  onDeletePackage: (id: number) => boolean;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ObatTab({
  medicines,
  medicinePackages,
  transactions,
  canManage,
  onSaveMedicine,
  onAddStock,
  onDeleteMedicine,
  onSavePackage,
  onDeletePackage,
  onNotify,
}: ObatTabProps) {
  const [subTab, setSubTab] = useState<'stok' | 'paket'>('stok');

  // Stok obat state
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

  // Paket Obat state
  const [pkgEditId, setPkgEditId] = useState<number | undefined>(undefined);
  const [pkgEditKode, setPkgEditKode] = useState('');
  const [pkgNama, setPkgNama] = useState('');
  const [pkgKet, setPkgKet] = useState('');
  const [pkgHarga, setPkgHarga] = useState('');
  const [pkgItems, setPkgItems] = useState<MedicinePackageItem[]>([]);
  const [pkgSearch, setPkgSearch] = useState('');
  const [pickObatId, setPickObatId] = useState('');
  const [pickQty, setPickQty] = useState(1);
  const [pickDosis, setPickDosis] = useState('');
  const [deletePkgTarget, setDeletePkgTarget] = useState<MedicinePackage | null>(null);
  const pkgFormRef = useRef<HTMLDivElement>(null);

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

  const filteredPackages = useMemo(() => {
    const q = pkgSearch.trim().toLowerCase();
    if (!q) return medicinePackages;
    return medicinePackages.filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        p.kode.toLowerCase().includes(q) ||
        (p.keterangan || '').toLowerCase().includes(q) ||
        p.items.some((it) => it.nama.toLowerCase().includes(q))
    );
  }, [medicinePackages, pkgSearch]);

  const effectivePickObatId = useMemo(() => {
    if (pickObatId && medicines.some((m) => String(m.id) === pickObatId)) {
      return pickObatId;
    }
    return medicines[0] ? String(medicines[0].id) : '';
  }, [pickObatId, medicines]);

  const pkgDraftNormalTotal = useMemo(
    () =>
      pkgItems.reduce((sum, it) => {
        const med = medicines.find((m) => m.id === it.obatId);
        return sum + (med ? med.harga * it.qty : 0);
      }, 0),
    [pkgItems, medicines]
  );

  const parsedPkgCustomHarga = pkgHarga.trim() === '' ? undefined : Number(pkgHarga);
  const pkgDraftHasCustomPrice =
    typeof parsedPkgCustomHarga === 'number' &&
    !Number.isNaN(parsedPkgCustomHarga) &&
    parsedPkgCustomHarga > 0;
  const pkgDraftDiff = pkgDraftHasCustomPrice
    ? pkgDraftNormalTotal - parsedPkgCustomHarga!
    : 0;

  const resetForm = () => {
    setEditId(undefined);
    setEditKode('');
    setNama('');
    setSatuan('Strip');
    setHarga('');
    setStok('');
  };

  const resetPkgForm = () => {
    setPkgEditId(undefined);
    setPkgEditKode('');
    setPkgNama('');
    setPkgKet('');
    setPkgHarga('');
    setPkgItems([]);
    setPickQty(1);
    setPickDosis('');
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

  const handleAddPkgItem = () => {
    const med = medicines.find((m) => String(m.id) === effectivePickObatId);
    if (!med) {
      onNotify?.('Pilih obat yang akan ditambahkan ke paket.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(pickQty) || 1));
    const dosis = pickDosis.trim() || 'Sesuai anjuran';
    setPkgItems((prev) => {
      const idx = prev.findIndex((x) => x.obatId === med.id);
      if (idx >= 0) {
        return prev.map((x, i) =>
          i === idx ? { ...x, qty: x.qty + qty, dosis: pickDosis.trim() || x.dosis } : x
        );
      }
      return [
        ...prev,
        { obatId: med.id, nama: med.nama, satuan: med.satuan || 'Strip', qty, dosis },
      ];
    });
    setPickQty(1);
    setPickDosis('');
  };

  const handleSavePackage = () => {
    const ok = onSavePackage({
      id: pkgEditId,
      nama: pkgNama,
      keterangan: pkgKet,
      hargaPaket: pkgDraftHasCustomPrice ? Math.round(parsedPkgCustomHarga!) : undefined,
      items: pkgItems,
    });
    if (ok) resetPkgForm();
  };

  const handleEditPackage = (pkg: MedicinePackage) => {
    setPkgEditId(pkg.id);
    setPkgEditKode(pkg.kode);
    setPkgNama(pkg.nama);
    setPkgKet(pkg.keterangan || '');
    setPkgHarga(
      typeof pkg.hargaPaket === 'number' && pkg.hargaPaket > 0
        ? String(pkg.hargaPaket)
        : ''
    );
    setPkgItems(pkg.items.map((it) => ({ ...it })));
    pkgFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      {/* Sub-navigation: Stok Obat & Herbal | Paket Obat */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setSubTab('stok')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'stok'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Pill className="h-3.5 w-3.5" />
          Stok Obat &amp; Herbal ({medicines.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('paket')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'paket'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Paket Obat ({medicinePackages.length})
        </button>
      </div>

      {subTab === 'stok' ? (
        <>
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
        </>
      ) : (
        <>
          {canManage ? (
            <div
              ref={pkgFormRef}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="mb-1 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {pkgEditId
                  ? `Edit Paket Obat (${pkgEditKode})`
                  : 'Buat Paket Obat Baru (Kombinasi Obat)'}
              </h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                Gabungkan beberapa obat/herbal menjadi satu paket agar mudah dipilih saat pemeriksaan.
              </p>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="pkgNama" className={labelCls}>
                    Nama Paket *
                  </label>
                  <input
                    id="pkgNama"
                    type="text"
                    value={pkgNama}
                    onChange={(e) => setPkgNama(e.target.value)}
                    placeholder="Contoh: Paket Flu & Demam"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="pkgKet" className={labelCls}>
                    Keterangan / Indikasi
                  </label>
                  <input
                    id="pkgKet"
                    type="text"
                    value={pkgKet}
                    onChange={(e) => setPkgKet(e.target.value)}
                    placeholder="Opsional, mis. ISPA ringan dewasa"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="pkgHarga" className={labelCls}>
                    Harga Paket Khusus (Rp) — Opsional
                  </label>
                  <input
                    id="pkgHarga"
                    type="number"
                    min={0}
                    value={pkgHarga}
                    onChange={(e) => setPkgHarga(e.target.value)}
                    placeholder="Kosongkan untuk harga normal"
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>

              {/* Builder kombinasi obat */}
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <p className="mb-2.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  Kombinasi Item Obat dalam Paket
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
                  <div className="md:col-span-5">
                    <label htmlFor="pkgPickObat" className={labelCls}>
                      Pilih Obat / Herbal
                    </label>
                    <select
                      id="pkgPickObat"
                      value={effectivePickObatId}
                      onChange={(e) => setPickObatId(e.target.value)}
                      className={inputCls}
                    >
                      {medicines.length === 0 ? (
                        <option value="">-- Belum ada stok obat --</option>
                      ) : (
                        medicines.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nama} ({m.satuan}) — {formatRupiah(m.harga)} [Stok: {m.stok}]
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="pkgPickQty" className={labelCls}>
                      Qty
                    </label>
                    <input
                      id="pkgPickQty"
                      type="number"
                      min={1}
                      value={pickQty}
                      onChange={(e) => setPickQty(Math.max(1, Number(e.target.value) || 1))}
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label htmlFor="pkgPickDosis" className={labelCls}>
                      Dosis Default
                    </label>
                    <input
                      id="pkgPickDosis"
                      type="text"
                      value={pickDosis}
                      onChange={(e) => setPickDosis(e.target.value)}
                      placeholder="3x1 sesudah makan"
                      className={inputCls}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddPkgItem}
                      disabled={medicines.length === 0}
                      className="flex h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah
                    </button>
                  </div>
                </div>

                {/* Live list */}
                <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  {pkgItems.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Belum ada obat ditambahkan ke paket ini.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {pkgItems.map((it) => {
                        const med = medicines.find((m) => m.id === it.obatId);
                        const sub = med ? med.harga * it.qty : 0;
                        return (
                          <div
                            key={it.obatId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                          >
                            <span>
                              <strong>{it.nama}</strong> ×{it.qty} {it.satuan} ({it.dosis}) —{' '}
                              <strong className="font-mono tabular-nums">
                                {formatRupiah(sub)}
                              </strong>
                              {!med && (
                                <span className="ml-2 text-red-600 dark:text-red-400">
                                  (obat tidak ditemukan)
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPkgItems((prev) =>
                                  prev.filter((x) => x.obatId !== it.obatId)
                                )
                              }
                              aria-label={`Hapus ${it.nama}`}
                              className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {pkgItems.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs dark:bg-slate-900">
                      <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                        Total Harga Normal:{' '}
                        <strong className="font-mono text-slate-900 dark:text-slate-100">
                          {formatRupiah(pkgDraftNormalTotal)}
                        </strong>
                      </span>
                      {pkgDraftHasCustomPrice ? (
                        <span className="tabular-nums">
                          Harga Paket:{' '}
                          <strong className="font-mono text-[#1b6b4a] dark:text-emerald-400">
                            {formatRupiah(parsedPkgCustomHarga!)}
                          </strong>
                          {pkgDraftDiff > 0 && (
                            <span className="ml-2 font-semibold text-emerald-700 dark:text-emerald-400">
                              (Hemat {formatRupiah(pkgDraftDiff)})
                            </span>
                          )}
                          {pkgDraftDiff < 0 && (
                            <span className="ml-2 font-semibold text-amber-700 dark:text-amber-400">
                              (+{formatRupiah(Math.abs(pkgDraftDiff))})
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Menggunakan total harga normal
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSavePackage}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                >
                  <Save className="h-3.5 w-3.5" />
                  {pkgEditId ? 'Perbarui Paket' : 'Simpan Paket'}
                </button>
                <button
                  type="button"
                  onClick={resetPkgForm}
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
                atau menghapus paket obat.
              </span>
            </div>
          )}

          {/* Package Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Daftar Paket Obat
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredPackages.length} paket · Siap dipilih di menu Pemeriksaan &amp; RM
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pkgSearch}
                  onChange={(e) => setPkgSearch(e.target.value)}
                  placeholder="Cari nama paket atau obat..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Paket</th>
                    <th className="px-4 py-3">Kombinasi Obat</th>
                    <th className="px-4 py-3 text-right">Harga Normal</th>
                    <th className="px-4 py-3 text-right">Harga Paket</th>
                    <th className="px-4 py-3">Status Stok</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredPackages.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        Belum ada paket obat yang dibuat.
                      </td>
                    </tr>
                  ) : (
                    filteredPackages.map((pkg) => {
                      const itemChecks = pkg.items.map((it) => {
                        const med = medicines.find((m) => m.id === it.obatId);
                        const enough = Boolean(med && med.stok >= it.qty);
                        return { it, med, enough };
                      });
                      const normalTotal = itemChecks.reduce(
                        (sum, c) => sum + (c.med ? c.med.harga * c.it.qty : 0),
                        0
                      );
                      const hasCustom =
                        typeof pkg.hargaPaket === 'number' && pkg.hargaPaket > 0;
                      const finalPrice = hasCustom ? pkg.hargaPaket! : normalTotal;
                      const savings = hasCustom ? normalTotal - finalPrice : 0;
                      const allReady = itemChecks.every((c) => c.enough);
                      const shortCount = itemChecks.filter((c) => !c.enough).length;

                      return (
                        <tr
                          key={pkg.id}
                          className="align-top hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                            {pkg.kode}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {pkg.nama}
                            </p>
                            {pkg.keterangan && (
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {pkg.keterangan}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <ul className="space-y-1 text-xs">
                              {itemChecks.map(({ it, med, enough }) => (
                                <li
                                  key={it.obatId}
                                  className={
                                    enough
                                      ? 'text-slate-700 dark:text-slate-300'
                                      : 'font-semibold text-red-600 dark:text-red-400'
                                  }
                                >
                                  {med ? med.nama : it.nama} ×{it.qty}{' '}
                                  <span className="text-slate-400 font-normal">
                                    ({it.dosis})
                                  </span>
                                  {!enough && (
                                    <span className="ml-1 text-[11px]">
                                      {med ? `[stok: ${med.stok}]` : '[tidak ada]'}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            <span className={hasCustom && savings > 0 ? 'line-through' : ''}>
                              {formatRupiah(normalTotal)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <p className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                              {formatRupiah(finalPrice)}
                            </p>
                            {savings > 0 && (
                              <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                Hemat {formatRupiah(savings)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {allReady ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Siap
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {shortCount} kurang
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {canManage ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditPackage(pkg)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletePkgTarget(pkg)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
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
        </>
      )}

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

      <ConfirmModal
        open={canManage && Boolean(deletePkgTarget)}
        title="Hapus Paket Obat"
        description={`Yakin ingin menghapus paket "${deletePkgTarget?.nama}" (${deletePkgTarget?.kode})? Stok obat satuan tidak ikut terhapus.`}
        onConfirm={() => {
          if (canManage && deletePkgTarget) onDeletePackage(deletePkgTarget.id);
        }}
        onCancel={() => setDeletePkgTarget(null)}
      />
    </div>
  );
}
