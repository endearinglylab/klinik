/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CreditCard,
  Download,
  KeyRound,
  LayoutDashboard,
  Leaf,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Stethoscope,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { AnalyticsTab } from './components/AnalyticsTab';
import { ClinicLogo } from './components/ClinicLogo';
import { DashboardTab } from './components/DashboardTab';
import { KasirTab } from './components/KasirTab';
import { LayarAntreanTab } from './components/LayarAntreanTab';
import { LaporanTab } from './components/LaporanTab';
import { LoginScreen } from './components/LoginScreen';
import { Modal, ToastContainer } from './components/Modal';
import { ObatTab } from './components/ObatTab';
import { PasienTab } from './components/PasienTab';
import { PemeriksaanTab } from './components/PemeriksaanTab';
import { PengaturanTab } from './components/PengaturanTab';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { TindakanTab } from './components/TindakanTab';
import { useClinicStore } from './hooks/useClinicStore';
import { PrintPayload, StaffUser, TabId } from './types';
import {
  DEFAULT_NAV_ORDER,
  daysBetweenISO,
  downloadTextFile,
  formatISOToID,
  getTodayISO,
  normalizeOrder,
} from './utils';

interface NavTabDef {
  id: TabId;
  label: string;
  adminOnly?: boolean;
  icon: typeof LayoutDashboard;
}

