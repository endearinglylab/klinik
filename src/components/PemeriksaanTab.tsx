import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Printer, Save, Trash2 } from 'lucide-react';
import {
  ICD10Item,
  MedicalRecord,
  Medicine,
  Patient,
  PrescriptionItem,
  PrintPayload,
  QueueItem,
} from '../types';
import { formatRupiah, getTodayISO } from '../utils';
import { Modal } from './Modal';

interface PemeriksaanTabProps {
  queue: QueueItem[];
  patients: Patient[];
  medicines: Medicine[];
  records: MedicalRecord[];
  icdList: ICD10Item[];
  canEditRM: boolean;
  initialQueueId: number | null;
  onConsumeInitialQueueId: () => void;
  onSaveICD10: (item: ICD10Item) => boolean;
  onSaveExamination: (payload: {
    queueId: number;
    isoDate: string;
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
  }) => boolean;
  onUpdateMedicalRecord: (payload: {
    id: number;
    isoDate: string;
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
  queue,
  patients,
  medicines,
  records,
  icdList,
  canEditRM,
  initialQueueId,
  onConsumeInitialQueueId,
  onSaveICD10,
  onSaveExamination,
  onUpdateMedicalRecord,
  onPrint,
  onNotify,
}: PemeriksaanTabProps) {
  const waitingQueue = useMemo(
    () => queue.filter((a) => a.status !== 'Selesai'),
    [queue]
  );

  const [selectedQueueId, setSelectedQueueId] = useState<string>('');
  const [rmDate, setRmDate] = useState(getTodayISO());
  const [tensi, setTensi] = useState('');
  const [tb, setTb] = useState('');
  const [bb, setBb] = useState('');
  const [subj, setSubj] = useState('');
  const [obj, setObj] = useState('');
  const [assess, setAssess] = useState('');
  const [plan, setPlan] = useState('');
  const [labs, setLabs] = useState<Record<string, string>>({});
  const [biayaJasa, setBiayaJasa] = useState(50000);

  // ICD-10
  const [selectedICDCode, setSelectedICDCode] = useState(icdList[0]?.kode || '');
  const [checkedQuestions, setCheckedQuestions] = useState<string[]>([]);
  const [icdModalOpen, setIcdModalOpen] = useState(false);
  const [newICDKode, setNewICDKode] = useState('');
  const [newICDNama, setNewICDNama] = useState('');
  const [newICDQuestions, setNewICDQuestions] = useState('');

  // Prescription cart
  const [medSearch, setMedSearch] = useState('');
  const [selectedMedId, setSelectedMedId] = useState('');
  const [medQty, setMedQty] = useState(1);
  const [medDosis, setMedDosis] = useState('');
  const [cart, setCart] = useState<PrescriptionItem[]>([]);

  // Edit RM Modal
  const [editingRM, setEditingRM] = useState<MedicalRecord | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTensi, setEditTensi] = useState('');
  const [editTB, setEditTB] = useState('');
  const [editBB, setEditBB] = useState('');
  const [editS, setEditS] = useState('');
  const [editO, setEditO] = useState('');
  const [editA, setEditA] = useState('');
  const [editP, setEditP] = useState('');
  const [editLab, setEditLab] = useState('');
  const [editBiayaJasa, setEditBiayaJasa] = useState(50000);
  const [editCart, setEditCart] = useState<PrescriptionItem[]>([]);
  const [editResepText, setEditResepText] = useState('');
  const [editMedId, setEditMedId] = useState('');
  const [editMedQty, setEditMedQty] = useState(1);
  const [editMedDosis, setEditMedDosis] = useState('');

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

  const selectedPatientHistory = useMemo(
    () =>
      selectedQueue ? records.filter((r) => r.noRM === selectedQueue.noRM) : [],
    [selectedQueue, records]
  );

  const activeICD = useMemo(
    () => icdList.find((i) => i.kode === selectedICDCode) || icdList[0] || null,
    [icdList, selectedICDCode]
  );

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

