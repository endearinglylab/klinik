export type UserRole = 'Admin' | 'Dokter' | 'Apoteker' | 'Kasir' | 'Resepsionis';

export type ThemeMode = 'light' | 'dark';

export type AccentTheme = 'emerald' | 'blue' | 'teal' | 'indigo' | 'rose' | 'amber';

export type AppFontFamily = 'dm-sans' | 'plus-jakarta' | 'inter' | 'nunito' | 'system';

export type AppFontScale = 'sm' | 'md' | 'lg' | 'xl';

export type DashboardSectionId = 'kpi' | 'form_antrean' | 'daftar_antrean' | 'followup';

export type TabId =
  | 'dash'
  | 'kpi'
  | 'tv'
  | 'pasien'
  | 'rm'
  | 'obat'
  | 'tindakan'
  | 'kasir'
  | 'lap'
  | 'set';

export interface ClinicSettings {
  nama: string;
  info: string;
  tema: ThemeMode;
  accentColor?: AccentTheme;
  fontFamily?: AppFontFamily;
  fontScale?: AppFontScale;
  dashboardSections?: DashboardSectionId[];
  navOrder?: TabId[];
  loginBg?: string;
  lastBackupISO?: string;
}

export interface StaffUser {
  id: number;
  username: string;
  nama: string;
  role: UserRole;
  pin: string;
  tglDaftar?: string;
}

export interface Patient {
  id: number;
  noRM: string;
  nik: string;
  nama: string;
  umur: string;
  jk: 'Laki-laki' | 'Perempuan';
  hp: string;
  alamat: string;
  alamat2?: string;
  alamatDetail?: string;
  desa?: string;
  kodePos?: string;
  golDarah?: string;
  alergi?: string;
}

export type QueueStatus = 'Menunggu' | 'Selesai';

export interface QueueItem {
  id: number;
  noAntrean: string;
  isoDate: string;
  pasienId: number;
  noRM: string;
  nik: string;
  nama: string;
  hp: string;
  keluhan: string;
  status: QueueStatus;
}

export interface Medicine {
  id: number;
  kode: string;
  nama: string;
  satuan: string;
  harga: number;
  hargaProduksi?: number;
  tanggalInput?: string;
  batchNo?: string;
  expiredDate?: string;
  supplier?: string;
  stok: number;
}

export type StockLogType = 'Stok Awal' | 'Masuk' | 'Keluar' | 'Penyesuaian';

export interface MedicineStockLog {
  id: number;
  tanggalISO: string;
  obatId: number;
  kodeObat: string;
  namaObat: string;
  jenis: StockLogType;
  qty: number;
  stokSebelum: number;
  stokSesudah: number;
  hargaProduksi?: number;
  hargaJual?: number;
  batchNo?: string;
  expiredDate?: string;
  supplier?: string;
  keterangan?: string;
  oleh?: string;
}

export interface MedicinePackageItem {
  obatId: number;
  nama: string;
  satuan: string;
  qty: number;
  dosis: string;
}

export interface MedicinePackage {
  id: number;
  kode: string;
  nama: string;
  keterangan?: string;
  hargaPaket?: number;
  items: MedicinePackageItem[];
}

export interface ICD10Item {
  kode: string;
  nama: string;
  pertanyaan: string[];
  pertanyaanWajib?: string[];
}

export interface ProcedureItem {
  id: number;
  kode: string;
  nama: string;
  kategori: string;
  harga: number;
  keterangan?: string;
}

export interface ProcedureRecordItem {
  id: number;
  kode?: string;
  nama: string;
  kategori?: string;
  harga: number;
  qty: number;
  catatan?: string;
  sub: number;
}

export interface PrescriptionItem {
  id: number;
  nama: string;
  harga: number;
  hargaProduksi?: number;
  qty: number;
  dosis: string;
  sub: number;
}

export type ServiceFeeType = 'Reguler' | 'Online' | 'Lainnya';

export interface MedicalRecord {
  id: number;
  trxId?: number;
  tgl: string;
  isoDate: string;
  noRM: string;
  nama: string;
  tensi: string;
  tb: string;
  bb: string;
  suhu?: string;
  nadi?: string;
  rr?: string;
  spo2?: string;
  skalaNyeri?: string;
  s: string;
  o: string;
  a: string;
  p: string;
  labRingkas: string;
  jenisLayanan?: ServiceFeeType;
  biayaJasa: number;
  tindakanItems?: ProcedureRecordItem[];
  tindakanText?: string;
  resepItems: PrescriptionItem[];
  resepText: string;
  dokterNama?: string;
  followUpDateISO?: string;
  followUpNote?: string;
  followUpDone?: boolean;
}

export type SinglePaymentMethod = 'Tunai' | 'Transfer' | 'QRIS';

export type PaymentMethod = '-' | SinglePaymentMethod | 'BON' | 'Split' | 'DP';

export type TransactionStatus = 'Belum Lunas' | 'DP' | 'BON' | 'Lunas';

export interface PaymentEntry {
  id: number;
  tanggalISO: string;
  tgl: string;
  metode: SinglePaymentMethod;
  nominal: number;
  catatan?: string;
}

export interface Transaction {
  id: number;
  nota: string;
  tgl: string;
  isoDate: string;
  pasienNoRM?: string;
  nama: string;
  hp: string;
  rincian: string;
  obatIds: number[];
  resepItems?: PrescriptionItem[];
  tindakanItems?: ProcedureRecordItem[];
  biayaTindakan?: number;
  jenisLayanan?: ServiceFeeType;
  biayaJasa?: number;
  dokterNama?: string;
  subtotal: number;
  diskon: number;
  total: number;
  metode: PaymentMethod;
  status: TransactionStatus;
  pembayaran?: PaymentEntry[];
  terbayar?: number;
  sisa?: number;
}

