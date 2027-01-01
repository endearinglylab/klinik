import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardPlus,
  CreditCard,
  Download,
  FileDown,
  FileSignature,
  FileText,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import {
  ArchivedLetter,
  ArchivedLetterType,
  ClinicSettings,
  HealthyCertificateData,
  InformedConsentData,
  MedicalRecord,
  Patient,
  PrintPayload,
  ProcedureItem,
  ReferralLetterData,
  SickLeaveLetterData,
  StaffUser,
  Transaction,
} from '../types';
import { formatISOToID } from '../utils';
import { exportInformedConsentPdf } from '../utils/suratKlinikPdf';
import {
  downloadTextFile,
  escapeCSV,
  extractDesaName,
  formatRegionName,
  formatRupiah,
  formatVitalSignsLine,
  getRecordCostSummary,
  getTodayISO,
  toTitleCase,
} from '../utils';
import { formatLongDateID } from '../utils/penagihanPdf';
import {
  addDaysToISO,
  diffDaysInclusiveISO,
  exportSuratSakitPdf,
  getDefaultNomorSuratSakit,
  numberToTerbilang,
} from '../utils/suratSakitPdf';
import {
  exportSuratRujukanPdf,
  exportSuratSehatPdf,
  getDefaultNomorSuratRujukan,
  getDefaultNomorSuratSehat,
} from '../utils/suratKlinikPdf';
import { ClinicLogo } from './ClinicLogo';
import { InformedConsentModal } from './InformedConsentModal';
import { ConfirmModal, Modal } from './Modal';

interface RegionItem {
  id: string;
  name: string;
  postal_code?: string;
}

const WILAYAH_API = 'https://www.emsifa.com/api-wilayah-indonesia/v2';
const regionCache = new Map<string, RegionItem[]>();

async function fetchRegions(path: string): Promise<RegionItem[]> {
  if (regionCache.has(path)) return regionCache.get(path)!;
  const res = await fetch(`${WILAYAH_API}/${path}`);
  if (!res.ok) throw new Error('Gagal memuat wilayah');
  const json = (await res.json()) as { data?: RegionItem[] } | RegionItem[];
  const list = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  regionCache.set(path, list);
  return list;
}

function appendPostalCodeToAddress(address: string, kodePos: string): string {
  const cleanPos = kodePos.replace(/\D/g, '').slice(0, 5);
  const stripped = address
    .replace(/,?\s*Kode Pos\s+\d{4,6}/gi, '')
    .trim()
    .replace(/,\s*$/, '');
  if (!cleanPos) return stripped;
  return stripped ? `${stripped}, Kode Pos ${cleanPos}` : `Kode Pos ${cleanPos}`;
}

