import { FileDown, Printer } from 'lucide-react';
import { ClinicSettings, PrintPayload } from '../types';
import {
  extractDesaName,
  formatRupiah,
  formatVitalSignsLine,
  getRecordCostSummary,
  getTransactionPaymentSummary,
} from '../utils';
import { formatLongDateID } from '../utils/penagihanPdf';
import { exportInformedConsentPdf } from '../utils/suratKlinikPdf';
import { numberToTerbilang } from '../utils/suratSakitPdf';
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
    penagihan: 'Surat Penagihan Pembayaran (BON)',
    sakit: 'Surat Keterangan Sakit',
    sehat: 'Surat Keterangan Sehat',
    rujukan: 'Surat Rujukan Medis',
    informed_consent: 'Surat Informed Consent (Persetujuan / Penolakan Tindakan)',
    resep: payload.kind === 'resep' && payload.data.jenis === 'COPY RESEP' ? 'Copy Resep' : 'Resep Obat',
  };

  const isA4Letter = payload.kind === 'informed_consent';

  return (
    <>
      <Modal
        open={Boolean(payload)}
        onClose={onClose}
        title={titleMap[payload.kind]}
        maxWidth={isA4Letter ? 'max-w-4xl' : 'max-w-2xl'}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Tutup
            </button>
            {payload.kind === 'informed_consent' && (
              <button
                type="button"
                onClick={() => exportInformedConsentPdf(settings, payload.data)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1b6b4a] bg-white px-4 py-2 text-xs font-semibold text-[#1b6b4a] hover:bg-emerald-50 dark:border-emerald-400 dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-slate-700"
              >
                <FileDown className="h-3.5 w-3.5" />
                Unduh PDF A4
              </button>
            )}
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
        {isA4Letter ? (
          <div className="rounded-lg bg-slate-100 p-4 sm:p-6 dark:bg-slate-950/70">
            <div className="print-a4-sheet mx-auto w-full max-w-[210mm] rounded-sm border border-slate-300 bg-white p-6 text-slate-900 shadow-sm sm:p-10">
              <PrintDocument payload={payload} settings={settings} />
            </div>
            <p className="mt-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
              Format kertas A4 (210 × 297 mm) · Isi panjang otomatis berlanjut rapi ke halaman berikutnya saat dicetak atau diunduh sebagai PDF.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white p-5 text-slate-900">
            <PrintDocument payload={payload} settings={settings} />
          </div>
        )}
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
            <span className="text-slate-500">No. HP / WA</span>
            <span className="font-mono text-xs">{p.hp || '-'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Desa / Wilayah</span>
            <span className="text-right text-xs">{extractDesaName(p)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 shrink-0">Alamat</span>
            <span className="text-right text-xs">{p.alamat || '-'}</span>
          </div>
          {p.alamat2 && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 shrink-0">Alamat 2</span>
              <span className="text-right text-xs">{p.alamat2}</span>
            </div>
          )}
          {(p.golDarah || p.alergi) && (
            <div className="mt-2 space-y-1 border-t border-dashed border-slate-300 pt-2 text-xs">
              {p.golDarah && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Gol. Darah</span>
                  <span className="font-bold text-slate-900">{p.golDarah}</span>
                </div>
              )}
              {p.alergi && (
                <div className="rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700">
                  Alergi: {p.alergi}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (payload.kind === 'struk') {
    const t = payload.transaction;
    const sum = getTransactionPaymentSummary(t);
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
            <span>{formatRupiah(sum.subtotal)}</span>
          </div>
          {sum.diskon > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Diskon</span>
              <span>- {formatRupiah(sum.diskon)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-sm font-bold">
            <span>TOTAL</span>
            <span>{formatRupiah(sum.total)}</span>
          </div>
          {sum.entries.length > 0 && (
            <div className="mt-1.5 space-y-0.5 border-t border-dashed border-slate-300 pt-1.5 text-[11px]">
              <div className="font-semibold text-slate-600">Rincian Pembayaran:</div>
              {sum.entries.map((entry) => (
                <div key={entry.id} className="flex justify-between gap-2 text-slate-700">
                  <span>
                    {entry.metode} ({entry.tgl})
                  </span>
                  <span className="font-mono">{formatRupiah(entry.nominal)}</span>
                </div>
              ))}
            </div>
          )}
          {(sum.terbayar > 0 || sum.sisa > 0) && (
            <div className="mt-1 space-y-0.5 border-t border-dashed border-slate-300 pt-1 text-[11px]">
              <div className="flex justify-between">
                <span>Terbayar</span>
                <span className="font-mono font-semibold text-[#1b6b4a]">
                  {formatRupiah(sum.terbayar)}
                </span>
              </div>
              {sum.sisa > 0 && (
                <div className="flex justify-between font-bold text-red-700">
                  <span>Sisa Tagihan</span>
                  <span className="font-mono">{formatRupiah(sum.sisa)}</span>
                </div>
              )}
            </div>
          )}
          <div className="flex justify-between pt-1 text-[11px] text-slate-600">
            <span>Metode: {sum.methodLabel}</span>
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
    const cost = getRecordCostSummary(r);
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
            <strong>Tanda Vital:</strong> {formatVitalSignsLine(r, true)}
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
            <strong>Assessment / Diagnosa (A):</strong>
            <div className="whitespace-pre-line font-semibold text-slate-900">{r.a || '-'}</div>
          </div>
          <div>
            <strong>Plan / Terapi (P):</strong>
            <div className="whitespace-pre-line text-slate-700">{r.p || '-'}</div>
          </div>
          {r.tindakanText && (
            <div>
              <strong>Tindakan / Cek Lab:</strong>
              <div className="text-slate-700">{r.tindakanText}</div>
            </div>
          )}
          <div>
            <strong>Resep Obat / Herbal:</strong>
            <div className="text-slate-700">{r.resepText || '-'}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <strong>Biaya Layanan:</strong> Jasa {cost.jenisLayanan} ({formatRupiah(cost.biayaJasa)})
            {cost.biayaTindakan > 0 ? ` + Tindakan ${formatRupiah(cost.biayaTindakan)}` : ''}
            {cost.biayaObat > 0 ? ` + Obat ${formatRupiah(cost.biayaObat)}` : ''} ={' '}
            <strong className="font-mono text-[#1b6b4a]">{formatRupiah(cost.total)}</strong>
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'sakit') {
    const d = payload.data;
    const p = d.patient;
    const hari = Math.max(1, Math.floor(d.jumlahHari || 1));
    const terbilang = numberToTerbilang(hari);
    const startLabel = formatLongDateID(d.dariTanggalISO);
    const endLabel = formatLongDateID(d.sampaiTanggalISO);
    return (
      <div className="space-y-4 text-xs leading-relaxed text-slate-900">
        <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-3">
          <div className="h-11 w-11 shrink-0">
            <ClinicLogo idSuffix="printSakit" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-[11px] text-slate-600">{settings.info}</p>
          </div>
        </div>

        <div className="text-center">
          <h4 className="inline-block border-b border-slate-900 font-display text-sm font-bold tracking-wide">
            SURAT KETERANGAN SAKIT
          </h4>
          <div className="mt-1 font-mono text-[11px] text-slate-600">
            Nomor: {d.nomorSurat || '-'}
          </div>
        </div>

        <p>
          Yang bertanda tangan di bawah ini, dokter pemeriksa pada{' '}
          <strong>{settings.nama}</strong>, menerangkan bahwa:
        </p>

        <table className="w-full text-[11px]">
          <tbody>
            <tr>
              <td className="w-40 py-1 text-slate-600">Nama Lengkap</td>
              <td className="w-3 py-1">:</td>
              <td className="py-1 font-bold">{p.nama}</td>
            </tr>
            <tr>
              <td className="py-1 text-slate-600">No. Rekam Medis</td>
              <td className="py-1">:</td>
              <td className="py-1 font-mono">{p.noRM}</td>
            </tr>
            <tr>
              <td className="py-1 text-slate-600">NIK</td>
              <td className="py-1">:</td>
              <td className="py-1 font-mono">{p.nik || '-'}</td>
            </tr>
            <tr>
              <td className="py-1 text-slate-600">Umur / Jenis Kelamin</td>
              <td className="py-1">:</td>
              <td className="py-1">
                {p.umur || '-'} / {p.jk || '-'}
              </td>
            </tr>
            {d.pekerjaan.trim() && (
              <tr>
                <td className="py-1 text-slate-600">Pekerjaan / Instansi</td>
                <td className="py-1">:</td>
                <td className="py-1">{d.pekerjaan.trim()}</td>
              </tr>
            )}
            <tr>
              <td className="py-1 align-top text-slate-600">Alamat</td>
              <td className="py-1 align-top">:</td>
              <td className="py-1">{p.alamat || '-'}</td>
            </tr>
            {d.tampilkanDiagnosa && d.diagnosa.trim() && (
              <tr>
                <td className="py-1 align-top text-slate-600">Diagnosa / Keterangan</td>
                <td className="py-1 align-top">:</td>
                <td className="py-1">{d.diagnosa.trim()}</td>
              </tr>
            )}
          </tbody>
        </table>

        <p>
          Berdasarkan hasil pemeriksaan kesehatan yang telah dilakukan, yang bersangkutan saat ini
          dalam keadaan sakit sehingga perlu beristirahat selama{' '}
          <strong>
            {hari} ({terbilang}) hari
          </strong>
          , terhitung mulai tanggal <strong>{startLabel}</strong> sampai dengan tanggal{' '}
          <strong>{endLabel}</strong>.
        </p>

        <div className="rounded-lg border border-[#1b6b4a]/40 bg-emerald-50/70 px-3 py-2 text-[11px]">
          <div className="font-bold text-[#1b6b4a]">Masa Istirahat Sakit</div>
          <div className="font-semibold text-slate-900">
            {hari} ({terbilang}) hari — {startLabel} s.d. {endLabel}
          </div>
        </div>

        {d.catatan.trim() && (
          <p className="text-[11px] italic text-slate-600">Catatan: {d.catatan.trim()}</p>
        )}

        <p>
          Demikian surat keterangan sakit ini dibuat dengan sebenarnya untuk dapat dipergunakan
          sebagaimana mestinya.
        </p>

        <div className="flex justify-end pt-4">
          <div className="w-56 text-left text-[11px]">
            <div>{formatLongDateID(d.tanggalSuratISO)}</div>
            <div>Dokter Pemeriksa,</div>
            <div className="font-bold">{settings.nama}</div>
            <div className="h-14" />
            <div className="border-t border-slate-300 pt-1 font-bold">
              {d.namaDokter || 'dr. Pemeriksa'}
            </div>
            {d.noSipDokter && <div className="text-slate-600">{d.noSipDokter}</div>}
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'sehat') {
    const d = payload.data;
    const p = d.patient;
    return (
      <div className="space-y-4 text-xs leading-relaxed text-slate-900">
        <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-3">
          <div className="h-11 w-11 shrink-0">
            <ClinicLogo idSuffix="printSehat" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-[11px] text-slate-600">{settings.info}</p>
          </div>
        </div>

        <div className="text-center">
          <h4 className="inline-block border-b border-slate-900 font-display text-sm font-bold tracking-wide">
            SURAT KETERANGAN SEHAT
          </h4>
          <div className="mt-1 font-mono text-[11px] text-slate-600">
            Nomor: {d.nomorSurat || '-'}
          </div>
        </div>

        <p>
          Yang bertanda tangan di bawah ini, dokter pemeriksa pada{' '}
          <strong>{settings.nama}</strong>, menerangkan bahwa telah memeriksa kesehatan dari:
        </p>

        <table className="w-full text-[11px]">
          <tbody>
            <tr>
              <td className="w-40 py-0.5 text-slate-600">Nama Lengkap</td>
              <td className="w-3 py-0.5">:</td>
              <td className="py-0.5 font-bold">{p.nama}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">No. Rekam Medis</td>
              <td className="py-0.5">:</td>
              <td className="py-0.5 font-mono">{p.noRM}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">NIK</td>
              <td className="py-0.5">:</td>
              <td className="py-0.5 font-mono">{p.nik || '-'}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">Umur / Jenis Kelamin</td>
              <td className="py-0.5">:</td>
              <td className="py-0.5">
                {p.umur || '-'} / {p.jk || '-'}
              </td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">Golongan Darah</td>
              <td className="py-0.5">:</td>
              <td className="py-0.5">{p.golDarah || '-'}</td>
            </tr>
            <tr>
              <td className="py-0.5 align-top text-slate-600">Alamat</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5">{p.alamat || '-'}</td>
            </tr>
          </tbody>
        </table>

        <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-[11px]">
          <div className="mb-1.5 font-bold text-[#1b6b4a]">Hasil Pemeriksaan Fisik Ringkas</div>
          <div className="grid grid-cols-2 gap-1.5">
            <div>Tekanan Darah: <strong>{d.tensi || '-'}</strong></div>
            <div>Denyut Nadi: <strong>{d.nadi ? `${d.nadi} x/menit` : '-'}</strong></div>
            <div>Tinggi Badan: <strong>{d.tb ? `${d.tb} cm` : '-'}</strong></div>
            <div>Berat Badan: <strong>{d.bb ? `${d.bb} kg` : '-'}</strong></div>
            <div className="col-span-2">Tes Buta Warna: <strong>{d.butaWarna}</strong></div>
          </div>
        </div>

        <div className="rounded-lg border border-[#1b6b4a]/40 bg-emerald-50/70 px-3 py-2 text-[11px]">
          <div className="font-bold text-[#1b6b4a]">Kesimpulan Pemeriksaan</div>
          <div className="text-sm font-bold text-slate-900">
            Yang bersangkutan dinyatakan: {d.kesimpulan}
          </div>
        </div>

        <p>
          {d.keperluan.trim()
            ? `Surat keterangan sehat ini dibuat untuk keperluan: ${d.keperluan.trim()}.`
            : 'Surat keterangan sehat ini dibuat atas permintaan yang bersangkutan untuk dipergunakan sebagaimana mestinya.'}
        </p>

        {d.catatan.trim() && (
          <p className="text-[11px] italic text-slate-600">Catatan: {d.catatan.trim()}</p>
        )}

        <div className="flex justify-end pt-4">
          <div className="w-56 text-left text-[11px]">
            <div>{formatLongDateID(d.tanggalSuratISO)}</div>
            <div>Dokter Pemeriksa,</div>
            <div className="font-bold">{settings.nama}</div>
            <div className="h-14" />
            <div className="border-t border-slate-300 pt-1 font-bold">
              {d.namaDokter || 'dr. Pemeriksa'}
            </div>
            {d.noSipDokter && <div className="text-slate-600">{d.noSipDokter}</div>}
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'rujukan') {
    const d = payload.data;
    const p = d.patient;
    return (
      <div className="space-y-3.5 text-xs leading-relaxed text-slate-900">
        <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-3">
          <div className="h-11 w-11 shrink-0">
            <ClinicLogo idSuffix="printRujukan" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-[11px] text-slate-600">{settings.info}</p>
          </div>
        </div>

        <div className="text-center">
          <h4 className="inline-block border-b border-slate-900 font-display text-sm font-bold tracking-wide">
            SURAT RUJUKAN MEDIS
          </h4>
          <div className="mt-1 font-mono text-[11px] text-slate-600">
            Nomor: {d.nomorSurat || '-'}
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-2 text-[11px]">
          <div>
            <div>Kepada Yth.</div>
            <div className="font-bold">
              Dokter / Sejawat {d.poliTujuan.trim() ? `Poli ${d.poliTujuan.trim()}` : 'Pemeriksa'}
            </div>
            <div className="font-bold">{d.tujuanFaskes.trim() || 'Fasilitas Kesehatan Tujuan'}</div>
            <div>Di tempat</div>
          </div>
          <div className="font-medium">{formatLongDateID(d.tanggalSuratISO)}</div>
        </div>

        <p>
          Dengan hormat, bersama surat ini kami dari <strong>{settings.nama}</strong> mohon
          pemeriksaan dan penanganan lebih lanjut terhadap pasien berikut:
        </p>

        <table className="w-full text-[11px]">
          <tbody>
            <tr>
              <td className="w-40 py-0.5 text-slate-600">Nama Lengkap</td>
              <td className="w-3 py-0.5">:</td>
              <td className="py-0.5 font-bold">{p.nama}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">No. RM / NIK</td>
              <td className="py-0.5">:</td>
              <td className="py-0.5 font-mono">
                {p.noRM} / {p.nik || '-'}
              </td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">Umur / JK</td>
              <td className="py-0.5">:</td>
              <td className="py-0.5">
                {p.umur || '-'} / {p.jk || '-'}
              </td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-600">Gol. Darah / Alergi</td>
              <td className="py-0.5">:</td>
              <td className={`py-0.5 ${p.alergi ? 'font-bold text-red-700' : ''}`}>
                {p.golDarah || '-'} / {p.alergi || 'Tidak ada catatan'}
              </td>
            </tr>
            <tr>
              <td className="py-0.5 align-top text-slate-600">Alamat</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5">{p.alamat || '-'}</td>
            </tr>
          </tbody>
        </table>

        <div className="border-t border-[#1b6b4a] pt-2 text-[11px]">
          <div className="mb-1.5 font-bold text-[#1b6b4a]">Ringkasan Klinis &amp; Alasan Rujukan</div>
          <table className="w-full">
            <tbody>
              <tr>
                <td className="w-40 py-0.5 align-top text-slate-600">Keluhan Utama</td>
                <td className="w-3 py-0.5 align-top">:</td>
                <td className="py-0.5">{d.keluhanUtama || '-'}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top text-slate-600">Tanda Vital</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">
                  {formatVitalSignsLine(
                    {
                      tensi: d.tensi,
                      tb: d.tb,
                      bb: d.bb,
                      suhu: d.suhu,
                      nadi: d.nadi,
                      rr: d.rr,
                      spo2: d.spo2,
                      skalaNyeri: d.skalaNyeri,
                    },
                    true
                  )}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 align-top text-slate-600">Diagnosa Sementara</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5 font-bold">{d.diagnosaSementara || '-'}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top text-slate-600">Terapi / Obat</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{d.terapiSementara || '-'}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top text-slate-600">Alasan Rujukan</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{d.alasanRujukan || '-'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p>
          Demikian surat rujukan ini kami sampaikan. Atas perhatian dan kerja sama Sejawat, kami
          ucapkan terima kasih.
        </p>

        <div className="flex justify-end pt-3">
          <div className="w-56 text-left text-[11px]">
            <div>{formatLongDateID(d.tanggalSuratISO)}</div>
            <div>Salam sejawat, Dokter Perujuk,</div>
            <div className="font-bold">{settings.nama}</div>
            <div className="h-14" />
            <div className="border-t border-slate-300 pt-1 font-bold">
              {d.namaDokter || 'dr. Pemeriksa'}
            </div>
            {d.noSipDokter && <div className="text-slate-600">{d.noSipDokter}</div>}
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'informed_consent') {
    const d = payload.data;
    const p = d.patient;
    const isAgreed = d.keputusan === 'SETUJU';
    const infoRows = [
      { no: '1', label: 'Tindakan Medis', value: d.namaTindakan || '-', bold: true },
      { no: '2', label: 'Diagnosis / Dasar Medis', value: d.diagnosis || '-' },
      { no: '3', label: 'Tujuan & Indikasi', value: d.tujuanIndikasi || '-' },
      { no: '4', label: 'Tata Cara / Prosedur', value: d.prosedurTataCara || '-' },
      { no: '5', label: 'Risiko & Komplikasi', value: d.risikoKomplikasi || '-' },
      { no: '6', label: 'Alternatif Tindakan', value: d.alternatif || '-' },
      ...(d.catatan.trim()
        ? [{ no: '7', label: 'Catatan Tambahan', value: d.catatan.trim() }]
        : []),
    ];

    return (
      <div className="space-y-4 text-[12px] leading-relaxed text-slate-900">
        {/* Kop Surat */}
        <div className="print-keep-together border-b-[3px] border-double border-[#1b6b4a] pb-3">
          <div className="h-1.5 w-full bg-[#1b6b4a] mb-3 rounded-t-xs" />
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 shrink-0">
              <ClinicLogo idSuffix="printConsent" />
            </div>
            <div className="flex-1">
              <h3 className="font-display text-xl font-bold tracking-tight text-[#1b6b4a]">
                {settings.nama}
              </h3>
              <p className="text-[11px] leading-snug text-slate-600">{settings.info}</p>
            </div>
          </div>
        </div>

        {/* Judul & Bar Metadata */}
        <div className="print-keep-with-next space-y-2.5">
          <div className="text-center">
            <h4 className="inline-block border-b-2 border-slate-900 pb-0.5 font-display text-[15px] font-bold tracking-wide">
              SURAT {isAgreed ? 'PERSETUJUAN' : 'PENOLAKAN'} TINDAKAN MEDIS
            </h4>
            <div className={`mt-1 text-xs font-bold tracking-wider ${isAgreed ? 'text-[#1b6b4a]' : 'text-red-700'}`}>
              (INFORMED CONSENT)
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-300 bg-slate-50 px-3.5 py-2 text-[11px]">
            <div>
              <span className="text-slate-500">Nomor Surat: </span>
              <span className="font-mono font-bold text-slate-900">{d.nomorSurat || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500">Tanggal: </span>
              <span className="font-bold text-slate-900">{formatLongDateID(d.tanggalSuratISO)}</span>
            </div>
            <div>
              <span className="text-slate-500">RM: </span>
              <span className="font-mono font-bold text-slate-900">{p.noRM || '-'}</span>
            </div>
          </div>
        </div>

        {/* I. Identitas Pasien */}
        <section>
          <div className="print-keep-with-next border-l-4 border-[#1b6b4a] bg-slate-100 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#1b6b4a]">
            I. IDENTITAS PASIEN
          </div>
          <table className="print-ic-table text-[11.5px]">
            <tbody>
              <tr>
                <td className="w-48 border border-slate-300 px-3 py-1.5 text-slate-600">Nama Lengkap</td>
                <td className="border border-slate-300 px-3 py-1.5 font-bold">{p.nama || '-'}</td>
              </tr>
              <tr className="bg-slate-50/70">
                <td className="border border-slate-300 px-3 py-1.5 text-slate-600">No. RM / NIK</td>
                <td className="border border-slate-300 px-3 py-1.5 font-mono">
                  {p.noRM || '-'} &nbsp;/&nbsp; {p.nik || '-'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-1.5 text-slate-600">Umur / Jenis Kelamin</td>
                <td className="border border-slate-300 px-3 py-1.5">
                  {p.umur || '-'} &nbsp;/&nbsp; {p.jk || '-'}
                </td>
              </tr>
              <tr className="bg-slate-50/70">
                <td className="border border-slate-300 px-3 py-1.5 text-slate-600">Gol. Darah / Alergi</td>
                <td className={`border border-slate-300 px-3 py-1.5 ${p.alergi ? 'font-bold text-red-700' : ''}`}>
                  {p.golDarah || '-'} &nbsp;/&nbsp; {p.alergi || 'Tidak ada catatan alergi'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-1.5 align-top text-slate-600">Alamat Lengkap</td>
                <td className="border border-slate-300 px-3 py-1.5">{p.alamat || '-'}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* II. Pemberian Informasi Tindakan Medis */}
        <section>
          <div className="print-keep-with-next border-l-4 border-[#1b6b4a] bg-slate-100 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#1b6b4a]">
            II. PEMBERIAN INFORMASI TINDAKAN MEDIS
          </div>
          <table className="print-ic-table text-[11.5px]">
            <thead>
              <tr className="bg-[#e7f3ee] text-[10.5px] font-bold text-[#1b6b4a]">
                <th className="w-10 border border-slate-300 px-2 py-1.5 text-center">No</th>
                <th className="w-44 border border-slate-300 px-3 py-1.5 text-left">Jenis Informasi</th>
                <th className="border border-slate-300 px-3 py-1.5 text-left">Isi Penjelasan / Keterangan</th>
                <th className="w-20 border border-slate-300 px-2 py-1.5 text-center">Paraf</th>
              </tr>
            </thead>
            <tbody>
              {infoRows.map((row, idx) => (
                <tr
                  key={row.no}
                  className={`${idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'} ${
                    row.value.length > 350 ? 'print-allow-split' : ''
                  }`}
                >
                  <td className="border border-slate-300 px-2 py-2 text-center align-top text-slate-500">
                    {row.no}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 align-top font-semibold text-slate-800">
                    {row.label}
                  </td>
                  <td
                    className={`border border-slate-300 px-3 py-2 align-top whitespace-pre-line ${
                      row.bold ? 'font-bold text-slate-900' : 'text-slate-800'
                    }`}
                  >
                    {row.value}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 align-top" />
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[10.5px] italic text-slate-600">
            Dengan membubuhkan tanda tangan di bawah ini, pasien/keluarga menyatakan telah menerima dan memahami seluruh penjelasan di atas serta diberikan kesempatan untuk bertanya.
          </p>
        </section>

        {/* III. Pernyataan Persetujuan / Penolakan */}
        <section className="space-y-2.5">
          <div>
            <div className="print-keep-with-next border-l-4 border-[#1b6b4a] bg-slate-100 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#1b6b4a]">
              III. PERNYATAAN {isAgreed ? 'PERSETUJUAN' : 'PENOLAKAN'}
            </div>
            <p className="mt-2 mb-1.5 text-[11.5px]">Yang bertanda tangan di bawah ini:</p>
            <table className="print-ic-table text-[11.5px]">
              <tbody>
                <tr>
                  <td className="w-48 border border-slate-300 px-3 py-1.5 text-slate-600">Nama Lengkap</td>
                  <td className="border border-slate-300 px-3 py-1.5 font-bold">
                    {d.pemberiNama || p.nama || '-'}
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td className="border border-slate-300 px-3 py-1.5 text-slate-600">Hubungan dgn Pasien</td>
                  <td className="border border-slate-300 px-3 py-1.5">
                    {d.pemberiHubungan || 'Diri Sendiri'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 text-slate-600">Umur / NIK</td>
                  <td className="border border-slate-300 px-3 py-1.5">
                    {d.pemberiUmur || '-'} &nbsp;/&nbsp; {d.pemberiNik || '-'}
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td className="border border-slate-300 px-3 py-1.5 align-top text-slate-600">Alamat Lengkap</td>
                  <td className="border border-slate-300 px-3 py-1.5">
                    {d.pemberiAlamat || p.alamat || '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="print-keep-together space-y-2.5 pt-1">
            <p className="text-[11.5px] leading-relaxed">
              Setelah menerima dan memahami penjelasan dari dokter mengenai diagnosis, tujuan/indikasi, tata cara, risiko &amp; komplikasi, serta alternatif tindakan medis di atas, dengan ini saya menyatakan secara sadar dan tanpa paksaan dari pihak mana pun bahwa saya:
            </p>
            <div
              className={`rounded-md border-2 px-4 py-3 text-center text-[13px] font-bold ${
                isAgreed
                  ? 'border-[#1b6b4a] bg-[#e7f3ee] text-[#1b6b4a]'
                  : 'border-red-600 bg-red-50 text-red-700'
              }`}
            >
              {isAgreed ? 'SETUJU' : 'MENOLAK'} dilakukan tindakan &ldquo;{d.namaTindakan || '-'}&rdquo; terhadap{' '}
              {d.pemberiHubungan === 'Diri Sendiri'
                ? 'diri saya sendiri'
                : `pasien atas nama ${p.nama || '-'}`}.
            </div>
            <p className="text-[10.5px] italic text-slate-600">
              Saya memahami bahwa segala bentuk tindakan medis memiliki risiko yang tidak selalu dapat diprediksi. Saya bertanggung jawab penuh atas keputusan yang saya ambil ini.
            </p>
          </div>
        </section>

        {/* IV. Pengesahan & Tanda Tangan */}
        <section className="print-keep-together pt-1">
          <div className="border-l-4 border-[#1b6b4a] bg-slate-100 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#1b6b4a]">
            IV. PENGESAHAN &amp; TANDA TANGAN
          </div>
          <div className="mt-2.5 text-right text-[11px] text-slate-700">
            Ditetapkan pada tanggal {formatLongDateID(d.tanggalSuratISO)}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-10 gap-y-7 text-center text-[11px]">
            <div>
              <div className="text-slate-600">
                Yang Menyatakan ({d.pemberiHubungan || 'Pasien/Wali'}),
              </div>
              <div className="h-16" />
              <div className="mx-auto w-52 border-t border-slate-400 pt-1.5 font-bold text-slate-900">
                {d.pemberiNama || p.nama || '( .......................... )'}
              </div>
            </div>
            <div>
              <div className="text-slate-600">Dokter Pelaksana / Pemberi Informasi,</div>
              <div className="h-16" />
              <div className="mx-auto w-52 border-t border-slate-400 pt-1.5 font-bold text-slate-900">
                {d.namaDokter || 'dr. Pemeriksa'}
              </div>
              {d.noSipDokter && <div className="text-[10px] text-slate-500">{d.noSipDokter}</div>}
            </div>
            <div>
              <div className="text-slate-600">Saksi Keluarga / Pasien,</div>
              <div className="h-16" />
              <div className="mx-auto w-52 border-t border-slate-400 pt-1.5 font-bold text-slate-900">
                {d.saksiKeluarga || '( .......................... )'}
              </div>
            </div>
            <div>
              <div className="text-slate-600">Saksi Klinik / Petugas,</div>
              <div className="h-16" />
              <div className="mx-auto w-52 border-t border-slate-400 pt-1.5 font-bold text-slate-900">
                {d.saksiKlinik || '( .......................... )'}
              </div>
            </div>
          </div>
        </section>

        {/* Footer cetak */}
        <div className="border-t border-slate-300 pt-2 text-[10px] italic text-slate-500 flex justify-between gap-2">
          <span>
            Informed Consent — {settings.nama} — RM {p.noRM || '-'}
          </span>
          <span>No: {d.nomorSurat || '-'}</span>
        </div>
      </div>
    );
  }

  if (payload.kind === 'resep') {
    const d = payload.data;
    const p = d.patient;
    const items = Array.isArray(d.record.resepItems) ? d.record.resepItems : [];
    const isCopy = d.jenis === 'COPY RESEP';
    return (
      <div className="mx-auto max-w-md space-y-3 text-xs leading-relaxed text-slate-900">
        <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-2.5">
          <div className="h-10 w-10 shrink-0">
            <ClinicLogo idSuffix="printResep" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-[11px] text-slate-600">{settings.info}</p>
          </div>
        </div>

        <div className="text-center">
          <h4 className="font-display text-sm font-bold tracking-wide">
            {isCopy ? 'COPY RESEP (APOTEK LUAR)' : 'RESEP OBAT'}
          </h4>
          <div className="text-[11px] text-slate-500">
            No: <span className="font-mono">{d.nomorResep || '-'}</span> ·{' '}
            {formatLongDateID(d.tanggalISO)}
          </div>
        </div>

        <div className="text-[11px]">
          <strong>Dokter:</strong> {d.namaDokter || 'dr. Pemeriksa'}
          {d.noSipDokter ? <span className="text-slate-500"> · {d.noSipDokter}</span> : null}
        </div>

        {p?.alergi && (
          <div className="rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-700">
            PERINGATAN ALERGI: {p.alergi}
          </div>
        )}

        <div className="space-y-3 border-y border-dashed border-slate-300 py-3">
          {items.length > 0 ? (
            items.map((item, idx) => (
              <div key={`${item.id}-${idx}`} className="flex items-start gap-2.5">
                <span className="font-serif text-base font-bold leading-tight text-[#1b6b4a]">
                  R/
                </span>
                <div className="flex-1">
                  <div className="font-bold text-slate-900">
                    {item.nama}{' '}
                    <span className="font-mono font-semibold text-slate-700">
                      No. {item.qty}
                    </span>
                  </div>
                  <div className="pl-2 text-[11px] italic text-slate-600">
                    S. {item.dosis || 'Sesuai anjuran dokter'}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex items-start gap-2.5">
              <span className="font-serif text-base font-bold leading-tight text-[#1b6b4a]">
                R/
              </span>
              <div className="whitespace-pre-line text-slate-800">
                {d.record.resepText || 'Tidak ada obat tertulis.'}
              </div>
            </div>
          )}
        </div>

        {d.catatan.trim() && (
          <p className="text-[11px] italic text-slate-600">Catatan: {d.catatan.trim()}</p>
        )}

        <div className="flex justify-end pt-2">
          <div className="w-44 text-left text-[11px]">
            <div>{formatLongDateID(d.tanggalISO)}</div>
            <div>{isCopy ? 'PCC / Dokter,' : 'Dokter Pemeriksa,'}</div>
            <div className="h-10" />
            <div className="border-t border-slate-300 pt-1 font-bold">
              {d.namaDokter || 'dr. Pemeriksa'}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px]">
          <div className="mb-1 font-bold text-[#1b6b4a]">Identitas Pasien</div>
          <div>
            <strong>Nama:</strong> {d.record.nama || p?.nama || '-'} ·{' '}
            <strong>No. RM:</strong> <span className="font-mono">{d.record.noRM}</span>
          </div>
          <div>
            <strong>Umur:</strong> {p?.umur || '-'} · <strong>Gol. Darah:</strong>{' '}
            {p?.golDarah || '-'}
          </div>
          <div>
            <strong>Alamat:</strong> {p?.alamat || '-'}
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'penagihan') {
    const d = payload.data;
    const t = d.transaction;
    const p = d.patient;
    const paySum = getTransactionPaymentSummary(t);
    const subtotal = paySum.subtotal;
    return (
      <div className="space-y-4 text-xs leading-relaxed text-slate-900">
        <div className="flex items-center gap-3 border-b-2 border-[#1b6b4a] pb-3">
          <div className="h-11 w-11 shrink-0">
            <ClinicLogo idSuffix="printPenagihan" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#1b6b4a]">
              {settings.nama}
            </h3>
            <p className="text-[11px] text-slate-600">{settings.info}</p>
          </div>
        </div>

        <h4 className="text-center font-display text-sm font-bold tracking-wide">
          SURAT PENAGIHAN PEMBAYARAN ({t.status === 'DP' ? 'SISA DP' : 'BON'})
        </h4>

        <div className="flex flex-wrap justify-between gap-2 text-[11px]">
          <div className="space-y-0.5">
            <div>
              <span className="inline-block w-16 text-slate-500">Nomor</span>:{' '}
              <span className="font-mono font-semibold">{d.nomorSurat}</span>
            </div>
            <div>
              <span className="inline-block w-16 text-slate-500">Lampiran</span>: 1 (satu) lembar
            </div>
            <div>
              <span className="inline-block w-16 text-slate-500">Perihal</span>:{' '}
              <strong>Pemberitahuan &amp; Penagihan Pembayaran (BON)</strong>
            </div>
          </div>
          <div className="text-right font-medium">{formatLongDateID(d.tanggalSuratISO)}</div>
        </div>

        <div className="space-y-0.5 text-[11px]">
          <div>Kepada Yth.</div>
          <div className="font-bold">Bpk./Ibu {p?.nama || t.nama}</div>
          <div>No. Rekam Medis: {p?.noRM || t.pasienNoRM || '-'}</div>
          {p?.alamat && (
            <div>
              Alamat: {p.alamat}
              {p.desa ? ` (${extractDesaName(p)})` : ''}
            </div>
          )}
          {(p?.hp || t.hp) && <div>No. HP / WhatsApp: {p?.hp || t.hp}</div>}
          <div className="pt-0.5">Di tempat</div>
        </div>

        <p>
          Dengan hormat, melalui surat ini kami dari <strong>{settings.nama}</strong>{' '}
          menyampaikan pengingat terkait adanya tagihan biaya pelayanan kesehatan serta
          obat/herbal dengan status <strong>BON (belum lunas)</strong> dengan rincian:
        </p>

        <table className="w-full border-collapse border border-slate-300 text-[11px]">
          <thead>
            <tr className="bg-[#1b6b4a] text-white">
              <th className="border border-slate-300 px-2.5 py-2 text-left">No. Nota</th>
              <th className="border border-slate-300 px-2.5 py-2 text-left">Tanggal</th>
              <th className="border border-slate-300 px-2.5 py-2 text-left">Rincian</th>
              <th className="border border-slate-300 px-2.5 py-2 text-right">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-2.5 py-2 font-mono font-semibold">
                {t.nota}
              </td>
              <td className="border border-slate-300 px-2.5 py-2 whitespace-nowrap">{t.tgl}</td>
              <td className="border border-slate-300 px-2.5 py-2">{t.rincian || '-'}</td>
              <td className="border border-slate-300 px-2.5 py-2 text-right font-mono whitespace-nowrap">
                {formatRupiah(subtotal)}
              </td>
            </tr>
            {paySum.diskon > 0 && (
              <tr>
                <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5 text-right">
                  Diskon / Potongan
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono text-amber-700 whitespace-nowrap">
                  - {formatRupiah(paySum.diskon)}
                </td>
              </tr>
            )}
            {paySum.terbayar > 0 && (
              <tr>
                <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5 text-right">
                  Sudah Dibayar (DP / Cicilan)
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono text-emerald-700 whitespace-nowrap">
                  - {formatRupiah(paySum.terbayar)}
                </td>
              </tr>
            )}
            <tr className="bg-red-50 font-bold text-red-700">
              <td colSpan={3} className="border border-slate-300 px-2.5 py-2 text-right">
                {paySum.terbayar > 0 ? 'SISA TAGIHAN YANG HARUS DIBAYAR' : 'TOTAL TAGIHAN BON'}
              </td>
              <td className="border border-slate-300 px-2.5 py-2 text-right font-mono whitespace-nowrap">
                {formatRupiah(paySum.terbayar > 0 ? paySum.sisa : paySum.total)}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-[11px]">
          <strong>Batas Waktu Pembayaran:</strong> {formatLongDateID(d.jatuhTempoISO)} ·{' '}
          <span className="font-semibold text-red-700">
            Status: {t.status}
            {paySum.terbayar > 0 ? ` (Sisa ${formatRupiah(paySum.sisa)})` : ' (Belum Lunas)'}
          </span>
        </div>

        {d.catatanPembayaran.trim() && (
          <p className="text-[11px] text-slate-700">{d.catatanPembayaran.trim()}</p>
        )}

        <p>
          Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih. Semoga senantiasa
          diberikan kesehatan.
        </p>

        <div className="flex justify-end pt-3">
          <div className="w-52 text-left text-[11px]">
            <div>{formatLongDateID(d.tanggalSuratISO)}</div>
            <div>Hormat kami,</div>
            <div className="font-bold">{settings.nama}</div>
            <div className="h-12" />
            <div className="border-t border-slate-300 pt-1 font-bold">
              {d.penandaTangan || 'Petugas Kasir / Admin'}
            </div>
            {d.jabatanPenandaTangan && (
              <div className="text-slate-600">{d.jabatanPenandaTangan}</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // payload.kind === 'riwayat'
  const { patient, noRM, records, transactions } = payload;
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
        Laporan Riwayat Penyakit &amp; Kunjungan Pasien
      </h4>
      <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
        <div>
          <strong>Nama:</strong> {patient?.nama || '-'} · <strong>No. RM:</strong>{' '}
          <span className="font-mono">{noRM}</span> · <strong>NIK:</strong>{' '}
          <span className="font-mono">{patient?.nik || '-'}</span> ·{' '}
          <strong>Total Kunjungan:</strong> {records.length}x
        </div>
        {patient?.alamat && (
          <div>
            <strong>Alamat 1:</strong> {patient.alamat}
          </div>
        )}
        {patient?.alamat2 && (
          <div>
            <strong>Alamat 2:</strong> {patient.alamat2}
          </div>
        )}
      </div>
      {records.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          Belum ada riwayat pemeriksaan untuk pasien ini.
        </p>
      ) : (
        <div className="space-y-2.5">
          {records.map((r, i) => {
            const cost = getRecordCostSummary(r, transactions);
            return (
              <div
                key={r.id}
                className="break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs leading-relaxed"
              >
                <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
                  <strong className="text-[#1b6b4a]">
                    #{records.length - i} — {r.tgl}
                  </strong>
                  <span className="whitespace-pre-line text-right font-semibold text-slate-800">
                    {r.a || 'Tanpa Diagnosa'}
                  </span>
                </div>
                <div>
                  <strong>Keluhan (S):</strong> {r.s ? r.s.replace(/\n/g, ' ') : '-'}
                </div>
                <div>
                  <strong>Tanda Vital:</strong> {formatVitalSignsLine(r, true)}
                </div>
                {r.labRingkas && (
                  <div>
                    <strong>Lab:</strong> {r.labRingkas}
                  </div>
                )}
                {r.tindakanText && (
                  <div>
                    <strong>Tindakan:</strong> {r.tindakanText}
                  </div>
                )}
                {r.p && (
                  <div>
                    <strong>Plan (P):</strong> {r.p}
                  </div>
                )}
                <div>
                  <strong>Resep:</strong> {r.resepText || '-'}
                </div>
                <div className="mt-1 border-t border-dashed border-slate-200 pt-1">
                  <strong>Biaya:</strong> Jasa {cost.jenisLayanan} ({formatRupiah(cost.biayaJasa)})
                  {cost.biayaTindakan > 0 ? ` + Tindakan ${formatRupiah(cost.biayaTindakan)}` : ''}
                  {cost.biayaObat > 0 ? ` + Obat ${formatRupiah(cost.biayaObat)}` : ''}
                  {cost.diskon > 0 ? ` - Diskon ${formatRupiah(cost.diskon)}` : ''} ={' '}
                  <strong className="font-mono text-[#1b6b4a]">{formatRupiah(cost.total)}</strong>
                  {cost.status ? ` (${cost.status})` : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
