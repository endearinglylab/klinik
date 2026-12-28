export type UserRole = 'Admin' | 'Dokter' | 'Apoteker' | 'Kasir' | 'Resepsionis';

export type ThemeMode = 'light' | 'dark';

export type TabId =
  | 'dash'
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
  alamatDetail?: string;
  desa?: string;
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
}

export interface PrescriptionItem {
  id: number;
  nama: string;
  harga: number;
  qty: number;
  dosis: string;
  sub: number;
}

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
  biayaJasa: number;
  resepItems: PrescriptionItem[];
  resepText: string;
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

export type PrintPayload =
  | { kind: 'kartu'; patient: Patient }
  | { kind: 'resume'; record: MedicalRecord }
  | { kind: 'struk'; transaction: Transaction }
  | { kind: 'riwayat'; patient: Patient | null; noRM: string; records: MedicalRecord[] }
  | { kind: 'penagihan'; data: PenagihanLetterData }
  | { kind: 'sakit'; data: SickLeaveLetterData };
