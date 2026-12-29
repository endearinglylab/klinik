import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileDown,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Moon,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  AccentTheme,
  AppFontFamily,
  AppFontScale,
  ClinicDatabase,
  ClinicSettings,
  DashboardSectionId,
  StaffUser,
  TabId,
  ThemeMode,
  UserRole,
} from '../types';
import {
  ACCENT_THEMES,
  DASHBOARD_SECTION_LABELS,
  DEFAULT_DASHBOARD_SECTIONS,
  DEFAULT_LOGIN_BG,
  DEFAULT_NAV_ORDER,
  FONT_OPTIONS,
  FONT_SCALE_OPTIONS,
  IS_OFFLINE_STANDALONE,
  downloadTextFile,
  escapeCSV,
  extractDesaName,
  formatISOToID,
  formatRupiah,
  getTodayISO,
  getTransactionPaymentSummary,
  normalizeOrder,
  toTitleCase,
} from '../utils';
import { ConfirmModal, Modal } from './Modal';

interface PengaturanTabProps {
  db: ClinicDatabase;
  currentUser: StaffUser;
  onSaveSettings: (settings: ClinicSettings, opts?: { silent?: boolean }) => boolean;
  onMarkBackupDone: () => void;
  onRestoreDatabase: (raw: unknown) => boolean;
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

const NAV_TAB_LABELS: Record<TabId, string> = {
  dash: 'Dashboard',
  pasien: 'Data Pasien',
  rm: 'Pemeriksaan & RM',
  obat: 'Obat & Herbal',
  tindakan: 'Tindakan',
  kasir: 'Kasir',
  lap: 'Laporan Keuangan',
  kpi: 'Dashboard KPI',
  tv: 'Layar Antrean',
  set: 'Pengaturan',
};

function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return copy;
}

