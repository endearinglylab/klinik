import { jsPDF } from 'jspdf';
import {
  ClinicSettings,
  HealthyCertificateData,
  Patient,
  ReferralLetterData,
} from '../types';
import { formatVitalSignsLine } from '../utils';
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

function buildLetterNumber(
  patient: Patient,
  tanggalSuratISO: string,
  namaKlinik: string,
  code: string
): string {
  const rmNum = patient.noRM.match(/(\d+)/)?.[1] || '001';
  const padded = rmNum.padStart(3, '0');
  let monthIdx = new Date().getMonth();
  let year = new Date().getFullYear();
  if (/^\d{4}-\d{2}-\d{2}$/.test(tanggalSuratISO)) {
    const [y, m] = tanggalSuratISO.split('-').map(Number);
    year = y;
    monthIdx = Math.max(0, Math.min(11, m - 1));
  }
  const initials = buildClinicInitials(namaKlinik);
  return `${padded}/${code}/${initials}/${ROMAN_MONTHS[monthIdx]}/${year}`;
}

export function getDefaultNomorSuratSehat(
  patient: Patient,
  tanggalSuratISO: string,
  namaKlinik: string
): string {
  return buildLetterNumber(patient, tanggalSuratISO, namaKlinik, 'SKSEH');
}

export function getDefaultNomorSuratRujukan(
  patient: Patient,
  tanggalSuratISO: string,
  namaKlinik: string
): string {
  return buildLetterNumber(patient, tanggalSuratISO, namaKlinik, 'RUJ');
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

function drawLetterhead(
  doc: jsPDF,
  settings: ClinicSettings,
  marginX: number,
  contentWidth: number,
  pageWidth: number
): number {
  const primary: [number, number, number] = [27, 107, 74];
  const mutedText: [number, number, number] = [71, 85, 105];

  doc.setFillColor(...primary);
  doc.rect(0, 0, pageWidth, 6, 'F');

  let y = 18;
  doc.setFillColor(231, 243, 238);
  doc.roundedRect(marginX, y - 5, 13, 13, 2.5, 2.5, 'F');
  doc.setFillColor(...primary);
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

  doc.setDrawColor(...primary);
  doc.setLineWidth(0.9);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.3);
  doc.line(marginX, y + 1.4, pageWidth - marginX, y + 1.4);
  return y + 13;
}

function drawDoctorSignature(
  doc: jsPDF,
  settings: ClinicSettings,
  tanggalSuratISO: string,
  namaDokter: string,
  noSipDokter: string,
  marginX: number,
  pageWidth: number,
  yStart: number,
  label = 'Dokter Pemeriksa,'
) {
  const darkText: [number, number, number] = [15, 23, 42];
  const mutedText: [number, number, number] = [71, 85, 105];
  const lightBorder: [number, number, number] = [203, 213, 225];
  const sigX = pageWidth - marginX - 70;
  let y = yStart;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...darkText);
  doc.text(formatLongDateID(tanggalSuratISO), sigX, y);
  y += 5.2;
  doc.text(label, sigX, y);
  y += 4.8;
  doc.setFont('helvetica', 'bold');
  doc.text(settings.nama || 'Griya Medistra', sigX, y);
  y += 24;

  doc.setDrawColor(...lightBorder);
  doc.setLineWidth(0.3);
  doc.line(sigX, y - 3.5, pageWidth - marginX, y - 3.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkText);
  doc.text(namaDokter.trim() || 'dr. Pemeriksa', sigX, y);
  if (noSipDokter.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...mutedText);
    doc.text(noSipDokter.trim(), sigX, y + 4.8);
  }
}

function drawFooter(
  doc: jsPDF,
  text: string,
  marginX: number,
  pageWidth: number,
  pageHeight: number
) {
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(text, pageWidth / 2, pageHeight - 9.5, { align: 'center' });
}

