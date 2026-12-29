import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileDown,
  Image as ImageIcon,
  KeyRound,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ClinicDatabase,
  ClinicSettings,
  StaffUser,
  ThemeMode,
  UserRole,
} from '../types';
import {
  DEFAULT_LOGIN_BG,
  IS_OFFLINE_STANDALONE,
  downloadTextFile,
  escapeCSV,
  extractDesaName,
  formatISOToID,
  formatRupiah,
  getTodayISO,
  getTransactionPaymentSummary,
  toTitleCase,
} from '../utils';
import { ConfirmModal, Modal } from './Modal';

interface PengaturanTabProps {
  db: ClinicDatabase;
  currentUser: StaffUser;
  onSaveSettings: (settings: ClinicSettings) => boolean;
  onMarkBackupDone: () => void;
  onRestoreDatabase: (raw: unknown) => boolean;
  onResetSeed: () => boolean;
  onResetOperational: () => boolean;
  onAddUser: (payload: {
    nama: string;
    role: UserRole;
    username: string;
    pin: string;
  }) => boolean;
  onUpdateUser: (payload: {
    id: number;
    nama: string;
    username: string;
    role: UserRole;
  }) => boolean;
  onDeleteUser: (id: number) => boolean;
  onOpenPinModal: (targetUser: StaffUser) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ALL_ROLES: UserRole[] = [
  'Admin',
  'Dokter',
  'Apoteker',
  'Kasir',
  'Resepsionis',
];

const ROLE_ORDER: Record<UserRole, number> = {
  Admin: 1,
  Dokter: 2,
  Apoteker: 3,
  Kasir: 4,
  Resepsionis: 5,
};

export function PengaturanTab({
  db,
  currentUser,
  onSaveSettings,
  onMarkBackupDone,
  onRestoreDatabase,
  onResetSeed,
  onResetOperational,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onOpenPinModal,
  onNotify,
}: PengaturanTabProps) {
  const [namaKlinik, setNamaKlinik] = useState(db.settings.nama);
  const [infoKlinik, setInfoKlinik] = useState(db.settings.info);
  const [tema, setTema] = useState<ThemeMode>(db.settings.tema);
  const [loginBg, setLoginBg] = useState<string>(
    db.settings.loginBg || DEFAULT_LOGIN_BG
  );
  const [bgPreviewFailed, setBgPreviewFailed] = useState(false);

  useEffect(() => {
    setNamaKlinik(db.settings.nama);
    setInfoKlinik(db.settings.info);
    setTema(db.settings.tema);
    setLoginBg(db.settings.loginBg || DEFAULT_LOGIN_BG);
    setBgPreviewFailed(false);
  }, [db.settings]);

  const handleLoginBgUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar (JPG, PNG, atau WebP).', 'error');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawDataUrl = String(ev.target?.result || '');
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1400;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setLoginBg(rawDataUrl);
          setBgPreviewFailed(false);
          onNotify('Foto dipilih. Klik Simpan Pengaturan untuk menerapkan.', 'info');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setLoginBg(compressed);
        setBgPreviewFailed(false);
        onNotify('Foto latar belakang siap. Klik Simpan Pengaturan untuk menerapkan.', 'info');
      };
      img.onerror = () => {
        onNotify('Gagal membaca file gambar.', 'error');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Tambah akun
  const [regNama, setRegNama] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('Resepsionis');
  const [regUser, setRegUser] = useState('');
  const [regPin, setRegPin] = useState('');

  // Filter & sort akun
  const [filterRole, setFilterRole] = useState('');
  const [sortBy, setSortBy] = useState<'urutan_asc' | 'urutan_desc' | 'role' | 'nama'>(
    'urutan_asc'
  );

  // Edit akun modal
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [editUserNama, setEditUserNama] = useState('');
  const [editUserUsername, setEditUserUsername] = useState('');
  const [editUserRole, setEditUserRole] = useState<UserRole>('Resepsionis');

  const [deleteUserTarget, setDeleteUserTarget] = useState<StaffUser | null>(null);
  const [confirmResetSeed, setConfirmResetSeed] = useState(false);
  const [confirmResetOps, setConfirmResetOps] = useState(false);

  const today = getTodayISO();
  const omzetHari = useMemo(
    () =>
      db.transaksi.reduce((sum, t) => {
        const pay = getTransactionPaymentSummary(t);
        if (pay.entries.length > 0) {
          return (
            sum +
            pay.entries
              .filter((e) => (e.tanggalISO || t.isoDate) === today)
              .reduce((s, e) => s + e.nominal, 0)
          );
        }
        return t.isoDate === today ? sum + pay.terbayar : sum;
      }, 0),
    [db.transaksi, today]
  );
  const omzetTotal = useMemo(
    () => db.transaksi.reduce((s, t) => s + getTransactionPaymentSummary(t).terbayar, 0),
    [db.transaksi]
  );
  const totalBon = useMemo(
    () => db.transaksi.reduce((s, t) => s + getTransactionPaymentSummary(t).sisa, 0),
    [db.transaksi]
  );

  const topDiseases = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of db.rm) {
      const lines = (r.a || '')
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        map.set('Belum diisi', (map.get('Belum diisi') || 0) + 1);
      } else {
        for (const diag of lines) {
          map.set(diag, (map.get(diag) || 0) + 1);
        }
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [db.rm]);

