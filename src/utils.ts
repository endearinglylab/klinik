import {
  AccentTheme,
  AppFontFamily,
  AppFontScale,
  ArchivedLetter,
  ArchivedLetterType,
  ClinicDatabase,
  DashboardSectionId,
  ExpenseCategory,
  ExpenseEntry,
  MedicalRecord,
  Medicine,
  MedicinePackage,
  MedicinePackageItem,
  MedicineStockLog,
  Patient,
  PaymentEntry,
  ProcedureItem,
  QueueItem,
  ServiceFeeType,
  SinglePaymentMethod,
  StockLogType,
  TabId,
  Transaction,
} from './types';

export const DEFAULT_DASHBOARD_SECTIONS: DashboardSectionId[] = [
  'kpi',
  'form_antrean',
  'daftar_antrean',
  'followup',
];

export const DEFAULT_NAV_ORDER: TabId[] = [
  'dash',
  'pasien',
  'rm',
  'obat',
  'tindakan',
  'kasir',
  'lap',
  'kpi',
  'tv',
  'set',
];

export const ACCENT_THEMES: Array<{
  id: AccentTheme;
  label: string;
  primary: string;
  dark: string;
}> = [
  { id: 'emerald', label: 'Hijau Klinik', primary: '#1b6b4a', dark: '#0f4c35' },
  { id: 'blue', label: 'Biru Medis', primary: '#1d4ed8', dark: '#1e3a8a' },
  { id: 'teal', label: 'Toska', primary: '#0f766e', dark: '#115e59' },
  { id: 'indigo', label: 'Indigo', primary: '#4338ca', dark: '#312e81' },
  { id: 'rose', label: 'Rose', primary: '#be123c', dark: '#881337' },
  { id: 'amber', label: 'Amber', primary: '#b45309', dark: '#78350f' },
];

export const FONT_OPTIONS: Array<{
  id: AppFontFamily;
  label: string;
  desc: string;
  cssFamily: string;
}> = [
  { id: 'dm-sans', label: 'DM Sans', desc: 'Bersih & modern (Default)', cssFamily: '"DM Sans", system-ui, sans-serif' },
  { id: 'plus-jakarta', label: 'Plus Jakarta Sans', desc: 'Geometris & tegas', cssFamily: '"Plus Jakarta Sans", system-ui, sans-serif' },
  { id: 'inter', label: 'Inter', desc: 'Jelas untuk tabel & angka', cssFamily: '"Inter", system-ui, sans-serif' },
  { id: 'nunito', label: 'Nunito', desc: 'Ramah & membulat', cssFamily: '"Nunito", system-ui, sans-serif' },
  { id: 'system', label: 'Font Sistem', desc: 'Ringan & cepat (offline)', cssFamily: 'system-ui, -apple-system, sans-serif' },
];

export const FONT_SCALE_OPTIONS: Array<{
  id: AppFontScale;
  label: string;
  percent: string;
}> = [
  { id: 'sm', label: 'Kecil', percent: '90%' },
  { id: 'md', label: 'Normal', percent: '100%' },
  { id: 'lg', label: 'Besar', percent: '110%' },
  { id: 'xl', label: 'Ekstra Besar', percent: '120%' },
];

export const DASHBOARD_SECTION_LABELS: Record<DashboardSectionId, string> = {
  kpi: 'Ringkasan KPI Harian',
  form_antrean: 'Form Tambah Antrean',
  daftar_antrean: 'Daftar Antrean Harian',
  followup: 'Pengingat Kontrol Ulang',
};

export function normalizeOrder<T extends string>(raw: unknown, defaults: readonly T[]): T[] {
  const valid = new Set<T>(defaults);
  const result: T[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && valid.has(item as T) && !result.includes(item as T)) {
        result.push(item as T);
      }
    }
  }
  for (const def of defaults) {
    if (!result.includes(def)) {
      result.push(def);
    }
  }
  return result;
}

export const SERVICE_FEE_PRESETS: Record<Exclude<ServiceFeeType, 'Lainnya'>, number> = {
  Reguler: 50000,
  Online: 400000,
};

