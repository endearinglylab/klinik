import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronDown,
  FileDown,
  FileText,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ClinicSettings,
  ICD10Item,
  MedicalRecord,
  Medicine,
  MedicinePackage,
  Patient,
  PrescriptionItem,
  PrescriptionPrintData,
  PrintPayload,
  ProcedureItem,
  ProcedureRecordItem,
  QueueItem,
  ServiceFeeType,
  StaffUser,
} from '../types';
import {
  SERVICE_FEE_PRESETS,
  calculateBMI,
  formatISOToID,
  formatRupiah,
  formatVitalSignsLine,
  getTodayISO,
  inferServiceFeeType,
} from '../utils';
import { formatLongDateID } from '../utils/penagihanPdf';
import { exportResepPdf, getDefaultNomorResep } from '../utils/resepPdf';
import { ClinicLogo } from './ClinicLogo';
import { ConfirmModal, Modal } from './Modal';

interface PemeriksaanTabProps {
  settings: ClinicSettings;
  staffUsers: StaffUser[];
  currentUser: StaffUser;
  queue: QueueItem[];
  patients: Patient[];
  medicines: Medicine[];
  medicinePackages: MedicinePackage[];
  procedures: ProcedureItem[];
  records: MedicalRecord[];
  icdList: ICD10Item[];
  canEditRM: boolean;
  isAdmin: boolean;
  initialQueueId: number | null;
  onConsumeInitialQueueId: () => void;
  onSaveICD10: (item: ICD10Item, originalKode?: string) => boolean;
  onDeleteICD10: (kode: string) => boolean;
  onSaveProcedure: (payload: {
    id?: number;
    kode?: string;
    nama: string;
    kategori: string;
    harga: number;
    keterangan?: string;
  }) => { ok: boolean; item?: ProcedureItem };
  onSaveExamination: (payload: {
    queueId: number;
    isoDate: string;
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
    resepItems: PrescriptionItem[];
    followUpDateISO?: string;
    followUpNote?: string;
    dokterNama?: string;
  }) => boolean;
  onUpdateMedicalRecord: (payload: {
    id: number;
    isoDate: string;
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
    resepItems: PrescriptionItem[];
    resepText: string;
    followUpDateISO?: string;
    followUpNote?: string;
    followUpDone?: boolean;
    dokterNama?: string;
  }) => boolean;
  onPrint: (payload: PrintPayload) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const LAB_FIELDS = [
  { key: 'GDS', label: 'Gula Sewaktu (GDS)' },
  { key: 'GDP', label: 'Gula Puasa (GDP)' },
  { key: 'HbA1c', label: 'HbA1c' },
  { key: 'Trig', label: 'Trigliserida' },
  { key: 'Kol', label: 'Kolesterol' },
  { key: 'AU', label: 'Asam Urat (AU)' },
  { key: 'Narkoba', label: 'Narkoba' },
  { key: 'Hep', label: 'Hepatitis' },
  { key: 'GDA', label: 'Gol. Darah (GDA)' },
  { key: 'HIV', label: 'HIV' },
  { key: 'Lain', label: 'Lain-lain' },
] as const;

export function PemeriksaanTab({
  settings,
  staffUsers,
  currentUser,
  queue,
  patients,
  medicines,
  medicinePackages,
  procedures,
  records,
  icdList,
  canEditRM,
  isAdmin,
  initialQueueId,
  onConsumeInitialQueueId,
  onSaveICD10,
  onDeleteICD10,
  onSaveProcedure,
  onSaveExamination,
  onUpdateMedicalRecord,
  onPrint,
  onNotify,
}: PemeriksaanTabProps) {
  const waitingQueue = useMemo(
    () => queue.filter((a) => a.status !== 'Selesai'),
    [queue]
  );

  const defaultDokterNama = useMemo(() => {
    if (currentUser.role === 'Dokter') return currentUser.nama;
    return (
      staffUsers.find((u) => u.role === 'Dokter')?.nama ||
      'dr. Fahmi Achmad Darojat'
    );
  }, [currentUser, staffUsers]);
  const practitionerOptions = useMemo(() => {
    const ordered = [
      ...staffUsers.filter((u) => u.role === 'Dokter'),
      ...staffUsers.filter((u) => u.role !== 'Dokter'),
    ];
    const seen = new Set<string>();
    const list: Array<{ nama: string; role: string }> = [];
    for (const u of ordered) {
      if (!seen.has(u.nama)) {
        seen.add(u.nama);
        list.push({ nama: u.nama, role: u.role });
      }
    }
    if (!seen.has(defaultDokterNama)) {
      list.unshift({ nama: defaultDokterNama, role: 'Dokter' });
    }
    return list;
  }, [staffUsers, defaultDokterNama]);

  const [selectedQueueId, setSelectedQueueId] = useState<string>('');
  const [rmDate, setRmDate] = useState(getTodayISO());
  const [dokterNama, setDokterNama] = useState(defaultDokterNama);
  const [tensi, setTensi] = useState('');
  const [tb, setTb] = useState('');
  const [bb, setBb] = useState('');
  const [suhu, setSuhu] = useState('');
  const [nadi, setNadi] = useState('');
  const [rr, setRr] = useState('');
  const [spo2, setSpo2] = useState('');
  const [skalaNyeri, setSkalaNyeri] = useState('');
  const [subj, setSubj] = useState('');
  const [obj, setObj] = useState('');
  const [assess, setAssess] = useState('');
  const [plan, setPlan] = useState('');
  const [labs, setLabs] = useState<Record<string, string>>({});
  const [jenisLayanan, setJenisLayanan] = useState<ServiceFeeType>('Reguler');
  const [biayaJasa, setBiayaJasa] = useState(SERVICE_FEE_PRESETS.Reguler);
  const [followUpDateISO, setFollowUpDateISO] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');

  // Tindakan / Cek Cepat cart
  const [selectedProcId, setSelectedProcId] = useState('');
  const [procQty, setProcQty] = useState(1);
  const [procCatatan, setProcCatatan] = useState('');
  const [procCart, setProcCart] = useState<ProcedureRecordItem[]>([]);
  const [customProcOpen, setCustomProcOpen] = useState(false);
  const [customProcNama, setCustomProcNama] = useState('');
  const [customProcHarga, setCustomProcHarga] = useState(25000);
  const [customProcSaveCatalog, setCustomProcSaveCatalog] = useState(true);

  // ICD-10 searchable combobox
  const [selectedICDCode, setSelectedICDCode] = useState(icdList[0]?.kode || '');
  const [icdQuery, setIcdQuery] = useState(
    icdList[0] ? `${icdList[0].kode} - ${icdList[0].nama}` : ''
  );
  const [icdDropdownOpen, setIcdDropdownOpen] = useState(false);
  const [icdHighlightIdx, setIcdHighlightIdx] = useState(0);
  const [icdTypingFilter, setIcdTypingFilter] = useState(false);
  const icdBoxRef = useRef<HTMLDivElement>(null);
  const [checkedQuestions, setCheckedQuestions] = useState<string[]>([]);
  const [icdModalOpen, setIcdModalOpen] = useState(false);
  const [editingICDKode, setEditingICDKode] = useState<string | null>(null);
  const [newICDKode, setNewICDKode] = useState('');
  const [newICDNama, setNewICDNama] = useState('');
  const [icdDraftQuestions, setIcdDraftQuestions] = useState<
    Array<{ id: number; text: string; wajib: boolean }>
  >([
    { id: 1, text: '', wajib: true },
    { id: 2, text: '', wajib: false },
  ]);
  const [deleteICDTarget, setDeleteICDTarget] = useState<ICD10Item | null>(null);

  // Prescription cart
  const [medSearch, setMedSearch] = useState('');
  const [selectedMedId, setSelectedMedId] = useState('');
  const [medQty, setMedQty] = useState(1);
  const [medDosis, setMedDosis] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [cart, setCart] = useState<PrescriptionItem[]>([]);

  // Edit RM Modal
  const [editingRM, setEditingRM] = useState<MedicalRecord | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTensi, setEditTensi] = useState('');
  const [editTB, setEditTB] = useState('');
  const [editBB, setEditBB] = useState('');
  const [editSuhu, setEditSuhu] = useState('');
  const [editNadi, setEditNadi] = useState('');
  const [editRR, setEditRR] = useState('');
  const [editSpO2, setEditSpO2] = useState('');
  const [editSkalaNyeri, setEditSkalaNyeri] = useState('');
  const [editS, setEditS] = useState('');
  const [editO, setEditO] = useState('');
  const [editA, setEditA] = useState('');
  const [editP, setEditP] = useState('');
  const [editLab, setEditLab] = useState('');
  const [editJenisLayanan, setEditJenisLayanan] = useState<ServiceFeeType>('Reguler');
  const [editBiayaJasa, setEditBiayaJasa] = useState(SERVICE_FEE_PRESETS.Reguler);
  const [editProcCart, setEditProcCart] = useState<ProcedureRecordItem[]>([]);
  const [editProcId, setEditProcId] = useState('');
  const [editProcQty, setEditProcQty] = useState(1);
  const [editCart, setEditCart] = useState<PrescriptionItem[]>([]);
  const [editResepText, setEditResepText] = useState('');
  const [editMedId, setEditMedId] = useState('');
  const [editMedQty, setEditMedQty] = useState(1);
  const [editMedDosis, setEditMedDosis] = useState('');
  const [editFollowUpDate, setEditFollowUpDate] = useState('');
  const [editFollowUpNote, setEditFollowUpNote] = useState('');