  const desaCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of db.pasien) {
      const desa = extractDesaName(p);
      map.set(desa, (map.get(desa) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [db.pasien]);

  const filteredUsers = useMemo(() => {
    const base = db.users.filter((u) => !filterRole || u.role === filterRole);
    return [...base].sort((a, b) => {
      if (sortBy === 'urutan_desc') return b.id - a.id;
      if (sortBy === 'role')
        return (ROLE_ORDER[a.role] || 99) - (ROLE_ORDER[b.role] || 99) || a.id - b.id;
      if (sortBy === 'nama') return a.nama.localeCompare(b.nama);
      return a.id - b.id;
    });
  }, [db.users, filterRole, sortBy]);

  const handleBackupJSON = () => {
    const todayISO = getTodayISO();
    const snapshot = {
      ...db,
      settings: {
        ...db.settings,
        lastBackupISO: todayISO,
      },
    };
    downloadTextFile(
      `backup_griya_medistra_${todayISO}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json'
    );
    onMarkBackupDone();
    onNotify('Backup data (.JSON) berhasil diunduh.', 'success');
  };

  const handleRestoreFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        onRestoreDatabase(parsed);
      } catch {
        onNotify('File backup JSON tidak valid.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCSV = () => {
    const rows = [
      ['No Nota', 'Tanggal', 'Pasien', 'Rincian', 'Subtotal', 'Diskon', 'Total', 'Metode', 'Status'].join(','),
      ...db.transaksi.map((t) =>
        [
          escapeCSV(t.nota),
          escapeCSV(t.tgl),
          escapeCSV(t.nama),
          escapeCSV(t.rincian),
          t.subtotal,
          t.diskon,
          t.total,
          escapeCSV(t.metode),
          escapeCSV(t.status),
        ].join(',')
      ),
    ].join('\n');
    downloadTextFile(
      `laporan_keuangan_${getTodayISO()}.csv`,
      rows,
      'text/csv;charset=utf-8;'
    );
    onNotify('Laporan keuangan CSV berhasil diunduh.', 'success');
  };

  const handleAddAccount = () => {
    const ok = onAddUser({
      nama: regNama,
      role: regRole,
      username: regUser,
      pin: regPin,
    });
    if (ok) {
      setRegNama('');
      setRegUser('');
      setRegPin('');
    }
  };

  const openEditUser = (u: StaffUser) => {
    setEditingUser(u);
    setEditUserNama(u.nama);
    setEditUserUsername(u.username);
    setEditUserRole(u.role);
  };

  const handleSaveEditUser = () => {
    if (!editingUser) return;
    const ok = onUpdateUser({
      id: editingUser.id,
      nama: editUserNama,
      username: editUserUsername,
      role: editUserRole,
    });
    if (ok) setEditingUser(null);
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      {/* Identitas Klinik & Backup */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Identitas Klinik &amp; Tampilan
        </h2>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <label htmlFor="setNamaKlinik" className={labelCls}>
              Nama Klinik
            </label>
            <input
              id="setNamaKlinik"
              type="text"
              value={namaKlinik}
              onChange={(e) => setNamaKlinik(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="setTema" className={labelCls}>
              Tema Aplikasi
            </label>
            <select
              id="setTema"
              value={tema}
              onChange={(e) =>
                setTema(e.target.value === 'dark' ? 'dark' : 'light')
              }
              className={inputCls}
            >
              <option value="light">Terang (Default)</option>
              <option value="dark">Gelap (Slate)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="setInfoKlinik" className={labelCls}>
              Alamat &amp; Kontak
            </label>
            <input
              id="setInfoKlinik"
              type="text"
              value={infoKlinik}
              onChange={(e) => setInfoKlinik(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        {/* Foto Latar Belakang Login */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-gradient-to-br from-[#0b2e21] to-slate-900 sm:w-56 dark:border-slate-700">
              {!bgPreviewFailed && loginBg ? (
                <img
                  src={loginBg}
                  alt="Pratinjau latar belakang login"
                  referrerPolicy="no-referrer"
                  onError={() => setBgPreviewFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-100/80">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(15, 76, 53, 0.42) 0%, rgba(15, 23, 42, 0.52) 100%)',
                }}
              />
            </div>

            <div className="flex-1 space-y-2.5">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Foto Latar Belakang Menu Login
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Unggah foto gedung klinik (JPG, PNG, atau WebP). Gambar otomatis dikompres agar ringan di penyimpanan browser.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0">
                  <ImageIcon className="h-3.5 w-3.5" />
                  Ubah Foto Latar
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLoginBgUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  disabled={loginBg === DEFAULT_LOGIN_BG}
                  onClick={() => {
                    setLoginBg(DEFAULT_LOGIN_BG);
                    setBgPreviewFailed(false);
                    onNotify('Foto dikembalikan ke bawaan. Klik Simpan Pengaturan untuk menerapkan.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Pakai Foto Bawaan
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              onSaveSettings({ nama: namaKlinik, info: infoKlinik, tema, loginBg })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
          >
            <Save className="h-3.5 w-3.5" />
            Simpan Pengaturan
          </button>
          <button
            type="button"
            onClick={handleBackupJSON}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Backup Data (.JSON)
          </button>
          {!IS_OFFLINE_STANDALONE && (
            <a
              href="./griya-medistra-offline.html"
              download="Griya-Medistra-Offline.html"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-[#0f4c35] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" />
              Unduh Offline (.HTML)
            </a>
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0">
            <Upload className="h-3.5 w-3.5" />
            Restore Backup (.JSON)
            <input
              type="file"
              accept=".json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => setConfirmResetOps(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Antrean, Kasir &amp; Keuangan
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetSeed(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Data Contoh
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Status Backup Terakhir:{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {db.settings.lastBackupISO
              ? formatISOToID(db.settings.lastBackupISO)
              : 'Belum pernah dibackup'}
          </strong>
          {' '}— disarankan mengunduh Backup JSON minimal 7 hari sekali.
        </p>
      </div>

      {/* Ringkasan Keuangan Cepat */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Ringkasan Keuangan
          </h3>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Pendapatan Lunas Hari Ini
            </div>
            <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatRupiah(omzetHari)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Pendapatan Lunas
            </div>
            <div className="mt-1 font-display text-xl font-bold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
              {formatRupiah(omzetTotal)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Tagihan BON / Belum Lunas
            </div>
            <div className="mt-1 font-display text-xl font-bold text-red-600 dark:text-red-400 tabular-nums">
              {formatRupiah(totalBon)}
            </div>
          </div>
        </div>
      </div>

      {/* Penyakit Terbanyak & Sebaran Desa */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Laporan Penyakit Terbanyak
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-2.5">Diagnosa / Penyakit (A)</th>
                  <th className="w-28 px-5 py-2.5 text-right">Kasus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {topDiseases.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      Belum ada data rekam medis.
                    </td>
                  </tr>
                ) : (
                  topDiseases.map(([diag, count]) => (
                    <tr key={diag}>
                      <td className="px-5 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                        {diag}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs font-bold tabular-nums">
                        {count}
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
              Jumlah Pasien per Desa / Wilayah
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-2.5">Desa / Wilayah</th>
                  <th className="w-28 px-5 py-2.5 text-right">Pasien</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {desaCounts.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      Belum ada data pasien.
                    </td>
                  </tr>
                ) : (
                  desaCounts.map(([desa, count]) => (
                    <tr key={desa}>
                      <td className="px-5 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                        {desa}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs font-bold tabular-nums">
                        {count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Manajemen Akun */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Manajemen Akun Staf
        </h3>

        <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="mb-3 text-xs font-bold text-slate-700 dark:text-slate-300">
            Tambah Akun Baru
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="regNama" className={labelCls}>
                Nama Lengkap *
              </label>
              <input
                id="regNama"
                type="text"
                value={regNama}
                onChange={(e) => setRegNama(toTitleCase(e.target.value))}
                placeholder="dr. Budi Santoso"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="regRole" className={labelCls}>
                Role / Jabatan
              </label>
              <select
                id="regRole"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as UserRole)}
                className={inputCls}
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="regUser" className={labelCls}>
                Username *
              </label>
              <input
                id="regUser"
                type="text"
                value={regUser}
                onChange={(e) => setRegUser(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="budisantoso"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="regPin" className={labelCls}>
                PIN (min. 4 angka) *
              </label>
              <input
                id="regPin"
                type="password"
                inputMode="numeric"
                value={regPin}
                onChange={(e) => setRegPin(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddAccount}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Akun Baru
          </button>
        </div>

        {/* Filter & Sort */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="filterUserRole" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Filter Role
            </label>
            <select
              id="filterUserRole"
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Semua Role</option>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="sortUserBy" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Urutkan
            </label>
            <select
              id="sortUserBy"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'urutan_asc' | 'urutan_desc' | 'role' | 'nama'
                )
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="urutan_asc">Urutan Daftar (Lama → Baru)</option>
              <option value="urutan_desc">Urutan Daftar (Baru → Lama)</option>
              <option value="role">Berdasarkan Role</option>
              <option value="nama">Nama (A → Z)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="w-12 px-4 py-2.5">No.</th>
                <th className="px-4 py-2.5">Username</th>
                <th className="px-4 py-2.5">Nama</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Tgl Daftar</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada akun pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u, idx) => (
                  <tr key={u.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 text-xs text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {u.username}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {u.nama}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-[#1b6b4a] dark:text-emerald-400">
                      {u.role}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {u.tglDaftar ? formatISOToID(u.tglDaftar) : 'Bawaan'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPinModal(u)}
                          className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset PIN
                        </button>
                        <button
                          type="button"
                          disabled={u.id === currentUser.id}
                          onClick={() => setDeleteUserTarget(u)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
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

      {/* Modal Edit Akun */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit Akun Pengguna"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveEditUser}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Simpan Perubahan
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="editUserNama" className={labelCls}>
              Nama Lengkap *
            </label>
            <input
              id="editUserNama"
              type="text"
              value={editUserNama}
              onChange={(e) => setEditUserNama(toTitleCase(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="editUserUsername" className={labelCls}>
              Username *
            </label>
            <input
              id="editUserUsername"
              type="text"
              value={editUserUsername}
              onChange={(e) =>
                setEditUserUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))
              }
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="editUserRole" className={labelCls}>
              Role / Jabatan
            </label>
            <select
              id="editUserRole"
              value={editUserRole}
              onChange={(e) => setEditUserRole(e.target.value as UserRole)}
              className={inputCls}
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        title="Hapus Akun Staf"
        description={`Yakin ingin menghapus akun ${deleteUserTarget?.nama} (${deleteUserTarget?.username})?`}
        onConfirm={() => {
          if (deleteUserTarget) onDeleteUser(deleteUserTarget.id);
        }}
        onCancel={() => setDeleteUserTarget(null)}
      />

      <ConfirmModal
        open={confirmResetOps}
        title="Reset Antrean, Kasir & Keuangan"
        description="Data Antrean, Kasir & Tagihan, serta Laporan Keuangan akan dikosongkan. Data Pasien, Rekam Medis, Stok Obat & Herbal, Akun Staf, Pengaturan, dan Kode ICD-10 tetap aman tersimpan. Disarankan Backup JSON terlebih dahulu. Lanjutkan?"
        confirmLabel="Ya, Reset Operasional"
        onConfirm={onResetOperational}
        onCancel={() => setConfirmResetOps(false)}
      />

      <ConfirmModal
        open={confirmResetSeed}
        title="Reset ke Data Contoh Awal"
        description="Seluruh data pasien, rekam medis, obat, dan transaksi saat ini akan diganti dengan data contoh awal, dan antrean dashboard akan dikosongkan. Lanjutkan?"
        confirmLabel="Ya, Reset Data"
        onConfirm={onResetSeed}
        onCancel={() => setConfirmResetSeed(false)}
      />
    </div>
  );
}
