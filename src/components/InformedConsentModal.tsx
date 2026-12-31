import { useEffect, useMemo, useState } from 'react';
import { FileDown, Printer, UserCheck } from 'lucide-react';
import {
  ClinicSettings,
  InformedConsentData,
  MedicalRecord,
  Patient,
  PrintPayload,
  ProcedureItem,
  StaffUser,
} from '../types';
import { getTodayISO } from '../utils';
import {
  exportInformedConsentPdf,
  getConsentTemplateForProcedure,
  getDefaultNomorInformedConsent,
} from '../utils/suratKlinikPdf';
import { Modal } from './Modal';

interface InformedConsentModalProps {
  open: boolean;
  onClose: () => void;
  settings: ClinicSettings;
  staffUsers: StaffUser[];
  currentUser: StaffUser;
  patients: Patient[];
  procedures: ProcedureItem[];
  records: MedicalRecord[];
  initialPatient?: Patient | null;
  initialProcedure?: ProcedureItem | null;
  onPrint: (payload: PrintPayload) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const HUBUNGAN_OPTIONS = [
  'Diri Sendiri',
  'Suami',
  'Istri',
  'Orang Tua',
  'Anak',
  'Wali / Keluarga',
];

export function InformedConsentModal({
  open,
  onClose,
  settings,
  staffUsers,
  currentUser,
  patients,
  procedures,
  records,
  initialPatient,
  initialProcedure,
  onPrint,
  onNotify,
}: InformedConsentModalProps) {
  const doctorUsers = useMemo(
    () => staffUsers.filter((u) => u.role === 'Dokter'),
    [staffUsers]
  );

  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedProcId, setSelectedProcId] = useState<string>('');
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSuratISO, setTanggalSuratISO] = useState(getTodayISO());
  const [keputusan, setKeputusan] = useState<'SETUJU' | 'MENOLAK'>('SETUJU');
  const [namaTindakan, setNamaTindakan] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [tujuanIndikasi, setTujuanIndikasi] = useState('');
  const [prosedurTataCara, setProsedurTataCara] = useState('');
  const [risikoKomplikasi, setRisikoKomplikasi] = useState('');
  const [alternatif, setAlternatif] = useState('');
  const [catatan, setCatatan] = useState('');

  const [pemberiNama, setPemberiNama] = useState('');
  const [pemberiHubungan, setPemberiHubungan] = useState('Diri Sendiri');
  const [pemberiUmur, setPemberiUmur] = useState('');
  const [pemberiNik, setPemberiNik] = useState('');
  const [pemberiAlamat, setPemberiAlamat] = useState('');
  const [saksiKeluarga, setSaksiKeluarga] = useState('');
  const [saksiKlinik, setSaksiKlinik] = useState('');
  const [namaDokter, setNamaDokter] = useState('');
  const [noSipDokter, setNoSipDokter] = useState('');

  const activePatient = useMemo(() => {
    if (initialPatient) return initialPatient;
    return patients.find((p) => String(p.id) === selectedPatientId) || patients[0] || null;
  }, [initialPatient, patients, selectedPatientId]);

  const applyTemplateForProc = (procName: string, kat?: string) => {
    const tpl = getConsentTemplateForProcedure(procName, kat);
    setTujuanIndikasi(tpl.tujuanIndikasi);
    setProsedurTataCara(tpl.prosedurTataCara);
    setRisikoKomplikasi(tpl.risikoKomplikasi);
    setAlternatif(tpl.alternatif);
  };

  useEffect(() => {
    if (!open) return;
    const today = getTodayISO();
    const p = initialPatient || patients[0] || null;
    const proc = initialProcedure || procedures[0] || null;
    const latestRM = p ? records.find((r) => r.noRM === p.noRM) : undefined;
    const defaultDoctor =
      currentUser.role === 'Dokter'
        ? currentUser.nama
        : doctorUsers[0]?.nama || 'dr. Fahmi Achmad Darojat';

    setSelectedPatientId(p ? String(p.id) : '');
    setSelectedProcId(proc ? String(proc.id) : '');
    setTanggalSuratISO(today);
    setKeputusan('SETUJU');
    setNomorSurat(
      p ? getDefaultNomorInformedConsent(p, today, settings.nama) : ''
    );
    const procName = proc?.nama || '';
    setNamaTindakan(procName);
    setDiagnosis(latestRM?.a || '');
    applyTemplateForProc(procName, proc?.kategori);
    setCatatan('');

    setPemberiNama(p?.nama || '');
    setPemberiHubungan('Diri Sendiri');
    setPemberiUmur(p?.umur || '');
    setPemberiNik(p?.nik || '');
    setPemberiAlamat(p?.alamat || '');
    setSaksiKeluarga('');
    setSaksiKlinik(currentUser.nama || '');
    setNamaDokter(defaultDoctor);
    setNoSipDokter('');
  }, [open, initialPatient, initialProcedure, patients, procedures, records, currentUser, doctorUsers, settings.nama]);

  const handleSelectPatientChange = (idStr: string) => {
    setSelectedPatientId(idStr);
    const p = patients.find((x) => String(x.id) === idStr);
    if (!p) return;
    const latestRM = records.find((r) => r.noRM === p.noRM);
    setNomorSurat(getDefaultNomorInformedConsent(p, tanggalSuratISO, settings.nama));
    if (latestRM?.a) setDiagnosis(latestRM.a);
    if (pemberiHubungan === 'Diri Sendiri') {
      setPemberiNama(p.nama);
      setPemberiUmur(p.umur || '');
      setPemberiNik(p.nik || '');
      setPemberiAlamat(p.alamat || '');
    }
  };

  const handleSelectProcedureChange = (idStr: string) => {
    setSelectedProcId(idStr);
    if (!idStr) return;
    const proc = procedures.find((x) => String(x.id) === idStr);
    if (!proc) return;
    setNamaTindakan(proc.nama);
    applyTemplateForProc(proc.nama, proc.kategori);
  };

  const handleCopyPatientToGiver = () => {
    if (!activePatient) return;
    setPemberiHubungan('Diri Sendiri');
    setPemberiNama(activePatient.nama);
    setPemberiUmur(activePatient.umur || '');
    setPemberiNik(activePatient.nik || '');
    setPemberiAlamat(activePatient.alamat || '');
  };

  const buildData = (): InformedConsentData | null => {
    if (!activePatient) {
      onNotify('Pilih pasien terlebih dahulu.', 'error');
      return null;
    }
    if (!namaTindakan.trim()) {
      onNotify('Nama tindakan medis wajib diisi.', 'error');
      return null;
    }
    return {
      nomorSurat:
        nomorSurat.trim() ||
        getDefaultNomorInformedConsent(activePatient, tanggalSuratISO, settings.nama),
      tanggalSuratISO,
      keputusan,
      namaTindakan: namaTindakan.trim(),
      diagnosis: diagnosis.trim(),
      tujuanIndikasi: tujuanIndikasi.trim(),
      prosedurTataCara: prosedurTataCara.trim(),
      risikoKomplikasi: risikoKomplikasi.trim(),
      alternatif: alternatif.trim(),
      catatan: catatan.trim(),
      pemberiNama: pemberiNama.trim() || activePatient.nama,
      pemberiHubungan,
      pemberiUmur: pemberiUmur.trim(),
      pemberiNik: pemberiNik.trim(),
      pemberiAlamat: pemberiAlamat.trim() || activePatient.alamat,
      saksiKeluarga: saksiKeluarga.trim(),
      saksiKlinik: saksiKlinik.trim(),
      namaDokter: namaDokter.trim() || 'dr. Pemeriksa',
      noSipDokter: noSipDokter.trim(),
      patient: activePatient,
    };
  };

  const handleExportPdf = () => {
    const data = buildData();
    if (!data) return;
    try {
      const fileName = exportInformedConsentPdf(settings, data);
      onNotify(`Surat Informed Consent berhasil diekspor: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF Informed Consent.', 'error');
    }
  };

  const handlePreviewPrint = () => {
    const data = buildData();
    if (!data) return;
    onClose();
    onPrint({ kind: 'informed_consent', data });
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Surat Informed Consent${activePatient ? ` — ${activePatient.nama}` : ''}`}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePreviewPrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Pratinjau / Cetak
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
          >
            <FileDown className="h-3.5 w-3.5" />
            Ekspor PDF
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Pilihan Pasien & Tindakan + Keputusan */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label htmlFor="icPasien" className={labelCls}>
              Pasien *
            </label>
            {initialPatient ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                {initialPatient.noRM} — {initialPatient.nama}
                {initialPatient.alergi ? (
                  <span className="ml-1.5 font-bold text-red-600 dark:text-red-400">
                    (Alergi: {initialPatient.alergi})
                  </span>
                ) : null}
              </div>
            ) : (
              <select
                id="icPasien"
                value={selectedPatientId}
                onChange={(e) => handleSelectPatientChange(e.target.value)}
                className={inputCls}
              >
                {patients.length === 0 ? (
                  <option value="">Belum ada pasien terdaftar</option>
                ) : (
                  patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.noRM} — {p.nama}
                    </option>
                  ))
                )}
              </select>
            )}
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="icNomor" className={labelCls}>
              Nomor Surat
            </label>
            <input
              id="icNomor"
              type="text"
              value={nomorSurat}
              onChange={(e) => setNomorSurat(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="icTanggal" className={labelCls}>
              Tanggal Surat
            </label>
            <input
              id="icTanggal"
              type="date"
              value={tanggalSuratISO}
              onChange={(e) => setTanggalSuratISO(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        {/* Keputusan */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            Jenis Pernyataan
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setKeputusan('SETUJU')}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                keputusan === 'SETUJU'
                  ? 'border-[#1b6b4a] bg-emerald-50 text-[#1b6b4a] dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              PERSETUJUAN (SETUJU)
            </button>
            <button
              type="button"
              onClick={() => setKeputusan('MENOLAK')}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                keputusan === 'MENOLAK'
                  ? 'border-red-600 bg-red-50 text-red-700 dark:border-red-500 dark:bg-red-950/50 dark:text-red-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              PENOLAKAN (MENOLAK)
            </button>
          </div>
        </div>

        {/* Informasi Tindakan Medis */}
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="text-xs font-bold text-[#1b6b4a] dark:text-emerald-400">
            Informasi Tindakan Medis
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="icProcCatalog" className={labelCls}>
                Pilih dari Katalog Tindakan
              </label>
              <select
                id="icProcCatalog"
                value={selectedProcId}
                onChange={(e) => handleSelectProcedureChange(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Ketik tindakan manual --</option>
                {procedures.map((proc) => (
                  <option key={proc.id} value={proc.id}>
                    {proc.kode} — {proc.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="icNamaTindakan" className={labelCls}>
                Nama Tindakan Medis *
              </label>
              <input
                id="icNamaTindakan"
                type="text"
                value={namaTindakan}
                onChange={(e) => setNamaTindakan(e.target.value)}
                placeholder="Contoh: Pemasangan Infus, Nebulizer..."
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="icDiagnosis" className={labelCls}>
                Diagnosis / Dasar Medis
              </label>
              <input
                id="icDiagnosis"
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Diagnosa pasien saat tindakan"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="icTujuan" className={labelCls}>
                Tujuan / Indikasi Tindakan
              </label>
              <textarea
                id="icTujuan"
                rows={2}
                value={tujuanIndikasi}
                onChange={(e) => setTujuanIndikasi(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="icProsedur" className={labelCls}>
                Tata Cara / Prosedur
              </label>
              <textarea
                id="icProsedur"
                rows={2}
                value={prosedurTataCara}
                onChange={(e) => setProsedurTataCara(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icRisiko" className={labelCls}>
                Risiko &amp; Komplikasi
              </label>
              <textarea
                id="icRisiko"
                rows={2}
                value={risikoKomplikasi}
                onChange={(e) => setRisikoKomplikasi(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icAlternatif" className={labelCls}>
                Alternatif Tindakan
              </label>
              <textarea
                id="icAlternatif"
                rows={2}
                value={alternatif}
                onChange={(e) => setAlternatif(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="icCatatan" className={labelCls}>
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="icCatatan"
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan khusus bila ada"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Pemberi Pernyataan & Saksi */}
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#1b6b4a] dark:text-emerald-400">
              Pihak Yang Menyatakan &amp; Tanda Tangan
            </div>
            {activePatient && (
              <button
                type="button"
                onClick={handleCopyPatientToGiver}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1b6b4a] hover:underline dark:text-emerald-400"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Sama dengan Pasien
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="icPemberiHub" className={labelCls}>
                Hubungan dgn Pasien
              </label>
              <select
                id="icPemberiHub"
                value={pemberiHubungan}
                onChange={(e) => setPemberiHubungan(e.target.value)}
                className={inputCls}
              >
                {HUBUNGAN_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="icPemberiNama" className={labelCls}>
                Nama Pemberi Pernyataan
              </label>
              <input
                id="icPemberiNama"
                type="text"
                value={pemberiNama}
                onChange={(e) => setPemberiNama(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icPemberiUmur" className={labelCls}>
                Umur Pemberi Pernyataan
              </label>
              <input
                id="icPemberiUmur"
                type="text"
                value={pemberiUmur}
                onChange={(e) => setPemberiUmur(e.target.value)}
                placeholder="Contoh: 35 Tahun"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icPemberiNik" className={labelCls}>
                NIK Pemberi Pernyataan
              </label>
              <input
                id="icPemberiNik"
                type="text"
                value={pemberiNik}
                onChange={(e) => setPemberiNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="icPemberiAlamat" className={labelCls}>
                Alamat Pemberi Pernyataan
              </label>
              <input
                id="icPemberiAlamat"
                type="text"
                value={pemberiAlamat}
                onChange={(e) => setPemberiAlamat(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icSaksiKeluarga" className={labelCls}>
                Saksi Keluarga / Pasien
              </label>
              <input
                id="icSaksiKeluarga"
                type="text"
                value={saksiKeluarga}
                onChange={(e) => setSaksiKeluarga(e.target.value)}
                placeholder="Nama saksi keluarga"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icSaksiKlinik" className={labelCls}>
                Saksi Klinik / Petugas
              </label>
              <input
                id="icSaksiKlinik"
                type="text"
                value={saksiKlinik}
                onChange={(e) => setSaksiKlinik(e.target.value)}
                placeholder="Nama petugas klinik"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="icDokter" className={labelCls}>
                Dokter Pelaksana
              </label>
              <input
                id="icDokter"
                type="text"
                value={namaDokter}
                onChange={(e) => setNamaDokter(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="icSip" className={labelCls}>
                No. SIP Dokter (Opsional)
              </label>
              <input
                id="icSip"
                type="text"
                value={noSipDokter}
                onChange={(e) => setNoSipDokter(e.target.value)}
                placeholder="SIP. 123/..."
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
