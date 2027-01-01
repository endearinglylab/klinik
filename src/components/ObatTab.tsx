import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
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
import {
  Medicine,
  MedicinePackage,
  MedicinePackageItem,
  MedicineStockLog,
  StockLogType,
  Transaction,
} from '../types';
import {
  downloadTextFile,
  escapeCSV,
  formatISOToID,
  formatRupiah,
  getDaysUntilExpiry,
  getExpiryStatus,
  getTodayISO,
} from '../utils';
import { ConfirmModal, Modal } from './Modal';

interface ObatTabProps {
  medicines: Medicine[];
  stockLogs: MedicineStockLog[];
  medicinePackages: MedicinePackage[];
  transactions: Transaction[];
  canManage: boolean;
  onSaveMedicine: (payload: {
    id?: number;
    kode?: string;
    nama: string;
    satuan: string;
    harga: number;
    hargaProduksi?: number;
    tanggalInput?: string;
    batchNo?: string;
    expiredDate?: string;
    supplier?: string;
    stok: number;
  }) => boolean;
  onAddStock: (
    id: number,
    qty: number,
    keterangan?: string,
    tanggalISO?: string,
    meta?: { batchNo?: string; expiredDate?: string; supplier?: string }
  ) => boolean;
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
  stockLogs,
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
  const [subTab, setSubTab] = useState<'stok' | 'monitoring' | 'paket'>('stok');

  // Stok obat state
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [satuan, setSatuan] = useState('Strip');
  const [hargaProduksi, setHargaProduksi] = useState('');
  const [harga, setHarga] = useState('');
  const [tanggalInput, setTanggalInput] = useState(() => getTodayISO());
  const [batchNo, setBatchNo] = useState('');
  const [expiredDate, setExpiredDate] = useState('');
  const [supplier, setSupplier] = useState('');
  const [stok, setStok] = useState('');
  const [search, setSearch] = useState('');

  // Monitoring stok state
  const [monSearch, setMonSearch] = useState('');
  const [monStatus, setMonStatus] = useState<
    'all' | 'habis' | 'menipis' | 'aman' | 'ed' | 'soon_ed'
  >('all');
  const [logSearch, setLogSearch] = useState('');
  const [logJenis, setLogJenis] = useState<'all' | StockLogType>('all');

  // Stock modal
  const [stockTarget, setStockTarget] = useState<Medicine | null>(null);
  const [stockQty, setStockQty] = useState(10);
  const [stockDate, setStockDate] = useState(() => getTodayISO());
  const [stockBatch, setStockBatch] = useState('');
  const [stockExp, setStockExp] = useState('');
  const [stockSup, setStockSup] = useState('');
  const [stockNote, setStockNote] = useState('');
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

  const monStats = useMemo(() => {
    let totalUnit = 0;
    let totalModal = 0;
    let totalJual = 0;
    let habis = 0;
    let menipis = 0;
    let expired = 0;
    let soonExpired = 0;
    for (const m of medicines) {
      const s = Math.max(0, Number(m.stok) || 0);
      const hp = Math.max(0, Number(m.hargaProduksi) || 0);
      const hj = Math.max(0, Number(m.harga) || 0);
      totalUnit += s;
      totalModal += s * hp;
      totalJual += s * hj;
      if (s === 0) habis += 1;
      else if (s <= 5) menipis += 1;
      const expStatus = getExpiryStatus(m.expiredDate);
      if (expStatus === 'expired') expired += 1;
      else if (expStatus === 'soon') soonExpired += 1;
    }
    return {
      totalSku: medicines.length,
      totalUnit,
      totalModal,
      totalJual,
      estimasiMargin: totalJual - totalModal,
      habis,
      menipis,
      expired,
      soonExpired,
      perluRestok: habis + menipis,
      perhatianEd: expired + soonExpired,
    };
  }, [medicines]);

