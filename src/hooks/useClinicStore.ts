import { useCallback, useEffect, useState } from 'react';
import { createInitialSeedDatabase } from '../seedData';
import {
  ArchivedLetter,
  ArchivedLetterType,
  ClinicDatabase,
  ClinicSettings,
  ExpenseCategory,
  ExpenseEntry,
  ICD10Item,
  MedicalRecord,
  MedicinePackageItem,
  MedicineStockLog,
  Patient,
  PaymentEntry,
  PaymentMethod,
  PrescriptionItem,
  ProcedureItem,
  ProcedureRecordItem,
  ServiceFeeType,
  SinglePaymentMethod,
  StaffUser,
  ToastMessage,
  ToastType,
  TransactionStatus,
  UserRole,
} from '../types';
import {
  DB_KEY,
  DEFAULT_DASHBOARD_SECTIONS,
  DEFAULT_LOGIN_BG,
  DEFAULT_NAV_ORDER,
  extractDesaName,
  formatISOToID,
  formatRupiah,
  generateNextNoAntrean,
  generateNextNoRM,
  generateNextNota,
  generateNextObatKode,
  generateNextPaketKode,
  generateNextTindakanKode,
  getTodayISO,
  inferServiceFeeType,
  normalizeDatabase,
  normalizeOrder,
} from '../utils';

function loadInitialDB(): ClinicDatabase {
  const seed = createInitialSeedDatabase();
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      localStorage.setItem(DB_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    return normalizeDatabase(parsed, seed);
  } catch {
    return seed;
  }
}