export type ExpenseCategory =
  | 'Belanja Obat & Herbal'
  | 'Gaji & Jasa Staf'
  | 'Operasional & Listrik/Air'
  | 'Sewa & Perawatan'
  | 'ATK & Perlengkapan'
  | 'Lainnya';

export interface ExpenseEntry {
  id: number;
  tanggalISO: string;
  kategori: ExpenseCategory;
  deskripsi: string;
  nominal: number;
  metode: SinglePaymentMethod;
  catatan?: string;
  oleh?: string;
}

export type ArchivedLetterType = 'informed_consent' | 'sakit' | 'sehat' | 'rujukan';

export interface ArchivedLetter {
  id: number;
  jenis: ArchivedLetterType;
  nomorSurat: string;
  tanggalSuratISO: string;
  pasienId: number;
  noRM: string;
  namaPasien: string;
  judul: string;
  dibuatOleh?: string;
  dibuatPadaISO: string;
  payload:
    | InformedConsentData
    | SickLeaveLetterData
    | HealthyCertificateData
    | ReferralLetterData;
}

export interface ClinicDatabase {
  settings: ClinicSettings;
  users: StaffUser[];
  pasien: Patient[];
  antrean: QueueItem[];
  obat: Medicine[];
  stokLogs: MedicineStockLog[];
  paketObat: MedicinePackage[];
  tindakan: ProcedureItem[];
  rm: MedicalRecord[];
  transaksi: Transaction[];
  pengeluaran: ExpenseEntry[];
  arsipSurat: ArchivedLetter[];
  icd10: ICD10Item[];
  calledQueueId?: number | null;
  calledAt?: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  text: string;
  type: ToastType;
}

export interface PenagihanLetterData {
  nomorSurat: string;
  tanggalSuratISO: string;
  jatuhTempoISO: string;
  penandaTangan: string;
  jabatanPenandaTangan: string;
  catatanPembayaran: string;
  transaction: Transaction;
  patient: Patient | null;
}

export interface SickLeaveLetterData {
  nomorSurat: string;
  tanggalSuratISO: string;
  dariTanggalISO: string;
  sampaiTanggalISO: string;
  jumlahHari: number;
  pekerjaan: string;
  diagnosa: string;
  tampilkanDiagnosa: boolean;
  namaDokter: string;
  noSipDokter: string;
  catatan: string;
  patient: Patient;
}

export interface HealthyCertificateData {
  nomorSurat: string;
  tanggalSuratISO: string;
  keperluan: string;
  tensi: string;
  tb: string;
  bb: string;
  nadi: string;
  butaWarna: 'Tidak' | 'Parsial' | 'Total';
  kesimpulan: 'SEHAT' | 'SEHAT DENGAN CATATAN';
  catatan: string;
  namaDokter: string;
  noSipDokter: string;
  patient: Patient;
}

export interface ReferralLetterData {
  nomorSurat: string;
  tanggalSuratISO: string;
  tujuanFaskes: string;
  poliTujuan: string;
  alasanRujukan: string;
  keluhanUtama: string;
  tensi: string;
  tb: string;
  bb: string;
  suhu?: string;
  nadi?: string;
  rr?: string;
  spo2?: string;
  skalaNyeri?: string;
  diagnosaSementara: string;
  terapiSementara: string;
  namaDokter: string;
  noSipDokter: string;
  patient: Patient;
}

export interface InformedConsentData {
  nomorSurat: string;
  tanggalSuratISO: string;
  kotaSurat?: string;
  keputusan: 'SETUJU' | 'MENOLAK';
  tampilkanInfoTindakan?: boolean;
  pembukaPernyataan?: string;
  poinPernyataan?: string[];
  penutupPernyataan?: string;
  namaTindakan: string;
  diagnosis: string;
  tujuanIndikasi: string;
  prosedurTataCara: string;
  risikoKomplikasi: string;
  alternatif: string;
  catatan: string;
  pemberiNama: string;
  pemberiHubungan: string;
  pemberiUmur: string;
  pemberiAlamat: string;
  pemberiNik: string;
  saksiKeluarga: string;
  saksiKlinik: string;
  namaDokter: string;
  noSipDokter: string;
  patient: Patient;
}

export interface PrescriptionPrintData {
  jenis: 'RESEP' | 'COPY RESEP';
  nomorResep: string;
  tanggalISO: string;
  namaDokter: string;
  noSipDokter: string;
  catatan: string;
  patient: Patient | null;
  record: MedicalRecord;
}

export type PrintPayload =
  | { kind: 'kartu'; patient: Patient }
  | { kind: 'resume'; record: MedicalRecord }
  | { kind: 'struk'; transaction: Transaction }
  | {
      kind: 'riwayat';
      patient: Patient | null;
      noRM: string;
      records: MedicalRecord[];
      transactions?: Transaction[];
    }
  | { kind: 'penagihan'; data: PenagihanLetterData }
  | { kind: 'sakit'; data: SickLeaveLetterData }
  | { kind: 'sehat'; data: HealthyCertificateData }
  | { kind: 'rujukan'; data: ReferralLetterData }
  | { kind: 'informed_consent'; data: InformedConsentData }
  | { kind: 'resep'; data: PrescriptionPrintData };