  const handleInsertQuestionsToS = () => {
    if (checkedQuestions.length === 0) {
      onNotify('Centang minimal satu pertanyaan anamnesis terlebih dahulu.', 'error');
      return;
    }
    const block = checkedQuestions.map((q) => `- ${q}`).join('\n');
    setSubj((prev) => (prev ? `${prev}\n${block}` : block));
    setCheckedQuestions([]);
    onNotify('Pertanyaan anamnesis dimasukkan ke Subjective (S).', 'info');
  };

  const handleSetDiagnosaToA = () => {
    if (!activeICD) return;
    setAssess(`${activeICD.kode} - ${activeICD.nama}`);
    onNotify('Diagnosa ICD-10 diset ke Assessment (A).', 'info');
  };

  const handleSaveNewICD = () => {
    const ok = onSaveICD10({
      kode: newICDKode,
      nama: newICDNama,
      pertanyaan: newICDQuestions.split('\n'),
    });
    if (ok) {
      setSelectedICDCode(newICDKode.trim().toUpperCase());
      setIcdModalOpen(false);
      setNewICDKode('');
      setNewICDNama('');
      setNewICDQuestions('');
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
      s: subj,
      o: obj,
      a: assess,
      p: plan,
      labRingkas,
      biayaJasa,
      resepItems: cart,
    });