export function inferServiceFeeType(
  biayaJasa: number,
  explicit?: ServiceFeeType
): ServiceFeeType {
  if (explicit === 'Reguler' || explicit === 'Online' || explicit === 'Lainnya') {
    return explicit;
  }
  if (biayaJasa === SERVICE_FEE_PRESETS.Reguler) return 'Reguler';
  if (biayaJasa === SERVICE_FEE_PRESETS.Online) return 'Online';
  return 'Lainnya';
}

export function calculateBMI(
  tbStr?: string,
  bbStr?: string
): { value: number; formatted: string; category: string } | null {
  const tb = parseFloat(String(tbStr || '').replace(',', '.'));
  const bb = parseFloat(String(bbStr || '').replace(',', '.'));
  if (!Number.isFinite(tb) || !Number.isFinite(bb) || tb <= 30 || bb <= 1) {
    return null;
  }
  const heightM = tb / 100;
  const value = bb / (heightM * heightM);
  if (!Number.isFinite(value) || value <= 0 || value > 120) return null;
  const category =
    value < 18.5
      ? 'Kurus'
      : value < 25
        ? 'Normal'
        : value < 30
          ? 'Gemuk'
          : 'Obesitas';
  return { value, formatted: value.toFixed(1), category };
}

export function formatVitalSignsLine(
  v: Pick<MedicalRecord, 'tensi' | 'tb' | 'bb' | 'suhu' | 'nadi' | 'rr' | 'spo2' | 'skalaNyeri'>,
  includeBMI = true
): string {
  const parts: string[] = [];
  parts.push(`TD ${v.tensi || '-'}`);
  if (v.nadi) parts.push(`Nadi ${v.nadi}x/m`);
  if (v.suhu) parts.push(`Suhu ${v.suhu}°C`);
  if (v.rr) parts.push(`RR ${v.rr}x/m`);
  if (v.spo2) parts.push(`SpO2 ${v.spo2}%`);
  parts.push(`TB ${v.tb ? `${v.tb} cm` : '-'}`);
  parts.push(`BB ${v.bb ? `${v.bb} kg` : '-'}`);
  if (includeBMI) {
    const bmi = calculateBMI(v.tb, v.bb);
    if (bmi) parts.push(`IMT ${bmi.formatted} (${bmi.category})`);
  }
  if (v.skalaNyeri) parts.push(`Nyeri ${v.skalaNyeri}/10`);
  return parts.join(' · ');
}

export function getTransactionPaymentSummary(t: Transaction): {
  subtotal: number;
  diskon: number;
  total: number;
  terbayar: number;
  sisa: number;
  entries: PaymentEntry[];
  methodLabel: string;
} {
  const diskon = Math.max(0, Number(t.diskon) || 0);
  const totalRaw = Math.max(0, Number(t.total) || 0);
  const subtotal = t.subtotal != null ? Math.max(0, Number(t.subtotal) || 0) : totalRaw + diskon;
  const total = Math.max(0, subtotal - diskon);
  const entries = Array.isArray(t.pembayaran)
    ? t.pembayaran.filter((e) => e && Number(e.nominal) > 0)
    : [];

  let terbayar = 0;
  if (entries.length > 0) {
    terbayar = entries.reduce((sum, e) => sum + (Number(e.nominal) || 0), 0);
  } else if (typeof t.terbayar === 'number') {
    terbayar = Math.max(0, t.terbayar);
  } else if (t.status === 'Lunas') {
    terbayar = total;
  }

  const sisa = Math.max(0, total - terbayar);

  let methodLabel = String(t.metode || '-');
  if (entries.length > 0) {
    const uniqueMethods = Array.from(new Set(entries.map((e) => e.metode)));
    if (sisa > 0) {
      methodLabel = `DP (${uniqueMethods.join(' + ')})`;
    } else if (uniqueMethods.length > 1) {
      methodLabel = `Split (${uniqueMethods.join(' + ')})`;
    } else {
      methodLabel = uniqueMethods[0] || methodLabel;
    }
  }

  return { subtotal, diskon, total, terbayar, sisa, entries, methodLabel };
}

