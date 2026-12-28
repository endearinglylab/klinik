import { Printer } from 'lucide-react';
import { ClinicSettings, PrintPayload } from '../types';
import { formatRupiah } from '../utils';
import { ClinicLogo } from './ClinicLogo';
import { Modal } from './Modal';

interface PrintPreviewModalProps {
  payload: PrintPayload | null;
  settings: ClinicSettings;
  onClose: () => void;
}

export function PrintPreviewModal({
  payload,
  settings,
  onClose,
}: PrintPreviewModalProps) {
  if (!payload) return null;

  const titleMap: Record<PrintPayload['kind'], string> = {
    kartu: 'Kartu Berobat Pasien',
    resume: 'Resume Medis Pasien',
    struk: 'Struk Pembayaran',
    riwayat: 'Laporan Riwayat Penyakit Pasien',
  };

  return (
    <>
      <Modal
        open={Boolean(payload)}
        onClose={onClose}
        title={titleMap[payload.kind]}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b6b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f4c35]"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Dokumen
            </button>
          </>
        }
      >
        <div className="rounded-lg border border-slate-200 bg-white p-5 text-slate-900">
          <PrintDocument payload={payload} settings={settings} />
        </div>
      </Modal>

      {/* Salinan tersembunyi khusus mode cetak multi-halaman agar tidak terpotong oleh scroll modal */}
      <div className="print-only-root hidden">
        <PrintDocument payload={payload} settings={settings} />
      </div>
    </>
  );
}