export function useClinicStore() {
  const [db, setDb] = useState<ClinicDatabase>(loadInitialDB);
  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sinkronkan tema dark/light, warna aksen, jenis font, dan skala teks ke root <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = db.settings.tema === 'dark';
    root.classList.toggle('dark', isDark);
    root.dataset.accent = db.settings.accentColor || 'emerald';
    root.dataset.font = db.settings.fontFamily || 'dm-sans';
    root.dataset.fontScale = db.settings.fontScale || 'md';
  }, [
    db.settings.tema,
    db.settings.accentColor,
    db.settings.fontFamily,
    db.settings.fontScale,
  ]);

  // Sinkronkan antar-tab browser (berguna untuk Layar Antrean TV di jendela/monitor terpisah)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== DB_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        setDb(normalizeDatabase(parsed, createInitialSeedDatabase()));
      } catch {
        // abaikan JSON rusak
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Simpan otomatis ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      // jika ukuran data terlalu besar (misal foto terlalu besar), tampilkan peringatan
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id: Date.now(),
          text: 'Penyimpanan browser penuh. Gunakan foto dengan ukuran lebih kecil.',
          type: 'error',
        },
      ]);
    }
  }, [db]);

  const showToast = useCallback((text: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // --- Auth ---
  const login = useCallback(
    (username: string, pin: string): StaffUser | null => {
      const u = username.trim().toLowerCase();
      const p = pin.trim();
      const found = db.users.find(
        (x) => x.username.toLowerCase() === u && x.pin === p
      );
      if (!found) {
        showToast('Username atau PIN salah.', 'error');
        return null;
      }
      setCurrentUser(found);
      showToast(`Selamat datang, ${found.nama} (${found.role}).`, 'success');
      return found;
    },
    [db.users, showToast]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    showToast('Anda telah keluar dari sistem.', 'info');
  }, [showToast]);

  const canManageObat = currentUser?.role === 'Admin';
  const canEditRM =
    currentUser?.role === 'Admin' || currentUser?.role === 'Dokter';
  const isAdmin = currentUser?.role === 'Admin';

  // --- Settings & Backup ---
  const saveSettings = useCallback(
    (next: ClinicSettings, opts?: { silent?: boolean }) => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat mengubah pengaturan klinik.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        settings: {
          nama: next.nama.trim() || 'Griya Medistra',
          info: next.info.trim(),
          tema: next.tema,
          accentColor: next.accentColor ?? prev.settings.accentColor ?? 'emerald',
          fontFamily: next.fontFamily ?? prev.settings.fontFamily ?? 'dm-sans',
          fontScale: next.fontScale ?? prev.settings.fontScale ?? 'md',
          dashboardSections: normalizeOrder(
            next.dashboardSections ?? prev.settings.dashboardSections,
            DEFAULT_DASHBOARD_SECTIONS
          ),
          navOrder: normalizeOrder(
            next.navOrder ?? prev.settings.navOrder,
            DEFAULT_NAV_ORDER
          ),
          loginBg:
            typeof next.loginBg === 'string' && next.loginBg.trim()
              ? next.loginBg.trim()
              : prev.settings.loginBg || DEFAULT_LOGIN_BG,
          lastBackupISO: prev.settings.lastBackupISO,
        },
      }));
      if (!opts?.silent) {
        showToast('Pengaturan klinik disimpan.', 'success');
      }
      return true;
    },
    [currentUser, showToast]
  );

  const markBackupDone = useCallback(() => {
    const today = getTodayISO();
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupISO: today,
      },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        tema: prev.settings.tema === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const restoreDatabase = useCallback(
    (raw: unknown): boolean => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat memulihkan backup data.', 'error');
        return false;
      }
      if (!raw || typeof raw !== 'object') {
        showToast('File backup JSON tidak valid.', 'error');
        return false;
      }
      const obj = raw as Record<string, unknown>;
      if (!Array.isArray(obj.pasien) || !obj.settings) {
        showToast('Struktur file backup JSON tidak sesuai.', 'error');
        return false;
      }
      const normalized = normalizeDatabase(raw, createInitialSeedDatabase());
      setDb(normalized);
      // Pastikan session user tetap sinkron bila ada perubahan
      if (currentUser) {
        const refreshed = normalized.users.find(
          (u) => u.username.toLowerCase() === currentUser.username.toLowerCase()
        );
        if (refreshed) setCurrentUser(refreshed);
      }
      showToast('Data berhasil dipulihkan dari Backup JSON.', 'success');
      return true;
    },
    [currentUser, showToast]
  );

  const resetOperationalData = useCallback(() => {
    if (currentUser?.role !== 'Admin') {
      showToast('Hanya Admin yang dapat mereset data antrean, kasir, dan keuangan.', 'error');
      return false;
    }
    setDb((prev) => {
      const nextDb: ClinicDatabase = {
        ...prev,
        antrean: [],
        calledQueueId: null,
        calledAt: '',
        transaksi: [],
        pengeluaran: [],
        rm: prev.rm.map((r) => ({ ...r, trxId: undefined })),
      };
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(nextDb));
      } catch {
        // akan dicoba ulang oleh useEffect
      }
      return nextDb;
    });
    showToast(
      'Data antrean, kasir, dan keuangan berhasil direset. Data pasien & stok obat tetap tersimpan.',
      'success'
    );
    return true;
  }, [currentUser, showToast]);

  // --- User Management (Admin only) ---
  const addUser = useCallback(
    (payload: { nama: string; role: UserRole; username: string; pin: string }) => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat membuat akun baru.', 'error');
        return false;
      }
      const nama = payload.nama.trim();
      const username = payload.username.trim().toLowerCase().replace(/\s+/g, '');
      const pin = payload.pin.trim();
      if (!nama || !username || pin.length < 4 || !/^\d+$/.test(pin)) {
        showToast('Lengkapi nama, username, dan PIN angka (minimal 4 digit).', 'error');
        return false;
      }
      if (db.users.some((x) => x.username.toLowerCase() === username)) {
        showToast('Username sudah digunakan akun lain.', 'error');
        return false;
      }
      const newUser: StaffUser = {
        id: Date.now(),
        username,
        nama,
        role: payload.role,
        pin,
        tglDaftar: getTodayISO(),
      };
      setDb((prev) => ({ ...prev, users: [...prev.users, newUser] }));
      showToast(`Akun ${payload.role} berhasil dibuat.`, 'success');
      return true;
    },
    [currentUser, db.users, showToast]
  );

  const updateUser = useCallback(
    (payload: { id: number; nama: string; username: string; role: UserRole }) => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat mengedit akun.', 'error');
        return false;
      }
      const nama = payload.nama.trim();
      const username = payload.username.trim().toLowerCase().replace(/\s+/g, '');
      if (!nama || !username) {
        showToast('Nama dan username wajib diisi.', 'error');
        return false;
      }
      if (
        db.users.some(
          (x) => x.username.toLowerCase() === username && x.id !== payload.id
        )
      ) {
        showToast('Username sudah digunakan akun lain.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === payload.id ? { ...u, nama, username, role: payload.role } : u
        ),
      }));
      if (currentUser.id === payload.id) {
        setCurrentUser((prev) =>
          prev ? { ...prev, nama, username, role: payload.role } : prev
        );
      }
      showToast(`Data akun ${nama} berhasil diperbarui.`, 'success');
      return true;
    },
    [currentUser, db.users, showToast]
  );

  const deleteUser = useCallback(
    (id: number) => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat menghapus akun.', 'error');
        return false;
      }
      if (currentUser.id === id) {
        showToast('Tidak dapat menghapus akun yang sedang aktif.', 'error');
        return false;
      }
      setDb((prev) => ({ ...prev, users: prev.users.filter((u) => u.id !== id) }));
      showToast('Akun berhasil dihapus.', 'info');
      return true;
    },
    [currentUser, showToast]
  );

  const changeUserPin = useCallback(
    (targetId: number, oldPin: string, newPin: string, confirmPin: string) => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat mengubah atau mereset PIN.', 'error');
        return false;
      }
      const target = db.users.find((u) => u.id === targetId);
      if (!target) {
        showToast('Akun tidak ditemukan.', 'error');
        return false;
      }
      const isSelf = targetId === currentUser.id;
      if (isSelf && oldPin.trim() !== currentUser.pin) {
        showToast('PIN lama salah.', 'error');
        return false;
      }
      const cleanNew = newPin.trim();
      if (cleanNew.length < 4 || !/^\d+$/.test(cleanNew)) {
        showToast('PIN baru harus berupa angka minimal 4 digit.', 'error');
        return false;
      }
      if (cleanNew !== confirmPin.trim()) {
        showToast('Konfirmasi PIN baru tidak cocok.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === targetId ? { ...u, pin: cleanNew } : u
        ),
      }));
      if (isSelf) {
        setCurrentUser((prev) => (prev ? { ...prev, pin: cleanNew } : prev));
      }
      showToast(`PIN untuk ${target.nama} berhasil diperbarui.`, 'success');
      return true;
    },
    [currentUser, db.users, showToast]
  );

  // --- Patient Management ---
  const savePatient = useCallback(
    (
      payload: Omit<Patient, 'id' | 'noRM'> & { id?: number },
      alsoQueue = false
    ): { ok: boolean; patient?: Patient } => {
      const nik = payload.nik.trim();
      const nama = payload.nama.trim();
      if (!nik || !nama) {
        showToast('NIK dan Nama Pasien wajib diisi.', 'error');
        return { ok: false };
      }
      if (!/^\d{16}$/.test(nik)) {
        showToast('NIK harus tepat 16 digit angka.', 'error');
        return { ok: false };
      }
      const dup = db.pasien.find(
        (p) => p.nik === nik && p.id !== (payload.id ?? -1)
      );
      if (dup) {
        showToast(`NIK sudah terdaftar atas nama ${dup.nama}.`, 'error');
        return { ok: false };
      }

      const desaNormalized = extractDesaName({
        desa: payload.desa,
        alamat: payload.alamat,
      });

      let savedPatient: Patient | undefined;

      setDb((prev) => {
        let nextPasien = prev.pasien;
        if (payload.id) {
          nextPasien = prev.pasien.map((p) => {
            if (p.id !== payload.id) return p;
            savedPatient = {
              ...p,
              nik,
              nama,
              umur: payload.umur.trim(),
              jk: payload.jk,
              hp: payload.hp.trim(),
              alamat: payload.alamat.trim(),
              alamat2: (payload.alamat2 || '').trim(),
              alamatDetail: (payload.alamatDetail || '').trim(),
              desa: desaNormalized,
              kodePos: (payload.kodePos || '').replace(/\D/g, '').slice(0, 5),
              golDarah: (payload.golDarah || '').trim(),
              alergi: (payload.alergi || '').trim(),
            };
            return savedPatient;
          });
        } else {
          const noRM = generateNextNoRM(prev.pasien);
          savedPatient = {
            id: Date.now(),
            noRM,
            nik,
            nama,
            umur: payload.umur.trim(),
            jk: payload.jk,
            hp: payload.hp.trim(),
            alamat: payload.alamat.trim(),
            alamat2: (payload.alamat2 || '').trim(),
            alamatDetail: (payload.alamatDetail || '').trim(),
            desa: desaNormalized,
            kodePos: (payload.kodePos || '').replace(/\D/g, '').slice(0, 5),
            golDarah: (payload.golDarah || '').trim(),
            alergi: (payload.alergi || '').trim(),
          };
          nextPasien = [savedPatient, ...prev.pasien];
        }

        let nextAntrean = prev.antrean;
        if (alsoQueue && savedPatient) {
          const iso = getTodayISO();
          const existing = prev.antrean.find(
            (a) => a.isoDate === iso && a.nik === savedPatient!.nik
          );
          if (!existing) {
            const noAntrean = generateNextNoAntrean(prev.antrean, iso);
            nextAntrean = [
              ...prev.antrean,
              {
                id: Date.now() + 1,
                noAntrean,
                isoDate: iso,
                pasienId: savedPatient.id,
                noRM: savedPatient.noRM,
                nik: savedPatient.nik,
                nama: savedPatient.nama,
                hp: savedPatient.hp,
                keluhan: '-',
                status: 'Menunggu',
              },
            ];
          }
        }

        return { ...prev, pasien: nextPasien, antrean: nextAntrean };
      });

      if (alsoQueue) {
        const iso = getTodayISO();
        const alreadyQueued = db.antrean.find(
          (a) => a.isoDate === iso && a.nik === nik
        );
        if (alreadyQueued) {
          showToast(
            `Data disimpan. Pasien sudah ada di antrean hari ini (${alreadyQueued.noAntrean}).`,
            'info'
          );
        } else {
          showToast(`Pasien ${nama} disimpan dan masuk antrean hari ini.`, 'success');
        }
      } else {
        showToast(
          payload.id
            ? `Data pasien ${nama} diperbarui.`
            : `Pasien baru ${nama} berhasil didaftarkan.`,
          'success'
        );
      }

      return { ok: true, patient: savedPatient };
    },
    [db.antrean, db.pasien, showToast]
  );

  const deletePatient = useCallback(
    (id: number): boolean => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat menghapus data pasien.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        pasien: prev.pasien.filter((p) => p.id !== id),
      }));
      showToast('Data pasien dihapus.', 'info');
      return true;
    },
    [currentUser, showToast]
  );

  // --- Queue Management ---
  const addQueueItem = useCallback(
    (patientId: number, isoDate: string, keluhan: string): boolean => {
      const p = db.pasien.find((x) => x.id === patientId);
      if (!p) {
        showToast('Pilih pasien terlebih dahulu.', 'error');
        return false;
      }
      const targetISO = isoDate || getTodayISO();
      const dup = db.antrean.find(
        (a) => a.isoDate === targetISO && a.nik === p.nik && p.nik
      );
      if (dup) {
        showToast(
          `Pasien sudah ada di antrean tanggal ${formatISOToID(targetISO)} (${dup.noAntrean}).`,
          'error'
        );
        return false;
      }
      setDb((prev) => {
        const noAntrean = generateNextNoAntrean(prev.antrean, targetISO);
        return {
          ...prev,
          antrean: [
            ...prev.antrean,
            {
              id: Date.now(),
              noAntrean,
              isoDate: targetISO,
              pasienId: p.id,
              noRM: p.noRM,
              nik: p.nik,
              nama: p.nama,
              hp: p.hp,
              keluhan: keluhan.trim() || '-',
              status: 'Menunggu',
            },
          ],
        };
      });
      showToast(
        `${p.nama} ditambahkan ke antrean (${formatISOToID(targetISO)}).`,
        'success'
      );
      return true;
    },
    [db.antrean, db.pasien, showToast]
  );

  const deleteQueueItem = useCallback(
    (id: number) => {
      setDb((prev) => ({
        ...prev,
        antrean: prev.antrean.filter((a) => a.id !== id),
        calledQueueId: prev.calledQueueId === id ? null : prev.calledQueueId,
      }));
      showToast('Antrean dihapus.', 'info');
    },
    [showToast]
  );

  const callQueueItem = useCallback(
    (id: number | null) => {
      const target = id != null ? db.antrean.find((a) => a.id === id) : null;
      setDb((prev) => ({
        ...prev,
        calledQueueId: target ? target.id : null,
        calledAt: target ? new Date().toISOString() : '',
      }));
      if (target) {
        showToast(`Memanggil antrean ${target.noAntrean} — ${target.nama}.`, 'info');
      }
    },
    [db.antrean, showToast]
  );

  // --- ICD-10 ---
  const saveICD10 = useCallback(
    (item: ICD10Item, originalKode?: string): boolean => {
      const kode = item.kode.trim().toUpperCase();
      const nama = item.nama.trim();
      const orig = (originalKode || '').trim().toUpperCase();
      if (!kode || !nama) {
        showToast('Kode dan Nama Penyakit wajib diisi.', 'error');
        return false;
      }

      const existingIdx = orig
        ? db.icd10.findIndex((i) => i.kode.toUpperCase() === orig)
        : db.icd10.findIndex((i) => i.kode.toUpperCase() === kode);
      const isEditing = Boolean(orig) || existingIdx >= 0;

      if (isEditing && currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat mengubah data ICD-10.', 'error');
        return false;
      }

      if (
        orig &&
        kode !== orig &&
        db.icd10.some((i) => i.kode.toUpperCase() === kode)
      ) {
        showToast(`Kode ICD-10 ${kode} sudah digunakan.`, 'error');
        return false;
      }

      const uniquePertanyaan: string[] = [];
      for (const rawQ of item.pertanyaan) {
        const cleanQ = rawQ.trim();
        if (cleanQ && !uniquePertanyaan.includes(cleanQ)) {
          uniquePertanyaan.push(cleanQ);
        }
      }
      const pSet = new Set(uniquePertanyaan);
      const pertanyaanWajib = Array.isArray(item.pertanyaanWajib)
        ? item.pertanyaanWajib
            .map((s) => s.trim())
            .filter((s, idx, arr) => s && pSet.has(s) && arr.indexOf(s) === idx)
        : [];

      const nextItem: ICD10Item = {
        kode,
        nama,
        pertanyaan: uniquePertanyaan,
        pertanyaanWajib,
      };

      setDb((prev) => {
        const idx = orig
          ? prev.icd10.findIndex((i) => i.kode.toUpperCase() === orig)
          : prev.icd10.findIndex((i) => i.kode.toUpperCase() === kode);
        if (idx >= 0) {
          const updated = [...prev.icd10];
          updated[idx] = nextItem;
          return { ...prev, icd10: updated };
        }
        return { ...prev, icd10: [...prev.icd10, nextItem] };
      });
      showToast(
        isEditing
          ? `Kode ICD-10 ${kode} berhasil diperbarui.`
          : `Kode ICD-10 ${kode} berhasil ditambahkan.`,
        'success'
      );
      return true;
    },
    [currentUser, db.icd10, showToast]
  );

  const deleteICD10 = useCallback(
    (kode: string): boolean => {
      if (currentUser?.role !== 'Admin') {
        showToast('Hanya Admin yang dapat menghapus data ICD-10.', 'error');
        return false;
      }
      const targetKode = kode.trim().toUpperCase();
      if (!targetKode) return false;
      setDb((prev) => ({
        ...prev,
        icd10: prev.icd10.filter((i) => i.kode.toUpperCase() !== targetKode),
      }));
      showToast(`Kode ICD-10 ${targetKode} berhasil dihapus.`, 'info');
      return true;
    },
    [currentUser, showToast]
  );

  // --- Medicine & Herbal ---
  const saveMedicine = useCallback(
    (payload: {
      id?: number;
      kode?: string;
      nama: string;
      satuan: string;
      harga: number;
      hargaProduksi?: number;
      tanggalInput?: string;
      batchNo?: string;
      expiredDate?: string;
      supplier?: string;
      stok: number;
    }): boolean => {
      if (!canManageObat) {
        showToast('Hanya Admin yang dapat mengelola stok obat.', 'error');
        return false;
      }
      const nama = payload.nama.trim();
      if (!nama) {
        showToast('Nama obat / herbal wajib diisi.', 'error');
        return false;
      }
      const dup = db.obat.find(
        (o) =>
          o.nama.toLowerCase() === nama.toLowerCase() &&
          o.id !== (payload.id ?? -1)
      );
      if (dup) {
        showToast(`Item "${nama}" sudah ada di daftar stok.`, 'error');
        return false;
      }
      const rawKode = (payload.kode || '').trim().toUpperCase();
      if (rawKode) {
        const dupKode = db.obat.find(
          (o) =>
            o.kode.toUpperCase() === rawKode &&
            o.id !== (payload.id ?? -1)
        );
        if (dupKode) {
          showToast(`Kode obat "${rawKode}" sudah dipakai oleh ${dupKode.nama}.`, 'error');
          return false;
        }
      }
      const tanggalInput = (payload.tanggalInput || '').trim() || getTodayISO();
      const harga = Math.max(0, Number(payload.harga) || 0);
      const hargaProduksi = Math.max(0, Number(payload.hargaProduksi) || 0);
      const stok = Math.max(0, Math.floor(Number(payload.stok) || 0));
      const clean = {
        nama,
        satuan: payload.satuan.trim() || 'Strip',
        harga,
        hargaProduksi,
        tanggalInput,
        batchNo: (payload.batchNo || '').trim(),
        expiredDate: (payload.expiredDate || '').trim(),
        supplier: (payload.supplier || '').trim(),
        stok,
      };
      const actor = currentUser?.nama || 'Admin';
      setDb((prev) => {
        if (payload.id) {
          const prevMed = prev.obat.find((o) => o.id === payload.id);
          const nextKode = rawKode || prevMed?.kode || generateNextObatKode(prev.obat);
          const nextObat = prev.obat.map((o) =>
            o.id === payload.id ? { ...o, kode: nextKode, ...clean } : o
          );
          let nextLogs = prev.stokLogs || [];
          if (prevMed && prevMed.stok !== stok) {
            const diff = stok - prevMed.stok;
            const logEntry: MedicineStockLog = {
              id: Date.now() + 1,
              tanggalISO: tanggalInput,
              obatId: prevMed.id,
              kodeObat: nextKode,
              namaObat: nama,
              jenis: 'Penyesuaian',
              qty: diff,
              stokSebelum: prevMed.stok,
              stokSesudah: stok,
              hargaProduksi,
              hargaJual: harga,
              batchNo: clean.batchNo,
              expiredDate: clean.expiredDate,
              supplier: clean.supplier,
              keterangan: 'Penyesuaian stok via edit obat',
              oleh: actor,
            };
            nextLogs = [logEntry, ...nextLogs];
          }
          return {
            ...prev,
            obat: nextObat,
            stokLogs: nextLogs,
          };
        }
        const newId = Date.now();
        const kode = rawKode || generateNextObatKode(prev.obat);
        const logEntry: MedicineStockLog = {
          id: newId + 1,
          tanggalISO: tanggalInput,
          obatId: newId,
          kodeObat: kode,
          namaObat: nama,
          jenis: 'Stok Awal',
          qty: stok,
          stokSebelum: 0,
          stokSesudah: stok,
          hargaProduksi,
          hargaJual: harga,
          batchNo: clean.batchNo,
          expiredDate: clean.expiredDate,
          supplier: clean.supplier,
          keterangan: 'Input obat baru',
          oleh: actor,
        };
        return {
          ...prev,
          obat: [...prev.obat, { id: newId, kode, ...clean }],
          stokLogs: [logEntry, ...(prev.stokLogs || [])],
        };
      });
      showToast(
        payload.id ? `Data "${nama}" diperbarui.` : `Item "${nama}" ditambahkan.`,
        'success'
      );
      return true;
    },
    [canManageObat, currentUser?.nama, db.obat, showToast]
  );

  const addMedicineStock = useCallback(
    (
      id: number,
      qty: number,
      keterangan?: string,
      tanggalISO?: string,
      meta?: { batchNo?: string; expiredDate?: string; supplier?: string }
    ): boolean => {
      if (!canManageObat) {
        showToast('Hanya Admin yang dapat menambah stok.', 'error');
        return false;
      }
      const addQty = Math.floor(Number(qty) || 0);
      if (addQty <= 0) {
        showToast('Jumlah stok masuk harus lebih dari 0.', 'error');
        return false;
      }
      const target = db.obat.find((o) => o.id === id);
      if (!target) return false;
      const tgl = (tanggalISO || '').trim() || getTodayISO();
      const actor = currentUser?.nama || 'Admin';
      setDb((prev) => {
        const currentTarget = prev.obat.find((o) => o.id === id);
        if (!currentTarget) return prev;
        const sebelum = Math.max(0, Number(currentTarget.stok) || 0);
        const sesudah = sebelum + addQty;
        const nextBatch = meta?.batchNo?.trim() || currentTarget.batchNo || '';
        const nextExp = meta?.expiredDate?.trim() || currentTarget.expiredDate || '';
        const nextSup = meta?.supplier?.trim() || currentTarget.supplier || '';
        const logEntry: MedicineStockLog = {
          id: Date.now(),
          tanggalISO: tgl,
          obatId: currentTarget.id,
          kodeObat: currentTarget.kode,
          namaObat: currentTarget.nama,
          jenis: 'Masuk',
          qty: addQty,
          stokSebelum: sebelum,
          stokSesudah: sesudah,
          hargaProduksi: currentTarget.hargaProduksi,
          hargaJual: currentTarget.harga,
          batchNo: nextBatch,
          expiredDate: nextExp,
          supplier: nextSup,
          keterangan: (keterangan || '').trim() || 'Restok obat masuk',
          oleh: actor,
        };
        return {
          ...prev,
          obat: prev.obat.map((o) =>
            o.id === id
              ? {
                  ...o,
                  stok: sesudah,
                  batchNo: nextBatch,
                  expiredDate: nextExp,
                  supplier: nextSup,
                }
              : o
          ),
          stokLogs: [logEntry, ...(prev.stokLogs || [])],
        };
      });
      showToast(
        `Stok ${target.nama} ditambah +${addQty} (total: ${target.stok + addQty}).`,
        'success'
      );
      return true;
    },
    [canManageObat, currentUser?.nama, db.obat, showToast]
  );

  const deleteMedicine = useCallback(
    (id: number): boolean => {
      if (!canManageObat) {
        showToast('Hanya Admin yang dapat menghapus stok.', 'error');
        return false;
      }
      const used = db.transaksi.some((t) => (t.obatIds || []).includes(id));
      if (used) {
        showToast(
          'Obat sudah pernah dipakai di transaksi dan tidak dapat dihapus.',
          'error'
        );
        return false;
      }
      setDb((prev) => ({
        ...prev,
        obat: prev.obat.filter((o) => o.id !== id),
      }));
      showToast('Item obat dihapus.', 'info');
      return true;
    },
    [canManageObat, db.transaksi, showToast]
  );

  // --- Medicine Packages (Paket Obat) ---
  const saveMedicinePackage = useCallback(
    (payload: {
      id?: number;
      nama: string;
      keterangan?: string;
      hargaPaket?: number;
      items: MedicinePackageItem[];
    }): boolean => {
      if (!canManageObat) {
        showToast('Hanya Admin yang dapat mengelola paket obat.', 'error');
        return false;
      }
      const nama = payload.nama.trim();
      if (!nama) {
        showToast('Nama paket obat wajib diisi.', 'error');
        return false;
      }
      const cleanItems = (payload.items || [])
        .filter((it) => it.obatId && it.qty > 0)
        .map((it) => ({
          obatId: it.obatId,
          nama: it.nama.trim(),
          satuan: it.satuan.trim() || 'Strip',
          qty: Math.max(1, Math.floor(Number(it.qty) || 1)),
          dosis: it.dosis.trim() || 'Sesuai anjuran',
        }));
      if (cleanItems.length === 0) {
        showToast('Tambahkan minimal 1 obat ke dalam paket.', 'error');
        return false;
      }
      const dup = db.paketObat.find(
        (p) =>
          p.nama.toLowerCase() === nama.toLowerCase() &&
          p.id !== (payload.id ?? -1)
      );
      if (dup) {
        showToast(`Paket "${nama}" sudah ada.`, 'error');
        return false;
      }
      const hargaPaket =
        payload.hargaPaket != null && Number(payload.hargaPaket) > 0
          ? Math.round(Number(payload.hargaPaket))
          : undefined;
      const keterangan = (payload.keterangan || '').trim();

      setDb((prev) => {
        if (payload.id) {
          return {
            ...prev,
            paketObat: prev.paketObat.map((p) =>
              p.id === payload.id
                ? { ...p, nama, keterangan, hargaPaket, items: cleanItems }
                : p
            ),
          };
        }
        const kode = generateNextPaketKode(prev.paketObat);
        return {
          ...prev,
          paketObat: [
            ...prev.paketObat,
            { id: Date.now(), kode, nama, keterangan, hargaPaket, items: cleanItems },
          ],
        };
      });
      showToast(
        payload.id
          ? `Paket obat "${nama}" diperbarui.`
          : `Paket obat "${nama}" berhasil dibuat.`,
        'success'
      );
      return true;
    },
    [canManageObat, db.paketObat, showToast]
  );

  const deleteMedicinePackage = useCallback(
    (id: number): boolean => {
      if (!canManageObat) {
        showToast('Hanya Admin yang dapat menghapus paket obat.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        paketObat: prev.paketObat.filter((p) => p.id !== id),
      }));
      showToast('Paket obat dihapus.', 'info');
      return true;
    },
    [canManageObat, showToast]
  );

  // --- Procedure / Tindakan Catalog ---
  const saveProcedure = useCallback(
    (payload: {
      id?: number;
      kode?: string;
      nama: string;
      kategori: string;
      harga: number;
      keterangan?: string;
    }): { ok: boolean; item?: ProcedureItem } => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat mengelola katalog tindakan.', 'error');
        return { ok: false };
      }
      const nama = payload.nama.trim();
      if (!nama) {
        showToast('Nama tindakan wajib diisi.', 'error');
        return { ok: false };
      }
      const dup = db.tindakan.find(
        (t) =>
          t.nama.toLowerCase() === nama.toLowerCase() &&
          t.id !== (payload.id ?? -1)
      );
      if (dup) {
        showToast(`Tindakan "${nama}" sudah ada di katalog.`, 'error');
        return { ok: false };
      }

      const cleanHarga = Math.max(0, Number(payload.harga) || 0);
      const cleanKategori = payload.kategori.trim() || 'Tindakan Medis';
      const cleanKeterangan = (payload.keterangan || '').trim();
      let savedItem: ProcedureItem | undefined;

      setDb((prev) => {
        if (payload.id) {
          return {
            ...prev,
            tindakan: prev.tindakan.map((t) => {
              if (t.id !== payload.id) return t;
              savedItem = {
                ...t,
                kode: (payload.kode || t.kode).trim().toUpperCase() || t.kode,
                nama,
                kategori: cleanKategori,
                harga: cleanHarga,
                keterangan: cleanKeterangan,
              };
              return savedItem;
            }),
          };
        }
        const kode =
          (payload.kode || '').trim().toUpperCase() ||
          generateNextTindakanKode(prev.tindakan);
        savedItem = {
          id: Date.now(),
          kode,
          nama,
          kategori: cleanKategori,
          harga: cleanHarga,
          keterangan: cleanKeterangan,
        };
        return {
          ...prev,
          tindakan: [...prev.tindakan, savedItem],
        };
      });

      showToast(
        payload.id
          ? `Tindakan "${nama}" diperbarui.`
          : `Tindakan "${nama}" ditambahkan ke katalog.`,
        'success'
      );
      return { ok: true, item: savedItem };
    },
    [isAdmin, db.tindakan, showToast]
  );

  const deleteProcedure = useCallback(
    (id: number): boolean => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus katalog tindakan.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        tindakan: prev.tindakan.filter((t) => t.id !== id),
      }));
      showToast('Tindakan dihapus dari katalog.', 'info');
      return true;
    },
    [isAdmin, showToast]
  );

  // --- Medical Record & Billing Sync ---
  const saveExamination = useCallback(
    (payload: {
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
      dokterNama?: string;
      followUpDateISO?: string;
      followUpNote?: string;
    }): boolean => {
      const ant = db.antrean.find((x) => x.id === payload.queueId);
      if (!ant) {
        showToast('Pilih pasien dari antrean terlebih dahulu.', 'error');
        return false;
      }
      const diagnosa = payload.a.trim();
      if (!diagnosa) {
        showToast('Assessment (A) / Diagnosa wajib diisi.', 'error');
        return false;
      }

      // Validasi stok sebelum mutasi
      for (const item of payload.resepItems) {
        const med = db.obat.find((o) => o.id === item.id);
        if (!med || item.qty > med.stok) {
          showToast(
            `Stok ${item.nama} tidak mencukupi (sisa: ${med?.stok ?? 0}).`,
            'error'
          );
          return false;
        }
      }

      const tglISO = payload.isoDate || getTodayISO();
      const tglLabel = formatISOToID(tglISO);
      const biayaJasa = Math.max(0, Number(payload.biayaJasa) || 0);
      const jenisLayanan = inferServiceFeeType(biayaJasa, payload.jenisLayanan);
      const defaultDokter =
        currentUser?.role === 'Dokter'
          ? currentUser.nama
          : db.users.find((u) => u.role === 'Dokter')?.nama || 'dr. Fahmi Achmad Darojat';
      const dokterNama = (payload.dokterNama || '').trim() || defaultDokter;
      const cleanTindakan = (payload.tindakanItems || []).map((t) => ({
        ...t,
        qty: Math.max(1, Number(t.qty) || 1),
        harga: Math.max(0, Number(t.harga) || 0),
        sub: Math.max(0, Number(t.harga) || 0) * Math.max(1, Number(t.qty) || 1),
      }));
      const totalTindakan = cleanTindakan.reduce((sum, t) => sum + t.sub, 0);
      const tindakanText = cleanTindakan
        .map((t) => `${t.nama} x${t.qty}${t.catatan ? ` (${t.catatan})` : ''}`)
        .join('; ');

      const cleanItems = payload.resepItems.map((k) => {
        const med = db.obat.find((o) => o.id === k.id);
        return {
          ...k,
          hargaProduksi:
            k.hargaProduksi != null
              ? Math.max(0, Number(k.hargaProduksi) || 0)
              : Math.max(0, Number(med?.hargaProduksi) || 0),
          sub: (Number(k.harga) || 0) * (Number(k.qty) || 0),
        };
      });
      const totalObat = cleanItems.reduce((sum, k) => sum + k.sub, 0);
      const subtotal = biayaJasa + totalTindakan + totalObat;
      const resepText = cleanItems
        .map((k) => `${k.nama} x${k.qty} (${k.dosis || 'Sesuai anjuran'})`)
        .join('; ');

      const rincianParts = [`Jasa ${jenisLayanan} ${formatRupiah(biayaJasa)}`];
      if (tindakanText) rincianParts.push(`Tindakan: ${tindakanText}`);
      if (resepText) rincianParts.push(`Obat: ${resepText}`);

      const rmId = Date.now();
      const trxId = rmId + 1;

      setDb((prev) => {
        const outLogs: MedicineStockLog[] = [];
        const nextObat = prev.obat.map((o) => {
          const used = cleanItems.find((k) => k.id === o.id);
          if (!used) return o;
          const sesudah = Math.max(0, o.stok - used.qty);
          outLogs.push({
            id: rmId + 10 + outLogs.length,
            tanggalISO: tglISO,
            obatId: o.id,
            kodeObat: o.kode,
            namaObat: o.nama,
            jenis: 'Keluar',
            qty: -used.qty,
            stokSebelum: o.stok,
            stokSesudah: sesudah,
            hargaProduksi: o.hargaProduksi,
            hargaJual: o.harga,
            batchNo: o.batchNo,
            expiredDate: o.expiredDate,
            supplier: o.supplier,
            keterangan: `Resep pasien ${ant.nama} (${ant.noRM})`,
            oleh: currentUser?.nama || 'Dokter',
          });
          return { ...o, stok: sesudah };
        });

        const newRM: MedicalRecord = {
          id: rmId,
          trxId,
          tgl: tglLabel,
          isoDate: tglISO,
          noRM: ant.noRM,
          nama: ant.nama,
          tensi: payload.tensi.trim(),
          tb: payload.tb.trim(),
          bb: payload.bb.trim(),
          suhu: (payload.suhu || '').trim(),
          nadi: (payload.nadi || '').trim(),
          rr: (payload.rr || '').trim(),
          spo2: (payload.spo2 || '').trim(),
          skalaNyeri: (payload.skalaNyeri || '').trim(),
          s: payload.s.trim(),
          o: payload.o.trim(),
          a: diagnosa,
          p: payload.p.trim(),
          labRingkas: payload.labRingkas.trim(),
          jenisLayanan,
          biayaJasa,
          tindakanItems: cleanTindakan,
          tindakanText,
          resepItems: cleanItems,
          resepText,
          dokterNama,
          followUpDateISO: (payload.followUpDateISO || '').trim(),
          followUpNote: (payload.followUpNote || '').trim(),
          followUpDone: false,
        };

        const nota = generateNextNota(prev.transaksi);
        const newTrx = {
          id: trxId,
          nota,
          tgl: tglLabel,
          isoDate: tglISO,
          pasienNoRM: ant.noRM,
          nama: ant.nama,
          hp: ant.hp || '',
          rincian: rincianParts.join(' | '),
          obatIds: cleanItems.map((k) => k.id),
          resepItems: cleanItems,
          tindakanItems: cleanTindakan,
          biayaTindakan: totalTindakan,
          jenisLayanan,
          biayaJasa,
          dokterNama,
          subtotal,
          diskon: 0,
          total: subtotal,
          metode: '-' as PaymentMethod,
          status: 'Belum Lunas' as TransactionStatus,
          pembayaran: [] as PaymentEntry[],
          terbayar: 0,
          sisa: subtotal,
        };

        const nextAntrean = prev.antrean.map((a) =>
          a.id === ant.id ? { ...a, status: 'Selesai' as const } : a
        );

        return {
          ...prev,
          obat: nextObat,
          stokLogs: [...outLogs, ...(prev.stokLogs || [])],
          rm: [newRM, ...prev.rm],
          transaksi: [newTrx, ...prev.transaksi],
          antrean: nextAntrean,
          calledQueueId: prev.calledQueueId === ant.id ? null : prev.calledQueueId,
        };
      });

      showToast(
        `Pemeriksaan ${ant.nama} tersimpan & tagihan otomatis dibuat di Kasir.`,
        'success'
      );
      return true;
    },
    [currentUser?.nama, currentUser?.role, db.antrean, db.obat, db.users, showToast]
  );

  const updateMedicalRecord = useCallback(
    (payload: {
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
      dokterNama?: string;
      followUpDateISO?: string;
      followUpNote?: string;
      followUpDone?: boolean;
    }): boolean => {
      if (!canEditRM) {
        showToast('Hanya Dokter dan Admin yang dapat mengedit rekam medis.', 'error');
        return false;
      }
      const existing = db.rm.find((r) => r.id === payload.id);
      if (!existing) return false;
      const diagnosa = payload.a.trim();
      if (!diagnosa) {
        showToast('Assessment (A) / Diagnosa wajib diisi.', 'error');
        return false;
      }

      // Hitung delta stok obat (qty baru - qty lama). Positif = butuh stok tambahan.
      const oldQtyMap = new Map<number, number>();
      for (const k of existing.resepItems || []) {
        oldQtyMap.set(k.id, (oldQtyMap.get(k.id) || 0) + (Number(k.qty) || 0));
      }
      const cleanItems = payload.resepItems.map((k) => {
        const med = db.obat.find((o) => o.id === k.id);
        return {
          ...k,
          hargaProduksi:
            k.hargaProduksi != null
              ? Math.max(0, Number(k.hargaProduksi) || 0)
              : Math.max(0, Number(med?.hargaProduksi) || 0),
          sub: (Number(k.harga) || 0) * (Number(k.qty) || 0),
        };
      });
      const newQtyMap = new Map<number, number>();
      for (const k of cleanItems) {
        newQtyMap.set(k.id, (newQtyMap.get(k.id) || 0) + (Number(k.qty) || 0));
      }

      const affectedIds = new Set<number>([...oldQtyMap.keys(), ...newQtyMap.keys()]);
      for (const medId of affectedIds) {
        const delta = (newQtyMap.get(medId) || 0) - (oldQtyMap.get(medId) || 0);
        if (delta > 0) {
          const med = db.obat.find((o) => o.id === medId);
          if (!med || med.stok < delta) {
            showToast(
              `Stok ${med?.nama || 'obat'} tidak cukup untuk penambahan ${delta} (sisa: ${med?.stok ?? 0}).`,
              'error'
            );
            return false;
          }
        }
      }

      const tglISO = payload.isoDate || getTodayISO();
      const tglLabel = formatISOToID(tglISO);
      const biayaJasa = Math.max(0, Number(payload.biayaJasa) || 0);
      const jenisLayanan = inferServiceFeeType(biayaJasa, payload.jenisLayanan);
      const cleanTindakan = (payload.tindakanItems ?? existing.tindakanItems ?? []).map((t) => ({
        ...t,
        qty: Math.max(1, Number(t.qty) || 1),
        harga: Math.max(0, Number(t.harga) || 0),
        sub: Math.max(0, Number(t.harga) || 0) * Math.max(1, Number(t.qty) || 1),
      }));
      const totalTindakan = cleanTindakan.reduce((sum, t) => sum + t.sub, 0);
      const tindakanText = cleanTindakan
        .map((t) => `${t.nama} x${t.qty}${t.catatan ? ` (${t.catatan})` : ''}`)
        .join('; ');
      const totalObat = cleanItems.reduce((sum, k) => sum + k.sub, 0);
      const newSubtotal = biayaJasa + totalTindakan + totalObat;
      const resepText = payload.resepText.trim();

      const rincianParts = [`Jasa ${jenisLayanan} ${formatRupiah(biayaJasa)}`];
      if (tindakanText) rincianParts.push(`Tindakan: ${tindakanText}`);
      if (resepText) rincianParts.push(`Obat: ${resepText}`);

      let syncedTrx = false;
      setDb((prev) => {
        const adjLogs: MedicineStockLog[] = [];
        const baseId = Date.now();
        const nextObat = prev.obat.map((o) => {
          if (!affectedIds.has(o.id)) return o;
          const delta = (newQtyMap.get(o.id) || 0) - (oldQtyMap.get(o.id) || 0);
          if (delta === 0) return o;
          const sesudah = Math.max(0, o.stok - delta);
          adjLogs.push({
            id: baseId + adjLogs.length,
            tanggalISO: tglISO,
            obatId: o.id,
            kodeObat: o.kode,
            namaObat: o.nama,
            jenis: delta > 0 ? 'Keluar' : 'Penyesuaian',
            qty: -delta,
            stokSebelum: o.stok,
            stokSesudah: sesudah,
            hargaProduksi: o.hargaProduksi,
            hargaJual: o.harga,
            keterangan: `Revisi resep RM ${existing.nama} (${existing.noRM})`,
            oleh: currentUser?.nama || 'Dokter',
          });
          return { ...o, stok: sesudah };
        });

        const nextRM = prev.rm.map((r) =>
          r.id === payload.id
            ? {
                ...r,
                isoDate: tglISO,
                tgl: tglLabel,
                tensi: payload.tensi.trim(),
                tb: payload.tb.trim(),
                bb: payload.bb.trim(),
                suhu: (payload.suhu ?? r.suhu ?? '').trim(),
                nadi: (payload.nadi ?? r.nadi ?? '').trim(),
                rr: (payload.rr ?? r.rr ?? '').trim(),
                spo2: (payload.spo2 ?? r.spo2 ?? '').trim(),
                skalaNyeri: (payload.skalaNyeri ?? r.skalaNyeri ?? '').trim(),
                s: payload.s.trim(),
                o: payload.o.trim(),
                a: diagnosa,
                p: payload.p.trim(),
                labRingkas: payload.labRingkas.trim(),
                jenisLayanan,
                biayaJasa,
                tindakanItems: cleanTindakan,
                tindakanText,
                resepItems: cleanItems,
                resepText,
                dokterNama:
                  payload.dokterNama != null
                    ? payload.dokterNama.trim() || r.dokterNama || ''
                    : r.dokterNama || '',
                followUpDateISO:
                  payload.followUpDateISO != null
                    ? payload.followUpDateISO.trim()
                    : r.followUpDateISO || '',
                followUpNote:
                  payload.followUpNote != null
                    ? payload.followUpNote.trim()
                    : r.followUpNote || '',
                followUpDone:
                  payload.followUpDone != null ? payload.followUpDone : Boolean(r.followUpDone),
              }
            : r
        );

        const nextTrx = prev.transaksi.map((t) => {
          if (!existing.trxId || t.id !== existing.trxId) return t;
          syncedTrx = true;
          const diskon = Math.min(Math.max(0, Number(t.diskon) || 0), newSubtotal);
          const newTotal = Math.max(0, newSubtotal - diskon);
          const entries = Array.isArray(t.pembayaran) ? t.pembayaran : [];
          const terbayar =
            entries.length > 0
              ? entries.reduce((s, e) => s + (Number(e.nominal) || 0), 0)
              : t.status === 'Lunas'
                ? t.total
                : Math.max(0, Number(t.terbayar) || 0);
          const sisa = Math.max(0, newTotal - terbayar);
          const nextStatus: TransactionStatus =
            sisa === 0 && newTotal > 0
              ? 'Lunas'
              : terbayar > 0 && sisa > 0
                ? t.status === 'BON'
                  ? 'BON'
                  : 'DP'
                : t.status === 'Lunas'
                  ? 'Belum Lunas'
                  : t.status;
          return {
            ...t,
            isoDate: tglISO,
            tgl: tglLabel,
            jenisLayanan,
            biayaJasa,
            dokterNama:
              payload.dokterNama != null
                ? payload.dokterNama.trim() || t.dokterNama || ''
                : t.dokterNama || '',
            tindakanItems: cleanTindakan,
            biayaTindakan: totalTindakan,
            resepItems: cleanItems,
            obatIds: cleanItems.map((k) => k.id),
            subtotal: newSubtotal,
            diskon,
            total: newTotal,
            terbayar,
            sisa,
            status: nextStatus,
            rincian: rincianParts.join(' | '),
          };
        });

        return {
          ...prev,
          obat: nextObat,
          stokLogs: [...adjLogs, ...(prev.stokLogs || [])],
          rm: nextRM,
          transaksi: nextTrx,
        };
      });

      showToast(
        syncedTrx
          ? 'RM, stok obat, dan tagihan Kasir berhasil disinkronkan.'
          : 'Rekam medis dan stok obat berhasil diperbarui.',
        'success'
      );
      return true;
    },
    [canEditRM, db.obat, db.rm, showToast]
  );

  // --- Cashier (Full / Split / DP / BON) ---
  const payTransaction = useCallback(
    (
      id: number,
      diskonInput: number,
      options: {
        mode: 'full' | 'split' | 'dp' | 'bon';
        lines: Array<{ metode: SinglePaymentMethod; nominal: number; catatan?: string }>;
        tanggalISO?: string;
        markRemainingAsBon?: boolean;
      }
    ) => {
      const diskon = Math.max(0, Number(diskonInput) || 0);
      const tglISO = options.tanggalISO || getTodayISO();
      const tglLabel = formatISOToID(tglISO);
      let statusLabel = 'diperbarui';

      setDb((prev) => ({
        ...prev,
        transaksi: prev.transaksi.map((t) => {
          if (t.id !== id) return t;
          const subtotal = t.subtotal != null ? t.subtotal : t.total + (t.diskon || 0);
          const safeDiskon = Math.min(diskon, subtotal);
          const netTotal = Math.max(0, subtotal - safeDiskon);
          const existingEntries: PaymentEntry[] = Array.isArray(t.pembayaran)
            ? t.pembayaran.filter((e) => Number(e.nominal) > 0)
            : t.status === 'Lunas'
              ? [
                  {
                    id: Date.now() - 1,
                    tanggalISO: t.isoDate,
                    tgl: t.tgl,
                    metode:
                      t.metode === 'Transfer' || t.metode === 'QRIS'
                        ? t.metode
                        : 'Tunai',
                    nominal: t.total,
                  },
                ]
              : [];

          const cleanNewLines = options.lines
            .filter((l) => Number(l.nominal) > 0)
            .map((l, idx) => ({
              id: Date.now() + idx,
              tanggalISO: tglISO,
              tgl: tglLabel,
              metode: l.metode,
              nominal: Math.round(Number(l.nominal) || 0),
              catatan: (l.catatan || '').trim(),
            }));

          const nextEntries =
            options.mode === 'bon' && cleanNewLines.length === 0
              ? existingEntries
              : [...existingEntries, ...cleanNewLines];

          const rawPaid = nextEntries.reduce((s, e) => s + e.nominal, 0);
          const terbayar = Math.min(rawPaid, netTotal);
          const sisa = Math.max(0, netTotal - terbayar);

          let nextStatus: TransactionStatus;
          let nextMetode: PaymentMethod;

          const uniqueMethods = Array.from(new Set(nextEntries.map((e) => e.metode)));

          if (options.mode === 'bon' && sisa > 0) {
            nextStatus = 'BON';
            nextMetode = terbayar > 0 ? 'DP' : 'BON';
            statusLabel = terbayar > 0 ? 'dicatat DP & sisa BON' : 'dicatat sebagai BON';
          } else if (sisa === 0) {
            nextStatus = 'Lunas';
            nextMetode = uniqueMethods.length > 1 ? 'Split' : uniqueMethods[0] || 'Tunai';
            statusLabel = uniqueMethods.length > 1 ? 'dilunasi (Split Payment)' : 'berhasil dilunasi';
          } else if (terbayar > 0) {
            nextStatus = options.markRemainingAsBon ? 'BON' : 'DP';
            nextMetode = 'DP';
            statusLabel = options.markRemainingAsBon
              ? `dicatat DP (${formatRupiah(terbayar)}), sisa BON ${formatRupiah(sisa)}`
              : `dicatat DP (${formatRupiah(terbayar)}), sisa ${formatRupiah(sisa)}`;
          } else {
            nextStatus = t.status;
            nextMetode = t.metode;
          }

          return {
            ...t,
            subtotal,
            diskon: safeDiskon,
            total: netTotal,
            metode: nextMetode,
            status: nextStatus,
            pembayaran: nextEntries,
            terbayar,
            sisa,
          };
        }),
      }));
      showToast(`Pembayaran ${statusLabel}.`, 'success');
    },
    [showToast]
  );

  const updateTransactionDate = useCallback(
    (id: number, newISO: string) => {
      if (!newISO) {
        showToast('Pilih tanggal terlebih dahulu.', 'error');
        return false;
      }
      const label = formatISOToID(newISO);
      setDb((prev) => ({
        ...prev,
        transaksi: prev.transaksi.map((t) =>
          t.id === id ? { ...t, isoDate: newISO, tgl: label } : t
        ),
      }));
      showToast(`Tanggal transaksi diperbarui ke ${label}.`, 'success');
      return true;
    },
    [showToast]
  );

  const completeFollowUp = useCallback(
    (recordId: number) => {
      setDb((prev) => ({
        ...prev,
        rm: prev.rm.map((r) =>
          r.id === recordId ? { ...r, followUpDone: true } : r
        ),
      }));
      showToast('Jadwal kontrol ditandai selesai.', 'success');
    },
    [showToast]
  );

  const scheduleFollowUp = useCallback(
    (recordId: number, followUpDateISO: string, followUpNote: string) => {
      setDb((prev) => ({
        ...prev,
        rm: prev.rm.map((r) =>
          r.id === recordId
            ? {
                ...r,
                followUpDateISO: followUpDateISO.trim(),
                followUpNote: followUpNote.trim(),
                followUpDone: false,
              }
            : r
        ),
      }));
      showToast('Jadwal kontrol pasien diperbarui.', 'success');
    },
    [showToast]
  );

  // --- Pengeluaran Operasional (Admin only) ---
  const saveExpense = useCallback(
    (payload: {
      id?: number;
      tanggalISO: string;
      kategori: ExpenseCategory;
      deskripsi: string;
      nominal: number;
      metode: SinglePaymentMethod;
      catatan?: string;
    }): boolean => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat mencatat pengeluaran operasional.', 'error');
        return false;
      }
      const deskripsi = payload.deskripsi.trim();
      const nominal = Math.max(0, Number(payload.nominal) || 0);
      if (!deskripsi) {
        showToast('Deskripsi pengeluaran wajib diisi.', 'error');
        return false;
      }
      if (nominal <= 0) {
        showToast('Nominal pengeluaran harus lebih dari 0.', 'error');
        return false;
      }
      const clean: Omit<ExpenseEntry, 'id'> = {
        tanggalISO: (payload.tanggalISO || '').trim() || getTodayISO(),
        kategori: payload.kategori,
        deskripsi,
        nominal,
        metode: payload.metode,
        catatan: (payload.catatan || '').trim(),
        oleh: currentUser?.nama || 'Admin',
      };
      setDb((prev) => {
        const list = prev.pengeluaran || [];
        if (payload.id) {
          return {
            ...prev,
            pengeluaran: list.map((e) => (e.id === payload.id ? { ...e, ...clean } : e)),
          };
        }
        return {
          ...prev,
          pengeluaran: [{ id: Date.now(), ...clean }, ...list],
        };
      });
      showToast(
        payload.id ? 'Pengeluaran operasional diperbarui.' : 'Pengeluaran operasional dicatat.',
        'success'
      );
      return true;
    },
    [currentUser?.nama, isAdmin, showToast]
  );

  const deleteExpense = useCallback(
    (id: number): boolean => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus pengeluaran operasional.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        pengeluaran: (prev.pengeluaran || []).filter((e) => e.id !== id),
      }));
      showToast('Data pengeluaran dihapus.', 'success');
      return true;
    },
    [isAdmin, showToast]
  );

  // --- Arsip Surat Medis & Informed Consent ---
  const archiveLetter = useCallback(
    (entry: {
      jenis: ArchivedLetterType;
      nomorSurat: string;
      tanggalSuratISO: string;
      pasienId: number;
      noRM: string;
      namaPasien: string;
      judul: string;
      payload: ArchivedLetter['payload'];
    }) => {
      const todayISO = getTodayISO();
      const nomor = (entry.nomorSurat || '-').trim();
      setDb((prev) => {
        const list = prev.arsipSurat || [];
        const idx = list.findIndex(
          (item) =>
            item.jenis === entry.jenis &&
            item.nomorSurat.toLowerCase() === nomor.toLowerCase() &&
            item.noRM === entry.noRM
        );
        if (idx >= 0) {
          const updated = list.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  tanggalSuratISO: entry.tanggalSuratISO || todayISO,
                  judul: entry.judul,
                  payload: entry.payload,
                  dibuatOleh: currentUser?.nama || item.dibuatOleh || '',
                  dibuatPadaISO: todayISO,
                }
              : item
          );
          return { ...prev, arsipSurat: updated };
        }
        const newEntry: ArchivedLetter = {
          id: Date.now(),
          jenis: entry.jenis,
          nomorSurat: nomor,
          tanggalSuratISO: entry.tanggalSuratISO || todayISO,
          pasienId: entry.pasienId,
          noRM: entry.noRM || '-',
          namaPasien: entry.namaPasien || '-',
          judul: entry.judul,
          dibuatOleh: currentUser?.nama || '',
          dibuatPadaISO: todayISO,
          payload: entry.payload,
        };
        return { ...prev, arsipSurat: [newEntry, ...list] };
      });
    },
    [currentUser?.nama]
  );

  const deleteArchivedLetter = useCallback(
    (id: number): boolean => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus arsip surat.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        arsipSurat: (prev.arsipSurat || []).filter((s) => s.id !== id),
      }));
      showToast('Arsip surat dihapus.', 'success');
      return true;
    },
    [isAdmin, showToast]
  );

  return {
    db,
    currentUser,
    isAdmin,
    canManageObat,
    canEditRM,
    toasts,
    showToast,
    dismissToast,
    login,
    logout,
    saveSettings,
    markBackupDone,
    toggleTheme,
    restoreDatabase,
    resetOperationalData,
    addUser,
    updateUser,
    deleteUser,
    changeUserPin,
    savePatient,
    deletePatient,
    addQueueItem,
    deleteQueueItem,
    callQueueItem,
    saveICD10,
    deleteICD10,
    saveMedicine,
    addMedicineStock,
    deleteMedicine,
    saveMedicinePackage,
    deleteMedicinePackage,
    saveProcedure,
    deleteProcedure,
    saveExamination,
    updateMedicalRecord,
    completeFollowUp,
    scheduleFollowUp,
    payTransaction,
    updateTransactionDate,
    saveExpense,
    deleteExpense,
    archiveLetter,
    deleteArchivedLetter,
  };
}