interface PasienTabProps {
  settings: ClinicSettings;
  staffUsers: StaffUser[];
  currentUser: StaffUser;
  patients: Patient[];
  procedures: ProcedureItem[];
  records: MedicalRecord[];
  transactions: Transaction[];
  arsipSurat: ArchivedLetter[];
  onSavePatient: (
    payload: Omit<Patient, 'id' | 'noRM'> & { id?: number },
    alsoQueue: boolean
  ) => { ok: boolean; patient?: Patient };
  onDeletePatient: (id: number) => void;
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
  onDeleteArchivedLetter?: (id: number) => boolean;
  onNavigateDashboard: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function PasienTab({
  settings,
  staffUsers,
  currentUser,
  patients,
  procedures,
  records,
  transactions,
  arsipSurat,
  onSavePatient,
  onDeletePatient,
  onPrint,
  onArchiveLetter,
  onDeleteArchivedLetter,
  onNavigateDashboard,
  onNotify,
}: PasienTabProps) {
  const isAdmin = currentUser.role === 'Admin';
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [editNoRM, setEditNoRM] = useState<string>('');
  const [nik, setNik] = useState('');
  const [nama, setNama] = useState('');
  const [umur, setUmur] = useState('');
  const [jk, setJk] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [hp, setHp] = useState('');
  const [alamatDetail, setAlamatDetail] = useState('');
  const [alamat, setAlamat] = useState('');
  const [alamat2, setAlamat2] = useState('');
  const [showAlamat2, setShowAlamat2] = useState(false);
  const [desaManual, setDesaManual] = useState('');
  const [kodePos, setKodePos] = useState('');
  const [kodePosAuto, setKodePosAuto] = useState(false);
  const [golDarah, setGolDarah] = useState('');
  const [alergi, setAlergi] = useState('');
  const [manualMode, setManualMode] = useState(false);

  // Region dropdowns
  const [provinces, setProvinces] = useState<RegionItem[]>([]);
  const [regencies, setRegencies] = useState<RegionItem[]>([]);
  const [districts, setDistricts] = useState<RegionItem[]>([]);
  const [villages, setVillages] = useState<RegionItem[]>([]);
  const [provId, setProvId] = useState('');
  const [kabId, setKabId] = useState('');
  const [kecId, setKecId] = useState('');
  const [desaId, setDesaId] = useState('');
  const [rt, setRt] = useState('');
  const [rw, setRw] = useState('');
  const [regionLoading, setRegionLoading] = useState(false);
  const [regionError, setRegionError] = useState(false);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDesa, setFilterDesa] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);
  const [historyPatientNoRM, setHistoryPatientNoRM] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Modal Surat Keterangan Sakit
  const [sickTarget, setSickTarget] = useState<Patient | null>(null);
  const [skNomor, setSkNomor] = useState('');
  const [skTanggalISO, setSkTanggalISO] = useState(getTodayISO());
  const [skDariISO, setSkDariISO] = useState(getTodayISO());
  const [skSampaiISO, setSkSampaiISO] = useState(addDaysToISO(getTodayISO(), 2));
  const [skHari, setSkHari] = useState(3);
  const [skPekerjaan, setSkPekerjaan] = useState('');
  const [skDiagnosa, setSkDiagnosa] = useState('');
  const [skShowDiagnosa, setSkShowDiagnosa] = useState(false);
  const [skDokter, setSkDokter] = useState('');
  const [skSip, setSkSip] = useState('');
  const [skCatatan, setSkCatatan] = useState('');

  const doctorUsers = useMemo(
    () => staffUsers.filter((u) => u.role === 'Dokter'),
    [staffUsers]
  );

  const openSuratSakitModal = (p: Patient) => {
    const today = getTodayISO();
    const latestRM = records.find((r) => r.noRM === p.noRM);
    const defaultDoctor =
      currentUser.role === 'Dokter'
        ? currentUser.nama
        : doctorUsers[0]?.nama || 'dr. Pemeriksa';

    setSickTarget(p);
    setSkTanggalISO(today);
    setSkDariISO(today);
    setSkHari(3);
    setSkSampaiISO(addDaysToISO(today, 2));
    setSkNomor(getDefaultNomorSuratSakit(p, today, settings.nama));
    setSkPekerjaan('');
    setSkDiagnosa(latestRM?.a || '');
    setSkShowDiagnosa(false);
    setSkDokter(defaultDoctor);
    setSkSip('');
    setSkCatatan('');
  };

  const buildSickLetterData = (): SickLeaveLetterData | null => {
    if (!sickTarget) return null;
    const safeHari = Math.max(1, Math.floor(skHari || 1));
    return {
      nomorSurat:
        skNomor.trim() || getDefaultNomorSuratSakit(sickTarget, skTanggalISO, settings.nama),
      tanggalSuratISO: skTanggalISO,
      dariTanggalISO: skDariISO,
      sampaiTanggalISO: skSampaiISO,
      jumlahHari: safeHari,
      pekerjaan: skPekerjaan,
      diagnosa: skDiagnosa,
      tampilkanDiagnosa: skShowDiagnosa,
      namaDokter: skDokter.trim() || 'dr. Pemeriksa',
      noSipDokter: skSip.trim(),
      catatan: skCatatan,
      patient: sickTarget,
    };
  };

  const archiveSick = (data: SickLeaveLetterData) => {
    onArchiveLetter?.({
      jenis: 'sakit',
      nomorSurat: data.nomorSurat,
      tanggalSuratISO: data.tanggalSuratISO,
      pasienId: data.patient.id,
      noRM: data.patient.noRM,
      namaPasien: data.patient.nama,
      judul: `Surat Keterangan Sakit (${data.jumlahHari} hari)`,
      payload: data,
    });
  };

  const handleExportSickPdf = () => {
    const data = buildSickLetterData();
    if (!data) return;
    try {
      const fileName = exportSuratSakitPdf(settings, data);
      archiveSick(data);
      onNotify(`Surat keterangan sakit berhasil diekspor & diarsipkan: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF surat keterangan sakit.', 'error');
    }
  };

  // Modal Pilihan Jenis Surat
  const [letterMenuTarget, setLetterMenuTarget] = useState<Patient | null>(null);
  const [consentTarget, setConsentTarget] = useState<Patient | null>(null);

  // Modal Surat Keterangan Sehat
  const [healthyTarget, setHealthyTarget] = useState<Patient | null>(null);
  const [shNomor, setShNomor] = useState('');
  const [shTanggalISO, setShTanggalISO] = useState(getTodayISO());
  const [shKeperluan, setShKeperluan] = useState('');
  const [shTensi, setShTensi] = useState('');
  const [shTB, setShTB] = useState('');
  const [shBB, setShBB] = useState('');
  const [shNadi, setShNadi] = useState('');
  const [shButaWarna, setShButaWarna] = useState<'Tidak' | 'Parsial' | 'Total'>('Tidak');
  const [shKesimpulan, setShKesimpulan] = useState<'SEHAT' | 'SEHAT DENGAN CATATAN'>('SEHAT');
  const [shCatatan, setShCatatan] = useState('');
  const [shDokter, setShDokter] = useState('');
  const [shSip, setShSip] = useState('');

  const openSuratSehatModal = (p: Patient) => {
    const today = getTodayISO();
    const latestRM = records.find((r) => r.noRM === p.noRM);
    const defaultDoctor =
      currentUser.role === 'Dokter'
        ? currentUser.nama
        : doctorUsers[0]?.nama || 'dr. Pemeriksa';
    setHealthyTarget(p);
    setShTanggalISO(today);
    setShNomor(getDefaultNomorSuratSehat(p, today, settings.nama));
    setShKeperluan('');
    setShTensi(latestRM?.tensi || '120/80 mmHg');
    setShTB(latestRM?.tb || '');
    setShBB(latestRM?.bb || '');
    setShNadi(latestRM?.nadi || '80');
    setShButaWarna('Tidak');
    setShKesimpulan('SEHAT');
    setShCatatan('');
    setShDokter(defaultDoctor);
    setShSip('');
  };

  const buildHealthyData = (): HealthyCertificateData | null => {
    if (!healthyTarget) return null;
    return {
      nomorSurat:
        shNomor.trim() || getDefaultNomorSuratSehat(healthyTarget, shTanggalISO, settings.nama),
      tanggalSuratISO: shTanggalISO,
      keperluan: shKeperluan,
      tensi: shTensi,
      tb: shTB,
      bb: shBB,
      nadi: shNadi,
      butaWarna: shButaWarna,
      kesimpulan: shKesimpulan,
      catatan: shCatatan,
      namaDokter: shDokter.trim() || 'dr. Pemeriksa',
      noSipDokter: shSip.trim(),
      patient: healthyTarget,
    };
  };

  const archiveHealthy = (data: HealthyCertificateData) => {
    onArchiveLetter?.({
      jenis: 'sehat',
      nomorSurat: data.nomorSurat,
      tanggalSuratISO: data.tanggalSuratISO,
      pasienId: data.patient.id,
      noRM: data.patient.noRM,
      namaPasien: data.patient.nama,
      judul: `Surat Keterangan Sehat${data.keperluan ? ` — ${data.keperluan}` : ''}`,
      payload: data,
    });
  };

  const handleExportHealthyPdf = () => {
    const data = buildHealthyData();
    if (!data) return;
    try {
      const fileName = exportSuratSehatPdf(settings, data);
      archiveHealthy(data);
      onNotify(`Surat keterangan sehat berhasil diekspor & diarsipkan: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF surat keterangan sehat.', 'error');
    }
  };

  // Modal Surat Rujukan Medis
  const [referralTarget, setReferralTarget] = useState<Patient | null>(null);
  const [rjNomor, setRjNomor] = useState('');
  const [rjTanggalISO, setRjTanggalISO] = useState(getTodayISO());
  const [rjFaskes, setRjFaskes] = useState('');
  const [rjPoli, setRjPoli] = useState('');
  const [rjAlasan, setRjAlasan] = useState('');
  const [rjKeluhan, setRjKeluhan] = useState('');
  const [rjTensi, setRjTensi] = useState('');
  const [rjTB, setRjTB] = useState('');
  const [rjBB, setRjBB] = useState('');
  const [rjDiagnosa, setRjDiagnosa] = useState('');
  const [rjTerapi, setRjTerapi] = useState('');
  const [rjDokter, setRjDokter] = useState('');
  const [rjSip, setRjSip] = useState('');

  const openSuratRujukanModal = (p: Patient) => {
    const today = getTodayISO();
    const latestRM = records.find((r) => r.noRM === p.noRM);
    const defaultDoctor =
      currentUser.role === 'Dokter'
        ? currentUser.nama
        : doctorUsers[0]?.nama || 'dr. Pemeriksa';
    setReferralTarget(p);
    setRjTanggalISO(today);
    setRjNomor(getDefaultNomorSuratRujukan(p, today, settings.nama));
    setRjFaskes('');
    setRjPoli('');
    setRjAlasan('Pemeriksaan lanjutan dan penanganan spesialistik');
    setRjKeluhan(latestRM?.s?.replace(/\n/g, ' ') || '');
    setRjTensi(latestRM?.tensi || '');
    setRjTB(latestRM?.tb || '');
    setRjBB(latestRM?.bb || '');
    setRjDiagnosa(latestRM?.a || '');
    setRjTerapi(latestRM?.resepText || latestRM?.p || '');
    setRjDokter(defaultDoctor);
    setRjSip('');
  };

  const buildReferralData = (): ReferralLetterData | null => {
    if (!referralTarget) return null;
    const latestRM = records.find((r) => r.noRM === referralTarget.noRM);
    return {
      nomorSurat:
        rjNomor.trim() ||
        getDefaultNomorSuratRujukan(referralTarget, rjTanggalISO, settings.nama),
      tanggalSuratISO: rjTanggalISO,
      tujuanFaskes: rjFaskes,
      poliTujuan: rjPoli,
      alasanRujukan: rjAlasan,
      keluhanUtama: rjKeluhan,
      tensi: rjTensi,
      tb: rjTB,
      bb: rjBB,
      suhu: latestRM?.suhu,
      nadi: latestRM?.nadi,
      rr: latestRM?.rr,
      spo2: latestRM?.spo2,
      skalaNyeri: latestRM?.skalaNyeri,
      diagnosaSementara: rjDiagnosa,
      terapiSementara: rjTerapi,
      namaDokter: rjDokter.trim() || 'dr. Pemeriksa',
      noSipDokter: rjSip.trim(),
      patient: referralTarget,
    };
  };

  const archiveReferral = (data: ReferralLetterData) => {
    onArchiveLetter?.({
      jenis: 'rujukan',
      nomorSurat: data.nomorSurat,
      tanggalSuratISO: data.tanggalSuratISO,
      pasienId: data.patient.id,
      noRM: data.patient.noRM,
      namaPasien: data.patient.nama,
      judul: `Surat Rujukan${data.tujuanFaskes ? ` — ${data.tujuanFaskes}` : ''}`,
      payload: data,
    });
  };

  const handleExportReferralPdf = () => {
    const data = buildReferralData();
    if (!data) return;
    try {
      const fileName = exportSuratRujukanPdf(settings, data);
      archiveReferral(data);
      onNotify(`Surat rujukan berhasil diekspor & diarsipkan: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF surat rujukan.', 'error');
    }
  };

  const handleReprintArchived = (letter: ArchivedLetter) => {
    setHistoryPatientNoRM(null);
    if (letter.jenis === 'informed_consent') {
      onPrint({ kind: 'informed_consent', data: letter.payload as InformedConsentData });
    } else if (letter.jenis === 'sakit') {
      onPrint({ kind: 'sakit', data: letter.payload as SickLeaveLetterData });
    } else if (letter.jenis === 'sehat') {
      onPrint({ kind: 'sehat', data: letter.payload as HealthyCertificateData });
    } else {
      onPrint({ kind: 'rujukan', data: letter.payload as ReferralLetterData });
    }
  };

  const handleExportArchivedPdf = (letter: ArchivedLetter) => {
    try {
      if (letter.jenis === 'informed_consent') {
        exportInformedConsentPdf(settings, letter.payload as InformedConsentData);
      } else if (letter.jenis === 'sakit') {
        exportSuratSakitPdf(settings, letter.payload as SickLeaveLetterData);
      } else if (letter.jenis === 'sehat') {
        exportSuratSehatPdf(settings, letter.payload as HealthyCertificateData);
      } else {
        exportSuratRujukanPdf(settings, letter.payload as ReferralLetterData);
      }
      onNotify(`PDF "${letter.judul}" berhasil diunduh.`, 'success');
    } catch {
      onNotify('Gagal mengekspor PDF arsip surat.', 'error');
    }
  };

  useEffect(() => {
    let active = true;
    setRegionLoading(true);
    fetchRegions('provinces.json')
      .then((list) => {
        if (!active) return;
        setProvinces(list);
        setRegionError(false);
      })
      .catch(() => {
        if (!active) return;
        setRegionError(true);
        setManualMode(true);
      })
      .finally(() => {
        if (active) setRegionLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildAddress = (
    pDetail: string,
    pProv: string,
    pKab: string,
    pKec: string,
    pDesa: string,
    pRt: string,
    pRw: string,
    pKodePos: string
  ) => {
    const provName = formatRegionName(
      provinces.find((x) => x.id === pProv)?.name || ''
    );
    const kabName = formatRegionName(
      regencies.find((x) => x.id === pKab)?.name || ''
    );
    const kecName = formatRegionName(
      districts.find((x) => x.id === pKec)?.name || ''
    );
    const desaName = formatRegionName(
      villages.find((x) => x.id === pDesa)?.name || ''
    );
    const cleanPos = pKodePos.replace(/\D/g, '').slice(0, 5);
    const parts: string[] = [];
    if (pDetail.trim()) parts.push(pDetail.trim());
    if (desaName) parts.push(`Desa ${desaName}`);
    if (pRt || pRw) parts.push(`RT ${pRt || '-'}/RW ${pRw || '-'}`);
    if (kecName) parts.push(`Kec. ${kecName}`);
    if (kabName) parts.push(kabName);
    if (provName) parts.push(provName);
    if (cleanPos) parts.push(`Kode Pos ${cleanPos}`);
    if (parts.length > 0) {
      setAlamat(parts.join(', '));
      if (desaName) setDesaManual(desaName);
    } else {
      setAlamat('');
    }
  };

  const handleProvChange = async (val: string) => {
    setProvId(val);
    setKabId('');
    setKecId('');
    setDesaId('');
    setKodePos('');
    setKodePosAuto(false);
    setRegencies([]);
    setDistricts([]);
    setVillages([]);
    if (!val) return;
    try {
      const list = await fetchRegions(`regencies/${val}.json`);
      setRegencies(list);
      setRegionError(false);
    } catch {
      setRegionError(true);
      setManualMode(true);
    }
  };

  const handleKabChange = async (val: string) => {
    setKabId(val);
    setKecId('');
    setDesaId('');
    setKodePos('');
    setKodePosAuto(false);
    setDistricts([]);
    setVillages([]);
    if (!val) return;
    try {
      const list = await fetchRegions(`districts/${val}.json`);
      setDistricts(list);
    } catch {
      setRegionError(true);
      setManualMode(true);
    }
  };

  const handleKecChange = async (val: string) => {
    setKecId(val);
    setDesaId('');
    setKodePos('');
    setKodePosAuto(false);
    setVillages([]);
    if (!val) return;
    try {
      const list = await fetchRegions(`villages/${val}.json`);
      setVillages(list);
    } catch {
      setRegionError(true);
      setManualMode(true);
    }
  };

  const handleDesaChange = (val: string) => {
    setDesaId(val);
    const chosen = villages.find((v) => v.id === val);
    const autoPos = (chosen?.postal_code || '').replace(/\D/g, '').slice(0, 5);
    setKodePos(autoPos);
    setKodePosAuto(Boolean(autoPos));
    buildAddress(alamatDetail, provId, kabId, kecId, val, rt, rw, autoPos);
  };

  const handleRtChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 3);
    setRt(clean);
    if (!manualMode && (desaId || alamatDetail.trim() || kodePos)) {
      buildAddress(alamatDetail, provId, kabId, kecId, desaId, clean, rw, kodePos);
    }
  };

  const handleRwChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 3);
    setRw(clean);
    if (!manualMode && (desaId || alamatDetail.trim() || kodePos)) {
      buildAddress(alamatDetail, provId, kabId, kecId, desaId, rt, clean, kodePos);
    }
  };

  const handleKodePosChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 5);
    setKodePos(clean);
    setKodePosAuto(false);
    if (!manualMode) {
      if (desaId || provId || kabId || kecId || rt || rw || alamatDetail.trim() || clean) {
        buildAddress(alamatDetail, provId, kabId, kecId, desaId, rt, rw, clean);
      } else {
        setAlamat('');
      }
    }
  };

  const handleAlamatDetailChange = (val: string) => {
    setAlamatDetail(val);
    if (!manualMode) {
      if (desaId || provId || kabId || kecId || rt || rw || val.trim() || kodePos) {
        buildAddress(val, provId, kabId, kecId, desaId, rt, rw, kodePos);
      } else {
        setAlamat('');
      }
    }
  };

  const resetForm = () => {
    setEditId(undefined);
    setEditNoRM('');
    setNik('');
    setNama('');
    setUmur('');
    setJk('Laki-laki');
    setHp('');
    setAlamatDetail('');
    setAlamat('');
    setAlamat2('');
    setShowAlamat2(false);
    setDesaManual('');
    setKodePos('');
    setKodePosAuto(false);
    setGolDarah('');
    setAlergi('');
    setProvId('');
    setKabId('');
    setKecId('');
    setDesaId('');
    setRegencies([]);
    setDistricts([]);
    setVillages([]);
    setRt('');
    setRw('');
  };

  const handleSave = (alsoQueue: boolean) => {
    const detailClean = alamatDetail.trim();
    const alamatBase = alamat.trim();
    const cleanPos = kodePos.replace(/\D/g, '').slice(0, 5);
    const mergedDetail =
      detailClean && !alamatBase.toLowerCase().includes(detailClean.toLowerCase())
        ? [detailClean, alamatBase].filter(Boolean).join(', ')
        : alamatBase;
    const combinedAlamat = cleanPos
      ? appendPostalCodeToAddress(mergedDetail, cleanPos)
      : mergedDetail;

    const res = onSavePatient(
      {
        id: editId,
        nik,
        nama,
        umur,
        jk,
        hp,
        alamat: combinedAlamat,
        alamat2: alamat2.trim(),
        alamatDetail: detailClean,
        desa: desaManual.trim() || extractDesaName({ desa: '', alamat: combinedAlamat }),
        kodePos: cleanPos,
        golDarah,
        alergi,
      },
      alsoQueue
    );
    if (res.ok) {
      resetForm();
      if (alsoQueue) onNavigateDashboard();
    }
  };

  const handleEdit = (p: Patient) => {
    setEditId(p.id);
    setEditNoRM(p.noRM);
    setNik(p.nik || '');
    setNama(p.nama || '');
    setUmur(p.umur || '');
    setJk(p.jk || 'Laki-laki');
    setHp(p.hp || '');
    setAlamatDetail(p.alamatDetail || '');
    setAlamat(p.alamat || '');
    setAlamat2(p.alamat2 || '');
    setShowAlamat2(Boolean(p.alamat2 && p.alamat2.trim()));
    setDesaManual(extractDesaName(p));
    setKodePos((p.kodePos || '').replace(/\D/g, '').slice(0, 5));
    setKodePosAuto(false);
    setGolDarah(p.golDarah || '');
    setAlergi(p.alergi || '');
    setProvId('');
    setKabId('');
    setKecId('');
    setDesaId('');
    setRt('');
    setRw('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        p.nik.toLowerCase().includes(q) ||
        p.noRM.toLowerCase().includes(q) ||
        p.alamat.toLowerCase().includes(q) ||
        (p.alamat2 || '').toLowerCase().includes(q)
    );
  }, [patients, searchQuery]);

  const desaStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of patients) {
      const key = extractDesaName(p);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const all = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const q = filterDesa.trim().toLowerCase();
    const filtered = q ? all.filter(([name]) => name.toLowerCase().includes(q)) : all;
    const total = filtered.reduce((s, [, c]) => s + c, 0);
    return { filtered, total, hasFilter: Boolean(q) };
  }, [patients, filterDesa]);

  const exportDesaCSV = () => {
    const rows = [
      ['No', 'Desa / Wilayah', 'Jumlah Pasien', 'Persentase (%)'].join(','),
      ...desaStats.filtered.map(([desa, jml], idx) => {
        const pct = desaStats.total ? ((jml / desaStats.total) * 100).toFixed(1) : '0.0';
        return [idx + 1, escapeCSV(desa), jml, pct].join(',');
      }),
    ].join('\n');
    downloadTextFile(
      `rekap_pasien_per_desa_${getTodayISO()}.csv`,
      rows,
      'text/csv;charset=utf-8;'
    );
    onNotify('Rekap pasien per desa (.CSV) berhasil diunduh.', 'success');
  };

  const historyPatient = historyPatientNoRM
    ? patients.find((p) => p.noRM === historyPatientNoRM) || null
    : null;
  const historyRecords = useMemo(
    () =>
      historyPatientNoRM
        ? records.filter((r) => r.noRM === historyPatientNoRM)
        : [],
    [records, historyPatientNoRM]
  );

  return (
    <div className="space-y-5">
      {/* Form Registrasi / Edit Pasien */}
      <div
        ref={formRef}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {editId ? `Edit Data Pasien (${editNoRM})` : 'Registrasi Pasien Baru'}
          </h2>
          <button
            type="button"
            onClick={() => setManualMode((m) => !m)}
            className="text-xs font-medium text-[#1b6b4a] hover:underline dark:text-emerald-400"
          >
            {manualMode ? 'Gunakan pilihan wilayah otomatis' : 'Isi alamat secara manual'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label htmlFor="pNik" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              NIK (16 Digit Angka) *
            </label>
            <input
              id="pNik"
              type="text"
              maxLength={16}
              inputMode="numeric"
              value={nik}
              onChange={(e) => setNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
              placeholder="3303xxxxxxxxxxxx"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pNama" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nama Lengkap *
            </label>
            <input
              id="pNama"
              type="text"
              value={nama}
              onChange={(e) => setNama(toTitleCase(e.target.value))}
              placeholder="Nama lengkap pasien"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pUmur" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Umur
            </label>
            <input
              id="pUmur"
              type="text"
              value={umur}
              onChange={(e) => setUmur(e.target.value)}
              placeholder="Contoh: 35 Tahun"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pJK" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jenis Kelamin
            </label>
            <select
              id="pJK"
              value={jk}
              onChange={(e) =>
                setJk(e.target.value === 'Perempuan' ? 'Perempuan' : 'Laki-laki')
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>

          <div>
            <label htmlFor="pHp" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              No. HP / WhatsApp
            </label>
            <input
              id="pHp"
              type="text"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pAlamat" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Alamat Lengkap
            </label>
            <input
              id="pAlamat"
              type="text"
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              readOnly={!manualMode}
              placeholder={
                manualMode
                  ? 'Ketik alamat lengkap pasien'
                  : 'Otomatis terisi dari pilihan wilayah'
              }
              className={`w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:text-slate-100 ${
                manualMode
                  ? 'bg-white dark:bg-slate-950'
                  : 'bg-slate-50 dark:bg-slate-800/60'
              }`}
            />
          </div>

          <div>
            <label htmlFor="pGolDarah" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Golongan Darah
            </label>
            <select
              id="pGolDarah"
              value={golDarah}
              onChange={(e) => setGolDarah(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">-- Belum diketahui --</option>
              {['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(
                (g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="pAlergi" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Riwayat Alergi (Obat / Makanan)
            </label>
            <input
              id="pAlergi"
              type="text"
              value={alergi}
              onChange={(e) => setAlergi(e.target.value)}
              placeholder="Contoh: Amoxicillin, Aspirin, Seafood (kosongkan bila tidak ada)"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-400/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Region Selector or Manual Desa Input */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="md:col-span-3">
              <label
                htmlFor="pAlamatDetail"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nama Jalan / No. Rumah / Patokan (Opsional)
              </label>
              <input
                id="pAlamatDetail"
                type="text"
                value={alamatDetail}
                onChange={(e) => handleAlamatDetailChange(e.target.value)}
                placeholder="Contoh: Jl. Ahmad Yani No. 12, Perum Griya Indah, depan mushola"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="pKodePos"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kode Pos (Opsional)
              </label>
              <input
                id="pKodePos"
                type="text"
                maxLength={5}
                inputMode="numeric"
                value={kodePos}
                onChange={(e) => handleKodePosChange(e.target.value)}
                placeholder="Contoh: 53319"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {kodePosAuto && kodePos && (
                <p className="mt-0.5 text-[11px] text-[#1b6b4a] dark:text-emerald-400">
                  Terisi otomatis dari desa
                </p>
              )}
            </div>
          </div>

          {/* Alamat Kedua (Opsional) */}
          <div className="pt-1">
            {!showAlamat2 ? (
              <button
                type="button"
                onClick={() => setShowAlamat2(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b6b4a] hover:underline dark:text-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Alamat Kedua (Opsional)
              </button>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/60">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="pAlamat2"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Alamat Kedua / Domisili Lain (Opsional)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAlamat2('');
                      setShowAlamat2(false);
                    }}
                    className="text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
                  >
                    Hapus alamat kedua
                  </button>
                </div>
                <input
                  id="pAlamat2"
                  type="text"
                  value={alamat2}
                  onChange={(e) => setAlamat2(e.target.value)}
                  placeholder="Contoh: Alamat kantor, kos, atau rumah kedua"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            )}
          </div>

          {manualMode ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="pDesaManual" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nama Desa / Kelurahan (untuk rekap)
                </label>
                <input
                  id="pDesaManual"
                  type="text"
                  value={desaManual}
                  onChange={(e) => setDesaManual(toTitleCase(e.target.value))}
                  placeholder="Contoh: Kembaran Kulon"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {regionError
                    ? 'Data wilayah otomatis sedang tidak dapat dimuat (offline). Silakan ketik alamat, nama desa, dan kode pos secara manual jika perlu.'
                    : 'Mode input alamat manual aktif. Kode pos bersifat opsional dan dapat dikosongkan.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="pProv" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Provinsi
                </label>
                <select
                  id="pProv"
                  value={provId}
                  onChange={(e) => handleProvChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">
                    {regionLoading ? 'Memuat provinsi...' : '-- Pilih Provinsi --'}
                  </option>
                  {provinces.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatRegionName(p.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pKab" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kabupaten / Kota
                </label>
                <select
                  id="pKab"
                  value={kabId}
                  disabled={!provId || regencies.length === 0}
                  onChange={(e) => handleKabChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">
                    {provId ? '-- Pilih Kab/Kota --' : '-- Pilih Provinsi dulu --'}
                  </option>
                  {regencies.map((k) => (
                    <option key={k.id} value={k.id}>
                      {formatRegionName(k.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pKec" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kecamatan
                </label>
                <select
                  id="pKec"
                  value={kecId}
                  disabled={!kabId || districts.length === 0}
                  onChange={(e) => handleKecChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">
                    {kabId ? '-- Pilih Kecamatan --' : '-- Pilih Kab/Kota dulu --'}
                  </option>
                  {districts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatRegionName(c.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pDesa" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Desa / Kelurahan
                </label>
                <select
                  id="pDesa"
                  value={desaId}
                  disabled={!kecId || villages.length === 0}
                  onChange={(e) => handleDesaChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">
                    {kecId ? '-- Pilih Desa/Kelurahan --' : '-- Pilih Kecamatan dulu --'}
                  </option>
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {formatRegionName(v.name)}
                      {v.postal_code ? ` (${v.postal_code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pRT" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  RT
                </label>
                <input
                  id="pRT"
                  type="text"
                  maxLength={3}
                  inputMode="numeric"
                  value={rt}
                  onChange={(e) => handleRtChange(e.target.value)}
                  placeholder="001"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="pRW" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  RW
                </label>
                <input
                  id="pRW"
                  type="text"
                  maxLength={3}
                  inputMode="numeric"
                  value={rw}
                  onChange={(e) => handleRwChange(e.target.value)}
                  placeholder="002"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
          >
            <Save className="h-3.5 w-3.5" />
            {editId ? 'Perbarui Pasien' : 'Simpan Pasien'}
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
          >
            <Stethoscope className="h-3.5 w-3.5" />
            Simpan &amp; Antrekan
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Daftar Pasien */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Daftar Data Pasien
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filteredPatients.length} dari {patients.length} pasien
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Nama / NIK / No. RM..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">No. RM</th>
                <th className="px-4 py-3">NIK</th>
                <th className="px-4 py-3">Nama &amp; Ringkasan Terakhir</th>
                <th className="px-4 py-3">JK / Umur</th>
                <th className="px-4 py-3">No. HP</th>
                <th className="px-4 py-3">Alamat / Desa</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {searchQuery
                      ? 'Tidak ada pasien yang cocok dengan pencarian.'
                      : 'Belum ada data pasien.'}
                  </td>
                </tr>
              ) : (
                filteredPatients.map((p) => {
                  const latestRecord = records.find((r) => r.noRM === p.noRM);
                  const latestCost = latestRecord
                    ? getRecordCostSummary(latestRecord, transactions)
                    : null;
                  return (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums align-top">
                      {p.noRM}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums align-top">
                      {p.nik || '-'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 align-top">
                      <div>{p.nama}</div>
                      {(p.golDarah || p.alergi) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-normal">
                          {p.golDarah && (
                            <span className="font-semibold text-slate-600 dark:text-slate-400">
                              Gol. {p.golDarah}
                            </span>
                          )}
                          {p.alergi && (
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              Alergi: {p.alergi}
                            </span>
                          )}
                        </div>
                      )}
                      {latestRecord && latestCost && (
                        <div className="mt-1 space-y-0.5 border-l-2 border-[#1b6b4a]/30 pl-2 text-[11px] font-normal leading-snug text-slate-600 dark:text-slate-400">
                          <div>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">Keluhan:</span>{' '}
                            {latestRecord.s
                              ? latestRecord.s.replace(/\n/g, ' ').slice(0, 70) +
                                (latestRecord.s.length > 70 ? '...' : '')
                              : '-'}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">Vital:</span>{' '}
                            {formatVitalSignsLine(latestRecord, true)}
                          </div>
                          {latestRecord.tindakanText && (
                            <div>
                              <span className="font-semibold text-slate-700 dark:text-slate-300">Tindakan:</span>{' '}
                              {latestRecord.tindakanText}
                            </div>
                          )}
                          <div>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">Resep:</span>{' '}
                            {latestRecord.resepText || '-'}
                          </div>
                          <div className="tabular-nums">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">Biaya:</span>{' '}
                            <span className="font-mono font-semibold text-[#1b6b4a] dark:text-emerald-400">
                              {formatRupiah(latestCost.total)}
                            </span>{' '}
                            <span className="text-slate-400">
                              ({latestCost.jenisLayanan}
                              {latestCost.biayaTindakan > 0 ? ' + Tindakan' : ''}
                              {latestCost.status ? ` · ${latestCost.status}` : ''}
                              {latestCost.sisa && latestCost.sisa > 0 && latestCost.terbayar && latestCost.terbayar > 0
                                ? `, sisa ${formatRupiah(latestCost.sisa)}`
                                : ''}
                              )
                            </span>
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap align-top">
                      {p.jk} / {p.umur || '-'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums align-top">
                      {p.hp || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 align-top" title={[p.alamat, p.alamat2].filter(Boolean).join(' | ')}>
                      <div>{extractDesaName(p)}</div>
                      {p.kodePos && (
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {p.kodePos}
                        </div>
                      )}
                      {p.alamat2 && (
                        <div className="mt-0.5 text-[11px] text-[#1b6b4a] dark:text-emerald-400">
                          + Alamat 2
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right align-top">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setHistoryPatientNoRM(p.noRM)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Riwayat
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrint({ kind: 'kartu', patient: p })}
                          className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Kartu
                        </button>
                        <button
                          type="button"
                          onClick={() => setLetterMenuTarget(p)}
                          title="Buat Surat Sakit, Surat Sehat, atau Surat Rujukan (PDF / Cetak)"
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-[#0f4c35] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0"
                        >
                          <ClipboardPlus className="h-3.5 w-3.5" />
                          Surat
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(p)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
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

      {/* Rekap Pasien per Desa / Wilayah */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Rekap Pasien per Desa / Wilayah
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dikelompokkan berdasarkan nama desa atau kelurahan
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={filterDesa}
              onChange={(e) => setFilterDesa(e.target.value)}
              placeholder="Filter nama desa..."
              className="w-48 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={exportDesaCSV}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="w-14 px-5 py-3">No.</th>
                <th className="px-4 py-3">Desa / Wilayah</th>
                <th className="w-36 px-4 py-3 text-right">Jumlah Pasien</th>
                <th className="w-28 px-5 py-3 text-right">Persentase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {desaStats.filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Tidak ada desa/wilayah yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                <>
                  {desaStats.filtered.map(([desaName, count], idx) => (
                    <tr key={desaName} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {desaName}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {count}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {desaStats.total ? ((count / desaStats.total) * 100).toFixed(1) : '0.0'}%
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-semibold dark:bg-slate-950/60">
                    <td colSpan={2} className="px-5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                      {desaStats.hasFilter ? 'Total Hasil Filter' : 'Total Keseluruhan'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {desaStats.total}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums">
                      100%
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Riwayat Penyakit Pasien */}
      <Modal
        open={Boolean(historyPatientNoRM)}
        onClose={() => setHistoryPatientNoRM(null)}
        title={`Riwayat Penyakit: ${historyPatient?.nama || historyPatientNoRM || ''}`}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setHistoryPatientNoRM(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                if (!historyPatientNoRM) return;
                const noRM = historyPatientNoRM;
                setHistoryPatientNoRM(null);
                onPrint({
                  kind: 'riwayat',
                  patient: historyPatient,
                  noRM,
                  records: historyRecords,
                  transactions,
                });
              }}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Cetak Laporan
            </button>
          </>
        }
      >
        <div className="mb-3 space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <div>
            <strong>No. RM:</strong> <span className="font-mono">{historyPatientNoRM}</span> ·{' '}
            <strong>NIK:</strong> <span className="font-mono">{historyPatient?.nik || '-'}</span> ·{' '}
            <strong>Total Kunjungan:</strong> {historyRecords.length}x
          </div>
          {historyPatient?.alamat && (
            <div>
              <strong>Alamat 1:</strong> {historyPatient.alamat}
            </div>
          )}
          {historyPatient?.alamat2 && (
            <div>
              <strong>Alamat 2:</strong> {historyPatient.alamat2}
            </div>
          )}
          {(historyPatient?.golDarah || historyPatient?.alergi) && (
            <div>
              <strong>Gol. Darah:</strong> {historyPatient.golDarah || '-'} ·{' '}
              <span className={historyPatient.alergi ? 'font-semibold text-red-600 dark:text-red-400' : ''}>
                <strong>Alergi:</strong> {historyPatient.alergi || 'Tidak ada catatan'}
              </span>
            </div>
          )}
        </div>
        {historyRecords.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada riwayat pemeriksaan untuk pasien ini.
          </p>
        ) : (
          <div className="space-y-3">
            {historyRecords.map((r, i) => {
              const cost = getRecordCostSummary(r, transactions);
              return (
                <div
                  key={r.id}
                  className="rounded-lg border border-slate-200 p-3.5 text-xs leading-relaxed dark:border-slate-800"
                >
                  <div className="mb-1.5 flex flex-wrap items-start justify-between gap-2">
                    <span className="font-semibold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                      #{historyRecords.length - i} — {r.tgl}
                    </span>
                    <span className="whitespace-pre-line text-right font-semibold text-slate-800 dark:text-slate-100">
                      {r.a || 'Tanpa Diagnosa'}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Keluhan (S):</strong> {r.s ? r.s.replace(/\n/g, ' ') : '-'}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Tanda Vital:</strong> {formatVitalSignsLine(r, true)}
                  </div>
                  {r.labRingkas && (
                    <div className="text-slate-600 dark:text-slate-300">
                      <strong>Lab:</strong> {r.labRingkas}
                    </div>
                  )}
                  {r.tindakanText && (
                    <div className="text-slate-600 dark:text-slate-300">
                      <strong>Tindakan:</strong> {r.tindakanText}
                    </div>
                  )}
                  {r.p && (
                    <div className="text-slate-600 dark:text-slate-300">
                      <strong>Plan (P):</strong> {r.p}
                    </div>
                  )}
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Resep:</strong> {r.resepText || '-'}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-1.5 text-slate-700 dark:border-slate-800 dark:text-slate-200 tabular-nums">
                    <span>
                      <strong>Biaya:</strong> Jasa {cost.jenisLayanan} ({formatRupiah(cost.biayaJasa)})
                      {cost.biayaTindakan > 0 ? ` + Tindakan ${formatRupiah(cost.biayaTindakan)}` : ''}
                      {cost.biayaObat > 0 ? ` + Obat ${formatRupiah(cost.biayaObat)}` : ''}
                      {cost.diskon > 0 ? ` - Diskon ${formatRupiah(cost.diskon)}` : ''}
                    </span>
                    <span className="font-mono font-bold text-[#1b6b4a] dark:text-emerald-400">
                      {formatRupiah(cost.total)}
                      {cost.status ? ` (${cost.status})` : ''}
                      {cost.sisa && cost.sisa > 0 && cost.terbayar && cost.terbayar > 0
                        ? ` · Sisa ${formatRupiah(cost.sisa)}`
                        : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Arsip Surat Medis & Informed Consent Pasien */}
        {(() => {
          const patientLetters = (arsipSurat || []).filter(
            (s) => s.noRM === historyPatientNoRM
          );
          const jenisBadge = (j: ArchivedLetterType) =>
            j === 'informed_consent'
              ? { label: 'Informed Consent', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' }
              : j === 'sakit'
                ? { label: 'Surat Sakit', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' }
                : j === 'sehat'
                  ? { label: 'Surat Sehat', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' }
                  : { label: 'Surat Rujukan', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300' };
          return (
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <FileSignature className="h-3.5 w-3.5 text-[#1b6b4a] dark:text-emerald-400" />
                Arsip Surat Medis &amp; Informed Consent ({patientLetters.length})
              </h4>
              {patientLetters.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3.5 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Belum ada arsip surat untuk pasien ini. Surat yang dicetak atau diekspor PDF akan tersimpan otomatis di sini.
                </p>
              ) : (
                <div className="space-y-2">
                  {patientLetters.map((letter) => {
                    const badge = jenisBadge(letter.jenis);
                    return (
                      <div
                        key={letter.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {letter.judul}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            No: <span className="font-mono">{letter.nomorSurat}</span> ·{' '}
                            {formatISOToID(letter.tanggalSuratISO)}
                            {letter.dibuatOleh ? ` · ${letter.dibuatOleh}` : ''}
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReprintArchived(letter)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Printer className="h-3 w-3" />
                            Cetak
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportArchivedPdf(letter)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0f4c35]"
                          >
                            <FileDown className="h-3 w-3" />
                            PDF
                          </button>
                          {isAdmin && onDeleteArchivedLetter && (
                            <button
                              type="button"
                              onClick={() => onDeleteArchivedLetter(letter.id)}
                              title="Hapus arsip surat"
                              className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Modal Surat Keterangan Sakit */}
      <Modal
        open={Boolean(sickTarget)}
        onClose={() => setSickTarget(null)}
        title={`Surat Keterangan Sakit — ${sickTarget?.nama || ''}`}
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSickTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                const data = buildSickLetterData();
                if (!data) return;
                archiveSick(data);
                setSickTarget(null);
                onPrint({ kind: 'sakit', data });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={handleExportSickPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              <FileDown className="h-3.5 w-3.5" />
              Ekspor PDF
            </button>
          </>
        }
      >
        {sickTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <label htmlFor="skNomor" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nomor Surat
                </label>
                <input
                  id="skNomor"
                  type="text"
                  value={skNomor}
                  onChange={(e) => setSkNomor(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="skTanggal" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tanggal Surat
                </label>
                <input
                  id="skTanggal"
                  type="date"
                  value={skTanggalISO}
                  onChange={(e) => {
                    const nextISO = e.target.value;
                    setSkTanggalISO(nextISO);
                    if (nextISO) {
                      setSkNomor(getDefaultNomorSuratSakit(sickTarget, nextISO, settings.nama));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="skPekerjaan" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Pekerjaan / Instansi (Opsional)
                </label>
                <input
                  id="skPekerjaan"
                  type="text"
                  value={skPekerjaan}
                  onChange={(e) => setSkPekerjaan(e.target.value)}
                  placeholder="Contoh: Karyawan / Pelajar"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="skDari" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Dari Tanggal
                </label>
                <input
                  id="skDari"
                  type="date"
                  value={skDariISO}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setSkDariISO(nextStart);
                    if (nextStart) {
                      const nextEnd = addDaysToISO(nextStart, Math.max(0, skHari - 1));
                      setSkSampaiISO(nextEnd);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="skHari" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Jumlah Hari Istirahat
                </label>
                <input
                  id="skHari"
                  type="number"
                  min={1}
                  max={90}
                  value={skHari}
                  onChange={(e) => {
                    const d = Math.max(1, Math.min(90, Number(e.target.value) || 1));
                    setSkHari(d);
                    if (skDariISO) {
                      setSkSampaiISO(addDaysToISO(skDariISO, d - 1));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="skSampai" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Sampai Tanggal
                </label>
                <input
                  id="skSampai"
                  type="date"
                  value={skSampaiISO}
                  min={skDariISO}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    setSkSampaiISO(nextEnd);
                    if (skDariISO && nextEnd) {
                      setSkHari(diffDaysInclusiveISO(skDariISO, nextEnd));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="skDokter" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nama Dokter Pemeriksa
                </label>
                <input
                  id="skDokter"
                  type="text"
                  list="skDokterList"
                  value={skDokter}
                  onChange={(e) => setSkDokter(e.target.value)}
                  placeholder="dr. ..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <datalist id="skDokterList">
                  {doctorUsers.map((u) => (
                    <option key={u.id} value={u.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="skSip" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No. SIP / STR / NIP (Opsional)
                </label>
                <input
                  id="skSip"
                  type="text"
                  value={skSip}
                  onChange={(e) => setSkSip(e.target.value)}
                  placeholder="Contoh: SIP. 440/123/2025"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="skCatatan" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  id="skCatatan"
                  type="text"
                  value={skCatatan}
                  onChange={(e) => setSkCatatan(e.target.value)}
                  placeholder="Contoh: Disarankan kontrol ulang"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={skShowDiagnosa}
                    onChange={(e) => setSkShowDiagnosa(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-[#1b6b4a] focus:ring-[#1b6b4a]"
                  />
                  Cantumkan diagnosa / keterangan penyakit pada surat
                </label>
                {skShowDiagnosa && (
                  <input
                    type="text"
                    value={skDiagnosa}
                    onChange={(e) => setSkDiagnosa(e.target.value)}
                    placeholder="Contoh: ISPA / Demam akut"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                )}
              </div>
            </div>

            {/* Pratinjau A4 Surat Keterangan Sakit */}
            <div className="rounded-lg border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-900 shadow-sm">
              <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-3">
                <div className="h-10 w-10 shrink-0">
                  <ClinicLogo idSuffix="previewSakit" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-[#1b6b4a]">
                    {settings.nama}
                  </div>
                  <div className="text-[11px] text-slate-600">{settings.info}</div>
                </div>
              </div>

              <div className="mt-3 text-center">
                <div className="inline-block border-b border-slate-900 font-display text-sm font-bold">
                  SURAT KETERANGAN SAKIT
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                  Nomor: {skNomor || '-'}
                </div>
              </div>

              <p className="mt-3 text-[11px]">
                Yang bertanda tangan di bawah ini, dokter pemeriksa pada{' '}
                <strong>{settings.nama}</strong>, menerangkan bahwa:
              </p>

              <table className="mt-2 w-full text-[11px]">
                <tbody>
                  <tr>
                    <td className="w-36 py-0.5 text-slate-600">Nama Lengkap</td>
                    <td className="w-3 py-0.5">:</td>
                    <td className="py-0.5 font-bold">{sickTarget.nama}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">No. Rekam Medis</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5 font-mono">{sickTarget.noRM}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">NIK</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5 font-mono">{sickTarget.nik || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">Umur / Jenis Kelamin</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5">
                      {sickTarget.umur || '-'} / {sickTarget.jk || '-'}
                    </td>
                  </tr>
                  {skPekerjaan.trim() && (
                    <tr>
                      <td className="py-0.5 text-slate-600">Pekerjaan / Instansi</td>
                      <td className="py-0.5">:</td>
                      <td className="py-0.5">{skPekerjaan.trim()}</td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-0.5 align-top text-slate-600">Alamat</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5">{sickTarget.alamat || '-'}</td>
                  </tr>
                  {skShowDiagnosa && skDiagnosa.trim() && (
                    <tr>
                      <td className="py-0.5 align-top text-slate-600">Diagnosa</td>
                      <td className="py-0.5 align-top">:</td>
                      <td className="py-0.5">{skDiagnosa.trim()}</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <p className="mt-3 text-[11px]">
                Berdasarkan hasil pemeriksaan kesehatan yang telah dilakukan, yang bersangkutan
                saat ini dalam keadaan sakit sehingga perlu beristirahat selama{' '}
                <strong>
                  {Math.max(1, Math.floor(skHari || 1))} (
                  {numberToTerbilang(Math.max(1, Math.floor(skHari || 1)))}) hari
                </strong>
                , terhitung mulai tanggal <strong>{formatLongDateID(skDariISO)}</strong> sampai
                dengan tanggal <strong>{formatLongDateID(skSampaiISO)}</strong>.
              </p>

              {skCatatan.trim() && (
                <p className="mt-2 text-[11px] italic text-slate-600">
                  Catatan: {skCatatan.trim()}
                </p>
              )}

              <p className="mt-2 text-[11px]">
                Demikian surat keterangan sakit ini dibuat dengan sebenarnya untuk dapat
                dipergunakan sebagaimana mestinya.
              </p>

              <div className="mt-4 flex justify-end text-[11px]">
                <div className="w-52">
                  <div>{formatLongDateID(skTanggalISO)}</div>
                  <div>Dokter Pemeriksa,</div>
                  <div className="font-bold">{settings.nama}</div>
                  <div className="h-9" />
                  <div className="border-t border-slate-300 pt-1 font-bold">
                    {skDokter.trim() || 'dr. Pemeriksa'}
                  </div>
                  {skSip.trim() && <div className="text-slate-500">{skSip.trim()}</div>}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Pilihan Jenis Surat */}
      <Modal
        open={Boolean(letterMenuTarget)}
        onClose={() => setLetterMenuTarget(null)}
        title={`Buat Surat Medis — ${letterMenuTarget?.nama || ''}`}
        maxWidth="max-w-md"
        footer={
          <button
            type="button"
            onClick={() => setLetterMenuTarget(null)}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Tutup
          </button>
        }
      >
        {letterMenuTarget && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih jenis surat keterangan medis untuk pasien{' '}
              <strong className="text-slate-800 dark:text-slate-100">
                {letterMenuTarget.nama}
              </strong>{' '}
              ({letterMenuTarget.noRM}).
            </p>
            <button
              type="button"
              onClick={() => {
                const p = letterMenuTarget;
                setLetterMenuTarget(null);
                openSuratSakitModal(p);
              }}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-[#1b6b4a] hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30"
            >
              <ClipboardPlus className="mt-0.5 h-5 w-5 shrink-0 text-[#1b6b4a] dark:text-emerald-400" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Surat Keterangan Sakit
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Jumlah hari istirahat, rentang tanggal, tanda tangan dokter (PDF / Cetak).
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                const p = letterMenuTarget;
                setLetterMenuTarget(null);
                openSuratSehatModal(p);
              }}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-[#1b6b4a] hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30"
            >
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Surat Keterangan Sehat
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Tanda vital, tes buta warna, keperluan kerja/sekolah/SIM (PDF / Cetak).
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                const p = letterMenuTarget;
                setLetterMenuTarget(null);
                openSuratRujukanModal(p);
              }}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-sky-600 hover:bg-sky-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-sky-500 dark:hover:bg-sky-950/30"
            >
              <Stethoscope className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Surat Rujukan Medis
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Rujukan ke RS/poli tujuan lengkap dengan diagnosa, terapi, &amp; alergi (PDF / Cetak).
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                const p = letterMenuTarget;
                setLetterMenuTarget(null);
                setConsentTarget(p);
              }}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-amber-600 hover:bg-amber-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-amber-500 dark:hover:bg-amber-950/30"
            >
              <FileSignature className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Surat Informed Consent
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Persetujuan atau penolakan tindakan medis lengkap dengan risiko &amp; tanda tangan saksi (PDF / Cetak).
                </div>
              </div>
            </button>
          </div>
        )}
      </Modal>

      <InformedConsentModal
        open={Boolean(consentTarget)}
        onClose={() => setConsentTarget(null)}
        settings={settings}
        staffUsers={staffUsers}
        currentUser={currentUser}
        patients={patients}
        procedures={procedures}
        records={records}
        initialPatient={consentTarget}
        onPrint={onPrint}
        onArchiveLetter={onArchiveLetter}
        onNotify={onNotify}
      />

      {/* Modal Surat Keterangan Sehat */}
      <Modal
        open={Boolean(healthyTarget)}
        onClose={() => setHealthyTarget(null)}
        title={`Surat Keterangan Sehat — ${healthyTarget?.nama || ''}`}
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setHealthyTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                const data = buildHealthyData();
                if (!data) return;
                archiveHealthy(data);
                setHealthyTarget(null);
                onPrint({ kind: 'sehat', data });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={handleExportHealthyPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              <FileDown className="h-3.5 w-3.5" />
              Ekspor PDF
            </button>
          </>
        }
      >
        {healthyTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nomor Surat
                </label>
                <input
                  type="text"
                  value={shNomor}
                  onChange={(e) => setShNomor(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tanggal Surat
                </label>
                <input
                  type="date"
                  value={shTanggalISO}
                  onChange={(e) => {
                    const nextISO = e.target.value;
                    setShTanggalISO(nextISO);
                    if (nextISO) {
                      setShNomor(getDefaultNomorSuratSehat(healthyTarget, nextISO, settings.nama));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Keperluan
                </label>
                <input
                  type="text"
                  value={shKeperluan}
                  onChange={(e) => setShKeperluan(e.target.value)}
                  placeholder="Melamar kerja / Sekolah / SIM"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tekanan Darah
                </label>
                <input
                  type="text"
                  value={shTensi}
                  onChange={(e) => setShTensi(e.target.value)}
                  placeholder="120/80 mmHg"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tinggi / Berat Badan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={shTB}
                    onChange={(e) => setShTB(e.target.value)}
                    placeholder="TB (cm)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={shBB}
                    onChange={(e) => setShBB(e.target.value)}
                    placeholder="BB (kg)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nadi (x/menit)
                </label>
                <input
                  type="text"
                  value={shNadi}
                  onChange={(e) => setShNadi(e.target.value)}
                  placeholder="80"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tes Buta Warna
                </label>
                <select
                  value={shButaWarna}
                  onChange={(e) =>
                    setShButaWarna(e.target.value as 'Tidak' | 'Parsial' | 'Total')
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Tidak">Tidak Buta Warna</option>
                  <option value="Parsial">Buta Warna Parsial</option>
                  <option value="Total">Buta Warna Total</option>
                </select>
              </div>
              <div className="sm:col-span-1 lg:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kesimpulan
                </label>
                <select
                  value={shKesimpulan}
                  onChange={(e) =>
                    setShKesimpulan(
                      e.target.value as 'SEHAT' | 'SEHAT DENGAN CATATAN'
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="SEHAT">SEHAT</option>
                  <option value="SEHAT DENGAN CATATAN">SEHAT DENGAN CATATAN</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nama Dokter
                </label>
                <input
                  type="text"
                  list="shDokterList"
                  value={shDokter}
                  onChange={(e) => setShDokter(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <datalist id="shDokterList">
                  {doctorUsers.map((u) => (
                    <option key={u.id} value={u.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No. SIP / STR (Opsional)
                </label>
                <input
                  type="text"
                  value={shSip}
                  onChange={(e) => setShSip(e.target.value)}
                  placeholder="SIP. 440/123/2025"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={shCatatan}
                  onChange={(e) => setShCatatan(e.target.value)}
                  placeholder="Keterangan tambahan..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-900 shadow-sm">
              <div className="flex items-center justify-between border-b-2 border-[#1b6b4a] pb-2">
                <div>
                  <div className="font-display text-sm font-bold text-[#1b6b4a]">
                    {settings.nama}
                  </div>
                  <div className="text-[11px] text-slate-500">{settings.info}</div>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-500">
                  {shNomor}
                </div>
              </div>
              <div className="mt-2.5 text-center font-display text-sm font-bold">
                SURAT KETERANGAN SEHAT
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 rounded bg-slate-50 p-2.5 text-[11px]">
                <div>Nama: <strong>{healthyTarget.nama}</strong></div>
                <div>Gol. Darah: <strong>{healthyTarget.golDarah || '-'}</strong></div>
                <div>TD / Nadi: <strong>{shTensi || '-'} / {shNadi || '-'} x/mnt</strong></div>
                <div>TB / BB: <strong>{shTB || '-'} cm / {shBB || '-'} kg</strong></div>
                <div>Buta Warna: <strong>{shButaWarna}</strong></div>
                <div>Kesimpulan: <strong className="text-[#1b6b4a]">{shKesimpulan}</strong></div>
              </div>
              <div className="mt-2 text-[11px] text-slate-600">
                Keperluan: <strong>{shKeperluan || 'Umum'}</strong> · Dokter:{' '}
                <strong>{shDokter || 'dr. Pemeriksa'}</strong>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Surat Rujukan Medis */}
      <Modal
        open={Boolean(referralTarget)}
        onClose={() => setReferralTarget(null)}
        title={`Surat Rujukan Medis — ${referralTarget?.nama || ''}`}
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReferralTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                const data = buildReferralData();
                if (!data) return;
                archiveReferral(data);
                setReferralTarget(null);
                onPrint({ kind: 'rujukan', data });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={handleExportReferralPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              <FileDown className="h-3.5 w-3.5" />
              Ekspor PDF
            </button>
          </>
        }
      >
        {referralTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nomor Surat
                </label>
                <input
                  type="text"
                  value={rjNomor}
                  onChange={(e) => setRjNomor(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tanggal Rujukan
                </label>
                <input
                  type="date"
                  value={rjTanggalISO}
                  onChange={(e) => {
                    const nextISO = e.target.value;
                    setRjTanggalISO(nextISO);
                    if (nextISO) {
                      setRjNomor(
                        getDefaultNomorSuratRujukan(referralTarget, nextISO, settings.nama)
                      );
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Poli Tujuan
                </label>
                <input
                  type="text"
                  value={rjPoli}
                  onChange={(e) => setRjPoli(e.target.value)}
                  placeholder="Penyakit Dalam / Anak / IGD"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Rumah Sakit / Fasilitas Kesehatan Tujuan
                </label>
                <input
                  type="text"
                  value={rjFaskes}
                  onChange={(e) => setRjFaskes(e.target.value)}
                  placeholder="Contoh: RSUD dr. Goeteng Taroenadibrata"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Diagnosa Sementara
                </label>
                <input
                  type="text"
                  value={rjDiagnosa}
                  onChange={(e) => setRjDiagnosa(e.target.value)}
                  placeholder="Diagnosa kerja / kode ICD-10"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Keluhan Utama &amp; Ringkasan Pemeriksaan
                </label>
                <textarea
                  rows={2}
                  value={rjKeluhan}
                  onChange={(e) => setRjKeluhan(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Terapi / Obat yang Sudah Diberikan
                </label>
                <input
                  type="text"
                  value={rjTerapi}
                  onChange={(e) => setRjTerapi(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Alasan Rujukan
                </label>
                <input
                  type="text"
                  value={rjAlasan}
                  onChange={(e) => setRjAlasan(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nama Dokter Perujuk
                </label>
                <input
                  type="text"
                  list="rjDokterList"
                  value={rjDokter}
                  onChange={(e) => setRjDokter(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <datalist id="rjDokterList">
                  {doctorUsers.map((u) => (
                    <option key={u.id} value={u.nama} />
                  ))}
                </datalist>
              </div>
              <div className="sm:col-span-1 lg:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No. SIP / STR (Opsional)
                </label>
                <input
                  type="text"
                  value={rjSip}
                  onChange={(e) => setRjSip(e.target.value)}
                  placeholder="SIP. 440/123/2025"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {referralTarget.alergi && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                Peringatan Alergi Tercatat (otomatis dicantumkan pada surat): {referralTarget.alergi}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={isAdmin && Boolean(deleteTarget)}
        title="Hapus Data Pasien"
        description={`Yakin ingin menghapus data pasien ${deleteTarget?.nama} (${deleteTarget?.noRM})?`}
        onConfirm={() => {
          if (isAdmin && deleteTarget) onDeletePatient(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
