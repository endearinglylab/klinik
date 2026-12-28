import { jsPDF } from 'jspdf';
import { ClinicSettings, MedicalRecord, PrescriptionPrintData } from '../types';
import { buildClinicInitials, formatLongDateID } from './penagihanPdf';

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

export function getDefaultNomorResep(record: MedicalRecord, namaKlinik: string): string {
  const idTail = String(record.id || 1).slice(-3).padStart(3, '0');
  let monthIdx = new Date().getMonth();
  let year = new Date().getFullYear();
  if (/^\d{4}-\d{2}-\d{2}$/.test(record.isoDate || '')) {
    const [y, m] = record.isoDate.split('-').map(Number);
    year = y;
    monthIdx = Math.max(0, Math.min(11, m - 1));
  }
  const initials = buildClinicInitials(namaKlinik);
  return `${idTail}/RSP/${initials}/${ROMAN_MONTHS[monthIdx]}/${year}`;
}

function sanitizeFileSegment(val: string): string {
  return (
    (val || 'pasien')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'pasien'
  );
}

export function exportResepPdf(
  settings: ClinicSettings,
  data: PrescriptionPrintData
): string {
  // Gunakan format A5 portrait agar ringkas seperti lembar resep asli
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const primary: [number, number, number] = [27, 107, 74];
  const darkText: [number, number, number] = [15, 23, 42];
  const mutedText: [number, number, number] = [71, 85, 105];

  let y = 0;

  // Header bar
  doc.setFillColor(...primary);
  doc.rect(0, 0, pageWidth, 5, 'F');

  // Kop klinik
  y = 14;
  doc.setFillColor(231, 243, 238);
  doc.roundedRect(marginX, y - 4, 10, 10, 2, 2, 'F');
  doc.setFillColor(...primary);
  doc.rect(marginX + 4, y - 2, 2, 6, 'F');
  doc.rect(marginX + 2, y, 6, 2, 'F');

  doc.setTextColor(...primary);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(settings.nama || 'Griya Medistra', marginX + 13, y + 0.8);

  doc.setTextColor(...mutedText);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const infoLines = doc.splitTextToSize(settings.info || '', contentWidth - 14);
  doc.text(infoLines, marginX + 13, y + 4.8);
  y = Math.max(y + 9, y + 4.8 + infoLines.length * 3.4 + 1.5);

  doc.setDrawColor(...primary);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + 1.1, pageWidth - marginX, y + 1.1);
  y += 8;

  // Judul RESEP / COPY RESEP
  const isCopy = data.jenis === 'COPY RESEP';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...darkText);
  doc.text(isCopy ? 'COPY RESEP (APOTEK LUAR)' : 'RESEP OBAT', pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...mutedText);
  doc.text(
    `No: ${data.nomorResep || '-'}  ·  Tanggal: ${formatLongDateID(data.tanggalISO)}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 6;

  // Kotak dokter & pasien
  doc.setFontSize(8.2);
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.text(`Dokter: ${data.namaDokter || 'dr. Pemeriksa'}`, marginX, y);
  y += 4;
  if (data.noSipDokter.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...mutedText);
    doc.text(data.noSipDokter.trim(), marginX, y);
    y += 4;
  }

  // Peringatan alergi menonjol bila ada
  const alergiText = (data.patient?.alergi || '').trim();
  if (alergiText) {
    y += 1;
    const alLines = doc.splitTextToSize(`PERINGATAN ALERGI: ${alergiText}`, contentWidth - 8);
    const boxH = Math.max(8, alLines.length * 3.8 + 4);
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(220, 38, 38);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, y, contentWidth, boxH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28);
    doc.text(alLines, marginX + 4, y + 4.8);
    y += boxH + 4;
  } else {
    y += 2;
  }

  // Daftar R/
  const items = Array.isArray(data.record.resepItems) ? data.record.resepItems : [];
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;

  if (items.length > 0) {
    for (const item of items) {
      if (y > pageHeight - 62) {
        doc.addPage();
        y = 18;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...primary);
      doc.text('R/', marginX, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...darkText);
      const nameLines = doc.splitTextToSize(`${item.nama}   No. ${item.qty}`, contentWidth - 10);
      doc.text(nameLines, marginX + 8, y);
      y += nameLines.length * 4.2 + 0.5;

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.8);
      doc.setTextColor(...mutedText);
      const signaLines = doc.splitTextToSize(
        `S. ${item.dosis || 'Sesuai anjuran dokter'}`,
        contentWidth - 14
      );
      doc.text(signaLines, marginX + 12, y);
      y += signaLines.length * 3.8 + 4.2;

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(marginX + 8, y - 2, pageWidth - marginX, y - 2);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...primary);
    doc.text('R/', marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...darkText);
    const fallbackLines = doc.splitTextToSize(
      data.record.resepText?.trim() || 'Tidak ada obat tertulis.',
      contentWidth - 10
    );
    doc.text(fallbackLines, marginX + 8, y);
    y += fallbackLines.length * 4.4 + 6;
  }

  if (data.catatan.trim()) {
    y += 2;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.2);
    doc.setTextColor(...mutedText);
    const catLines = doc.splitTextToSize(`Catatan: ${data.catatan.trim()}`, contentWidth);
    doc.text(catLines, marginX, y);
    y += catLines.length * 3.8 + 4;
  }

  // Tanda tangan
  const sigY = Math.max(y + 4, pageHeight - 72);
  const sigX = pageWidth - marginX - 48;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...darkText);
  doc.text(formatLongDateID(data.tanggalISO), sigX, sigY);
  doc.text(isCopy ? 'PCC / Dokter,' : 'Dokter Pemeriksa,', sigX, sigY + 4);
  doc.setDrawColor(148, 163, 184);
  doc.line(sigX, sigY + 18, pageWidth - marginX, sigY + 18);
  doc.setFont('helvetica', 'bold');
  doc.text(data.namaDokter || 'dr. Pemeriksa', sigX, sigY + 22);

  // Identitas pasien di bagian bawah (format klasik lembar resep)
  const pBoxY = pageHeight - 40;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, pBoxY, contentWidth, 26, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...primary);
  doc.text('Identitas Pasien', marginX + 3, pBoxY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...darkText);
  const p = data.patient;
  doc.text(`Nama     : ${data.record.nama || p?.nama || '-'}`, marginX + 3, pBoxY + 10);
  doc.text(
    `No. RM   : ${data.record.noRM || p?.noRM || '-'}   |   Umur: ${p?.umur || '-'}`,
    marginX + 3,
    pBoxY + 14.5
  );
  doc.text(
    `Gol.Darah: ${p?.golDarah || '-'}   |   No. HP: ${p?.hp || '-'}`,
    marginX + 3,
    pBoxY + 19
  );
  const alamatLine = doc.splitTextToSize(`Alamat   : ${p?.alamat || '-'}`, contentWidth - 6);
  doc.text(alamatLine[0] || 'Alamat   : -', marginX + 3, pBoxY + 23.5);

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${isCopy ? 'Copy Resep' : 'Resep Obat'} — ${settings.nama || 'Griya Medistra'}`,
    pageWidth / 2,
    pageHeight - 8,
    { align: 'center' }
  );

  const prefix = isCopy ? 'Copy_Resep' : 'Resep';
  const fileName = `${prefix}_${sanitizeFileSegment(data.record.noRM)}_${sanitizeFileSegment(data.record.nama)}.pdf`;
  doc.save(fileName);
  return fileName;
}
