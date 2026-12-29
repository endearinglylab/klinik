import { jsPDF } from 'jspdf';
import { ClinicSettings, PenagihanLetterData, Transaction } from '../types';
import { extractDesaName, formatRupiah, getTransactionPaymentSummary } from '../utils';

const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatLongDateID(isoStr: string): string {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
    const now = new Date();
    return `${now.getDate()} ${ID_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  const [y, m, d] = isoStr.split('-').map(Number);
  return `${d} ${ID_MONTHS[(m - 1 + 12) % 12]} ${y}`;
}

export function buildClinicInitials(namaKlinik: string): string {
  const letters = (namaKlinik || 'GM')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
    .replace(/[^A-Z0-9]/g, '');
  return letters.slice(0, 4) || 'GM';
}

export function getDefaultNomorSurat(
  transaction: Transaction,
  tanggalSuratISO: string,
  namaKlinik: string
): string {
  const invNum = transaction.nota.match(/(\d+)/)?.[1] || '001';
  const padded = invNum.padStart(3, '0');
  let monthIdx = new Date().getMonth();
  let year = new Date().getFullYear();
  if (/^\d{4}-\d{2}-\d{2}$/.test(tanggalSuratISO)) {
    const [y, m] = tanggalSuratISO.split('-').map(Number);
    year = y;
    monthIdx = Math.max(0, Math.min(11, m - 1));
  }
  const initials = buildClinicInitials(namaKlinik);
  return `${padded}/TAGIH/${initials}/${ROMAN_MONTHS[monthIdx]}/${year}`;
}

export const DEFAULT_PAYMENT_NOTE =
  'Pembayaran dapat dilakukan secara tunai di kasir klinik atau melalui transfer/QRIS dengan menyebutkan nomor nota. Apabila pembayaran telah dilakukan sebelumnya, mohon abaikan surat ini dan konfirmasikan bukti pembayaran kepada petugas kasir.';

function sanitizeFileSegment(val: string): string {
  return (val || 'pasien')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'pasien';
}

export function exportPenagihanPdf(
  settings: ClinicSettings,
  data: PenagihanLetterData
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  const primary: [number, number, number] = [27, 107, 74]; // #1b6b4a
  const darkText: [number, number, number] = [15, 23, 42]; // slate-900
  const mutedText: [number, number, number] = [71, 85, 105]; // slate-600
  const lightBorder: [number, number, number] = [203, 213, 225]; // slate-300

  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  // Aksen hijau di bagian atas halaman
  doc.setFillColor(...primary);
  doc.rect(0, 0, pageWidth, 6, 'F');

  // Kop Surat
  y = 18;
  doc.setFillColor(231, 243, 238);
  doc.roundedRect(marginX, y - 5, 13, 13, 2.5, 2.5, 'F');
  doc.setFillColor(...primary);
  // Ikon tanda plus medis sederhana
  doc.rect(marginX + 5.2, y - 2.3, 2.6, 7.6, 'F');
  doc.rect(marginX + 2.7, y + 0.2, 7.6, 2.6, 'F');

  doc.setTextColor(...primary);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(settings.nama || 'Griya Medistra', marginX + 17, y + 1);

  doc.setTextColor(...mutedText);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const infoLines = doc.splitTextToSize(settings.info || '', contentWidth - 18);
  doc.text(infoLines, marginX + 17, y + 6.5);

  y = Math.max(y + 12, y + 6.5 + infoLines.length * 4.2 + 2);

  // Garis ganda kop surat
  doc.setDrawColor(...primary);
  doc.setLineWidth(0.9);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.3);
  doc.line(marginX, y + 1.4, pageWidth - marginX, y + 1.4);
  y += 10;

  // Judul dokumen
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    `SURAT PENAGIHAN PEMBAYARAN (${data.transaction.status === 'DP' ? 'SISA DP' : 'BON'})`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 8;

  // Nomor surat & tanggal
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  const metaLabelX = marginX;
  const metaColonX = marginX + 22;
  const metaValX = marginX + 25;

  doc.setTextColor(...mutedText);
  doc.text('Nomor', metaLabelX, y);
  doc.text(':', metaColonX, y);
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.text(data.nomorSurat || '-', metaValX, y);

  doc.setFont('helvetica', 'normal');
  doc.text(formatLongDateID(data.tanggalSuratISO), pageWidth - marginX, y, { align: 'right' });
  y += 5;

  doc.setTextColor(...mutedText);
  doc.text('Lampiran', metaLabelX, y);
  doc.text(':', metaColonX, y);
  doc.setTextColor(...darkText);
  doc.text('1 (satu) lembar', metaValX, y);
  y += 5;

  doc.setTextColor(...mutedText);
  doc.text('Perihal', metaLabelX, y);
  doc.text(':', metaColonX, y);
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.text('Pemberitahuan & Penagihan Tagihan Pengobatan (BON)', metaValX, y);
  y += 10;

  // Tujuan surat
  const p = data.patient;
  const t = data.transaction;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...darkText);
  doc.text('Kepada Yth.', marginX, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.text(`Bpk./Ibu ${p?.nama || t.nama}`, marginX, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedText);

  const noRM = p?.noRM || t.pasienNoRM || '-';
  doc.text(`No. Rekam Medis: ${noRM}`, marginX, y);
  y += 4.8;

  if (p?.alamat) {
    const alamatLines = doc.splitTextToSize(
      `Alamat: ${p.alamat}${p.desa ? ` (${extractDesaName(p)})` : ''}`,
      contentWidth * 0.72
    );
    doc.text(alamatLines, marginX, y);
    y += alamatLines.length * 4.5 + 0.5;
  }

  const hpText = p?.hp || t.hp;
  if (hpText) {
    doc.text(`No. HP / WhatsApp: ${hpText}`, marginX, y);
    y += 4.8;
  }

  doc.setTextColor(...darkText);
  doc.text('Di tempat', marginX, y + 1);
  y += 10;

  // Isi pembuka
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.text('Dengan hormat,', marginX, y);
  y += 6;

  const opening = `Melalui surat ini, kami dari ${settings.nama} bermaksud menyampaikan pemberitahuan dan pengingat terkait adanya tagihan biaya pelayanan kesehatan serta obat/herbal dengan status BON (belum lunas) yang tercatat pada administrasi kami atas nama tersebut di atas, dengan rincian sebagai berikut:`;
  const openingLines = doc.splitTextToSize(opening, contentWidth);
  doc.text(openingLines, marginX, y);
  y += openingLines.length * 5 + 5;

  // Tabel rincian tagihan
  const paySum = getTransactionPaymentSummary(t);
  const subtotal = paySum.subtotal;
  const colNotaW = 28;
  const colTglW = 26;
  const colJumlahW = 36;
  const colRincianW = contentWidth - colNotaW - colTglW - colJumlahW;

  const headerH = 8.5;
  doc.setFillColor(...primary);
  doc.rect(marginX, y, contentWidth, headerH, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('No. Nota', marginX + 3, y + 5.6);
  doc.text('Tanggal', marginX + colNotaW + 3, y + 5.6);
  doc.text('Rincian Layanan & Obat', marginX + colNotaW + colTglW + 3, y + 5.6);
  doc.text('Jumlah', pageWidth - marginX - 3, y + 5.6, { align: 'right' });
  y += headerH;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const rincianLines = doc.splitTextToSize(t.rincian || 'Pelayanan klinik', colRincianW - 6);
  const rowH = Math.max(12, rincianLines.length * 4.5 + 6);
  ensureSpace(rowH + 40);

  doc.setDrawColor(...lightBorder);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, rowH, 'S');
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.text(t.nota || '-', marginX + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.text(t.tgl || '-', marginX + colNotaW + 3, y + 6);
  doc.text(rincianLines, marginX + colNotaW + colTglW + 3, y + 6);
  doc.text(formatRupiah(subtotal), pageWidth - marginX - 3, y + 6, { align: 'right' });
  y += rowH;

  // Ringkasan subtotal / diskon / DP / total sisa
  const summaryLabelX = marginX + colNotaW + colTglW + colRincianW - 3;
  const summaryValX = pageWidth - marginX - 3;
  const addSummaryRow = (
    label: string,
    value: string,
    opts?: { bold?: boolean; highlight?: boolean; color?: [number, number, number] }
  ) => {
    const h = opts?.highlight ? 9.5 : 7.5;
    if (opts?.highlight) {
      doc.setFillColor(254, 242, 242); // red-50
      doc.rect(marginX, y, contentWidth, h, 'F');
    }
    doc.setDrawColor(...lightBorder);
    doc.rect(marginX, y, contentWidth, h, 'S');
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.highlight ? 10 : 9);
    doc.setTextColor(...(opts?.color || darkText));
    doc.text(label, summaryLabelX, y + (opts?.highlight ? 6.2 : 5), { align: 'right' });
    doc.text(value, summaryValX, y + (opts?.highlight ? 6.2 : 5), { align: 'right' });
    y += h;
  };

  addSummaryRow('Subtotal Tagihan', formatRupiah(subtotal));
  if (paySum.diskon > 0) {
    addSummaryRow('Diskon / Potongan', `- ${formatRupiah(paySum.diskon)}`, {
      color: [180, 83, 9],
    });
  }
  if (paySum.terbayar > 0) {
    addSummaryRow('Sudah Dibayar (DP / Cicilan)', `- ${formatRupiah(paySum.terbayar)}`, {
      color: [27, 107, 74],
    });
  }
  addSummaryRow(
    paySum.terbayar > 0
      ? 'SISA TAGIHAN (YANG HARUS DIBAYAR)'
      : 'TOTAL TAGIHAN BON (YANG HARUS DIBAYAR)',
    formatRupiah(paySum.terbayar > 0 ? paySum.sisa : paySum.total),
    {
      bold: true,
      highlight: true,
      color: [185, 28, 28],
    }
  );

  y += 7;
  ensureSpace(45);

  // Kotak batas waktu pembayaran
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(...lightBorder);
  doc.roundedRect(marginX, y, contentWidth, 14, 1.8, 1.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...primary);
  doc.text('Batas Waktu Pembayaran:', marginX + 4, y + 6);
  doc.setTextColor(...darkText);
  doc.text(formatLongDateID(data.jatuhTempoISO), marginX + 49, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedText);
  doc.text(
    `Status Saat Ini: ${t.status}${paySum.terbayar > 0 ? ` (DP ${formatRupiah(paySum.terbayar)}, sisa ${formatRupiah(paySum.sisa)})` : ' (Belum Lunas)'}`,
    marginX + 4,
    y + 11
  );
  y += 20;

  // Catatan pembayaran
  if (data.catatanPembayaran.trim()) {
    const noteLines = doc.splitTextToSize(data.catatanPembayaran.trim(), contentWidth);
    ensureSpace(noteLines.length * 4.8 + 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...darkText);
    doc.text(noteLines, marginX, y);
    y += noteLines.length * 4.8 + 5;
  }

  // Penutup
  ensureSpace(50);
  const closing =
    'Atas perhatian, pengertian, dan kerja sama Bapak/Ibu yang baik, kami ucapkan terima kasih. Semoga senantiasa diberikan kesehatan.';
  const closingLines = doc.splitTextToSize(closing, contentWidth);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...darkText);
  doc.text(closingLines, marginX, y);
  y += closingLines.length * 5 + 10;

  // Blok tanda tangan
  const sigX = pageWidth - marginX - 65;
  doc.setFontSize(9.5);
  doc.text(formatLongDateID(data.tanggalSuratISO), sigX, y);
  y += 5;
  doc.text('Hormat kami,', sigX, y);
  y += 4.8;
  doc.setFont('helvetica', 'bold');
  doc.text(settings.nama || 'Griya Medistra', sigX, y);
  y += 22;

  doc.setDrawColor(...lightBorder);
  doc.line(sigX, y - 3.5, pageWidth - marginX, y - 3.5);
  doc.setFont('helvetica', 'bold');
  doc.text(data.penandaTangan.trim() || 'Petugas Kasir / Admin', sigX, y);
  if (data.jabatanPenandaTangan.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...mutedText);
    doc.text(data.jabatanPenandaTangan.trim(), sigX, y + 4.5);
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Dokumen ini dibuat secara otomatis oleh sistem administrasi ${settings.nama || 'Griya Medistra'} — Nota ${t.nota}.`,
    pageWidth / 2,
    pageHeight - 9.5,
    { align: 'center' }
  );

  const fileName = `Surat_Penagihan_${sanitizeFileSegment(t.nota)}_${sanitizeFileSegment(p?.nama || t.nama)}.pdf`;
  doc.save(fileName);
  return fileName;
}