export function getRecordCostSummary(
  r: MedicalRecord,
  transactions?: Transaction[]
): {
  jenisLayanan: ServiceFeeType;
  biayaJasa: number;
  biayaTindakan: number;
  biayaObat: number;
  diskon: number;
  total: number;
  terbayar?: number;
  sisa?: number;
  status?: Transaction['status'];
} {
  const linkedTrx = r.trxId
    ? transactions?.find((t) => t.id === r.trxId)
    : undefined;
  const biayaJasa = Math.max(
    0,
    Number(linkedTrx?.biayaJasa != null ? linkedTrx.biayaJasa : r.biayaJasa) || 0
  );
  const tindakanSource = Array.isArray(linkedTrx?.tindakanItems)
    ? linkedTrx!.tindakanItems
    : r.tindakanItems || [];
  const biayaTindakan =
    linkedTrx?.biayaTindakan != null
      ? Math.max(0, Number(linkedTrx.biayaTindakan) || 0)
      : tindakanSource.reduce(
          (sum, item) => sum + (Number(item.sub) || (Number(item.harga) || 0) * (Number(item.qty) || 0)),
          0
        );
  const biayaObat = (r.resepItems || []).reduce(
    (sum, item) => sum + (Number(item.sub) || (Number(item.harga) || 0) * (Number(item.qty) || 0)),
    0
  );
  const jenisLayanan = inferServiceFeeType(
    biayaJasa,
    linkedTrx?.jenisLayanan || r.jenisLayanan
  );
  const diskon = Math.max(0, Number(linkedTrx?.diskon) || 0);
  const total = linkedTrx
    ? Math.max(0, Number(linkedTrx.total) || 0)
    : Math.max(0, biayaJasa + biayaTindakan + biayaObat);
  const paySummary = linkedTrx ? getTransactionPaymentSummary(linkedTrx) : undefined;
  return {
    jenisLayanan,
    biayaJasa,
    biayaTindakan,
    biayaObat,
    diskon,
    total,
    terbayar: paySummary?.terbayar,
    sisa: paySummary?.sisa,
    status: linkedTrx?.status,
  };
}

export const DB_KEY = 'griya_medistra_db_v1';
const LEGACY_LOGIN_BGS = new Set([
  '/assets/aistudio/image_d66019dc.png',
  './assets/aistudio/image_d66019dc.png',
]);

type OfflineWindow = Window & {
  __GRIYA_OFFLINE__?: boolean;
  __GRIYA_OFFLINE_LOGIN_BG__?: string;
};

export const IS_OFFLINE_STANDALONE =
  typeof window !== 'undefined' && Boolean((window as OfflineWindow).__GRIYA_OFFLINE__);

const OFFLINE_BG =
  typeof window !== 'undefined'
    ? (window as OfflineWindow).__GRIYA_OFFLINE_LOGIN_BG__
    : '';

export const DEFAULT_LOGIN_BG =
  IS_OFFLINE_STANDALONE && OFFLINE_BG
    ? OFFLINE_BG
    : `${import.meta.env.BASE_URL}assets/aistudio/image_d66019dc.png`;

export function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getOffsetISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromISO) || !/^\d{4}-\d{2}-\d{2}$/.test(toISO)) {
    return 0;
  }
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function getDaysUntilExpiry(expiredDate?: string): number | null {
  if (!expiredDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiredDate.trim())) return null;
  return daysBetweenISO(getTodayISO(), expiredDate.trim());
}

export function getExpiryStatus(
  expiredDate?: string
): 'none' | 'expired' | 'soon' | 'safe' {
  const days = getDaysUntilExpiry(expiredDate);
  if (days === null) return 'none';
  if (days < 0) return 'expired';
  if (days <= 30) return 'soon';
  return 'safe';
}

export function formatISOToID(isoStr: string): string {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
    return new Date().toLocaleDateString('id-ID');
  }
  const [y, m, d] = isoStr.split('-');
  return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatRupiah(n: number | undefined | null): string {
  return 'Rp ' + (Number(n) || 0).toLocaleString('id-ID');
}

