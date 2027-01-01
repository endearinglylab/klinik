import { useMemo, useState } from 'react';
import { FileSignature, Pencil, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import {
  ArchivedLetter,
  ArchivedLetterType,
  ClinicSettings,
  MedicalRecord,
  Patient,
  PrintPayload,
  ProcedureItem,
  StaffUser,
} from '../types';
import { formatRupiah } from '../utils';
import { InformedConsentModal } from './InformedConsentModal';
import { ConfirmModal } from './Modal';

interface TindakanTabProps {
  settings: ClinicSettings;
  staffUsers: StaffUser[];
  currentUser: StaffUser;
  patients: Patient[];
  procedures: ProcedureItem[];
  records: MedicalRecord[];
  canManage: boolean;
  onSaveProcedure: (payload: {
    id?: number;
    kode?: string;
    nama: string;
    kategori: string;
    harga: number;
    keterangan?: string;
  }) => { ok: boolean; item?: ProcedureItem };
  onDeleteProcedure: (id: number) => boolean;
  onPrint: (payload: PrintPayload) => void;
  onArchiveLetter?: (entry: {
    jenis: ArchivedLetterType;
    nomorSurat: string;
    tanggalSuratISO: string;
    pasienId: number;
    noRM: string;
    namaPasien: string;
    judul: string;
    payload: ArchivedLetter['payload'];
  }) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_CATEGORIES = [
  'Cek Lab Cepat',
  'Tindakan Medis',
  'Terapi',
  'Konsultasi Khusus',
  'Lainnya',
];

export function TindakanTab({
  settings,
  staffUsers,
  currentUser,
  patients,
  procedures,
  records,
  canManage,
  onSaveProcedure,
  onDeleteProcedure,
  onPrint,
  onArchiveLetter,
  onNotify,
}: TindakanTabProps) {
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState('Cek Lab Cepat');
  const [harga, setHarga] = useState<number>(25000);
  const [keterangan, setKeterangan] = useState('');
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ProcedureItem | null>(null);
  const [consentProc, setConsentProc] = useState<ProcedureItem | null>(null);

  const usageStats = useMemo(() => {
    const map = new Map<string, { qty: number; omzet: number }>();
    for (const r of records) {
      for (const t of r.tindakanItems || []) {
        const key = (t.nama || '').trim().toLowerCase();
        if (!key) continue;
        const cur = map.get(key) || { qty: 0, omzet: 0 };
        const qty = Number(t.qty) || 1;
        const sub = Number(t.sub) || (Number(t.harga) || 0) * qty;
        cur.qty += qty;
        cur.omzet += sub;
        map.set(key, cur);
      }
    }
    return map;
  }, [records]);

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const p of procedures) {
      if (p.kategori) set.add(p.kategori);
    }
    return Array.from(set);
  }, [procedures]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return procedures.filter((p) => {
      if (filterKategori && p.kategori !== filterKategori) return false;
      if (!q) return true;
      return (
        p.nama.toLowerCase().includes(q) ||
        p.kode.toLowerCase().includes(q) ||
        p.kategori.toLowerCase().includes(q) ||
        (p.keterangan || '').toLowerCase().includes(q)
      );
    });
  }, [procedures, search, filterKategori]);

  const resetForm = () => {
    setEditId(undefined);
    setKode('');
    setNama('');
    setKategori('Cek Lab Cepat');
    setHarga(25000);
    setKeterangan('');
  };

  const handleSave = () => {
    const res = onSaveProcedure({
      id: editId,
      kode,
      nama,
      kategori,
      harga,
      keterangan,
    });
    if (res.ok) resetForm();
  };

  const handleEdit = (p: ProcedureItem) => {
    setEditId(p.id);
    setKode(p.kode);
    setNama(p.nama);
    setKategori(p.kategori);
    setHarga(p.harga);
    setKeterangan(p.keterangan || '');
  };

  const totalTindakanDipakai = useMemo(
    () => Array.from(usageStats.values()).reduce((s, v) => s + v.qty, 0),
    [usageStats]
  );
  const totalOmzetTindakan = useMemo(
    () => Array.from(usageStats.values()).reduce((s, v) => s + v.omzet, 0),
    [usageStats]
  );

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      {/* KPI Ringkas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Layanan / Tindakan
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {procedures.length}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Siap dipilih saat pemeriksaan
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Tindakan Tercatat
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totalTindakanDipakai}x
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Dari seluruh rekam medis
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Nilai Tindakan
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
            {formatRupiah(totalOmzetTindakan)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cek lab cepat, tindakan &amp; terapi
          </div>
        </div>
      </div>

      {/* Form Tambah / Edit Tindakan */}
      {canManage ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {editId ? `Edit Tindakan (${kode})` : 'Tambah Katalog Tindakan / Cek Cepat'}
          </h2>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
            <div className="md:col-span-2">
              <label htmlFor="tndKode" className={labelCls}>
                Kode (Opsional)
              </label>
              <input
                id="tndKode"
                type="text"
                value={kode}
                onChange={(e) => setKode(e.target.value.toUpperCase())}
                placeholder="Otomatis"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="md:col-span-4">
              <label htmlFor="tndNama" className={labelCls}>
                Nama Tindakan / Layanan *
              </label>
              <input
                id="tndNama"
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Cek Asam Urat, Cek Gula Darah..."
                className={inputCls}
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="tndKategori" className={labelCls}>
                Kategori
              </label>
              <input
                id="tndKategori"
                type="text"
                list="tndKategoriList"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                placeholder="Cek Lab Cepat"
                className={inputCls}
              />
              <datalist id="tndKategoriList">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="tndHarga" className={labelCls}>
                Tarif Standar (Rp) *
              </label>
              <input
                id="tndHarga"
                type="number"
                min={0}
                value={harga}
                onChange={(e) => setHarga(Math.max(0, Number(e.target.value) || 0))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div className="md:col-span-12">
              <label htmlFor="tndKet" className={labelCls}>
                Keterangan / Catatan (Opsional)
              </label>
              <input
                id="tndKet"
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Termasuk strip tes & jarum lancet"
                className={inputCls}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              {editId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {editId ? 'Simpan Perubahan' : 'Tambah Tindakan'}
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
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          Mode lihat saja. Penambahan, perubahan, dan penghapusan katalog tindakan hanya dilakukan oleh <strong>Admin</strong>.
        </div>
      )}

      {/* Daftar Katalog */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Daftar Katalog Tindakan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filtered.length} dari {procedures.length} layanan
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tindakan..."
                className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Nama Tindakan</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3 text-right">Tarif Standar</th>
                <th className="px-4 py-3 text-right">Dipakai</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    Belum ada tindakan yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const st = usageStats.get(p.nama.trim().toLowerCase());
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        {p.kode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {p.nama}
                        </div>
                        {p.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {p.keterangan}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {p.kategori}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-[#1b6b4a] dark:text-emerald-400 whitespace-nowrap tabular-nums">
                        {formatRupiah(p.harga)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {st ? `${st.qty}x` : '0x'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setConsentProc(p)}
                            title="Buat Surat Informed Consent untuk tindakan ini"
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-[#0f4c35] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0"
                          >
                            <FileSignature className="h-3.5 w-3.5" />
                            Informed Consent
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEdit(p)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus
                              </button>
                            </>
                          )}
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

      <InformedConsentModal
        open={Boolean(consentProc)}
        onClose={() => setConsentProc(null)}
        settings={settings}
        staffUsers={staffUsers}
        currentUser={currentUser}
        patients={patients}
        procedures={procedures}
        records={records}
        initialProcedure={consentProc}
        onPrint={onPrint}
        onArchiveLetter={onArchiveLetter}
        onNotify={onNotify}
      />

      <ConfirmModal
        open={canManage && Boolean(deleteTarget)}
        title="Hapus Tindakan dari Katalog"
        description={`Yakin ingin menghapus tindakan "${deleteTarget?.nama}"? Riwayat rekam medis lama tetap aman.`}
        confirmLabel="Ya, Hapus"
        onConfirm={() => {
          if (canManage && deleteTarget) onDeleteProcedure(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
