import { ClinicDatabase, MedicalRecord, Medicine, Patient, QueueItem, ServiceFeeType, Transaction } from './types';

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

export function getRecordCostSummary(
  r: MedicalRecord,
  transactions?: Transaction[]
): {
  jenisLayanan: ServiceFeeType;
  biayaJasa: number;
  biayaObat: number;
  diskon: number;
  total: number;
  status?: Transaction['status'];
} {
  const linkedTrx = r.trxId
    ? transactions?.find((t) => t.id === r.trxId)
    : undefined;
  const biayaJasa = Math.max(
    0,
    Number(linkedTrx?.biayaJasa != null ? linkedTrx.biayaJasa : r.biayaJasa) || 0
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
    : Math.max(0, biayaJasa + biayaObat);
  return {
    jenisLayanan,
    biayaJasa,
    biayaObat,
    diskon,
    total,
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
  const blob = new Blob([content], { type: mimeType });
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
  const settings = {
    nama: parsed.settings?.nama?.trim() || fallback.settings.nama,
    info: parsed.settings?.info?.trim() || fallback.settings.info,
    tema: parsed.settings?.tema === 'dark' ? ('dark' as const) : ('light' as const),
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
    ? parsed.users.map((u, idx) => ({
        ...u,
        id: Number(u.id) || Date.now() + idx,
        username: String(u.username || '').trim().toLowerCase(),
        nama: String(u.nama || '').trim() || 'Staf Klinik',
        role: u.role || 'Resepsionis',
        pin: String(u.pin || '1234'),
      }))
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
        kode: o.kode || `OBT-${String(idx + 1).padStart(3, '0')}`,
        nama: String(o.nama || ''),
        satuan: String(o.satuan || 'Strip'),
        harga: Number(o.harga) || 0,
        stok: Number(o.stok) || 0,
      }))
    : [];

  const rm = Array.isArray(parsed.rm)
    ? parsed.rm.map((r, idx) => {
        const biayaJasa = r.biayaJasa != null ? Number(r.biayaJasa) : 50000;
        return {
          ...r,
          id: Number(r.id) || Date.now() + idx,
          isoDate: r.isoDate || getTodayISO(),
          tgl: r.tgl || formatISOToID(r.isoDate || getTodayISO()),
          jenisLayanan: inferServiceFeeType(biayaJasa, r.jenisLayanan),
          biayaJasa,
          resepItems: Array.isArray(r.resepItems) ? r.resepItems : [],
          followUpDateISO: typeof r.followUpDateISO === 'string' ? r.followUpDateISO : '',
          followUpNote: typeof r.followUpNote === 'string' ? r.followUpNote : '',
          followUpDone: Boolean(r.followUpDone),
        };
      })
    : [];

  const transaksi: Transaction[] = Array.isArray(parsed.transaksi)
    ? parsed.transaksi.map((t, idx) => {
        const diskon = Number(t.diskon) || 0;
        const total = Math.max(0, Number(t.total) || 0);
        // Migrasi transaksi lama: jika belum punya field subtotal, rekonstruksi subtotal = total + diskon
        const subtotal = t.subtotal != null ? Math.max(0, Number(t.subtotal) || 0) : total + diskon;
        return {
          ...t,
          id: Number(t.id) || Date.now() + idx,
          nota: t.nota || `INV-${String(idx + 1).padStart(4, '0')}`,
          isoDate: t.isoDate || getTodayISO(),
          tgl: t.tgl || formatISOToID(t.isoDate || getTodayISO()),
          obatIds: Array.isArray(t.obatIds) ? t.obatIds : [],
          subtotal,
          diskon,
          total: Math.max(0, subtotal - diskon),
          metode: t.metode || '-',
          status: t.status === 'Lunas' ? 'Lunas' : t.status === 'BON' ? 'BON' : 'Belum Lunas',
        };
      })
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
    rm,
    transaksi,
    icd10,
    calledQueueId:
      typeof parsed.calledQueueId === 'number' ? parsed.calledQueueId : null,
    calledAt: typeof parsed.calledAt === 'string' ? parsed.calledAt : '',
  };
}