export function PengaturanTab({
  db,
  currentUser,
  onSaveSettings,
  onMarkBackupDone,
  onRestoreDatabase,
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

  const activeAccent: AccentTheme = db.settings.accentColor || 'emerald';
  const activeFont: AppFontFamily = db.settings.fontFamily || 'dm-sans';
  const activeScale: AppFontScale = db.settings.fontScale || 'md';
  const activeDashboardSections = useMemo(
    () =>
      normalizeOrder<DashboardSectionId>(
        db.settings.dashboardSections,
        DEFAULT_DASHBOARD_SECTIONS
      ),
    [db.settings.dashboardSections]
  );
  const activeNavOrder = useMemo(
    () => normalizeOrder<TabId>(db.settings.navOrder, DEFAULT_NAV_ORDER),
    [db.settings.navOrder]
  );

  const applyInstantAppearance = (patch: Partial<ClinicSettings>) => {
    onSaveSettings(
      {
        ...db.settings,
        nama: namaKlinik,
        info: infoKlinik,
        loginBg,
        ...patch,
      },
      { silent: true }
    );
  };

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
              onSaveSettings({
                ...db.settings,
                nama: namaKlinik,
                info: infoKlinik,
                tema,
                loginBg,
              })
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

      {/* Kustomisasi Tema, Font, Ukuran & Urutan Dashboard */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Palette className="mt-0.5 h-5 w-5 shrink-0 text-[#1b6b4a] dark:text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Kustomisasi Tema, Font, Ukuran &amp; Urutan Dashboard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perubahan langsung diterapkan dan tersimpan otomatis di perangkat ini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onSaveSettings({
                ...db.settings,
                nama: namaKlinik,
                info: infoKlinik,
                tema,
                loginBg,
                accentColor: 'emerald',
                fontFamily: 'dm-sans',
                fontScale: 'md',
                dashboardSections: [...DEFAULT_DASHBOARD_SECTIONS],
                navOrder: [...DEFAULT_NAV_ORDER],
              });
              onNotify('Tampilan, font, ukuran, dan urutan dikembalikan ke default.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Tampilan &amp; Urutan Default
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Mode Tema & Warna Aksen */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50 space-y-4">
            <div>
              <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                Mode Tema
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTema('light');
                    applyInstantAppearance({ tema: 'light' });
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    tema === 'light'
                      ? 'border-[#1b6b4a] bg-white text-[#1b6b4a] shadow-sm dark:border-emerald-400 dark:bg-slate-900 dark:text-emerald-300'
                      : 'border-slate-200 bg-transparent text-slate-600 hover:bg-white/70 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-900/60'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  Terang
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTema('dark');
                    applyInstantAppearance({ tema: 'dark' });
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    tema === 'dark'
                      ? 'border-[#1b6b4a] bg-white text-[#1b6b4a] shadow-sm dark:border-emerald-400 dark:bg-slate-900 dark:text-emerald-300'
                      : 'border-slate-200 bg-transparent text-slate-600 hover:bg-white/70 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-900/60'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Gelap
                </button>
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                Warna Aksen Aplikasi
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ACCENT_THEMES.map((opt) => {
                  const selected = activeAccent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyInstantAppearance({ accentColor: opt.id })}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-[#1b6b4a] bg-white text-slate-900 shadow-sm dark:border-emerald-400 dark:bg-slate-900 dark:text-slate-100'
                          : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: opt.primary }}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Jenis Font & Ukuran Teks */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50 space-y-4">
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Type className="h-3.5 w-3.5 text-[#1b6b4a] dark:text-emerald-400" />
                Jenis Font
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {FONT_OPTIONS.map((opt) => {
                  const selected = activeFont === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyInstantAppearance({ fontFamily: opt.id })}
                      style={{ fontFamily: opt.cssFamily }}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-[#1b6b4a] bg-white text-slate-900 shadow-sm dark:border-emerald-400 dark:bg-slate-900 dark:text-slate-100'
                          : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{opt.label}</div>
                        <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {opt.desc}
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#1b6b4a] dark:text-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                Ukuran Teks &amp; Skala Tampilan
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {FONT_SCALE_OPTIONS.map((opt) => {
                  const selected = activeScale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyInstantAppearance({ fontScale: opt.id })}
                      className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                        selected
                          ? 'border-[#1b6b4a] bg-white text-[#1b6b4a] shadow-sm dark:border-emerald-400 dark:bg-slate-900 dark:text-emerald-300'
                          : 'border-slate-200 bg-white/60 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div className="text-[10px] opacity-75 tabular-nums">{opt.percent}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 rounded-md border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                Pratinjau: <strong>{namaKlinik || 'Griya Medistra'}</strong> — Antrean A-01 · Rp 50.000 (hasil cetak tetap proporsional).
              </p>
            </div>
          </div>
        </div>

        {/* Urutan Seksi Dashboard & Urutan Menu Tab */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <LayoutGrid className="h-3.5 w-3.5 text-[#1b6b4a] dark:text-emerald-400" />
              Urutan Seksi Dashboard
            </div>
            <div className="space-y-1.5">
              {activeDashboardSections.map((secId, idx) => (
                <div
                  key={secId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {DASHBOARD_SECTION_LABELS[secId]}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        applyInstantAppearance({
                          dashboardSections: moveItem(activeDashboardSections, idx, -1),
                        })
                      }
                      aria-label={`Pindahkan ${DASHBOARD_SECTION_LABELS[secId]} ke atas`}
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeDashboardSections.length - 1}
                      onClick={() =>
                        applyInstantAppearance({
                          dashboardSections: moveItem(activeDashboardSections, idx, 1),
                        })
                      }
                      aria-label={`Pindahkan ${DASHBOARD_SECTION_LABELS[secId]} ke bawah`}
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <LayoutGrid className="h-3.5 w-3.5 text-[#1b6b4a] dark:text-emerald-400" />
              Urutan Menu Tab Navigasi
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {activeNavOrder.map((tabId, idx) => (
                <div
                  key={tabId}
                  className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {NAV_TAB_LABELS[tabId]}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        applyInstantAppearance({
                          navOrder: moveItem(activeNavOrder, idx, -1),
                        })
                      }
                      aria-label={`Geser tab ${NAV_TAB_LABELS[tabId]} ke kiri`}
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeNavOrder.length - 1}
                      onClick={() =>
                        applyInstantAppearance({
                          navOrder: moveItem(activeNavOrder, idx, 1),
                        })
                      }
                      aria-label={`Geser tab ${NAV_TAB_LABELS[tabId]} ke kanan`}
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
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
    </div>
  );
}