  // Modal Resep & Copy Resep
  const [resepTarget, setResepTarget] = useState<MedicalRecord | null>(null);
  const [resepJenis, setResepJenis] = useState<'RESEP' | 'COPY RESEP'>('RESEP');
  const [resepNomor, setResepNomor] = useState('');
  const [resepDokter, setResepDokter] = useState('');
  const [resepSip, setResepSip] = useState('');
  const [resepCatatan, setResepCatatan] = useState('');

  const doctorUsers = useMemo(
    () => staffUsers.filter((u) => u.role === 'Dokter'),
    [staffUsers]
  );

  const openResepModal = (r: MedicalRecord) => {
    const defaultDoctor =
      currentUser.role === 'Dokter'
        ? currentUser.nama
        : doctorUsers[0]?.nama || 'dr. Pemeriksa';
    setResepTarget(r);
    setResepJenis('RESEP');
    setResepNomor(getDefaultNomorResep(r, settings.nama));
    setResepDokter(defaultDoctor);
    setResepSip('');
    setResepCatatan('');
  };

  const resepPatient = useMemo(
    () =>
      resepTarget
        ? patients.find((p) => p.noRM === resepTarget.noRM) || null
        : null,
    [resepTarget, patients]
  );

  const buildResepData = (): PrescriptionPrintData | null => {
    if (!resepTarget) return null;
    return {
      jenis: resepJenis,
      nomorResep: resepNomor.trim() || getDefaultNomorResep(resepTarget, settings.nama),
      tanggalISO: resepTarget.isoDate || getTodayISO(),
      namaDokter: resepDokter.trim() || 'dr. Pemeriksa',
      noSipDokter: resepSip.trim(),
      catatan: resepCatatan,
      patient: resepPatient,
      record: resepTarget,
    };
  };