export function exportSuratSehatPdf(
  settings: ClinicSettings,
  data: HealthyCertificateData
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 22;
  const contentWidth = pageWidth - marginX * 2;
  const primary: [number, number, number] = [27, 107, 74];
  const darkText: [number, number, number] = [15, 23, 42];
  const mutedText: [number, number, number] = [71, 85, 105];

  let y = drawLetterhead(doc, settings, marginX, contentWidth, pageWidth);

  // Judul
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('SURAT KETERANGAN SEHAT', pageWidth / 2, y, { align: 'center' });
  const titleW = doc.getTextWidth('SURAT KETERANGAN SEHAT');
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - titleW) / 2, y + 1.2, (pageWidth + titleW) / 2, y + 1.2);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...mutedText);
  doc.text(`Nomor: ${data.nomorSurat || '-'}`, pageWidth / 2, y, { align: 'center' });
  y += 11;

  // Pembuka
  doc.setTextColor(...darkText);
  doc.setFontSize(10.2);
  const opening = `Yang bertanda tangan di bawah ini, dokter pemeriksa pada ${settings.nama || 'Griya Medistra'}, menerangkan bahwa telah memeriksa kesehatan dari:`;
  const openingLines = doc.splitTextToSize(opening, contentWidth);
  doc.text(openingLines, marginX, y);
  y += openingLines.length * 5.6 + 4;

  // Identitas pasien
  const p = data.patient;
  const labelX = marginX + 6;
  const colonX = marginX + 48;
  const valueX = marginX + 52;
  const valueW = pageWidth - marginX - valueX - 4;

  const idRows: Array<[string, string, boolean?]> = [
    ['Nama Lengkap', p.nama || '-', true],
    ['No. Rekam Medis', p.noRM || '-'],
    ['NIK', p.nik || '-'],
    ['Umur / Jenis Kelamin', `${p.umur || '-'} / ${p.jk || '-'}`],
    ['Golongan Darah', p.golDarah || '-'],
    ['Alamat', p.alamat || '-'],
  ];

  for (const [label, value, isBold] of idRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...mutedText);
    doc.text(label, labelX, y);
    doc.text(':', colonX, y);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setTextColor(...darkText);
    const wrapped = doc.splitTextToSize(value, valueW);
    doc.text(wrapped, valueX, y);
    y += Math.max(6.8, wrapped.length * 5 + 1.8);
  }

  y += 5;

  // Kotak hasil pemeriksaan fisik
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, 29, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...primary);
  doc.text('Hasil Pemeriksaan Fisik Ringkas', marginX + 5, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.6);
  doc.setTextColor(...darkText);
  const col2X = marginX + contentWidth / 2 + 2;
  doc.text(`Tekanan Darah  :  ${data.tensi || '-'}`, marginX + 5, y + 13.5);
  doc.text(`Denyut Nadi    :  ${data.nadi ? `${data.nadi} x/menit` : '-'}`, col2X, y + 13.5);
  doc.text(`Tinggi Badan   :  ${data.tb ? `${data.tb} cm` : '-'}`, marginX + 5, y + 20);
  doc.text(`Berat Badan    :  ${data.bb ? `${data.bb} kg` : '-'}`, col2X, y + 20);
  doc.text(`Tes Buta Warna :  ${data.butaWarna}`, marginX + 5, y + 26);

  y += 37;

  // Kesimpulan
  doc.setFillColor(231, 243, 238);
  doc.setDrawColor(...primary);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, contentWidth, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.6);
  doc.setTextColor(...primary);
  doc.text('Kesimpulan Pemeriksaan:', marginX + 5, y + 6.2);
  doc.setFontSize(11);
  doc.setTextColor(...darkText);
  doc.text(
    `Yang bersangkutan dinyatakan: ${data.kesimpulan}`,
    marginX + 5,
    y + 12.2
  );
  y += 23;

  // Keperluan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...darkText);
  const keperluanText = data.keperluan.trim()
    ? `Surat keterangan sehat ini dibuat untuk keperluan: ${data.keperluan.trim()}.`
    : 'Surat keterangan sehat ini dibuat atas permintaan yang bersangkutan untuk dipergunakan sebagaimana mestinya.';
  const kepLines = doc.splitTextToSize(keperluanText, contentWidth);
  doc.text(kepLines, marginX, y);
  y += kepLines.length * 5.6 + 4;

  if (data.catatan.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(...mutedText);
    const noteLines = doc.splitTextToSize(`Catatan: ${data.catatan.trim()}`, contentWidth);
    doc.text(noteLines, marginX, y);
    y += noteLines.length * 5 + 4;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...darkText);
  const closingLines = doc.splitTextToSize(
    'Demikian surat keterangan ini dibuat dengan sebenarnya berdasarkan hasil pemeriksaan pada tanggal tersebut.',
    contentWidth
  );
  doc.text(closingLines, marginX, y);
  y += closingLines.length * 5.6 + 14;

  if (y + 42 > pageHeight - 18) {
    doc.addPage();
    y = 24;
  }

  drawDoctorSignature(
    doc,
    settings,
    data.tanggalSuratISO,
    data.namaDokter,
    data.noSipDokter,
    marginX,
    pageWidth,
    y
  );

  drawFooter(
    doc,
    `Surat keterangan sehat — ${settings.nama || 'Griya Medistra'} — No. RM ${p.noRM}`,
    marginX,
    pageWidth,
    pageHeight
  );

  const fileName = `Surat_Sehat_${sanitizeFileSegment(p.noRM)}_${sanitizeFileSegment(p.nama)}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function exportSuratRujukanPdf(
  settings: ClinicSettings,
  data: ReferralLetterData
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
  const primary: [number, number, number] = [27, 107, 74];
  const darkText: [number, number, number] = [15, 23, 42];
  const mutedText: [number, number, number] = [71, 85, 105];

  let y = drawLetterhead(doc, settings, marginX, contentWidth, pageWidth);

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  // Judul
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('SURAT RUJUKAN MEDIS', pageWidth / 2, y, { align: 'center' });
  const titleW = doc.getTextWidth('SURAT RUJUKAN MEDIS');
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - titleW) / 2, y + 1.2, (pageWidth + titleW) / 2, y + 1.2);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...mutedText);
  doc.text(`Nomor: ${data.nomorSurat || '-'}`, pageWidth / 2, y, { align: 'center' });
  y += 10;

  // Tujuan Rujukan
  doc.setFontSize(9.8);
  doc.setTextColor(...darkText);
  doc.text('Kepada Yth.', marginX, y);
  doc.text(formatLongDateID(data.tanggalSuratISO), pageWidth - marginX, y, {
    align: 'right',
  });
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Dokter / Sejawat ${data.poliTujuan.trim() ? `Poli ${data.poliTujuan.trim()}` : 'Pemeriksa'}`,
    marginX,
    y
  );
  y += 5;
  doc.text(data.tujuanFaskes.trim() || 'Rumah Sakit / Fasilitas Kesehatan Tujuan', marginX, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.text('Di tempat', marginX, y);
  y += 9;

  doc.text('Dengan hormat,', marginX, y);
  y += 5.5;
  const opening = `Bersama surat ini, kami dari ${settings.nama || 'Griya Medistra'} mohon pemeriksaan dan penanganan lebih lanjut terhadap pasien berikut:`;
  const openingLines = doc.splitTextToSize(opening, contentWidth);
  doc.text(openingLines, marginX, y);
  y += openingLines.length * 5.2 + 4;

  // Identitas Pasien
  const p = data.patient;
  const labelX = marginX + 4;
  const colonX = marginX + 46;
  const valueX = marginX + 50;
  const valueW = pageWidth - marginX - valueX - 2;

  const idRows: Array<[string, string, boolean?]> = [
    ['Nama Lengkap', p.nama || '-', true],
    ['No. Rekam Medis', p.noRM || '-'],
    ['NIK', p.nik || '-'],
    ['Umur / Jenis Kelamin', `${p.umur || '-'} / ${p.jk || '-'}`],
    ['Gol. Darah / Alergi', `${p.golDarah || '-'} / ${p.alergi || 'Tidak ada catatan'}`],
    ['No. HP / WhatsApp', p.hp || '-'],
    ['Alamat', p.alamat || '-'],
  ];

  for (const [label, value, isBold] of idRows) {
    ensureSpace(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...mutedText);
    doc.text(label, labelX, y);
    doc.text(':', colonX, y);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setTextColor(
      label === 'Gol. Darah / Alergi' && p.alergi ? 185 : darkText[0],
      label === 'Gol. Darah / Alergi' && p.alergi ? 28 : darkText[1],
      label === 'Gol. Darah / Alergi' && p.alergi ? 28 : darkText[2]
    );
    const wrapped = doc.splitTextToSize(value, valueW);
    doc.text(wrapped, valueX, y);
    y += Math.max(6.2, wrapped.length * 4.8 + 1.4);
  }

  y += 4;

  // Kotak Ringkasan Klinis
  const clinicalItems: Array<[string, string]> = [
    ['Keluhan Utama', data.keluhanUtama.trim() || '-'],
    [
      'Tanda Vital',
      formatVitalSignsLine(
        {
          tensi: data.tensi,
          tb: data.tb,
          bb: data.bb,
          suhu: data.suhu,
          nadi: data.nadi,
          rr: data.rr,
          spo2: data.spo2,
          skalaNyeri: data.skalaNyeri,
        },
        true
      ),
    ],
    ['Diagnosa Sementara', data.diagnosaSementara.trim() || '-'],
    ['Terapi / Obat Sementara', data.terapiSementara.trim() || '-'],
    ['Alasan Rujukan', data.alasanRujukan.trim() || '-'],
  ];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...primary);
  doc.text('Ringkasan Klinis & Alasan Rujukan', marginX, y);
  y += 3.5;

  doc.setDrawColor(...primary);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5;

  for (const [label, value] of clinicalItems) {
    const valLines = doc.splitTextToSize(value, valueW);
    const rowH = Math.max(6.8, valLines.length * 4.8 + 2.2);
    ensureSpace(rowH + 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...mutedText);
    doc.text(label, labelX, y);
    doc.text(':', colonX, y);
    doc.setFont('helvetica', label === 'Diagnosa Sementara' ? 'bold' : 'normal');
    doc.setTextColor(...darkText);
    doc.text(valLines, valueX, y);
    y += rowH;
  }

  y += 5;
  ensureSpace(55);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...darkText);
  const closing =
    'Demikian surat rujukan ini kami sampaikan. Atas perhatian, pemeriksaan, serta kerja sama Sejawat, kami ucapkan terima kasih.';
  const closingLines = doc.splitTextToSize(closing, contentWidth);
  doc.text(closingLines, marginX, y);
  y += closingLines.length * 5.2 + 12;

  drawDoctorSignature(
    doc,
    settings,
    data.tanggalSuratISO,
    data.namaDokter,
    data.noSipDokter,
    marginX,
    pageWidth,
    y,
    'Salam sejawat, Dokter Perujuk,'
  );

  drawFooter(
    doc,
    `Surat rujukan medis — ${settings.nama || 'Griya Medistra'} — No. RM ${p.noRM}`,
    marginX,
    pageWidth,
    pageHeight
  );

  const fileName = `Surat_Rujukan_${sanitizeFileSegment(p.noRM)}_${sanitizeFileSegment(p.nama)}.pdf`;
  doc.save(fileName);
  return fileName;
}