    if (ok) {
      setSelectedQueueId('');
      setTensi('');
      setTb('');
      setBb('');
      setSubj('');
      setObj('');
      setAssess('');
      setPlan('');
      setLabs({});
      setCart([]);
      setBiayaJasa(50000);
    }
  };

  // --- Edit RM Handlers ---
  const openEditRM = (r: MedicalRecord) => {
    setEditingRM(r);
    setEditDate(r.isoDate || getTodayISO());
    setEditTensi(r.tensi || '');
    setEditTB(r.tb || '');
    setEditBB(r.bb || '');
    setEditS(r.s || '');
    setEditO(r.o || '');
    setEditA(r.a || '');
    setEditP(r.p || '');
    setEditLab(r.labRingkas || '');
    setEditBiayaJasa(r.biayaJasa != null ? r.biayaJasa : 50000);
    setEditCart(Array.isArray(r.resepItems) ? r.resepItems.map((k) => ({ ...k })) : []);
    setEditResepText(r.resepText || '');
    setEditMedId(medicines[0] ? String(medicines[0].id) : '');
    setEditMedQty(1);
    setEditMedDosis('');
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

  const handleSaveEditRM = () => {
    if (!editingRM) return;
    const ok = onUpdateMedicalRecord({
      id: editingRM.id,
      isoDate: editDate,
      tensi: editTensi,
      tb: editTB,
      bb: editBB,
      s: editS,
      o: editO,
      a: editA,
      p: editP,
      labRingkas: editLab,
      biayaJasa: editBiayaJasa,
      resepItems: editCart,
      resepText: editResepText,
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

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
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
        </div>

        {/* Panel Riwayat Penyakit Pasien Otomatis */}
        {selectedQueue && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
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

        {/* Tanda Vital */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label htmlFor="rmTensi" className={labelCls}>
              Tensi (TD)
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
            <label htmlFor="rmTB" className={labelCls}>
              Tinggi Badan (cm)
            </label>
            <input
              id="rmTB"
              type="text"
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
              value={bb}
              onChange={(e) => setBb(e.target.value)}
              placeholder="60"
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        {/* ICD-10 Selector & Pertanyaan Anamnesis */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="icdSelect" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Kode ICD-10 &amp; Pertanyaan Anamnesis
            </label>
            <button
              type="button"
              onClick={() => setIcdModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Kode ICD-10
            </button>
          </div>

          <select
            id="icdSelect"
            value={selectedICDCode}
            onChange={(e) => {
              setSelectedICDCode(e.target.value);
              setCheckedQuestions([]);
            }}
            className={inputCls}
          >
            {icdList.map((item) => (
              <option key={item.kode} value={item.kode}>
                {item.kode} - {item.nama}
              </option>
            ))}
          </select>

          <div className="mt-2.5 space-y-1.5">
            {activeICD?.pertanyaan?.length ? (
              activeICD.pertanyaan.map((q, idx) => (
                <label
                  key={q}
                  className="flex cursor-pointer items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={checkedQuestions.includes(q)}
                    onChange={() => toggleQuestion(q)}
                    className="mt-0.5 rounded border-slate-300 accent-[#1b6b4a]"
                  />
                  <span>
                    {idx + 1}. {q}
                  </span>
                </label>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada pertanyaan anamnesis untuk kode ini.
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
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
              className="rounded-md bg-[#1b6b4a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              Set Diagnosa ke Assessment (A)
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
            <label htmlFor="rmA" className={labelCls}>
              Assessment (A) / Diagnosa *
            </label>
            <textarea
              id="rmA"
              rows={2}
              value={assess}
              onChange={(e) => setAssess(e.target.value)}
              placeholder="Diagnosa utama / kode ICD-10 (Wajib diisi)"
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

        {/* Resep Obat / Herbal */}
        <div className="mt-5">
          <h3 className="mb-2.5 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Resep Obat / Herbal
          </h3>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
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

        {/* Biaya Jasa & Simpan */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <label htmlFor="rmBiayaJasa" className={labelCls}>
              Biaya Jasa / Pemeriksaan (Rp)
            </label>
            <input
              id="rmBiayaJasa"
              type="number"
              min={0}
              value={biayaJasa}
              onChange={(e) => setBiayaJasa(Math.max(0, Number(e.target.value) || 0))}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div className="md:col-span-4 pb-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            Estimasi tagihan Kasir:{' '}
            <strong className="font-mono text-sm text-[#1b6b4a] dark:text-emerald-400">
              {formatRupiah(biayaJasa + cartTotal)}
            </strong>
          </div>
          <div className="md:col-span-4">
            <button
              type="button"
              onClick={handleSaveExam}
              className="flex h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0f4c35] whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" />
              Simpan Pemeriksaan &amp; Kirim ke Kasir
            </button>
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
                      <div>
                        TD: {r.tensi || '-'} · TB: {r.tb || '-'} · BB: {r.bb || '-'}
                      </div>
                      {r.labRingkas && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Lab: {r.labRingkas}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100">
                      {r.a || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-[240px]">
                      {r.resepText || '-'}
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

      {/* Modal Tambah Kode ICD-10 Manual */}
      <Modal
        open={icdModalOpen}
        onClose={() => setIcdModalOpen(false)}
        title="Tambah Kode ICD-10 Manual"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIcdModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveNewICD}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Simpan Kode ICD-10
            </button>
          </>
        }
      >
        <div className="space-y-3">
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
          <div>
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
          <div>
            <label htmlFor="newICDList" className={labelCls}>
              Daftar Pertanyaan Anamnesis (satu per baris)
            </label>
            <textarea
              id="newICDList"
              rows={4}
              value={newICDQuestions}
              onChange={(e) => setNewICDQuestions(e.target.value)}
              placeholder={'Berapa kali BAB cair dalam sehari?\nApakah disertai demam atau muntah?'}
              className={inputCls}
            />
          </div>
        </div>
      </Modal>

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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
                Assessment (A) / Diagnosa *
              </label>
              <textarea
                id="editRMA"
                rows={2}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
            <div>
              <label htmlFor="editRMBiayaJasa" className={labelCls}>
                Biaya Jasa / Pemeriksaan (Rp)
              </label>
              <input
                id="editRMBiayaJasa"
                type="number"
                min={0}
                value={editBiayaJasa}
                onChange={(e) =>
                  setEditBiayaJasa(Math.max(0, Number(e.target.value) || 0))
                }
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <p className="pb-1 text-xs text-slate-500 dark:text-slate-400">
              Perubahan jumlah obat otomatis menyesuaikan stok dan menyinkronkan tagihan di Kasir.
            </p>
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
        </div>
      </Modal>
    </div>
  );
}