  const handleExportResepPdf = () => {
    const data = buildResepData();
    if (!data) return;
    try {
      const fileName = exportResepPdf(settings, data);
      onNotify(`${data.jenis === 'COPY RESEP' ? 'Copy resep' : 'Resep'} diekspor: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file PDF resep.', 'error');
    }
  };

  // Auto-select queue item when arriving from Dashboard "Periksa" button
  useEffect(() => {
    if (initialQueueId != null) {
      setSelectedQueueId(String(initialQueueId));
      onConsumeInitialQueueId();
    }
  }, [initialQueueId, onConsumeInitialQueueId]);

  const selectedQueue = useMemo(
    () => waitingQueue.find((a) => String(a.id) === selectedQueueId) || null,
    [waitingQueue, selectedQueueId]
  );

  const selectedPatientProfile = useMemo(
    () =>
      selectedQueue
        ? patients.find((p) => p.noRM === selectedQueue.noRM) ||
          patients.find((p) => p.id === selectedQueue.pasienId) ||
          null
        : null,
    [selectedQueue, patients]
  );

  const selectedPatientHistory = useMemo(
    () =>
      selectedQueue ? records.filter((r) => r.noRM === selectedQueue.noRM) : [],
    [selectedQueue, records]
  );

  const activeICD = useMemo(
    () => icdList.find((i) => i.kode === selectedICDCode) || icdList[0] || null,
    [icdList, selectedICDCode]
  );

  // Jaga sinkronisasi teks combobox saat kode ICD-10 diedit/dihapus
  useEffect(() => {
    if (icdTypingFilter || icdDropdownOpen) return;
    if (activeICD) {
      if (selectedICDCode !== activeICD.kode) {
        setSelectedICDCode(activeICD.kode);
      }
      setIcdQuery(`${activeICD.kode} - ${activeICD.nama}`);
    } else if (icdList.length === 0) {
      setSelectedICDCode('');
      setIcdQuery('');
    }
  }, [activeICD, icdList.length, icdDropdownOpen, icdTypingFilter, selectedICDCode]);

  const filteredICDList = useMemo(() => {
    const q = icdTypingFilter ? icdQuery.trim().toLowerCase() : '';
    if (!q) return icdList;
    return icdList.filter(
      (item) =>
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        `${item.kode} - ${item.nama}`.toLowerCase().includes(q)
    );
  }, [icdList, icdQuery, icdTypingFilter]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (icdBoxRef.current && !icdBoxRef.current.contains(e.target as Node)) {
        setIcdDropdownOpen(false);
        setIcdTypingFilter(false);
        if (activeICD) {
          setIcdQuery(`${activeICD.kode} - ${activeICD.nama}`);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeICD]);

  const handleSelectICDOption = (item: ICD10Item) => {
    setSelectedICDCode(item.kode);
    setIcdQuery(`${item.kode} - ${item.nama}`);
    setIcdTypingFilter(false);
    setIcdDropdownOpen(false);
    setCheckedQuestions([]);
  };

  const openQuickAddICDModal = (seedText?: string) => {
    const clean = (seedText || '').trim();
    setEditingICDKode(null);
    if (clean) {
      if (/^[A-Za-z]\d{2}(\.\d+)?$/.test(clean)) {
        setNewICDKode(clean.toUpperCase());
        setNewICDNama('');
      } else {
        setNewICDKode('');
        setNewICDNama(clean);
      }
    } else {
      setNewICDKode('');
      setNewICDNama('');
    }
    setIcdDraftQuestions([
      { id: Date.now(), text: '', wajib: true },
      { id: Date.now() + 1, text: '', wajib: false },
    ]);
    setIcdDropdownOpen(false);
    setIcdTypingFilter(false);
    setIcdModalOpen(true);
  };

  const openEditICDModal = (item: ICD10Item) => {
    if (!isAdmin) return;
    const wajibSet = new Set(item.pertanyaanWajib || []);
    setEditingICDKode(item.kode);
    setNewICDKode(item.kode);
    setNewICDNama(item.nama);
    const mapped = (item.pertanyaan || []).map((q, idx) => ({
      id: Date.now() + idx,
      text: q,
      wajib: wajibSet.has(q),
    }));
    setIcdDraftQuestions(
      mapped.length > 0 ? mapped : [{ id: Date.now(), text: '', wajib: false }]
    );
    setIcdDropdownOpen(false);
    setIcdTypingFilter(false);
    setIcdModalOpen(true);
  };

  const handleAddDraftQuestion = () => {
    setIcdDraftQuestions((prev) => [
      ...prev,
      { id: Date.now() + Math.floor(Math.random() * 1000), text: '', wajib: false },
    ]);
  };

  const handleUpdateDraftQuestion = (
    id: number,
    patch: { text?: string; wajib?: boolean }
  ) => {
    setIcdDraftQuestions((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleRemoveDraftQuestion = (id: number) => {
    setIcdDraftQuestions((prev) =>
      prev.length > 1 ? prev.filter((row) => row.id !== id) : [{ id, text: '', wajib: false }]
    );
  };

  const availableMeds = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    return medicines.filter(
      (m) => m.stok > 0 && (!q || m.nama.toLowerCase().includes(q))
    );
  }, [medicines, medSearch]);

  const effectiveMedId =
    selectedMedId && availableMeds.some((m) => String(m.id) === selectedMedId)
      ? selectedMedId
      : availableMeds[0]
        ? String(availableMeds[0].id)
        : '';

  const cartTotal = useMemo(() => cart.reduce((s, k) => s + k.sub, 0), [cart]);
  const procTotal = useMemo(() => procCart.reduce((s, t) => s + t.sub, 0), [procCart]);
  const liveBMI = useMemo(() => calculateBMI(tb, bb), [tb, bb]);
  const editLiveBMI = useMemo(() => calculateBMI(editTB, editBB), [editTB, editBB]);

  const effectiveProcId =
    selectedProcId && procedures.some((p) => String(p.id) === selectedProcId)
      ? selectedProcId
      : procedures[0]
        ? String(procedures[0].id)
        : '';

  const handleAddProcedureToCart = () => {
    const proc = procedures.find((p) => String(p.id) === effectiveProcId);
    if (!proc) {
      onNotify('Pilih tindakan terlebih dahulu.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(procQty) || 1));
    const catatan = procCatatan.trim();
    setProcCart((prev) => {
      const idx = prev.findIndex((x) => x.id === proc.id && (x.catatan || '') === catatan);
      if (idx >= 0) {
        return prev.map((x, i) =>
          i === idx
            ? { ...x, qty: x.qty + qty, sub: (x.qty + qty) * x.harga }
            : x
        );
      }
      return [
        ...prev,
        {
          id: proc.id,
          kode: proc.kode,
          nama: proc.nama,
          kategori: proc.kategori,
          harga: proc.harga,
          qty,
          catatan,
          sub: proc.harga * qty,
        },
      ];
    });
    setProcQty(1);
    setProcCatatan('');
  };

  const handleAddCustomProcedure = () => {
    const nama = customProcNama.trim();
    if (!nama) {
      onNotify('Nama tindakan manual wajib diisi.', 'error');
      return;
    }
    const harga = Math.max(0, Number(customProcHarga) || 0);
    let id = Date.now();
    let kode = 'MANUAL';
    let kategori = 'Tindakan Medis';
    if (customProcSaveCatalog && isAdmin) {
      const res = onSaveProcedure({
        nama,
        kategori: 'Cek Lab Cepat',
        harga,
      });
      if (res.ok && res.item) {
        id = res.item.id;
        kode = res.item.kode;
        kategori = res.item.kategori;
      }
    }
    setProcCart((prev) => [
      ...prev,
      { id, kode, nama, kategori, harga, qty: 1, catatan: procCatatan.trim(), sub: harga },
    ]);
    setCustomProcNama('');
    setCustomProcHarga(25000);
    setProcCatatan('');
    setCustomProcOpen(false);
    onNotify(`Tindakan "${nama}" ditambahkan ke pemeriksaan.`, 'info');
  };

  const handleSelectQueue = (val: string) => {
    setSelectedQueueId(val);
    const ant = waitingQueue.find((a) => String(a.id) === val);
    if (ant) {
      setRmDate(ant.isoDate || getTodayISO());
      if (ant.keluhan && ant.keluhan !== '-' && !subj.trim()) {
        setSubj(ant.keluhan);
      }
    }
  };

  const toggleQuestion = (q: string) => {
    setCheckedQuestions((prev) =>
      prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]
    );
  };

  const handleCheckMandatoryQuestions = () => {
    const mandatory = activeICD?.pertanyaanWajib || [];
    if (mandatory.length === 0) return;
    setCheckedQuestions((prev) => {
      const next = new Set(prev);
      for (const q of mandatory) next.add(q);
      return Array.from(next);
    });
  };

  const handleInsertQuestionsToS = () => {
    if (checkedQuestions.length === 0) {
      onNotify('Centang minimal satu pertanyaan anamnesis terlebih dahulu.', 'error');
      return;
    }
    const wajibList = activeICD?.pertanyaanWajib || [];
    const missedWajib = wajibList.filter((q) => !checkedQuestions.includes(q));
    const block = checkedQuestions.map((q) => `- ${q}`).join('\n');
    setSubj((prev) => (prev ? `${prev}\n${block}` : block));
    setCheckedQuestions([]);
    if (missedWajib.length > 0) {
      onNotify(
        `Dimasukkan ke S. Catatan: ${missedWajib.length} pertanyaan wajib belum dicentang.`,
        'info'
      );
    } else {
      onNotify('Pertanyaan anamnesis dimasukkan ke Subjective (S).', 'info');
    }
  };

  const parsedDiagnoses = useMemo(
    () =>
      assess
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [assess]
  );

  const handleSetDiagnosaToA = () => {
    if (!activeICD) return;
    const entry = `${activeICD.kode} - ${activeICD.nama}`;
    if (parsedDiagnoses.some((d) => d.toLowerCase() === entry.toLowerCase())) {
      onNotify(`Diagnosa ${activeICD.kode} sudah ada di Assessment (A).`, 'info');
      return;
    }
    const next = [...parsedDiagnoses, entry].join('\n');
    setAssess(next);
    onNotify(`Diagnosa ${activeICD.kode} ditambahkan ke Assessment (A).`, 'info');
  };

  const handleRemoveDiagnosis = (target: string) => {
    const next = parsedDiagnoses.filter((d) => d !== target).join('\n');
    setAssess(next);
  };

  const handleSelectServiceFee = (mode: ServiceFeeType) => {
    setJenisLayanan(mode);
    if (mode === 'Reguler') {
      setBiayaJasa(SERVICE_FEE_PRESETS.Reguler);
    } else if (mode === 'Online') {
      setBiayaJasa(SERVICE_FEE_PRESETS.Online);
    }
  };

  const handleSelectEditServiceFee = (mode: ServiceFeeType) => {
    setEditJenisLayanan(mode);
    if (mode === 'Reguler') {
      setEditBiayaJasa(SERVICE_FEE_PRESETS.Reguler);
    } else if (mode === 'Online') {
      setEditBiayaJasa(SERVICE_FEE_PRESETS.Online);
    }
  };

  const handleSaveNewICD = () => {
    const savedKode = newICDKode.trim().toUpperCase();
    const savedNama = newICDNama.trim();
    const pertanyaan: string[] = [];
    const pertanyaanWajib: string[] = [];
    for (const row of icdDraftQuestions) {
      const clean = row.text.trim();
      if (!clean) continue;
      if (!pertanyaan.includes(clean)) {
        pertanyaan.push(clean);
      }
      if (row.wajib && !pertanyaanWajib.includes(clean)) {
        pertanyaanWajib.push(clean);
      }
    }
    const ok = onSaveICD10(
      {
        kode: newICDKode,
        nama: newICDNama,
        pertanyaan,
        pertanyaanWajib,
      },
      editingICDKode || undefined
    );
    if (ok) {
      setSelectedICDCode(savedKode);
      setIcdQuery(`${savedKode} - ${savedNama}`);
      setIcdTypingFilter(false);
      setIcdDropdownOpen(false);
      setCheckedQuestions([]);
      setIcdModalOpen(false);
      setEditingICDKode(null);
      setNewICDKode('');
      setNewICDNama('');
      setIcdDraftQuestions([
        { id: Date.now(), text: '', wajib: true },
        { id: Date.now() + 1, text: '', wajib: false },
      ]);
    }
  };

  const handleConfirmDeleteICD = () => {
    if (!deleteICDTarget) return;
    const ok = onDeleteICD10(deleteICDTarget.kode);
    if (ok) {
      setCheckedQuestions([]);
      setDeleteICDTarget(null);
    }
  };

  const handleAddToCart = () => {
    const med = medicines.find((m) => String(m.id) === effectiveMedId);
    if (!med) {
      onNotify('Pilih obat yang tersedia terlebih dahulu.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(medQty) || 1));
    const dosis = medDosis.trim() || 'Sesuai anjuran';
    const existing = cart.find((k) => k.id === med.id);
    if ((existing ? existing.qty : 0) + qty > med.stok) {
      onNotify(`Stok tidak mencukupi. Sisa stok ${med.nama}: ${med.stok}.`, 'error');
      return;
    }
    if (existing) {
      setCart((prev) =>
        prev.map((k) =>
          k.id === med.id
            ? { ...k, qty: k.qty + qty, dosis, sub: (k.qty + qty) * k.harga }
            : k
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        { id: med.id, nama: med.nama, harga: med.harga, qty, dosis, sub: med.harga * qty },
      ]);
    }
    setMedQty(1);
    setMedDosis('');
  };

  const handleApplyPackage = () => {
    const pkg = medicinePackages.find((p) => String(p.id) === selectedPackageId);
    if (!pkg) {
      onNotify('Pilih paket obat terlebih dahulu.', 'error');
      return;
    }
    if (!pkg.items || pkg.items.length === 0) {
      onNotify(`Paket "${pkg.nama}" belum memiliki item obat.`, 'error');
      return;
    }

    const validEntries: Array<{
      item: (typeof pkg.items)[number];
      med: Medicine;
      normalSub: number;
    }> = [];
    const skippedNames: string[] = [];

    for (const item of pkg.items) {
      const med = medicines.find((m) => m.id === item.obatId);
      if (!med) {
        skippedNames.push(`${item.nama} (tidak ditemukan)`);
        continue;
      }
      const existing = cart.find((c) => c.id === med.id);
      const alreadyQty = existing ? existing.qty : 0;
      if (alreadyQty + item.qty > med.stok) {
        skippedNames.push(`${med.nama} (stok ${med.stok}, butuh ${alreadyQty + item.qty})`);
        continue;
      }
      validEntries.push({ item, med, normalSub: med.harga * item.qty });
    }

    if (validEntries.length === 0) {
      onNotify(
        `Paket "${pkg.nama}" tidak dapat diterapkan: ${skippedNames.join(', ')}.`,
        'error'
      );
      return;
    }

    const totalNormal = validEntries.reduce((sum, e) => sum + e.normalSub, 0);
    const hasCustomPrice =
      typeof pkg.hargaPaket === 'number' &&
      pkg.hargaPaket > 0 &&
      skippedNames.length === 0 &&
      totalNormal > 0;
    const targetTotal = hasCustomPrice ? Math.round(pkg.hargaPaket!) : totalNormal;

    let runningAllocated = 0;
    const additions: PrescriptionItem[] = validEntries.map((entry, idx) => {
      const isLast = idx === validEntries.length - 1;
      const allocatedSub = hasCustomPrice
        ? isLast
          ? Math.max(0, targetTotal - runningAllocated)
          : Math.round((entry.normalSub / totalNormal) * targetTotal)
        : entry.normalSub;
      runningAllocated += allocatedSub;
      const unitPrice = Math.round(allocatedSub / entry.item.qty);
      return {
        id: entry.med.id,
        nama: entry.med.nama,
        harga: unitPrice,
        qty: entry.item.qty,
        dosis: (entry.item.dosis || '').trim() || 'Sesuai anjuran',
        sub: allocatedSub,
      };
    });

    setCart((prev) => {
      const next = [...prev];
      for (const add of additions) {
        const idx = next.findIndex((x) => x.id === add.id);
        if (idx >= 0) {
          const cur = next[idx];
          const newQty = cur.qty + add.qty;
          const newSub = cur.sub + add.sub;
          next[idx] = {
            ...cur,
            qty: newQty,
            sub: newSub,
            harga: Math.round(newSub / newQty),
            dosis: add.dosis || cur.dosis,
          };
        } else {
          next.push(add);
        }
      }
      return next;
    });

    if (skippedNames.length > 0) {
      onNotify(
        `Sebagian paket "${pkg.nama}" diterapkan (${additions.length} item). Dilewati: ${skippedNames.join(', ')}.`,
        'info'
      );
    } else {
      onNotify(
        `Paket "${pkg.nama}" (${additions.length} item) ditambahkan ke resep.`,
        'success'
      );
    }
    setSelectedPackageId('');
  };

  const handleSaveExam = () => {
    if (!selectedQueue) {
      onNotify('Pilih pasien dari antrean terlebih dahulu.', 'error');
      return;
    }
    const labRingkas = LAB_FIELDS.map(({ key }) => {
      const v = (labs[key] || '').trim();
      return v ? `${key}: ${v}` : '';
    })
      .filter(Boolean)
      .join(', ');

    const ok = onSaveExamination({
      queueId: selectedQueue.id,
      isoDate: rmDate,
      tensi,
      tb,
      bb,
      suhu,
      nadi,
      rr,
      spo2,
      skalaNyeri,
      s: subj,
      o: obj,
      a: assess,
      p: plan,
      labRingkas,
      jenisLayanan,
      biayaJasa,
      tindakanItems: procCart,
      resepItems: cart,
      followUpDateISO,
      followUpNote,
      dokterNama,
    });

    if (ok) {
      setSelectedQueueId('');
      setTensi('');
      setTb('');
      setBb('');
      setSuhu('');
      setNadi('');
      setRr('');
      setSpo2('');
      setSkalaNyeri('');
      setSubj('');
      setObj('');
      setAssess('');
      setPlan('');
      setLabs({});
      setProcCart([]);
      setCart([]);
      setJenisLayanan('Reguler');
      setBiayaJasa(SERVICE_FEE_PRESETS.Reguler);
      setFollowUpDateISO('');
      setFollowUpNote('');
    }
  };

  // --- Edit RM Handlers ---
  const openEditRM = (r: MedicalRecord) => {
    setEditingRM(r);
    setEditDate(r.isoDate || getTodayISO());
    setEditTensi(r.tensi || '');
    setEditTB(r.tb || '');
    setEditBB(r.bb || '');
    setEditSuhu(r.suhu || '');
    setEditNadi(r.nadi || '');
    setEditRR(r.rr || '');
    setEditSpO2(r.spo2 || '');
    setEditSkalaNyeri(r.skalaNyeri || '');
    setEditS(r.s || '');
    setEditO(r.o || '');
    setEditA(r.a || '');
    setEditP(r.p || '');
    setEditLab(r.labRingkas || '');
    const initialFee = r.biayaJasa != null ? r.biayaJasa : SERVICE_FEE_PRESETS.Reguler;
    setEditBiayaJasa(initialFee);
    setEditJenisLayanan(inferServiceFeeType(initialFee, r.jenisLayanan));
    setEditProcCart(Array.isArray(r.tindakanItems) ? r.tindakanItems.map((t) => ({ ...t })) : []);
    setEditProcId(procedures[0] ? String(procedures[0].id) : '');
    setEditProcQty(1);
    setEditCart(Array.isArray(r.resepItems) ? r.resepItems.map((k) => ({ ...k })) : []);
    setEditResepText(r.resepText || '');
    setEditMedId(medicines[0] ? String(medicines[0].id) : '');
    setEditMedQty(1);
    setEditMedDosis('');
    setEditFollowUpDate(r.followUpDateISO || '');
    setEditFollowUpNote(r.followUpNote || '');
  };

  const syncEditText = (items: PrescriptionItem[]) =>
    items.map((k) => `${k.nama} x${k.qty} (${k.dosis || 'Sesuai anjuran'})`).join('; ');

  const handleAddMedToEditRM = () => {
    const med = medicines.find((m) => String(m.id) === editMedId);
    if (!med) {
      onNotify('Pilih obat terlebih dahulu.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(editMedQty) || 1));
    const dosis = editMedDosis.trim() || 'Sesuai anjuran';
    let next: PrescriptionItem[];
    const ex = editCart.find((k) => k.id === med.id);
    if (ex) {
      next = editCart.map((k) =>
        k.id === med.id
          ? {
              ...k,
              qty: k.qty + qty,
              dosis,
              harga: med.harga,
              sub: (k.qty + qty) * med.harga,
            }
          : k
      );
    } else {
      next = [
        ...editCart,
        { id: med.id, nama: med.nama, harga: med.harga, qty, dosis, sub: med.harga * qty },
      ];
    }
    setEditCart(next);
    setEditResepText(syncEditText(next));
    setEditMedQty(1);
    setEditMedDosis('');
  };

  const handleRemoveMedFromEditRM = (index: number) => {
    const next = editCart.filter((_, idx) => idx !== index);
    setEditCart(next);
    setEditResepText(syncEditText(next));
  };

  const handleAddProcToEditRM = () => {
    const proc = procedures.find((p) => String(p.id) === editProcId);
    if (!proc) {
      onNotify('Pilih tindakan terlebih dahulu.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(editProcQty) || 1));
    setEditProcCart((prev) => {
      const idx = prev.findIndex((x) => x.id === proc.id);
      if (idx >= 0) {
        return prev.map((x, i) =>
          i === idx ? { ...x, qty: x.qty + qty, sub: (x.qty + qty) * x.harga } : x
        );
      }
      return [
        ...prev,
        {
          id: proc.id,
          kode: proc.kode,
          nama: proc.nama,
          kategori: proc.kategori,
          harga: proc.harga,
          qty,
          sub: proc.harga * qty,
        },
      ];
    });
    setEditProcQty(1);
  };

  const handleSaveEditRM = () => {
    if (!editingRM) return;
    const ok = onUpdateMedicalRecord({
      id: editingRM.id,
      isoDate: editDate,
      tensi: editTensi,
      tb: editTB,
      bb: editBB,
      suhu: editSuhu,
      nadi: editNadi,
      rr: editRR,
      spo2: editSpO2,
      skalaNyeri: editSkalaNyeri,
      s: editS,
      o: editO,
      a: editA,
      p: editP,
      labRingkas: editLab,
      jenisLayanan: editJenisLayanan,
      biayaJasa: editBiayaJasa,
      tindakanItems: editProcCart,
      resepItems: editCart,
      resepText: editResepText,
      followUpDateISO: editFollowUpDate,
      followUpNote: editFollowUpNote,
      dokterNama: editingRM.dokterNama || dokterNama,
    });
    if (ok) setEditingRM(null);
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-5">
      {/* Form Pemeriksaan */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Form Pemeriksaan &amp; Rekam Medis (SOAP)
        </h2>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label htmlFor="rmAntreanSelect" className={labelCls}>
              Pilih Pasien dari Antrean
            </label>
            <select
              id="rmAntreanSelect"
              value={selectedQueueId}
              onChange={(e) => handleSelectQueue(e.target.value)}
              className={inputCls}
            >
              <option value="">-- Pilih Pasien dari Antrean --</option>
              {waitingQueue.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.noAntrean} - {a.nama} ({a.noRM})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rmTanggal" className={labelCls}>
              Tanggal Pemeriksaan
            </label>
            <input
              id="rmTanggal"
              type="date"
              value={rmDate}
              onChange={(e) => setRmDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="rmDokterSelect" className={labelCls}>
              Dokter / Terapis Pemeriksa
            </label>
            <select
              id="rmDokterSelect"
              value={dokterNama}
              onChange={(e) => setDokterNama(e.target.value)}
              className={inputCls}
            >
              {practitionerOptions.map((u) => (
                <option key={u.nama} value={u.nama}>
                  {u.nama} ({u.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Peringatan Alergi & Golongan Darah (Tampil Menonjol saat Pemeriksaan) */}
        {selectedQueue && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
              selectedPatientProfile?.alergi
                ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {selectedPatientProfile?.alergi ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
              ) : null}
              <div>
                <div className="font-bold">
                  {selectedPatientProfile?.alergi
                    ? `PERINGATAN ALERGI: ${selectedPatientProfile.alergi}`
                    : 'Riwayat Alergi: Belum ada catatan alergi'}
                </div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  {selectedPatientProfile?.alergi
                    ? 'Harap perhatikan kembali sebelum meresepkan obat atau herbal.'
                    : 'Perbarui di menu Data Pasien bila pasien memiliki alergi obat/makanan.'}
                </div>
              </div>
            </div>
            <div className="rounded-md border border-current/20 bg-white/80 px-3 py-1.5 font-mono text-xs font-bold text-slate-900 dark:bg-slate-900/70 dark:text-slate-100">
              Gol. Darah: {selectedPatientProfile?.golDarah || '-'}
            </div>
          </div>
        )}

        {/* Panel Riwayat Penyakit Pasien Otomatis */}
        {selectedQueue && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <strong className="text-xs font-bold text-[#1b6b4a] dark:text-emerald-400">
                Riwayat Penyakit: {selectedQueue.nama} ({selectedQueue.noRM})
              </strong>
              <button
                type="button"
                onClick={() => {
                  const p = patients.find((x) => x.noRM === selectedQueue.noRM) || null;
                  onPrint({
                    kind: 'riwayat',
                    patient: p,
                    noRM: selectedQueue.noRM,
                    records: selectedPatientHistory,
                  });
                }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Lihat &amp; Cetak Lengkap
              </button>
            </div>
            {selectedPatientHistory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kunjungan pertama — belum ada riwayat rekam medis sebelumnya.
              </p>
            ) : (
              <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {selectedPatientHistory.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-slate-200 pb-1.5 last:border-b-0 last:pb-0 dark:border-slate-800"
                  >
                    <span className="text-slate-700 dark:text-slate-300">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {r.tgl}
                      </span>{' '}
                      — {r.a}
                      {r.resepText ? ` · Obat: ${r.resepText}` : ''}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      TD {r.tensi || '-'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tanda-Tanda Vital (TTV Lengkap) */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              Tanda-Tanda Vital (TTV) &amp; Antropometri
            </h3>
            {liveBMI && (
              <span className="text-xs font-semibold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                IMT: {liveBMI.formatted} kg/m² ({liveBMI.category})
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="rmTensi" className={labelCls}>
                Tekanan Darah (TD)
              </label>
              <input
                id="rmTensi"
                type="text"
                value={tensi}
                onChange={(e) => setTensi(e.target.value)}
                placeholder="120/80 mmHg"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="rmNadi" className={labelCls}>
                Nadi (x/menit)
              </label>
              <input
                id="rmNadi"
                type="text"
                inputMode="numeric"
                value={nadi}
                onChange={(e) => setNadi(e.target.value)}
                placeholder="80"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="rmSuhu" className={labelCls}>
                Suhu (°C)
              </label>
              <input
                id="rmSuhu"
                type="text"
                inputMode="decimal"
                value={suhu}
                onChange={(e) => setSuhu(e.target.value)}
                placeholder="36.6"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="rmRR" className={labelCls}>
                Napas / RR (x/menit)
              </label>
              <input
                id="rmRR"
                type="text"
                inputMode="numeric"
                value={rr}
                onChange={(e) => setRr(e.target.value)}
                placeholder="18"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="rmSpO2" className={labelCls}>
                SpO₂ (%)
              </label>
              <input
                id="rmSpO2"
                type="text"
                inputMode="numeric"
                value={spo2}
                onChange={(e) => setSpo2(e.target.value)}
                placeholder="98"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="rmTB" className={labelCls}>
                Tinggi Badan (cm)
              </label>
              <input
                id="rmTB"
                type="text"
                inputMode="decimal"
                value={tb}
                onChange={(e) => setTb(e.target.value)}
                placeholder="165"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="rmBB" className={labelCls}>
                Berat Badan (kg)
              </label>
              <input
                id="rmBB"
                type="text"
                inputMode="decimal"
                value={bb}
                onChange={(e) => setBb(e.target.value)}
                placeholder="60"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="rmNyeri" className={labelCls}>
                Skala Nyeri (0–10)
              </label>
              <select
                id="rmNyeri"
                value={skalaNyeri}
                onChange={(e) => setSkalaNyeri(e.target.value)}
                className={inputCls}
              >
                <option value="">—</option>
                <option value="0">0 - Tidak Nyeri</option>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} - Ringan
                  </option>
                ))}
                {[4, 5, 6].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} - Sedang
                  </option>
                ))}
                {[7, 8, 9, 10].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} - Berat
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* ICD-10 Selector & Pertanyaan Anamnesis */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="icdSelect" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Kode ICD-10 &amp; Pertanyaan Anamnesis
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {isAdmin && activeICD && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditICDModal(activeICD)}
                    title={`Edit ICD-10 ${activeICD.kode} (khusus Admin)`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteICDTarget(activeICD)}
                    title={`Hapus ICD-10 ${activeICD.kode} (khusus Admin)`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => openQuickAddICDModal()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Kode ICD-10
              </button>
            </div>
          </div>

          <div ref={icdBoxRef} className="relative">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="icdSelect"
                type="text"
                role="combobox"
                aria-expanded={icdDropdownOpen}
                aria-controls="icdOptionsList"
                aria-autocomplete="list"
                autoComplete="off"
                value={icdQuery}
                placeholder="Ketik kode ICD-10 atau nama penyakit..."
                onFocus={(e) => {
                  setIcdDropdownOpen(true);
                  setIcdHighlightIdx(0);
                  e.currentTarget.select();
                }}
                onChange={(e) => {
                  setIcdQuery(e.target.value);
                  setIcdTypingFilter(true);
                  setIcdDropdownOpen(true);
                  setIcdHighlightIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setIcdDropdownOpen(true);
                    setIcdHighlightIdx((i) =>
                      filteredICDList.length > 0 ? (i + 1) % filteredICDList.length : 0
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setIcdDropdownOpen(true);
                    setIcdHighlightIdx((i) =>
                      filteredICDList.length > 0
                        ? (i - 1 + filteredICDList.length) % filteredICDList.length
                        : 0
                    );
                  } else if (e.key === 'Enter' && icdDropdownOpen) {
                    const chosen = filteredICDList[icdHighlightIdx];
                    if (chosen) {
                      e.preventDefault();
                      handleSelectICDOption(chosen);
                    }
                  } else if (e.key === 'Escape') {
                    setIcdDropdownOpen(false);
                    setIcdTypingFilter(false);
                    if (activeICD) {
                      setIcdQuery(`${activeICD.kode} - ${activeICD.nama}`);
                    }
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-14 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                {icdQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian ICD-10"
                    onClick={() => {
                      setIcdQuery('');
                      setIcdTypingFilter(true);
                      setIcdDropdownOpen(true);
                      setIcdHighlightIdx(0);
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Tampilkan daftar ICD-10"
                  onClick={() => {
                    setIcdDropdownOpen((open) => !open);
                    setIcdTypingFilter(false);
                    setIcdHighlightIdx(0);
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      icdDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {icdDropdownOpen && (
              <div
                id="icdOptionsList"
                role="listbox"
                className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {filteredICDList.length === 0 ? (
                  <div className="space-y-2 p-2.5 text-center text-xs text-slate-500 dark:text-slate-400">
                    <div>Tidak ditemukan kode ICD-10 yang cocok dengan &ldquo;{icdQuery}&rdquo;.</div>
                    <button
                      type="button"
                      onClick={() => openQuickAddICDModal(icdQuery)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah &ldquo;{icdQuery.trim()}&rdquo; ke ICD-10
                    </button>
                  </div>
                ) : (
                  filteredICDList.map((item, idx) => {
                    const isSelected = activeICD?.kode === item.kode;
                    const isHighlighted = idx === icdHighlightIdx;
                    return (
                      <button
                        key={item.kode}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setIcdHighlightIdx(idx)}
                        onClick={() => handleSelectICDOption(item)}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs transition-colors ${
                          isHighlighted
                            ? 'bg-emerald-50 text-slate-900 dark:bg-emerald-950/50 dark:text-slate-100'
                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">
                          <span className="mr-2 font-mono font-bold text-[#1b6b4a] dark:text-emerald-400">
                            {item.kode}
                          </span>
                          <span className="font-medium">{item.nama}</span>
                        </span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#1b6b4a] dark:text-emerald-400" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="mt-2.5 space-y-1.5">
            {activeICD?.pertanyaan?.length ? (
              activeICD.pertanyaan.map((q, idx) => {
                const isWajib = Boolean(activeICD.pertanyaanWajib?.includes(q));
                return (
                  <label
                    key={q}
                    className={`flex cursor-pointer items-start gap-2 rounded-md px-2 py-1 text-xs transition-colors ${
                      isWajib
                        ? 'bg-red-50/70 text-slate-900 dark:bg-red-950/30 dark:text-slate-100'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checkedQuestions.includes(q)}
                      onChange={() => toggleQuestion(q)}
                      className="mt-0.5 rounded border-slate-300 accent-[#1b6b4a]"
                    />
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        {idx + 1}. {q}
                      </span>
                      {isWajib && (
                        <span className="text-[10px] font-bold uppercase tracking-wide text-red-700 dark:text-red-400">
                          Wajib
                        </span>
                      )}
                    </span>
                  </label>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada pertanyaan anamnesis untuk kode ini.
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {(activeICD?.pertanyaanWajib?.length || 0) > 0 && (
              <button
                type="button"
                onClick={handleCheckMandatoryQuestions}
                className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800/70 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
              >
                Centang Wajib ({activeICD?.pertanyaanWajib?.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleInsertQuestionsToS}
              className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
            >
              Masukkan ke Subjective (S)
            </button>
            <button
              type="button"
              onClick={handleSetDiagnosaToA}
              className="inline-flex items-center gap-1 rounded-md bg-[#1b6b4a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Diagnosa ke (A)
            </button>
          </div>
        </div>

        {/* SOAP */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <label htmlFor="rmS" className={labelCls}>
              Subjective (S)
            </label>
            <textarea
              id="rmS"
              rows={3}
              value={subj}
              onChange={(e) => setSubj(e.target.value)}
              placeholder="Keluhan & hasil anamnesis"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="rmO" className={labelCls}>
              Objective (O)
            </label>
            <textarea
              id="rmO"
              rows={3}
              value={obj}
              onChange={(e) => setObj(e.target.value)}
              placeholder="Hasil pemeriksaan fisik"
              className={inputCls}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="rmA" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assessment (A) / Diagnosa * (bisa lebih dari 1)
              </label>
              {parsedDiagnoses.length > 0 && (
                <span className="text-[11px] font-medium text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                  {parsedDiagnoses.length} diagnosa
                </span>
              )}
            </div>
            {parsedDiagnoses.length > 0 && (
              <div className="mb-1.5 space-y-1">
                {parsedDiagnoses.map((d, idx) => (
                  <div
                    key={`${d}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs text-slate-900 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-slate-100"
                  >
                    <span className="min-w-0 truncate">
                      <span className="mr-1.5 font-mono text-[11px] text-[#1b6b4a] dark:text-emerald-400">
                        {idx + 1}.
                      </span>
                      {d}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDiagnosis(d)}
                      aria-label={`Hapus diagnosa ${d}`}
                      className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <textarea
              id="rmA"
              rows={3}
              value={assess}
              onChange={(e) => setAssess(e.target.value)}
              placeholder="Satu baris per diagnosa / pilih beberapa ICD-10 di atas (Wajib diisi)"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="rmP" className={labelCls}>
              Plan (P) / Rencana Terapi
            </label>
            <textarea
              id="rmP"
              rows={2}
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              placeholder="Terapi, edukasi, tindak lanjut"
              className={inputCls}
            />
          </div>
        </div>

        {/* Hasil Laboratorium */}
        <div className="mt-5">
          <h3 className="mb-2.5 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Hasil Laboratorium (Opsional)
          </h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {LAB_FIELDS.map(({ key, label }) => (
              <div
                key={key}
                className={key === 'Lain' ? 'col-span-2' : ''}
              >
                <label htmlFor={`lab_${key}`} className={labelCls}>
                  {label}
                </label>
                <input
                  id={`lab_${key}`}
                  type="text"
                  value={labs[key] || ''}
                  onChange={(e) =>
                    setLabs((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Tindakan / Cek Lab Cepat */}
        <div className="mt-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Tindakan / Cek Cepat (Opsional)
            </h3>
            <button
              type="button"
              onClick={() => setCustomProcOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b6b4a] hover:underline dark:text-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" />
              {customProcOpen ? 'Tutup Input Manual' : 'Tambah Tindakan Manual'}
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50 space-y-3">
            {customProcOpen && (
              <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-dashed border-emerald-300 bg-white p-3 sm:grid-cols-12 sm:items-end dark:border-emerald-800 dark:bg-slate-900">
                <div className="sm:col-span-5">
                  <label className={labelCls}>Nama Tindakan Baru</label>
                  <input
                    type="text"
                    value={customProcNama}
                    onChange={(e) => setCustomProcNama(e.target.value)}
                    placeholder="Contoh: Cek Hemoglobin / Trigliserida"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className={labelCls}>Tarif (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={customProcHarga}
                    onChange={(e) => setCustomProcHarga(Math.max(0, Number(e.target.value) || 0))}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div className="sm:col-span-2 flex items-center pb-2">
                  {isAdmin && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={customProcSaveCatalog}
                        onChange={(e) => setCustomProcSaveCatalog(e.target.checked)}
                        className="rounded accent-[#1b6b4a]"
                      />
                      Simpan katalog
                    </label>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddCustomProcedure}
                    className="h-[38px] w-full rounded-lg bg-[#1b6b4a] px-3 text-xs font-semibold text-white hover:bg-[#0f4c35]"
                  >
                    + Pakai
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-5">
                <label htmlFor="rmProcSelect" className={labelCls}>
                  Pilih dari Katalog Tindakan
                </label>
                <select
                  id="rmProcSelect"
                  value={effectiveProcId}
                  onChange={(e) => setSelectedProcId(e.target.value)}
                  className={inputCls}
                >
                  {procedures.length === 0 ? (
                    <option value="">-- Katalog tindakan kosong --</option>
                  ) : (
                    procedures.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} ({p.kategori} — {formatRupiah(p.harga)})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="rmProcQty" className={labelCls}>
                  Qty
                </label>
                <input
                  id="rmProcQty"
                  type="number"
                  min={1}
                  value={procQty}
                  onChange={(e) => setProcQty(Math.max(1, Number(e.target.value) || 1))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="rmProcNote" className={labelCls}>
                  Catatan / Hasil Singkat
                </label>
                <input
                  id="rmProcNote"
                  type="text"
                  value={procCatatan}
                  onChange={(e) => setProcCatatan(e.target.value)}
                  placeholder="Contoh: AU 6.2 / GDS 110"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddProcedureToCart}
                  className="flex h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              {procCart.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada tindakan tambahan (cek asam urat, gula darah, nebulizer, dll).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {procCart.map((t, idx) => (
                    <div
                      key={`${t.id}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <span>
                        <strong>{t.nama}</strong> ×{t.qty}
                        {t.catatan ? ` (${t.catatan})` : ''} —{' '}
                        <strong className="font-mono tabular-nums">
                          {formatRupiah(t.sub)}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setProcCart((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Hapus ${t.nama}`}
                        className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Resep Obat / Herbal */}
        <div className="mt-5">
          <h3 className="mb-2.5 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Resep Obat / Herbal
          </h3>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            {medicinePackages.length > 0 && (
              <div className="mb-3.5 flex flex-col gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/60 p-3 sm:flex-row sm:items-end dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div className="flex-1">
                  <label
                    htmlFor="rmPaketObatSelect"
                    className="mb-1 block text-xs font-semibold text-emerald-900 dark:text-emerald-200"
                  >
                    Pilih Paket Obat (Kombinasi Cepat)
                  </label>
                  <select
                    id="rmPaketObatSelect"
                    value={selectedPackageId}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- Pilih paket obat... --</option>
                    {medicinePackages.map((pkg) => {
                      const normalTotal = pkg.items.reduce((sum, it) => {
                        const m = medicines.find((x) => x.id === it.obatId);
                        return sum + (m ? m.harga * it.qty : 0);
                      }, 0);
                      const displayPrice =
                        typeof pkg.hargaPaket === 'number' && pkg.hargaPaket > 0
                          ? pkg.hargaPaket
                          : normalTotal;
                      return (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.nama} ({pkg.items.length} item · {formatRupiah(displayPrice)})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleApplyPackage}
                  disabled={!selectedPackageId}
                  className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 text-xs font-semibold text-white hover:bg-[#0f4c35] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Terapkan Paket
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-5">
                <label htmlFor="rmCariObat" className={labelCls}>
                  Cari &amp; Pilih Obat
                </label>
                <input
                  id="rmCariObat"
                  type="text"
                  value={medSearch}
                  onChange={(e) => setMedSearch(e.target.value)}
                  placeholder="Ketik nama obat..."
                  className={`${inputCls} mb-1.5`}
                />
                <select
                  id="rmObatSelect"
                  value={effectiveMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className={inputCls}
                >
                  {availableMeds.length === 0 ? (
                    <option value="">-- Tidak ada obat tersedia --</option>
                  ) : (
                    availableMeds.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nama} (Stok: {o.stok} - {formatRupiah(o.harga)})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="rmObatQty" className={labelCls}>
                  Qty
                </label>
                <input
                  id="rmObatQty"
                  type="number"
                  min={1}
                  value={medQty}
                  onChange={(e) => setMedQty(Math.max(1, Number(e.target.value) || 1))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="rmObatDosis" className={labelCls}>
                  Dosis / Aturan Pakai
                </label>
                <input
                  id="rmObatDosis"
                  type="text"
                  value={medDosis}
                  onChange={(e) => setMedDosis(e.target.value)}
                  placeholder="3x1 sesudah makan"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              {cart.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada obat ditambahkan ke resep.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {cart.map((k) => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <span>
                        <strong>{k.nama}</strong> ×{k.qty} ({k.dosis}) —{' '}
                        <strong className="font-mono tabular-nums">
                          {formatRupiah(k.sub)}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((x) => x.id !== k.id))}
                        aria-label={`Hapus ${k.nama}`}
                        className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Jadwal Kontrol Ulang (Opsional) */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            <CalendarClock className="h-4 w-4 text-[#1b6b4a] dark:text-emerald-400" />
            Jadwal Kontrol Ulang / Follow-Up (Opsional)
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="rmFollowUpDate" className={labelCls}>
                Tanggal Kontrol Ulang
              </label>
              <input
                id="rmFollowUpDate"
                type="date"
                value={followUpDateISO}
                onChange={(e) => setFollowUpDateISO(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="rmFollowUpNote" className={labelCls}>
                Catatan Kontrol (akan muncul di pengingat WA)
              </label>
              <input
                id="rmFollowUpNote"
                type="text"
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="Contoh: Cek tensi ulang & evaluasi obat"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Biaya Jasa Pelayanan (3 opsi) & Simpan */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="mb-2.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            Biaya Jasa Pelayanan
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:items-end">
            <div className="md:col-span-5">
              <div className="mb-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'Reguler', label: 'Reguler', sub: 'Rp 50.000' },
                    { key: 'Online', label: 'Online', sub: 'Rp 400.000' },
                    { key: 'Lainnya', label: 'Lainnya', sub: 'Isi manual' },
                  ] as const
                ).map((opt) => {
                  const active = jenisLayanan === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectServiceFee(opt.key)}
                      className={`rounded-lg border px-2 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'border-[#1b6b4a] bg-[#1b6b4a] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-semibold leading-tight">{opt.label}</div>
                      <div
                        className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                          active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
              <label htmlFor="rmBiayaJasa" className={labelCls}>
                Nominal Biaya Jasa ({jenisLayanan}) — Rp
              </label>
              <input
                id="rmBiayaJasa"
                type="number"
                min={0}
                readOnly={jenisLayanan !== 'Lainnya'}
                value={biayaJasa}
                onChange={(e) => {
                  setJenisLayanan('Lainnya');
                  setBiayaJasa(Math.max(0, Number(e.target.value) || 0));
                }}
                className={`${inputCls} font-mono tabular-nums ${
                  jenisLayanan !== 'Lainnya' ? 'bg-slate-100 dark:bg-slate-900/60' : ''
                }`}
              />
            </div>
            <div className="md:col-span-3 pb-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <div>Jasa {jenisLayanan}: <strong className="font-mono">{formatRupiah(biayaJasa)}</strong></div>
              {procTotal > 0 && (
                <div>Tindakan: <strong className="font-mono">{formatRupiah(procTotal)}</strong></div>
              )}
              <div>Obat/Herbal: <strong className="font-mono">{formatRupiah(cartTotal)}</strong></div>
              <div className="mt-1">
                Estimasi Kasir:{' '}
                <strong className="font-mono text-sm text-[#1b6b4a] dark:text-emerald-400">
                  {formatRupiah(biayaJasa + procTotal + cartTotal)}
                </strong>
              </div>
            </div>
            <div className="md:col-span-4">
              <button
                type="button"
                onClick={handleSaveExam}
                className="flex h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
              >
                <Save className="h-4 w-4" />
                Simpan Pemeriksaan &amp; Kirim ke Kasir
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Riwayat Rekam Medis */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Riwayat Rekam Medis
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {records.length} catatan pemeriksaan tersimpan
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-4 py-3">Pasien</th>
                <th className="px-4 py-3">Tanda Vital &amp; Lab</th>
                <th className="px-4 py-3">Diagnosa (A)</th>
                <th className="px-4 py-3">Resep</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Belum ada riwayat rekam medis.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {r.tgl}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {r.nama}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {r.noRM}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      <div>{formatVitalSignsLine(r)}</div>
                      {r.labRingkas && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Lab: {r.labRingkas}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-pre-line">
                      {r.a || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-[240px]">
                      {r.tindakanText && (
                        <div className="mb-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                          <strong>Tindakan:</strong> {r.tindakanText}
                        </div>
                      )}
                      <div>{r.resepText || '-'}</div>
                      {r.followUpDateISO && !r.followUpDone && (
                        <div className="mt-0.5 text-[11px] font-medium text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                          Kontrol: {formatISOToID(r.followUpDateISO)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {canEditRM && (
                          <button
                            type="button"
                            onClick={() => openEditRM(r)}
                            className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openResepModal(r)}
                          title="Cetak atau ekspor PDF Resep / Copy Resep terpisah"
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-[#0f4c35] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Resep
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrint({ kind: 'resume', record: r })}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Resume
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

      {/* Modal Tambah / Edit Kode ICD-10 */}
      <Modal
        open={icdModalOpen}
        onClose={() => {
          setIcdModalOpen(false);
          setEditingICDKode(null);
        }}
        title={
          editingICDKode
            ? `Edit Kode ICD-10 (${editingICDKode}) — Admin`
            : 'Tambah Kode ICD-10 Manual'
        }
        maxWidth="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setIcdModalOpen(false);
                setEditingICDKode(null);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveNewICD}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              {editingICDKode ? 'Simpan Perubahan' : 'Simpan Kode ICD-10'}
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="newICDKode" className={labelCls}>
                Kode ICD-10 *
              </label>
              <input
                id="newICDKode"
                type="text"
                value={newICDKode}
                onChange={(e) => setNewICDKode(e.target.value.toUpperCase())}
                placeholder="Contoh: A09"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="newICDNama" className={labelCls}>
                Nama Penyakit *
              </label>
              <input
                id="newICDNama"
                type="text"
                value={newICDNama}
                onChange={(e) => setNewICDNama(e.target.value)}
                placeholder="Contoh: Diare & Gastroenteritis Akut"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pertanyaan Anamnesis
              </label>
              <button
                type="button"
                onClick={handleAddDraftQuestion}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#1b6b4a] hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Pertanyaan
              </button>
            </div>
            <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
              Centang <strong>Wajib</strong> pada pertanyaan penting bagi praktisi yang tidak boleh terlewat saat pemeriksaan.
            </p>
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {icdDraftQuestions.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <span className="w-5 shrink-0 text-center font-mono text-[11px] text-slate-500">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={row.text}
                    onChange={(e) =>
                      handleUpdateDraftQuestion(row.id, { text: e.target.value })
                    }
                    placeholder="Ketik pertanyaan anamnesis..."
                    className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <label className="flex shrink-0 cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40">
                    <input
                      type="checkbox"
                      checked={row.wajib}
                      onChange={(e) =>
                        handleUpdateDraftQuestion(row.id, { wajib: e.target.checked })
                      }
                      className="rounded border-red-300 accent-red-600"
                    />
                    Wajib
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveDraftQuestion(row.id)}
                    aria-label="Hapus pertanyaan"
                    className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Konfirmasi Hapus Kode ICD-10 (Admin) */}
      <ConfirmModal
        open={Boolean(deleteICDTarget)}
        title="Hapus Kode ICD-10"
        description={`Yakin ingin menghapus kode ICD-10 "${deleteICDTarget?.kode} - ${deleteICDTarget?.nama}" beserta seluruh pertanyaan anamnesisnya?`}
        confirmLabel="Ya, Hapus"
        onConfirm={handleConfirmDeleteICD}
        onCancel={() => setDeleteICDTarget(null)}
      />

      {/* Modal Edit Riwayat Rekam Medis (Lengkap & Tersinkronisasi) */}
      <Modal
        open={Boolean(editingRM)}
        onClose={() => setEditingRM(null)}
        title={`Edit RM: ${editingRM?.nama || ''} (${editingRM?.noRM || ''})`}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingRM(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveEditRM}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Simpan Perubahan
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="editRMTgl" className={labelCls}>
                Tanggal
              </label>
              <input
                id="editRMTgl"
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="editRMTensi" className={labelCls}>
                Tensi (TD)
              </label>
              <input
                id="editRMTensi"
                type="text"
                value={editTensi}
                onChange={(e) => setEditTensi(e.target.value)}
                placeholder="120/80 mmHg"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="editRMNadi" className={labelCls}>
                Nadi (x/m)
              </label>
              <input
                id="editRMNadi"
                type="text"
                value={editNadi}
                onChange={(e) => setEditNadi(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="editRMSuhu" className={labelCls}>
                Suhu (°C)
              </label>
              <input
                id="editRMSuhu"
                type="text"
                value={editSuhu}
                onChange={(e) => setEditSuhu(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="editRMRR" className={labelCls}>
                Napas / RR (x/m)
              </label>
              <input
                id="editRMRR"
                type="text"
                value={editRR}
                onChange={(e) => setEditRR(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="editRMSpO2" className={labelCls}>
                SpO₂ (%)
              </label>
              <input
                id="editRMSpO2"
                type="text"
                value={editSpO2}
                onChange={(e) => setEditSpO2(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="editRMTB" className={labelCls}>
                TB (cm)
              </label>
              <input
                id="editRMTB"
                type="text"
                value={editTB}
                onChange={(e) => setEditTB(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="editRMBB" className={labelCls}>
                BB (kg)
              </label>
              <input
                id="editRMBB"
                type="text"
                value={editBB}
                onChange={(e) => setEditBB(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="editRMNyeri" className={labelCls}>
                Skala Nyeri (0–10)
              </label>
              <input
                id="editRMNyeri"
                type="text"
                value={editSkalaNyeri}
                onChange={(e) => setEditSkalaNyeri(e.target.value)}
                placeholder="0-10"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            {editLiveBMI && (
              <div className="col-span-2 flex items-end pb-2 text-xs font-semibold text-[#1b6b4a] dark:text-emerald-400 tabular-nums">
                IMT: {editLiveBMI.formatted} kg/m² ({editLiveBMI.category})
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="editRMS" className={labelCls}>
                Subjective (S)
              </label>
              <textarea
                id="editRMS"
                rows={2}
                value={editS}
                onChange={(e) => setEditS(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="editRMO" className={labelCls}>
                Objective (O)
              </label>
              <textarea
                id="editRMO"
                rows={2}
                value={editO}
                onChange={(e) => setEditO(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="editRMA" className={labelCls}>
                Assessment (A) / Diagnosa * (1 baris per diagnosa)
              </label>
              <textarea
                id="editRMA"
                rows={3}
                value={editA}
                onChange={(e) => setEditA(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="editRMP" className={labelCls}>
                Plan (P) / Rencana Terapi
              </label>
              <textarea
                id="editRMP"
                rows={2}
                value={editP}
                onChange={(e) => setEditP(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="editRMLab" className={labelCls}>
              Hasil Laboratorium
            </label>
            <input
              id="editRMLab"
              type="text"
              value={editLab}
              onChange={(e) => setEditLab(e.target.value)}
              placeholder="Contoh: GDS: 110, Kol: 190"
              className={inputCls}
            />
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Biaya Jasa Pelayanan
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: 'Reguler', label: 'Reguler (Rp 50.000)' },
                  { key: 'Online', label: 'Online (Rp 400.000)' },
                  { key: 'Lainnya', label: 'Lainnya (Manual)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleSelectEditServiceFee(opt.key)}
                  className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors ${
                    editJenisLayanan === opt.key
                      ? 'border-[#1b6b4a] bg-[#1b6b4a] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
              <div>
                <label htmlFor="editRMBiayaJasa" className={labelCls}>
                  Nominal Jasa ({editJenisLayanan}) — Rp
                </label>
                <input
                  id="editRMBiayaJasa"
                  type="number"
                  min={0}
                  readOnly={editJenisLayanan !== 'Lainnya'}
                  value={editBiayaJasa}
                  onChange={(e) => {
                    setEditJenisLayanan('Lainnya');
                    setEditBiayaJasa(Math.max(0, Number(e.target.value) || 0));
                  }}
                  className={`${inputCls} font-mono tabular-nums ${
                    editJenisLayanan !== 'Lainnya' ? 'bg-slate-100 dark:bg-slate-900/60' : ''
                  }`}
                />
              </div>
              <p className="pb-1 text-xs text-slate-500 dark:text-slate-400">
                Perubahan biaya jasa atau obat otomatis menyesuaikan stok dan menyinkronkan tagihan di Kasir.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
            <label className={labelCls}>Tindakan / Cek Cepat</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-7">
                <select
                  value={editProcId}
                  onChange={(e) => setEditProcId(e.target.value)}
                  className={inputCls}
                >
                  {procedures.length === 0 ? (
                    <option value="">-- Katalog kosong --</option>
                  ) : (
                    procedures.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} ({formatRupiah(p.harga)})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  min={1}
                  value={editProcQty}
                  onChange={(e) => setEditProcQty(Math.max(1, Number(e.target.value) || 1))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={handleAddProcToEditRM}
                  className="h-[38px] w-full rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  + Tindakan
                </button>
              </div>
            </div>
            <div className="mt-2 space-y-1.5">
              {editProcCart.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada tindakan pada RM ini.
                </p>
              ) : (
                editProcCart.map((t, idx) => (
                  <div
                    key={`${t.id}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span>
                      <strong>{t.nama}</strong> ×{t.qty} —{' '}
                      <strong className="font-mono tabular-nums">
                        {formatRupiah(t.sub)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditProcCart((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
            <label className={labelCls}>Tambah / Ubah Obat dari Stok ke Resep</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-5">
                <select
                  value={editMedId}
                  onChange={(e) => setEditMedId(e.target.value)}
                  className={inputCls}
                >
                  {medicines.length === 0 ? (
                    <option value="">-- Belum ada stok obat --</option>
                  ) : (
                    medicines.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nama} (Stok: {o.stok} - {formatRupiah(o.harga)})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  min={1}
                  value={editMedQty}
                  onChange={(e) => setEditMedQty(Math.max(1, Number(e.target.value) || 1))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={editMedDosis}
                  onChange={(e) => setEditMedDosis(e.target.value)}
                  placeholder="Dosis (3x1)"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddMedToEditRM}
                  className="h-[38px] w-full rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  + Obat
                </button>
              </div>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {editCart.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada item obat terstruktur pada RM ini.
                </p>
              ) : (
                editCart.map((k, idx) => (
                  <div
                    key={`${k.id}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span>
                      <strong>{k.nama}</strong> ×{k.qty} ({k.dosis}) —{' '}
                      <strong className="font-mono tabular-nums">
                        {formatRupiah(k.sub)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedFromEditRM(idx)}
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      aria-label={`Hapus ${k.nama}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <label htmlFor="editRMResep" className={labelCls}>
              Catatan Resep
            </label>
            <textarea
              id="editRMResep"
              rows={2}
              value={editResepText}
              onChange={(e) => setEditResepText(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="editRMFollowUp" className={labelCls}>
                Jadwal Kontrol Ulang
              </label>
              <input
                id="editRMFollowUp"
                type="date"
                value={editFollowUpDate}
                onChange={(e) => setEditFollowUpDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="editRMFollowUpNote" className={labelCls}>
                Catatan Kontrol
              </label>
              <input
                id="editRMFollowUpNote"
                type="text"
                value={editFollowUpNote}
                onChange={(e) => setEditFollowUpNote(e.target.value)}
                placeholder="Cek tensi / evaluasi obat..."
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal Resep & Copy Resep (Ekspor PDF / Cetak Terpisah) */}
      <Modal
        open={Boolean(resepTarget)}
        onClose={() => setResepTarget(null)}
        title={`${resepJenis === 'COPY RESEP' ? 'Copy Resep' : 'Resep Obat'} — ${resepTarget?.nama || ''}`}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setResepTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                const data = buildResepData();
                if (!data) return;
                setResepTarget(null);
                onPrint({ kind: 'resep', data });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={handleExportResepPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              <FileDown className="h-3.5 w-3.5" />
              Ekspor PDF (A5)
            </button>
          </>
        }
      >
        {resepTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setResepJenis('RESEP')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  resepJenis === 'RESEP'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Resep Asli
              </button>
              <button
                type="button"
                onClick={() => setResepJenis('COPY RESEP')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  resepJenis === 'COPY RESEP'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Copy Resep (Apotek Luar)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <label className={labelCls}>Nomor Resep</label>
                <input
                  type="text"
                  value={resepNomor}
                  onChange={(e) => setResepNomor(e.target.value)}
                  className={`${inputCls} font-mono text-xs`}
                />
              </div>
              <div>
                <label className={labelCls}>Nama Dokter</label>
                <input
                  type="text"
                  list="resepDokterList"
                  value={resepDokter}
                  onChange={(e) => setResepDokter(e.target.value)}
                  className={`${inputCls} text-xs`}
                />
                <datalist id="resepDokterList">
                  {doctorUsers.map((u) => (
                    <option key={u.id} value={u.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>No. SIP / STR (Opsional)</label>
                <input
                  type="text"
                  value={resepSip}
                  onChange={(e) => setResepSip(e.target.value)}
                  placeholder="SIP. 440/123/2025"
                  className={`${inputCls} font-mono text-xs`}
                />
              </div>
              <div>
                <label className={labelCls}>Catatan Apoteker / Pasien</label>
                <input
                  type="text"
                  value={resepCatatan}
                  onChange={(e) => setResepCatatan(e.target.value)}
                  placeholder="Contoh: ne iter / diminum habis"
                  className={`${inputCls} text-xs`}
                />
              </div>
            </div>

            {/* Pratinjau Lembar Resep */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-900 shadow-sm">
              <div className="flex items-center gap-2.5 border-b-2 border-[#1b6b4a] pb-2">
                <div className="h-8 w-8 shrink-0">
                  <ClinicLogo idSuffix="previewResep" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-[#1b6b4a]">
                    {settings.nama}
                  </div>
                  <div className="text-[11px] text-slate-500">{settings.info}</div>
                </div>
              </div>

              <div className="mt-2.5 text-center">
                <div className="font-display text-sm font-bold">
                  {resepJenis === 'COPY RESEP' ? 'COPY RESEP (APOTEK LUAR)' : 'RESEP OBAT'}
                </div>
                <div className="text-[11px] text-slate-500">
                  No: {resepNomor} · {formatLongDateID(resepTarget.isoDate)}
                </div>
              </div>

              {resepPatient?.alergi && (
                <div className="mt-2 rounded border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700">
                  PERINGATAN ALERGI: {resepPatient.alergi}
                </div>
              )}

              <div className="mt-3 space-y-2 border-y border-dashed border-slate-300 py-2.5">
                {(resepTarget.resepItems || []).length > 0 ? (
                  resepTarget.resepItems.map((item, idx) => (
                    <div key={`${item.id}-${idx}`} className="flex items-start gap-2">
                      <span className="font-serif text-base font-bold leading-tight text-[#1b6b4a]">
                        R/
                      </span>
                      <div>
                        <div className="font-bold">
                          {item.nama} <span className="font-mono">No. {item.qty}</span>
                        </div>
                        <div className="pl-2 text-[11px] italic text-slate-600">
                          S. {item.dosis || 'Sesuai anjuran'}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-start gap-2">
                    <span className="font-serif text-base font-bold leading-tight text-[#1b6b4a]">
                      R/
                    </span>
                    <div className="text-slate-700">
                      {resepTarget.resepText || 'Tidak ada obat tertulis.'}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2.5 text-[11px] text-slate-600">
                <strong>Pasien:</strong> {resepTarget.nama} ({resepTarget.noRM}) ·{' '}
                <strong>Gol. Darah:</strong> {resepPatient?.golDarah || '-'}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