export function waFormat(hp: string): string {
  const cleaned = (hp || '').replace(/\D/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('0') ? '62' + cleaned.slice(1) : cleaned;
}

export function toTitleCase(val: string): string {
  return val.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatRegionName(str: string): string {
  const clean = (str || '').trim();
  if (!clean) return '';
  if (clean !== clean.toUpperCase() && clean !== clean.toLowerCase()) {
    return clean;
  }
  return clean.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Ekstraksi nama desa dari alamat lama (contoh: "Desa Kembaran Kulon, RT 001/RW 002, ...")
 * agar rekap pasien per desa akurat walaupun RT/RW berbeda.
 */
export function extractDesaName(patient: Pick<Patient, 'desa' | 'alamat'>): string {
  if (patient.desa && patient.desa.trim()) {
    return patient.desa.trim();
  }
  const alamat = (patient.alamat || '').trim();
  if (!alamat) return 'Tidak diisi';
  const match = alamat.match(/(?:desa|kelurahan|kel\.)\s+([^,]+)/i);
  if (match && match[1]) {
    return match[1].trim();
  }
  const firstSegment = alamat.split(',')[0]?.trim();
  return firstSegment || alamat;
}

function getMaxNumber(values: string[], regex: RegExp): number {
  let max = 0;
  for (const v of values) {
    const m = v.match(regex);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return max;
}

export function generateNextNoRM(list: Patient[]): string {
  const next = getMaxNumber(list.map((p) => p.noRM || ''), /RM-(\d+)/i) + 1;
  return 'RM-' + String(next).padStart(4, '0');
}

export function generateNextObatKode(list: Medicine[]): string {
  const next = getMaxNumber(list.map((o) => o.kode || ''), /OBT-(\d+)/i) + 1;
  return 'OBT-' + String(next).padStart(3, '0');
}

export function generateNextPaketKode(list: MedicinePackage[]): string {
  const next = getMaxNumber(list.map((p) => p.kode || ''), /PKT-(\d+)/i) + 1;
  return 'PKT-' + String(next).padStart(3, '0');
}

export function generateNextTindakanKode(list: ProcedureItem[]): string {
  const next = getMaxNumber(list.map((t) => t.kode || ''), /TND-(\d+)/i) + 1;
  return 'TND-' + String(next).padStart(3, '0');
}

export function generateNextNota(list: Transaction[]): string {
  const next = getMaxNumber(list.map((t) => t.nota || ''), /INV-(\d+)/i) + 1;
  return 'INV-' + String(next).padStart(4, '0');
}

export function generateNextNoAntrean(list: QueueItem[], isoDate: string): string {
  const sameDay = list.filter((a) => a.isoDate === isoDate);
  const next = getMaxNumber(sameDay.map((a) => a.noAntrean || ''), /A-(\d+)/i) + 1;
  return 'A-' + String(next).padStart(2, '0');
}

export function escapeCSV(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const isCsv = mimeType.includes('csv') || filename.toLowerCase().endsWith('.csv');
  const body = isCsv && !content.startsWith('\uFEFF') ? `\uFEFF${content}` : content;
  const blob = new Blob([body], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Normalisasi dan migrasi data lama dari localStorage atau file Backup JSON
 * agar selalu sesuai struktur terbaru tanpa kehilangan data.
 */
export function normalizeDatabase(raw: unknown, fallback: ClinicDatabase): ClinicDatabase {
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<ClinicDatabase>;

  const rawLoginBg =
    typeof parsed.settings?.loginBg === 'string'
      ? parsed.settings.loginBg.trim()
      : '';
  const validAccents = new Set<AccentTheme>(ACCENT_THEMES.map((a) => a.id));
  const validFonts = new Set<AppFontFamily>(FONT_OPTIONS.map((f) => f.id));
  const validScales = new Set<AppFontScale>(FONT_SCALE_OPTIONS.map((s) => s.id));
  const rawAccent = parsed.settings?.accentColor;
  const rawFont = parsed.settings?.fontFamily;
  const rawScale = parsed.settings?.fontScale;

  const settings = {
    nama: parsed.settings?.nama?.trim() || fallback.settings.nama,
    info: parsed.settings?.info?.trim() || fallback.settings.info,
    tema: parsed.settings?.tema === 'dark' ? ('dark' as const) : ('light' as const),
    accentColor: (rawAccent && validAccents.has(rawAccent) ? rawAccent : 'emerald') as AccentTheme,
    fontFamily: (rawFont && validFonts.has(rawFont) ? rawFont : 'dm-sans') as AppFontFamily,
    fontScale: (rawScale && validScales.has(rawScale) ? rawScale : 'md') as AppFontScale,
    dashboardSections: normalizeOrder<DashboardSectionId>(
      parsed.settings?.dashboardSections,
      DEFAULT_DASHBOARD_SECTIONS
    ),
    navOrder: normalizeOrder<TabId>(parsed.settings?.navOrder, DEFAULT_NAV_ORDER),
    loginBg:
      rawLoginBg &&
      !(
        rawLoginBg === '/assets/aistudio/image_d66019dc.png' ||
        (IS_OFFLINE_STANDALONE && LEGACY_LOGIN_BGS.has(rawLoginBg))
      )
        ? rawLoginBg
        : fallback.settings.loginBg || DEFAULT_LOGIN_BG,
    lastBackupISO:
      typeof parsed.settings?.lastBackupISO === 'string'
        ? parsed.settings.lastBackupISO
        : fallback.settings.lastBackupISO,
  };

  const users = Array.isArray(parsed.users) && parsed.users.length > 0
    ? parsed.users.map((u, idx) => {
        const rawNama = String(u.nama || '').trim() || 'Staf Klinik';
        const migratedNama = /^dr\.?\s*hendra(\s+wijaya)?$/i.test(rawNama)
          ? 'dr. Fahmi Achmad Darojat'
          : rawNama;
        return {
          ...u,
          id: Number(u.id) || Date.now() + idx,
          username: String(u.username || '').trim().toLowerCase(),
          nama: migratedNama,
          role: u.role || 'Resepsionis',
          pin: String(u.pin || '1234'),
        };
      })
    : [...fallback.users];

  // Pastikan akun role bawaan tersedia jika terhapus pada backup versi sangat lama
  for (const defUser of fallback.users) {
    if (
      (defUser.username === 'admin' || defUser.username === 'kasir' || defUser.username === 'resepsionis') &&
      !users.some((u) => u.username.toLowerCase() === defUser.username)
    ) {
      users.push({ ...defUser, id: Date.now() + Math.floor(Math.random() * 10000) });
    }
  }

  const pasien: Patient[] = Array.isArray(parsed.pasien)
    ? parsed.pasien.map((p, idx) => ({
        ...p,
        id: Number(p.id) || Date.now() + idx,
        noRM: p.noRM || `RM-${String(idx + 1).padStart(4, '0')}`,
        nik: String(p.nik || ''),
        nama: String(p.nama || ''),
        umur: String(p.umur || ''),
        jk: p.jk === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
        hp: String(p.hp || ''),
        alamat: String(p.alamat || ''),
        alamat2: typeof p.alamat2 === 'string' ? p.alamat2 : '',
        alamatDetail: typeof p.alamatDetail === 'string' ? p.alamatDetail : '',
        desa: p.desa || extractDesaName({ desa: '', alamat: p.alamat || '' }),
        kodePos:
          typeof p.kodePos === 'string'
            ? p.kodePos.replace(/\D/g, '').slice(0, 5)
            : '',
        golDarah: typeof p.golDarah === 'string' ? p.golDarah : '',
        alergi: typeof p.alergi === 'string' ? p.alergi : '',
      }))
    : [];

  const antrean: QueueItem[] = Array.isArray(parsed.antrean)
    ? parsed.antrean.map((a, idx) => ({
        ...a,
        id: Number(a.id) || Date.now() + idx,
        noAntrean: a.noAntrean || `A-${String(idx + 1).padStart(2, '0')}`,
        isoDate: a.isoDate || getTodayISO(),
        status: a.status === 'Selesai' ? 'Selesai' : 'Menunggu',
      }))
    : [];

  const obat: Medicine[] = Array.isArray(parsed.obat)
    ? parsed.obat.map((o, idx) => ({
        ...o,
        id: Number(o.id) || Date.now() + idx,
        kode: String(o.kode || '').trim() || `OBT-${String(idx + 1).padStart(3, '0')}`,
        nama: String(o.nama || ''),
        satuan: String(o.satuan || 'Strip'),
        harga: Math.max(0, Number(o.harga) || 0),
        hargaProduksi:
          o.hargaProduksi != null ? Math.max(0, Number(o.hargaProduksi) || 0) : 0,
        tanggalInput:
          typeof o.tanggalInput === 'string' && o.tanggalInput.trim()
            ? o.tanggalInput.trim()
            : '',
        batchNo: typeof o.batchNo === 'string' ? o.batchNo.trim() : '',
        expiredDate: typeof o.expiredDate === 'string' ? o.expiredDate.trim() : '',
        supplier: typeof o.supplier === 'string' ? o.supplier.trim() : '',
        stok: Math.max(0, Number(o.stok) || 0),
      }))
    : [];

  const validLogTypes = new Set<StockLogType>([
    'Stok Awal',
    'Masuk',
    'Keluar',
    'Penyesuaian',
  ]);
  const stokLogs: MedicineStockLog[] = Array.isArray(parsed.stokLogs)
    ? parsed.stokLogs
        .filter((l) => l && typeof l.namaObat === 'string')
        .map((l, idx) => ({
          id: Number(l.id) || Date.now() + idx,
          tanggalISO:
            typeof l.tanggalISO === 'string' && l.tanggalISO.trim()
              ? l.tanggalISO.trim()
              : getTodayISO(),
          obatId: Number(l.obatId) || 0,
          kodeObat: String(l.kodeObat || '-').trim(),
          namaObat: String(l.namaObat || '').trim(),
          jenis: validLogTypes.has(l.jenis) ? l.jenis : 'Penyesuaian',
          qty: Number(l.qty) || 0,
          stokSebelum: Math.max(0, Number(l.stokSebelum) || 0),
          stokSesudah: Math.max(0, Number(l.stokSesudah) || 0),
          hargaProduksi:
            l.hargaProduksi != null ? Math.max(0, Number(l.hargaProduksi) || 0) : undefined,
          hargaJual:
            l.hargaJual != null ? Math.max(0, Number(l.hargaJual) || 0) : undefined,
          batchNo: typeof l.batchNo === 'string' ? l.batchNo.trim() : '',
          expiredDate: typeof l.expiredDate === 'string' ? l.expiredDate.trim() : '',
          supplier: typeof l.supplier === 'string' ? l.supplier.trim() : '',
          keterangan: typeof l.keterangan === 'string' ? l.keterangan : '',
          oleh: typeof l.oleh === 'string' ? l.oleh : '',
        }))
    : [];

  const paketObat: MedicinePackage[] = Array.isArray(parsed.paketObat)
    ? parsed.paketObat
        .filter((pkg) => pkg && typeof pkg.nama === 'string' && pkg.nama.trim())
        .map((pkg, idx) => {
          const items: MedicinePackageItem[] = Array.isArray(pkg.items)
            ? pkg.items
                .filter((it) => it && typeof it.nama === 'string' && it.nama.trim())
                .map((it) => ({
                  obatId: Number(it.obatId) || 0,
                  nama: String(it.nama || '').trim(),
                  satuan: String(it.satuan || 'Strip').trim(),
                  qty: Math.max(1, Math.floor(Number(it.qty) || 1)),
                  dosis: String(it.dosis || 'Sesuai anjuran').trim(),
                }))
            : [];
          return {
            id: Number(pkg.id) || Date.now() + idx,
            kode: pkg.kode || `PKT-${String(idx + 1).padStart(3, '0')}`,
            nama: pkg.nama.trim(),
            keterangan: typeof pkg.keterangan === 'string' ? pkg.keterangan : '',
            hargaPaket:
              pkg.hargaPaket != null && Number(pkg.hargaPaket) > 0
                ? Math.max(0, Number(pkg.hargaPaket))
                : undefined,
            items,
          };
        })
    : [];

  const tindakan: ProcedureItem[] =
    Array.isArray(parsed.tindakan) && parsed.tindakan.length > 0
      ? parsed.tindakan
          .filter((item) => item && typeof item.nama === 'string' && item.nama.trim())
          .map((item, idx) => ({
            id: Number(item.id) || Date.now() + idx,
            kode: item.kode || `TND-${String(idx + 1).padStart(3, '0')}`,
            nama: item.nama.trim(),
            kategori: String(item.kategori || 'Tindakan Medis').trim(),
            harga: Math.max(0, Number(item.harga) || 0),
            keterangan: typeof item.keterangan === 'string' ? item.keterangan : '',
          }))
      : [...fallback.tindakan];

  const rm = Array.isArray(parsed.rm)
    ? parsed.rm.map((r, idx) => {
        const biayaJasa = r.biayaJasa != null ? Number(r.biayaJasa) : 50000;
        const tindakanItems = Array.isArray(r.tindakanItems) ? r.tindakanItems : [];
        return {
          ...r,
          id: Number(r.id) || Date.now() + idx,
          isoDate: r.isoDate || getTodayISO(),
          tgl: r.tgl || formatISOToID(r.isoDate || getTodayISO()),
          suhu: typeof r.suhu === 'string' ? r.suhu : '',
          nadi: typeof r.nadi === 'string' ? r.nadi : '',
          rr: typeof r.rr === 'string' ? r.rr : '',
          spo2: typeof r.spo2 === 'string' ? r.spo2 : '',
          skalaNyeri: typeof r.skalaNyeri === 'string' ? r.skalaNyeri : '',
          jenisLayanan: inferServiceFeeType(biayaJasa, r.jenisLayanan),
          biayaJasa,
          tindakanItems,
          tindakanText:
            typeof r.tindakanText === 'string'
              ? r.tindakanText
              : tindakanItems.map((t) => `${t.nama} x${t.qty}`).join('; '),
          resepItems: Array.isArray(r.resepItems) ? r.resepItems : [],
          dokterNama: typeof r.dokterNama === 'string' ? r.dokterNama.trim() : '',
          followUpDateISO: typeof r.followUpDateISO === 'string' ? r.followUpDateISO : '',
          followUpNote: typeof r.followUpNote === 'string' ? r.followUpNote : '',
          followUpDone: Boolean(r.followUpDone),
        };
      })
    : [];

  const validSingleMethods = new Set<SinglePaymentMethod>(['Tunai', 'Transfer', 'QRIS']);

  const transaksi: Transaction[] = Array.isArray(parsed.transaksi)
    ? parsed.transaksi.map((t, idx) => {
        const diskon = Math.max(0, Number(t.diskon) || 0);
        const totalRaw = Math.max(0, Number(t.total) || 0);
        // Migrasi transaksi lama: jika belum punya field subtotal, rekonstruksi subtotal = total + diskon
        const subtotal = t.subtotal != null ? Math.max(0, Number(t.subtotal) || 0) : totalRaw + diskon;
        const netTotal = Math.max(0, subtotal - diskon);
        const pembayaran: PaymentEntry[] = Array.isArray(t.pembayaran)
          ? t.pembayaran
              .filter((e) => e && Number(e.nominal) > 0)
              .map((e, pIdx) => ({
                id: Number(e.id) || Date.now() + idx * 100 + pIdx,
                tanggalISO: e.tanggalISO || t.isoDate || getTodayISO(),
                tgl: e.tgl || formatISOToID(e.tanggalISO || t.isoDate || getTodayISO()),
                metode: validSingleMethods.has(e.metode) ? e.metode : 'Tunai',
                nominal: Math.max(0, Number(e.nominal) || 0),
                catatan: typeof e.catatan === 'string' ? e.catatan : '',
              }))
          : [];

        const rawStatus = t.status;
        const baseStatus =
          rawStatus === 'Lunas'
            ? 'Lunas'
            : rawStatus === 'DP'
              ? 'DP'
              : rawStatus === 'BON'
                ? 'BON'
                : 'Belum Lunas';

        const terbayar =
          pembayaran.length > 0
            ? pembayaran.reduce((s, e) => s + e.nominal, 0)
            : baseStatus === 'Lunas'
              ? netTotal
              : 0;
        const sisa = Math.max(0, netTotal - terbayar);
        const status =
          sisa === 0 && netTotal > 0
            ? 'Lunas'
            : terbayar > 0 && sisa > 0
              ? baseStatus === 'BON'
                ? 'BON'
                : 'DP'
              : baseStatus;

        const tindakanItems = Array.isArray(t.tindakanItems) ? t.tindakanItems : [];
        const biayaTindakan =
          t.biayaTindakan != null
            ? Math.max(0, Number(t.biayaTindakan) || 0)
            : tindakanItems.reduce(
                (s, it) => s + (Number(it.sub) || (Number(it.harga) || 0) * (Number(it.qty) || 0)),
                0
              );

        return {
          ...t,
          id: Number(t.id) || Date.now() + idx,
          nota: t.nota || `INV-${String(idx + 1).padStart(4, '0')}`,
          isoDate: t.isoDate || getTodayISO(),
          tgl: t.tgl || formatISOToID(t.isoDate || getTodayISO()),
          obatIds: Array.isArray(t.obatIds) ? t.obatIds : [],
          tindakanItems,
          biayaTindakan,
          dokterNama: typeof t.dokterNama === 'string' ? t.dokterNama.trim() : '',
          subtotal,
          diskon: Math.min(diskon, subtotal),
          total: netTotal,
          metode: t.metode || '-',
          status,
          pembayaran,
          terbayar,
          sisa,
        };
      })
    : [];

  const validExpenseCategories = new Set<ExpenseCategory>([
    'Belanja Obat & Herbal',
    'Gaji & Jasa Staf',
    'Operasional & Listrik/Air',
    'Sewa & Perawatan',
    'ATK & Perlengkapan',
    'Lainnya',
  ]);
  const pengeluaran: ExpenseEntry[] = Array.isArray(parsed.pengeluaran)
    ? parsed.pengeluaran
        .filter((e) => e && typeof e.deskripsi === 'string' && e.deskripsi.trim())
        .map((e, idx) => ({
          id: Number(e.id) || Date.now() + idx,
          tanggalISO:
            typeof e.tanggalISO === 'string' && e.tanggalISO.trim()
              ? e.tanggalISO.trim()
              : getTodayISO(),
          kategori: validExpenseCategories.has(e.kategori) ? e.kategori : 'Lainnya',
          deskripsi: e.deskripsi.trim(),
          nominal: Math.max(0, Number(e.nominal) || 0),
          metode: validSingleMethods.has(e.metode) ? e.metode : 'Tunai',
          catatan: typeof e.catatan === 'string' ? e.catatan.trim() : '',
          oleh: typeof e.oleh === 'string' ? e.oleh.trim() : '',
        }))
    : [];

  const validLetterTypes = new Set<ArchivedLetterType>([
    'informed_consent',
    'sakit',
    'sehat',
    'rujukan',
  ]);
  const arsipSurat: ArchivedLetter[] = Array.isArray(parsed.arsipSurat)
    ? parsed.arsipSurat
        .filter((s) => s && validLetterTypes.has(s.jenis) && s.payload)
        .map((s, idx) => ({
          ...s,
          id: Number(s.id) || Date.now() + idx,
          nomorSurat: String(s.nomorSurat || '-').trim(),
          tanggalSuratISO:
            typeof s.tanggalSuratISO === 'string' && s.tanggalSuratISO.trim()
              ? s.tanggalSuratISO.trim()
              : getTodayISO(),
          pasienId: Number(s.pasienId) || 0,
          noRM: String(s.noRM || '-').trim(),
          namaPasien: String(s.namaPasien || '-').trim(),
          judul: String(s.judul || 'Surat Medis').trim(),
          dibuatOleh: typeof s.dibuatOleh === 'string' ? s.dibuatOleh.trim() : '',
          dibuatPadaISO:
            typeof s.dibuatPadaISO === 'string' && s.dibuatPadaISO.trim()
              ? s.dibuatPadaISO.trim()
              : getTodayISO(),
        }))
    : [];

  const icd10 = Array.isArray(parsed.icd10) && parsed.icd10.length > 0
    ? parsed.icd10
        .filter((item) => item && typeof item.kode === 'string' && typeof item.nama === 'string')
        .map((item) => {
          const pertanyaan = Array.isArray(item.pertanyaan)
            ? item.pertanyaan.map((s) => String(s || '').trim()).filter(Boolean)
            : [];
          const pSet = new Set(pertanyaan);
          const pertanyaanWajib = Array.isArray(item.pertanyaanWajib)
            ? item.pertanyaanWajib
                .map((s) => String(s || '').trim())
                .filter((s) => s && pSet.has(s))
            : [];
          return {
            kode: item.kode.trim().toUpperCase(),
            nama: item.nama.trim(),
            pertanyaan,
            pertanyaanWajib,
          };
        })
    : [...fallback.icd10];

  return {
    settings,
    users,
    pasien,
    antrean,
    obat,
    stokLogs,
    paketObat,
    tindakan,
    rm,
    transaksi,
    pengeluaran,
    arsipSurat,
    icd10,
    calledQueueId:
      typeof parsed.calledQueueId === 'number' ? parsed.calledQueueId : null,
    calledAt: typeof parsed.calledAt === 'string' ? parsed.calledAt : '',
  };
}
