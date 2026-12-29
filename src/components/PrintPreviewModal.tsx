import { Printer } from 'lucide-react';
import { ClinicSettings, PrintPayload } from '../types';
import {
  extractDesaName,
  formatRupiah,
  formatVitalSignsLine,
  getRecordCostSummary,
  getTransactionPaymentSummary,
} from '../utils';
import { formatLongDateID } from '../utils/penagihanPdf';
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
    resep: payload.kind === 'resep' && payload.data.jenis === 'COPY RESEP' ? 'Copy Resep' : 'Resep Obat',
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
