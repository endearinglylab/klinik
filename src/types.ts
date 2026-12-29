export type UserRole = 'Admin' | 'Dokter' | 'Apoteker' | 'Kasir' | 'Resepsionis';

export type ThemeMode = 'light' | 'dark';

export type TabId =
  | 'dash'
  | 'tv'
  | 'pasien'
  | 'rm'
  | 'obat'
  | 'kasir'
  | 'lap'
  | 'set';

export interface ClinicSettings {
  nama: string;
  info: string;
  tema: ThemeMode;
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
  stok: number;
}

export interface ICD10Item {
  kode: string;
  nama: string;
  pertanyaan: string[];
  pertanyaanWajib?: string[];
}

export interface PrescriptionItem {
  id: number;
  nama: string;
  harga: number;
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
  s: string;
  o: string;
  a: string;
  p: string;
  labRingkas: string;
  jenisLayanan?: ServiceFeeType;
  biayaJasa: number;
  resepItems: PrescriptionItem[];
  resepText: string;
  followUpDateISO?: string;
  followUpNote?: string;
  followUpDone?: boolean;
}

export type PaymentMethod = '-' | 'Tunai' | 'Transfer' | 'QRIS' | 'BON';

export type TransactionStatus = 'Belum Lunas' | 'BON' | 'Lunas';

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
  jenisLayanan?: ServiceFeeType;
  biayaJasa?: number;
  subtotal: number;
  diskon: number;
  total: number;
  metode: PaymentMethod;
  status: TransactionStatus;
}

export interface ClinicDatabase {
  settings: ClinicSettings;
  users: StaffUser[];
  pasien: Patient[];
  antrean: QueueItem[];
  obat: Medicine[];
  rm: MedicalRecord[];
  transaksi: Transaction[];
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
  diagnosaSementara: string;
  terapiSementara: string;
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
  | { kind: 'resep'; data: PrescriptionPrintData };