  const filteredMonitoring = useMemo(() => {
    const q = monSearch.trim().toLowerCase();
    return medicines.filter((m) => {
      const expStatus = getExpiryStatus(m.expiredDate);
      if (monStatus === 'habis' && m.stok !== 0) return false;
      if (monStatus === 'menipis' && !(m.stok > 0 && m.stok <= 5)) return false;
      if (monStatus === 'aman' && !(m.stok > 5)) return false;
      if (monStatus === 'ed' && expStatus !== 'expired') return false;
      if (monStatus === 'soon_ed' && expStatus !== 'soon' && expStatus !== 'expired')
        return false;
      if (!q) return true;
      return (
        m.nama.toLowerCase().includes(q) ||
        m.kode.toLowerCase().includes(q) ||
        (m.batchNo || '').toLowerCase().includes(q) ||
        (m.supplier || '').toLowerCase().includes(q) ||
        (m.tanggalInput || '').toLowerCase().includes(q)
      );
    });
  }, [medicines, monSearch, monStatus]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return (stockLogs || []).filter((l) => {
      if (logJenis !== 'all' && l.jenis !== logJenis) return false;
      if (!q) return true;
      return (
        l.namaObat.toLowerCase().includes(q) ||
        l.kodeObat.toLowerCase().includes(q) ||
        (l.keterangan || '').toLowerCase().includes(q) ||
        (l.oleh || '').toLowerCase().includes(q)
      );
    });
  }, [stockLogs, logSearch, logJenis]);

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

  // Live margin preview in form
  const draftHargaProd = Math.max(0, Number(hargaProduksi) || 0);
  const draftHargaJual = Math.max(0, Number(harga) || 0);
  const showMarginPreview = hargaProduksi.trim() !== '' || harga.trim() !== '';
  const draftMargin = draftHargaJual - draftHargaProd;
  const draftMarginPct =
    draftHargaProd > 0 ? Math.round((draftMargin / draftHargaProd) * 100) : null;

  const resetForm = () => {
    setEditId(undefined);
    setKode('');
    setNama('');
    setSatuan('Strip');
    setHargaProduksi('');
    setHarga('');
    setTanggalInput(getTodayISO());
    setBatchNo('');
    setExpiredDate('');
    setSupplier('');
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
      kode: kode.trim() || undefined,
      nama,
      satuan,
      harga: Number(harga) || 0,
      hargaProduksi: Number(hargaProduksi) || 0,
      tanggalInput: tanggalInput || getTodayISO(),
      batchNo: batchNo.trim() || undefined,
      expiredDate: expiredDate.trim() || undefined,
      supplier: supplier.trim() || undefined,
      stok: Number(stok) || 0,
    });
    if (ok) resetForm();
  };

  const handleEdit = (o: Medicine) => {
    setEditId(o.id);
    setKode(o.kode);
    setNama(o.nama);
    setSatuan(o.satuan || 'Strip');
    setHargaProduksi(
      typeof o.hargaProduksi === 'number' ? String(o.hargaProduksi) : ''
    );
    setHarga(String(o.harga));
    setTanggalInput(o.tanggalInput || getTodayISO());
    setBatchNo(o.batchNo || '');
    setExpiredDate(o.expiredDate || '');
    setSupplier(o.supplier || '');
    setStok(String(o.stok));
    setSubTab('stok');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openStockModal = (o: Medicine) => {
    setStockTarget(o);
    setStockQty(10);
    setStockDate(getTodayISO());
    setStockBatch(o.batchNo || '');
    setStockExp(o.expiredDate || '');
    setStockSup(o.supplier || '');
    setStockNote('');
  };

  const handleAddStockConfirm = () => {
    if (!stockTarget) return;
    const ok = onAddStock(
      stockTarget.id,
      stockQty,
      stockNote.trim() || undefined,
      stockDate || getTodayISO(),
      {
        batchNo: stockBatch.trim() || undefined,
        expiredDate: stockExp.trim() || undefined,
        supplier: stockSup.trim() || undefined,
      }
    );
    if (ok) setStockTarget(null);
  };

  const handleExportMonitoringCsv = () => {
    const headers = [
      'Kode Obat',
      'Nama Obat',
      'Satuan',
      'No. Batch',
      'Supplier',
      'Tanggal Input',
      'Tanggal Expired',
      'Harga Produksi',
      'Harga Jual',
      'Margin/Unit',
      'Stok',
      'Nilai Modal',
      'Nilai Jual',
      'Status Stok',
      'Status ED',
    ];
    const rows = filteredMonitoring.map((m) => {
      const hp = Math.max(0, Number(m.hargaProduksi) || 0);
      const hj = Math.max(0, Number(m.harga) || 0);
      const s = Math.max(0, Number(m.stok) || 0);
      const status = s === 0 ? 'Habis' : s <= 5 ? 'Menipis' : 'Aman';
      const expStatus = getExpiryStatus(m.expiredDate);
      const edLabel =
        expStatus === 'expired'
          ? 'Kadaluarsa'
          : expStatus === 'soon'
            ? 'Mendekati ED'
            : expStatus === 'safe'
              ? 'Aman'
              : '-';
      return [
        escapeCSV(m.kode),
        escapeCSV(m.nama),
        escapeCSV(m.satuan),
        escapeCSV(m.batchNo || '-'),
        escapeCSV(m.supplier || '-'),
        escapeCSV(m.tanggalInput ? formatISOToID(m.tanggalInput) : '-'),
        escapeCSV(m.expiredDate ? formatISOToID(m.expiredDate) : '-'),
        escapeCSV(hp),
        escapeCSV(hj),
        escapeCSV(hj - hp),
        escapeCSV(s),
        escapeCSV(s * hp),
        escapeCSV(s * hj),
        escapeCSV(status),
        escapeCSV(edLabel),
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    downloadTextFile(
      `monitoring-stok-obat-${getTodayISO()}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    onNotify?.('Laporan monitoring stok berhasil diunduh (CSV).', 'success');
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
      {/* Sub-navigation: Stok Obat & Herbal | Monitoring Stok | Paket Obat */}
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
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
          onClick={() => setSubTab('monitoring')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'monitoring'
              ? 'bg-[#1b6b4a] text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          Monitoring Stok
          {monStats.perluRestok > 0 && (
            <span
              className={`ml-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                subTab === 'monitoring'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
              }`}
            >
              {monStats.perluRestok}
            </span>
          )}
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
                {editId ? `Edit Item (${kode || '-'})` : 'Tambah Item Obat / Herbal'}
              </h2>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="oKode" className={labelCls}>
                    Kode Obat
                  </label>
                  <input
                    id="oKode"
                    type="text"
                    value={kode}
                    onChange={(e) => setKode(e.target.value.toUpperCase())}
                    placeholder="Otomatis (OBT-XXX)"
                    className={`${inputCls} font-mono uppercase`}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-2">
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
                  <label htmlFor="oTglInput" className={labelCls}>
                    Tanggal Input
                  </label>
                  <input
                    id="oTglInput"
                    type="date"
                    value={tanggalInput}
                    onChange={(e) => setTanggalInput(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="oHargaProd" className={labelCls}>
                    Harga Produksi / Modal (Rp)
                  </label>
                  <input
                    id="oHargaProd"
                    type="number"
                    min={0}
                    value={hargaProduksi}
                    onChange={(e) => setHargaProduksi(e.target.value)}
                    placeholder="6000"
                    className={`${inputCls} font-mono tabular-nums`}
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
                <div>
                  <label htmlFor="oBatch" className={labelCls}>
                    No. Batch
                  </label>
                  <input
                    id="oBatch"
                    type="text"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    placeholder="Contoh: B2601A"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="oExp" className={labelCls}>
                    Tanggal Kadaluarsa (ED)
                  </label>
                  <input
                    id="oExp"
                    type="date"
                    value={expiredDate}
                    onChange={(e) => setExpiredDate(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="oSupplier" className={labelCls}>
                    Nama Supplier / Distributor
                  </label>
                  <input
                    id="oSupplier"
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="Contoh: PT Kimia Farma / CV Herbal Nusantara"
                    className={inputCls}
                  />
                </div>
              </div>

              {showMarginPreview && (
                <div
                  className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
                    draftMargin < 0
                      ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300'
                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                  }`}
                >
                  <span className="tabular-nums">
                    Margin/unit:{' '}
                    <strong className="font-mono">
                      {formatRupiah(draftMargin)}
                    </strong>
                    {draftMarginPct !== null && (
                      <span className="ml-1.5 font-semibold">
                        ({draftMarginPct > 0 ? `+${draftMarginPct}` : draftMarginPct}%)
                      </span>
                    )}
                  </span>
                  {draftMargin < 0 ? (
                    <span className="font-semibold">
                      Peringatan: Harga jual lebih rendah dari harga produksi.
                    </span>
                  ) : (
                    <span className="text-emerald-700/80 dark:text-emerald-300/80 tabular-nums">
                      Estimasi nilai stok modal:{' '}
                      <strong className="font-mono">
                        {formatRupiah(draftHargaProd * Math.max(0, Number(stok) || 0))}
                      </strong>
                    </span>
                  )}
                </div>
              )}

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
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Obat / Herbal</th>
                    <th className="px-4 py-3">Tgl Input</th>
                    <th className="px-4 py-3 text-right">Harga Produksi</th>
                    <th className="px-4 py-3 text-right">Harga Jual</th>
                    <th className="px-4 py-3 text-right">Margin</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        Belum ada data obat / herbal.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((o) => {
                      const used = usedMedicineIds.has(o.id);
                      const hp = Math.max(0, Number(o.hargaProduksi) || 0);
                      const margin = o.harga - hp;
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
                          <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {o.kode}
                          </td>
                          <td className="px-4 py-3">
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {o.nama}
                              </span>{' '}
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                ({o.satuan})
                              </span>
                            </div>
                            {(o.batchNo || o.supplier || o.expiredDate) && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                                {o.batchNo && <span className="font-mono">Batch: {o.batchNo}</span>}
                                {o.supplier && <span>· {o.supplier}</span>}
                                {o.expiredDate && (
                                  <span
                                    className={
                                      getExpiryStatus(o.expiredDate) === 'expired'
                                        ? 'font-semibold text-red-600 dark:text-red-400'
                                        : getExpiryStatus(o.expiredDate) === 'soon'
                                          ? 'font-semibold text-amber-700 dark:text-amber-400'
                                          : ''
                                    }
                                  >
                                    · ED {formatISOToID(o.expiredDate)}
                                    {getExpiryStatus(o.expiredDate) === 'expired'
                                      ? ' (Kadaluarsa)'
                                      : getExpiryStatus(o.expiredDate) === 'soon'
                                        ? ` (${getDaysUntilExpiry(o.expiredDate)} hr)`
                                        : ''}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {o.tanggalInput ? formatISOToID(o.tanggalInput) : '-'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatRupiah(hp)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {formatRupiah(o.harga)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                              margin < 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {formatRupiah(margin)}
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
                                  onClick={() => openStockModal(o)}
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
      ) : subTab === 'monitoring' ? (
        <div className="space-y-5">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Item (SKU)
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {monStats.totalSku}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Unit Stok
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {monStats.totalUnit.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Nilai Modal Stok
              </p>
              <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatRupiah(monStats.totalModal)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Potensi Omzet &amp; Margin
              </p>
              <p className="mt-1 font-mono text-base font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                {formatRupiah(monStats.totalJual)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                Est. margin {formatRupiah(monStats.estimasiMargin)}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-1 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Perlu Restok / ED
              </p>
              <p
                className={`mt-1 font-display text-2xl font-bold tabular-nums ${
                  monStats.perluRestok > 0 || monStats.perhatianEd > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {monStats.perluRestok} / {monStats.perhatianEd}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {monStats.habis} habis · {monStats.menipis} menipis · {monStats.perhatianEd} ED/≤30hr
              </p>
            </div>
          </div>

          {/* Monitoring Stok Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Monitoring Valuasi &amp; Status Stok Obat
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredMonitoring.length} item ditampilkan · Pantau modal, harga jual, margin, batch, supplier, &amp; ED
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={monSearch}
                    onChange={(e) => setMonSearch(e.target.value)}
                    placeholder="Cari nama, kode, batch, supplier..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <select
                  value={monStatus}
                  onChange={(e) =>
                    setMonStatus(
                      e.target.value as
                        | 'all'
                        | 'habis'
                        | 'menipis'
                        | 'aman'
                        | 'ed'
                        | 'soon_ed'
                    )
                  }
                  aria-label="Filter status stok"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="all">Semua Status</option>
                  <option value="habis">Habis (0)</option>
                  <option value="menipis">Menipis (1–5)</option>
                  <option value="aman">Aman (&gt;5)</option>
                  <option value="soon_ed">Mendekati ED (≤30 hr) / ED</option>
                  <option value="ed">Sudah Kadaluarsa</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportMonitoringCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Obat &amp; Satuan</th>
                    <th className="px-4 py-3">Tgl Input</th>
                    <th className="px-4 py-3 text-right">Harga Produksi</th>
                    <th className="px-4 py-3 text-right">Harga Jual</th>
                    <th className="px-4 py-3 text-right">Margin/Unit</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3 text-right">Nilai Modal</th>
                    <th className="px-4 py-3 text-right">Nilai Jual</th>
                    <th className="px-4 py-3">Status</th>
                    {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMonitoring.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canManage ? 11 : 10}
                        className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        Tidak ada data obat yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredMonitoring.map((m) => {
                      const hp = Math.max(0, Number(m.hargaProduksi) || 0);
                      const hj = Math.max(0, Number(m.harga) || 0);
                      const s = Math.max(0, Number(m.stok) || 0);
                      const margin = hj - hp;
                      const nilaiModal = s * hp;
                      const nilaiJual = s * hj;
                      const statusLabel =
                        s === 0 ? 'Habis' : s <= 5 ? 'Menipis' : 'Aman';
                      const statusCls =
                        s === 0
                          ? 'text-red-700 dark:text-red-400'
                          : s <= 5
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400';

                      return (
                        <tr
                          key={m.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {m.kode}
                          </td>
                          <td className="px-4 py-3">
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {m.nama}
                              </span>{' '}
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                ({m.satuan})
                              </span>
                            </div>
                            {(m.batchNo || m.supplier || m.expiredDate) && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                                {m.batchNo && <span className="font-mono">Batch: {m.batchNo}</span>}
                                {m.supplier && <span>· {m.supplier}</span>}
                                {m.expiredDate && (
                                  <span
                                    className={
                                      getExpiryStatus(m.expiredDate) === 'expired'
                                        ? 'font-semibold text-red-600 dark:text-red-400'
                                        : getExpiryStatus(m.expiredDate) === 'soon'
                                          ? 'font-semibold text-amber-700 dark:text-amber-400'
                                          : ''
                                    }
                                  >
                                    · ED {formatISOToID(m.expiredDate)}
                                    {getExpiryStatus(m.expiredDate) === 'expired'
                                      ? ' (Kadaluarsa)'
                                      : getExpiryStatus(m.expiredDate) === 'soon'
                                        ? ` (${getDaysUntilExpiry(m.expiredDate)} hr)`
                                        : ''}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {m.tanggalInput ? formatISOToID(m.tanggalInput) : '-'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatRupiah(hp)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {formatRupiah(hj)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                              margin < 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {formatRupiah(margin)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {s}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {formatRupiah(nilaiModal)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {formatRupiah(nilaiJual)}
                          </td>
                          <td className={`px-4 py-3 text-xs font-semibold ${statusCls}`}>
                            {statusLabel}
                          </td>
                          {canManage && (
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openStockModal(m)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Stok
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Riwayat Mutasi Stok */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Riwayat Mutasi Stok
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredLogs.length} catatan · Otomatis tercatat saat input baru, restok, penyesuaian, dan pemeriksaan
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Cari obat, kode, catatan..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <select
                  value={logJenis}
                  onChange={(e) => setLogJenis(e.target.value as 'all' | StockLogType)}
                  aria-label="Filter jenis mutasi"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="all">Semua Jenis</option>
                  <option value="Stok Awal">Stok Awal</option>
                  <option value="Masuk">Masuk</option>
                  <option value="Keluar">Keluar</option>
                  <option value="Penyesuaian">Penyesuaian</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Obat</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3 text-right">Perubahan</th>
                    <th className="px-4 py-3 text-center">Stok</th>
                    <th className="px-4 py-3">Catatan</th>
                    <th className="px-5 py-3">Oleh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        Belum ada riwayat mutasi stok.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.slice(0, 150).map((log) => {
                      const jenisCls =
                        log.jenis === 'Masuk' || log.jenis === 'Stok Awal'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : log.jenis === 'Keluar'
                            ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
                      const deltaText =
                        log.qty > 0 ? `+${log.qty}` : `${log.qty}`;
                      const deltaCls =
                        log.qty > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : log.qty < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-600 dark:text-slate-400';

                      return (
                        <tr
                          key={log.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {log.tanggalISO ? formatISOToID(log.tanggalISO) : '-'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {log.kodeObat}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {log.namaObat}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${jenisCls}`}
                            >
                              {log.jenis}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${deltaCls}`}
                          >
                            {deltaText}
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {log.stokSebelum} → <strong className="text-slate-900 dark:text-slate-100">{log.stokSesudah}</strong>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                            {log.keterangan || '-'}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {log.oleh || '-'}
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
        <div className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Kode: <strong className="font-mono">{stockTarget?.kode}</strong> · Stok saat ini:{' '}
            <strong>{stockTarget?.stok ?? 0}</strong> {stockTarget?.satuan || 'Strip'}
          </p>
          <div>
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
          </div>
          <div>
            <label htmlFor="tambahStokDate" className={labelCls}>
              Tanggal Masuk
            </label>
            <input
              id="tambahStokDate"
              type="date"
              value={stockDate}
              onChange={(e) => setStockDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tambahStokBatch" className={labelCls}>
                No. Batch
              </label>
              <input
                id="tambahStokBatch"
                type="text"
                value={stockBatch}
                onChange={(e) => setStockBatch(e.target.value)}
                placeholder="Contoh: B2605A"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="tambahStokExp" className={labelCls}>
                Tanggal Expired (ED)
              </label>
              <input
                id="tambahStokExp"
                type="date"
                value={stockExp}
                onChange={(e) => setStockExp(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="tambahStokSup" className={labelCls}>
              Supplier / Distributor
            </label>
            <input
              id="tambahStokSup"
              type="text"
              value={stockSup}
              onChange={(e) => setStockSup(e.target.value)}
              placeholder="Contoh: PT Kimia Farma"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="tambahStokNote" className={labelCls}>
              Catatan
            </label>
            <input
              id="tambahStokNote"
              type="text"
              value={stockNote}
              onChange={(e) => setStockNote(e.target.value)}
              placeholder="Contoh: Restok supplier / No. faktur"
              className={inputCls}
            />
          </div>
        </div>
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
