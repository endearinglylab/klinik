import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardPlus,
  CreditCard,
  Download,
  FileDown,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
  Save,
  Search,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import {
  ClinicSettings,
  MedicalRecord,
  Patient,
  PrintPayload,
  SickLeaveLetterData,
  StaffUser,
} from '../types';
import {
  downloadTextFile,
  escapeCSV,
  extractDesaName,
  formatRegionName,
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
import { ClinicLogo } from './ClinicLogo';
import { ConfirmModal, Modal } from './Modal';

interface RegionItem {
  id: string;
  name: string;
}

const WILAYAH_API = 'https://www.emsifa.com/api-wilayah-indonesia/api';
const regionCache = new Map<string, RegionItem[]>();

async function fetchRegions(path: string): Promise<RegionItem[]> {
  if (regionCache.has(path)) return regionCache.get(path)!;
  const res = await fetch(`${WILAYAH_API}/${path}`);
  if (!res.ok) throw new Error('Gagal memuat wilayah');
  const data = (await res.json()) as RegionItem[];
  regionCache.set(path, data);
  return data;
}

interface PasienTabProps {
  settings: ClinicSettings;
  staffUsers: StaffUser[];
  currentUser: StaffUser;
  patients: Patient[];
  records: MedicalRecord[];
  onSavePatient: (
    payload: Omit<Patient, 'id' | 'noRM'> & { id?: number },
    alsoQueue: boolean
  ) => { ok: boolean; patient?: Patient };
  onDeletePatient: (id: number) => void;
  onPrint: (payload: PrintPayload) => void;
  onNavigateDashboard: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function PasienTab({
  settings,
  staffUsers,
  currentUser,
  patients,
  records,
  onSavePatient,
  onDeletePatient,
  onPrint,
  onNavigateDashboard,
  onNotify,
}: PasienTabProps) {
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [editNoRM, setEditNoRM] = useState<string>('');
  const [nik, setNik] = useState('');
  const [nama, setNama] = useState('');
  const [umur, setUmur] = useState('');
  const [jk, setJk] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [hp, setHp] = useState('');
  const [alamatDetail, setAlamatDetail] = useState('');
  const [alamat, setAlamat] = useState('');
  const [desaManual, setDesaManual] = useState('');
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

  const handleExportSickPdf = () => {
    const data = buildSickLetterData();
    if (!data) return;
    try {
      const fileName = exportSuratSakitPdf(settings, data);
      onNotify(`Surat keterangan sakit berhasil diekspor: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF surat keterangan sakit.', 'error');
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
    pRw: string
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
    const parts: string[] = [];
    if (pDetail.trim()) parts.push(pDetail.trim());
    if (desaName) parts.push(`Desa ${desaName}`);
    if (pRt || pRw) parts.push(`RT ${pRt || '-'}/RW ${pRw || '-'}`);
    if (kecName) parts.push(`Kec. ${kecName}`);
    if (kabName) parts.push(kabName);
    if (provName) parts.push(provName);
    if (parts.length > 0) {
      setAlamat(parts.join(', '));
      if (desaName) setDesaManual(desaName);
    }
  };

  const handleProvChange = async (val: string) => {
    setProvId(val);
    setKabId('');
    setKecId('');
    setDesaId('');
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
    buildAddress(alamatDetail, provId, kabId, kecId, val, rt, rw);
  };

  const handleRtChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 3);
    setRt(clean);
    if (!manualMode && (desaId || alamatDetail.trim())) {
      buildAddress(alamatDetail, provId, kabId, kecId, desaId, clean, rw);
    }
  };

  const handleRwChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 3);
    setRw(clean);
    if (!manualMode && (desaId || alamatDetail.trim())) {
      buildAddress(alamatDetail, provId, kabId, kecId, desaId, rt, clean);
    }
  };

  const handleAlamatDetailChange = (val: string) => {
    setAlamatDetail(val);
    if (!manualMode) {
      if (desaId || provId || kabId || kecId || rt || rw || val.trim()) {
        buildAddress(val, provId, kabId, kecId, desaId, rt, rw);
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
    setDesaManual('');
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
    const combinedAlamat =
      detailClean && !alamatBase.toLowerCase().includes(detailClean.toLowerCase())
        ? [detailClean, alamatBase].filter(Boolean).join(', ')
        : alamatBase;

    const res = onSavePatient(
      {
        id: editId,
        nik,
        nama,
        umur,
        jk,
        hp,
        alamat: combinedAlamat,
        alamatDetail: detailClean,
        desa: desaManual.trim() || extractDesaName({ desa: '', alamat: combinedAlamat }),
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
    setDesaManual(extractDesaName(p));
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
        p.alamat.toLowerCase().includes(q)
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
        </div>

        {/* Region Selector or Manual Desa Input */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50 space-y-3">
          <div>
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
                    ? 'Data wilayah otomatis sedang tidak dapat dimuat (offline). Silakan ketik alamat & nama desa secara manual.'
                    : 'Mode input alamat manual aktif. Nama desa akan digunakan pada tabel Rekap Pasien per Desa.'}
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
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">JK / Umur</th>
                <th className="px-4 py-3">No. HP</th>
                <th className="px-4 py-3">Desa</th>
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
                filteredPatients.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {p.noRM}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {p.nik || '-'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {p.nama}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {p.jk} / {p.umur || '-'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {p.hp || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300" title={p.alamat}>
                      {extractDesaName(p)}
                    </td>
                    <td className="px-5 py-3 text-right">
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
                          onClick={() => openSuratSakitModal(p)}
                          title="Buat surat keterangan sakit pasien (ekspor PDF / cetak)"
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-[#0f4c35] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0"
                        >
                          <ClipboardPlus className="h-3.5 w-3.5" />
                          Surat Sakit
                        </button>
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
                      </div>
                    </td>
                  </tr>
                ))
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
                });
              }}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Cetak Laporan
            </button>
          </>
        }
      >
        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong>No. RM:</strong> <span className="font-mono">{historyPatientNoRM}</span> ·{' '}
          <strong>NIK:</strong> <span className="font-mono">{historyPatient?.nik || '-'}</span> ·{' '}
          <strong>Total Kunjungan:</strong> {historyRecords.length}x
        </div>
        {historyRecords.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada riwayat pemeriksaan untuk pasien ini.
          </p>
        ) : (
          <div className="space-y-3">
            {historyRecords.map((r, i) => (
              <div
                key={r.id}
                className="rounded-lg border border-slate-200 p-3.5 text-xs leading-relaxed dark:border-slate-800"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                    #{historyRecords.length - i} — {r.tgl}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {r.a || 'Tanpa Diagnosa'}
                  </span>
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  <strong>Tanda Vital:</strong> TD {r.tensi || '-'} · TB {r.tb || '-'} cm · BB{' '}
                  {r.bb || '-'} kg
                </div>
                {r.s && (
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Keluhan (S):</strong> {r.s.replace(/\n/g, ' ')}
                  </div>
                )}
                {r.labRingkas && (
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Lab:</strong> {r.labRingkas}
                  </div>
                )}
                {r.p && (
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Plan (P):</strong> {r.p}
                  </div>
                )}
                {r.resepText && (
                  <div className="text-slate-600 dark:text-slate-300">
                    <strong>Resep:</strong> {r.resepText}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Pasien"
        description={`Yakin ingin menghapus data pasien ${deleteTarget?.nama} (${deleteTarget?.noRM})?`}
        onConfirm={() => {
          if (deleteTarget) onDeletePatient(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