const NAV_TABS: NavTabDef[] = [
  { id: 'dash', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pasien', label: 'Data Pasien', icon: Users },
  { id: 'rm', label: 'Pemeriksaan & RM', icon: Stethoscope },
  { id: 'obat', label: 'Obat & Herbal', icon: Leaf },
  { id: 'tindakan', label: 'Tindakan', icon: Activity },
  { id: 'kasir', label: 'Kasir', icon: CreditCard },
  { id: 'lap', label: 'Laporan Keuangan', icon: BarChart3, adminOnly: true },
  { id: 'kpi', label: 'Dashboard KPI', icon: TrendingUp, adminOnly: true },
  { id: 'tv', label: 'Layar Antrean', icon: Monitor },
  { id: 'set', label: 'Pengaturan', icon: Settings, adminOnly: true },
];

export default function App() {
  const store = useClinicStore();
  const [activeTab, setActiveTab] = useState<TabId>('dash');
  const [pendingQueueId, setPendingQueueId] = useState<number | null>(null);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [backupBannerDismissed, setBackupBannerDismissed] = useState(false);

  // Modal Ubah / Reset PIN (khusus Admin)
  const [pinTargetUser, setPinTargetUser] = useState<StaffUser | null>(null);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const handleSwitchTab = (tab: TabId) => {
    if ((tab === 'kpi' || tab === 'lap' || tab === 'set') && !store.isAdmin) {
      store.showToast('Hanya Admin yang dapat mengakses menu ini.', 'error');
      return;
    }
    setActiveTab(tab);
  };

  const handleLogout = () => {
    store.logout();
    setActiveTab('dash');
    setPendingQueueId(null);
    setPinTargetUser(null);
    setPrintPayload(null);
  };

  const handleOpenPinModal = (target: StaffUser) => {
    if (!store.isAdmin) {
      store.showToast('Hanya Admin yang dapat mengubah PIN.', 'error');
      return;
    }
    setPinTargetUser(target);
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
  };

  const handleSavePin = () => {
    if (!pinTargetUser) return;
    const ok = store.changeUserPin(pinTargetUser.id, oldPin, newPin, confirmPin);
    if (ok) {
      setPinTargetUser(null);
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
    }
  };

  const handleExamineFromQueue = (queueId: number) => {
    setPendingQueueId(queueId);
    setActiveTab('rm');
  };

  if (!store.currentUser) {
    return (
      <>
        <LoginScreen
          settings={store.db.settings}
          onLogin={(u, p) => {
            const logged = store.login(u, p);
            if (logged) setActiveTab('dash');
          }}
        />
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
      </>
    );
  }

  const isSelfPinEdit =
    pinTargetUser && store.currentUser && pinTargetUser.id === store.currentUser.id;
  const orderedNavIds = normalizeOrder<TabId>(
    store.db.settings.navOrder,
    DEFAULT_NAV_ORDER
  );
  const tabById = new Map<TabId, NavTabDef>(NAV_TABS.map((t) => [t.id, t]));
  const visibleTabs = orderedNavIds
    .map((id) => tabById.get(id))
    .filter((t): t is NavTabDef => Boolean(t) && (!t!.adminOnly || store.isAdmin));
  const effectiveTab: TabId =
    !store.isAdmin && (activeTab === 'kpi' || activeTab === 'lap' || activeTab === 'set')
      ? 'dash'
      : activeTab;

  const todayISO = getTodayISO();
  const lastBackupISO = store.db.settings.lastBackupISO;
  const daysSinceBackup = lastBackupISO
    ? daysBetweenISO(lastBackupISO, todayISO)
    : null;
  const showBackupReminder =
    store.isAdmin &&
    !backupBannerDismissed &&
    effectiveTab !== 'tv' &&
    (daysSinceBackup === null || daysSinceBackup >= 7);

  const handleQuickBackup = () => {
    const snapshot = {
      ...store.db,
      settings: {
        ...store.db.settings,
        lastBackupISO: todayISO,
      },
    };
    downloadTextFile(
      `backup_griya_medistra_${todayISO}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json'
    );
    store.markBackupDone();
    store.showToast('Backup data (.JSON) berhasil diunduh.', 'success');
  };

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Header Utama */}
      <header className="no-print bg-gradient-to-r from-[#1b6b4a] to-[#0f4c35] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              <ClinicLogo idSuffix="header" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold tracking-tight">
                {store.db.settings.nama}
              </h1>
              <p className="hidden truncate text-xs text-white/85 sm:block">
                {store.db.settings.info}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden text-xs font-medium text-white/95 md:inline whitespace-nowrap">
              {store.currentUser.nama} · {store.currentUser.role}
            </span>

            <button
              type="button"
              onClick={store.toggleTheme}
              aria-label={
                store.db.settings.tema === 'dark'
                  ? 'Aktifkan tema terang'
                  : 'Aktifkan tema gelap'
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              {store.db.settings.tema === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {store.isAdmin && (
              <button
                type="button"
                onClick={() => handleOpenPinModal(store.currentUser!)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Ubah PIN
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      {/* Navigasi Tab Atas */}
      <nav
        aria-label="Menu Utama"
        className="no-print border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-0.5 gap-y-0 px-3 sm:px-6">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = effectiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchTab(tab.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-3 sm:py-3 sm:text-[13px] ${
                  active
                    ? 'border-[#1b6b4a] text-[#1b6b4a] dark:border-emerald-400 dark:text-emerald-400'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Konten Utama */}
      <main className="no-print mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {showBackupReminder && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-bold">
                  {lastBackupISO
                    ? `Pengingat Backup: sudah ${daysSinceBackup} hari belum backup data`
                    : 'Pengingat Backup: data klinik belum pernah dibackup'}
                </div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  {lastBackupISO
                    ? `Backup terakhir ${formatISOToID(lastBackupISO)}. `
                    : ''}
                  Karena data tersimpan lokal di browser, simpan salinan JSON secara berkala agar aman.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleQuickBackup}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON Sekarang
              </button>
              <button
                type="button"
                onClick={() => setBackupBannerDismissed(true)}
                aria-label="Tutup pengingat backup"
                className="rounded-md p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {effectiveTab === 'dash' && (
          <DashboardTab
            settings={store.db.settings}
            patients={store.db.pasien}
            queue={store.db.antrean}
            records={store.db.rm}
            medicines={store.db.obat}
            transactions={store.db.transaksi}
            isAdmin={store.isAdmin}
            calledQueueId={store.db.calledQueueId ?? null}
            onCallQueue={(id) => store.callQueueItem(id)}
            onOpenTV={() => setActiveTab('tv')}
            onCompleteFollowUp={store.completeFollowUp}
            onAddQueue={store.addQueueItem}
            onExamineQueue={handleExamineFromQueue}
            onDeleteQueue={store.deleteQueueItem}
            onGoToPatients={() => setActiveTab('pasien')}
            onNotify={store.showToast}
            sectionOrder={store.db.settings.dashboardSections}
          />
        )}

        {effectiveTab === 'kpi' && store.isAdmin && (
          <AnalyticsTab
            patients={store.db.pasien}
            queue={store.db.antrean}
            records={store.db.rm}
            medicines={store.db.obat}
            transactions={store.db.transaksi}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'tv' && (
          <LayarAntreanTab
            settings={store.db.settings}
            queue={store.db.antrean}
            calledQueueId={store.db.calledQueueId ?? null}
            calledAt={store.db.calledAt || ''}
            onCallQueue={store.callQueueItem}
            onExamineQueue={handleExamineFromQueue}
          />
        )}

        {effectiveTab === 'pasien' && (
          <PasienTab
            settings={store.db.settings}
            staffUsers={store.db.users}
            currentUser={store.currentUser}
            patients={store.db.pasien}
            procedures={store.db.tindakan}
            records={store.db.rm}
            transactions={store.db.transaksi}
            arsipSurat={store.db.arsipSurat}
            onSavePatient={store.savePatient}
            onDeletePatient={store.deletePatient}
            onArchiveLetter={store.archiveLetter}
            onDeleteArchivedLetter={store.deleteArchivedLetter}
            onPrint={setPrintPayload}
            onNavigateDashboard={() => setActiveTab('dash')}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'rm' && (
          <PemeriksaanTab
            settings={store.db.settings}
            staffUsers={store.db.users}
            currentUser={store.currentUser}
            queue={store.db.antrean}
            patients={store.db.pasien}
            medicines={store.db.obat}
            medicinePackages={store.db.paketObat}
            procedures={store.db.tindakan}
            records={store.db.rm}
            icdList={store.db.icd10}
            canEditRM={store.canEditRM}
            isAdmin={store.isAdmin}
            initialQueueId={pendingQueueId}
            onConsumeInitialQueueId={() => setPendingQueueId(null)}
            onSaveICD10={store.saveICD10}
            onDeleteICD10={store.deleteICD10}
            onSaveProcedure={store.saveProcedure}
            onSaveExamination={store.saveExamination}
            onUpdateMedicalRecord={store.updateMedicalRecord}
            onPrint={setPrintPayload}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'obat' && (
          <ObatTab
            medicines={store.db.obat}
            stockLogs={store.db.stokLogs}
            medicinePackages={store.db.paketObat}
            transactions={store.db.transaksi}
            canManage={store.canManageObat}
            onSaveMedicine={store.saveMedicine}
            onAddStock={store.addMedicineStock}
            onDeleteMedicine={store.deleteMedicine}
            onSavePackage={store.saveMedicinePackage}
            onDeletePackage={store.deleteMedicinePackage}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'tindakan' && (
          <TindakanTab
            settings={store.db.settings}
            staffUsers={store.db.users}
            currentUser={store.currentUser}
            patients={store.db.pasien}
            procedures={store.db.tindakan}
            records={store.db.rm}
            canManage={store.isAdmin}
            onSaveProcedure={store.saveProcedure}
            onDeleteProcedure={store.deleteProcedure}
            onArchiveLetter={store.archiveLetter}
            onPrint={setPrintPayload}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'kasir' && (
          <KasirTab
            settings={store.db.settings}
            transactions={store.db.transaksi}
            patients={store.db.pasien}
            onPayTransaction={store.payTransaction}
            onUpdateTransactionDate={store.updateTransactionDate}
            onPrint={setPrintPayload}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'lap' && store.isAdmin && (
          <LaporanTab
            settings={store.db.settings}
            transactions={store.db.transaksi}
            medicines={store.db.obat}
            expenses={store.db.pengeluaran}
            onSaveExpense={store.saveExpense}
            onDeleteExpense={store.deleteExpense}
            onNotify={store.showToast}
          />
        )}

        {effectiveTab === 'set' && store.isAdmin && (
          <PengaturanTab
            db={store.db}
            currentUser={store.currentUser}
            onSaveSettings={store.saveSettings}
            onMarkBackupDone={store.markBackupDone}
            onRestoreDatabase={store.restoreDatabase}
            onResetOperational={() => {
              const ok = store.resetOperationalData();
              if (ok) setPendingQueueId(null);
              return ok;
            }}
            onAddUser={store.addUser}
            onUpdateUser={store.updateUser}
            onDeleteUser={store.deleteUser}
            onOpenPinModal={handleOpenPinModal}
            onNotify={store.showToast}
          />
        )}
      </main>

      {/* Modal Ubah / Reset PIN */}
      <Modal
        open={Boolean(pinTargetUser)}
        onClose={() => setPinTargetUser(null)}
        title={
          isSelfPinEdit
            ? 'Ubah PIN Akun Saya'
            : `Reset PIN: ${pinTargetUser?.nama || ''}`
        }
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPinTargetUser(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSavePin}
              className="rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              Simpan PIN Baru
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {isSelfPinEdit && (
            <div>
              <label
                htmlFor="pinLama"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                PIN Lama
              </label>
              <input
                id="pinLama"
                type="password"
                inputMode="numeric"
                value={oldPin}
                onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan PIN lama"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}
          <div>
            <label
              htmlFor="pinBaru"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              PIN Baru (min. 4 angka)
            </label>
            <input
              id="pinBaru"
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Contoh: 5678"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="pinBaruKonf"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Konfirmasi PIN Baru
            </label>
            <input
              id="pinBaruKonf"
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Ulangi PIN baru"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1b6b4a] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
      </Modal>

      <PrintPreviewModal
        payload={printPayload}
        settings={store.db.settings}
        onClose={() => setPrintPayload(null)}
      />

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}