function PrintDocument({
  payload,
  settings,
}: {
  payload: PrintPayload;
  settings: ClinicSettings;
}) {
  if (payload.kind === 'kartu') {
    const p = payload.patient;
    return (
      <div className="mx-auto max-w-sm rounded-xl border-2 border-[#1b6b4a] p-5 text-slate-900">
        <div className="flex items-center gap-3 border-b border-dashed border-slate-300 pb-3">
          <div className="h-10 w-10 shrink-0">
            <ClinicLogo idSuffix="printCard" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-[11px] leading-snug text-slate-500">
              {settings.info}
            </p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">No. RM</span>
            <span className="font-mono font-bold text-slate-900">{p.noRM}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">NIK</span>
            <span className="font-mono text-xs">{p.nik || '-'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Nama</span>
            <span className="font-semibold">{p.nama}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">JK / Umur</span>
            <span>
              {p.jk || '-'} / {p.umur || '-'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 shrink-0">Alamat</span>
            <span className="text-right text-xs">{p.alamat || '-'}</span>
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'struk') {
    const t = payload.transaction;
    return (
      <div className="mx-auto max-w-xs text-xs text-slate-900">
        <div className="text-center">
          <h3 className="font-display text-base font-bold text-[#1b6b4a]">
            {settings.nama}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">{settings.info}</p>
        </div>
        <div className="my-3 border-t border-dashed border-slate-400" />
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Nota</span>
            <span className="font-mono font-semibold">{t.nota}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Tanggal</span>
            <span className="tabular-nums">{t.tgl}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Pasien</span>
            <span className="font-semibold">{t.nama}</span>
          </div>
        </div>
        <div className="my-3 border-t border-dashed border-slate-400" />
        <p className="leading-relaxed text-slate-700">{t.rincian || '-'}</p>
        <div className="my-3 border-t border-dashed border-slate-400" />
        <div className="space-y-1 tabular-nums">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatRupiah(t.subtotal)}</span>
          </div>
          {t.diskon > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Diskon</span>
              <span>- {formatRupiah(t.diskon)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-sm font-bold">
            <span>TOTAL</span>
            <span>{formatRupiah(t.total)}</span>
          </div>
          <div className="flex justify-between pt-1 text-[11px] text-slate-600">
            <span>Metode: {t.metode}</span>
            <span>Status: {t.status}</span>
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] text-slate-500">
          Terima kasih atas kunjungan Anda. Semoga lekas sembuh.
        </p>
      </div>
    );
  }

  if (payload.kind === 'resume') {
    const r = payload.record;
    return (
      <div className="space-y-3 text-sm text-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-300 pb-3">
          <div className="h-10 w-10 shrink-0">
            <ClinicLogo idSuffix="printResume" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-xs text-slate-500">{settings.info}</p>
          </div>
        </div>
        <h4 className="font-display text-sm font-bold">Resume Medis Pasien</h4>
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
          <div>
            <strong>Pasien:</strong> {r.nama} ({r.noRM})
          </div>
          <div>
            <strong>Tanggal:</strong> {r.tgl}
          </div>
          <div className="col-span-2">
            <strong>Tanda Vital:</strong> TD {r.tensi || '-'} · TB {r.tb || '-'} cm · BB{' '}
            {r.bb || '-'} kg
          </div>
        </div>
        <div className="space-y-2 text-xs leading-relaxed">
          <div>
            <strong>Subjective (S):</strong>
            <div className="whitespace-pre-line text-slate-700">{r.s || '-'}</div>
          </div>
          <div>
            <strong>Objective (O):</strong>
            <div className="whitespace-pre-line text-slate-700">{r.o || '-'}</div>
          </div>
          <div>
            <strong>Hasil Lab:</strong>{' '}
            <span className="text-slate-700">{r.labRingkas || '-'}</span>
          </div>
          <div>
            <strong>Assessment / Diagnosa (A):</strong>{' '}
            <span className="font-semibold text-slate-900">{r.a || '-'}</span>
          </div>
          <div>
            <strong>Plan / Terapi (P):</strong>
            <div className="whitespace-pre-line text-slate-700">{r.p || '-'}</div>
          </div>
          <div>
            <strong>Resep Obat / Herbal:</strong>
            <div className="text-slate-700">{r.resepText || '-'}</div>
          </div>
        </div>
      </div>
    );
  }

  // payload.kind === 'riwayat'
  const { patient, noRM, records } = payload;
  return (
    <div className="space-y-3 text-sm text-slate-900">
      <div className="flex items-center gap-3 border-b border-slate-300 pb-3">
        <div className="h-10 w-10 shrink-0">
          <ClinicLogo idSuffix="printHistory" />
        </div>
        <div>
          <h3 className="font-display text-base font-bold text-[#1b6b4a]">
            {settings.nama}
          </h3>
          <p className="text-xs text-slate-500">{settings.info}</p>
        </div>
      </div>
      <h4 className="font-display text-sm font-bold">
        Laporan Riwayat Penyakit Pasien
      </h4>
      <div className="rounded-lg bg-slate-50 p-3 text-xs">
        <strong>Nama:</strong> {patient?.nama || '-'} · <strong>No. RM:</strong>{' '}
        <span className="font-mono">{noRM}</span> · <strong>NIK:</strong>{' '}
        <span className="font-mono">{patient?.nik || '-'}</span> ·{' '}
        <strong>Total Kunjungan:</strong> {records.length}x
      </div>
      {records.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          Belum ada riwayat pemeriksaan untuk pasien ini.
        </p>
      ) : (
        <div className="space-y-2.5">
          {records.map((r, i) => (
            <div
              key={r.id}
              className="break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs leading-relaxed"
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[#1b6b4a]">
                  #{records.length - i} — {r.tgl}
                </strong>
                <span className="font-semibold text-slate-800">
                  {r.a || 'Tanpa Diagnosa'}
                </span>
              </div>
              <div>
                <strong>Tanda Vital:</strong> TD {r.tensi || '-'} · TB {r.tb || '-'} cm ·
                BB {r.bb || '-'} kg
              </div>
              {r.s && (
                <div>
                  <strong>Keluhan (S):</strong> {r.s.replace(/\n/g, ' ')}
                </div>
              )}
              {r.labRingkas && (
                <div>
                  <strong>Lab:</strong> {r.labRingkas}
                </div>
              )}
              {r.p && (
                <div>
                  <strong>Plan (P):</strong> {r.p}
                </div>
              )}
              {r.resepText && (
                <div>
                  <strong>Resep:</strong> {r.resepText}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
