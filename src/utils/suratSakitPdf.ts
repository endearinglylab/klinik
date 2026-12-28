import { jsPDF } from 'jspdf';
import { ClinicSettings, Patient, SickLeaveLetterData } from '../types';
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

export function addDaysToISO(isoStr: string, daysToAdd: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoStr)
    ? (() => {
        const [y, m, d] = isoStr.split('-').map(Number);
        return new Date(y, m - 1, d);
      })()
    : new Date();
  base.setDate(base.getDate() + daysToAdd);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
}

export function diffDaysInclusiveISO(startISO: string, endISO: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startISO) || !/^\d{4}-\d{2}-\d{2}$/.test(endISO)) {
    return 1;
  }
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  const diff = Math.floor((endMs - startMs) / 86_400_000) + 1;
  return Math.max(1, diff);
}

const SATUAN = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
];

export function numberToTerbilang(n: number): string {
  const num = Math.max(0, Math.floor(n));
  if (num < 12) return SATUAN[num];
  if (num < 20) return `${SATUAN[num - 10]} belas`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const rem = num % 10;
    return `${SATUAN[tens]} puluh${rem ? ` ${SATUAN[rem]}` : ''}`;
  }
  if (num < 200) {
    const rem = num - 100;
    return `seratus${rem ? ` ${numberToTerbilang(rem)}` : ''}`;
  }
  if (num < 1000) {
    const hundreds = Math.floor(num / 100);
    const rem = num % 100;
    return `${SATUAN[hundreds]} ratus${rem ? ` ${numberToTerbilang(rem)}` : ''}`;
  }
  return String(num);
}

export function getDefaultNomorSuratSakit(
  patient: Patient,
  tanggalSuratISO: string,
  namaKlinik: string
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
  return `${padded}/SKS/${initials}/${ROMAN_MONTHS[monthIdx]}/${year}`;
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

export function exportSuratSakitPdf(
  settings: ClinicSettings,
  data: SickLeaveLetterData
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
  const lightBorder: [number, number, number] = [203, 213, 225];

  let y = 0;

  // Aksen hijau atas
  doc.setFillColor(...primary);
  doc.rect(0, 0, pageWidth, 6, 'F');

  // Kop Surat
  y = 18;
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

  // Garis ganda kop surat
  doc.setDrawColor(...primary);
  doc.setLineWidth(0.9);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.3);
  doc.line(marginX, y + 1.4, pageWidth - marginX, y + 1.4);
  y += 14;

  // Judul surat
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('SURAT KETERANGAN SAKIT', pageWidth / 2, y, { align: 'center' });
  const titleW = doc.getTextWidth('SURAT KETERANGAN SAKIT');
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - titleW) / 2, y + 1.2, (pageWidth + titleW) / 2, y + 1.2);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...mutedText);
  doc.text(`Nomor: ${data.nomorSurat || '-'}`, pageWidth / 2, y, { align: 'center' });
  y += 12;

  // Pembuka
  doc.setTextColor(...darkText);
  doc.setFontSize(10.2);
  const opening = `Yang bertanda tangan di bawah ini, dokter pemeriksa pada ${settings.nama || 'Griya Medistra'}, menerangkan bahwa:`;
  const openingLines = doc.splitTextToSize(opening, contentWidth);
  doc.text(openingLines, marginX, y);
  y += openingLines.length * 5.6 + 5;

  // Identitas pasien
  const p = data.patient;
  const labelX = marginX + 6;
  const colonX = marginX + 48;
  const valueX = marginX + 52;
  const valueW = pageWidth - marginX - valueX - 4;

  const rows: Array<[string, string, boolean?]> = [
    ['Nama Lengkap', p.nama || '-', true],
    ['No. Rekam Medis', p.noRM || '-'],
    ['NIK', p.nik || '-'],
    ['Umur / Jenis Kelamin', `${p.umur || '-'} / ${p.jk || '-'}`],
  ];
  if (data.pekerjaan.trim()) {
    rows.push(['Pekerjaan / Instansi', data.pekerjaan.trim()]);
  }
  rows.push(['Alamat', p.alamat || '-']);
  if (data.tampilkanDiagnosa && data.diagnosa.trim()) {
    rows.push(['Diagnosa / Keterangan', data.diagnosa.trim()]);
  }

  for (const [label, value, isBold] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...mutedText);
    doc.text(label, labelX, y);
    doc.text(':', colonX, y);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setTextColor(...darkText);
    const wrapped = doc.splitTextToSize(value, valueW);
    doc.text(wrapped, valueX, y);
    y += Math.max(7, wrapped.length * 5.2 + 2);
  }

  y += 6;

  // Paragraf keterangan istirahat sakit
  const hari = Math.max(1, Math.floor(data.jumlahHari || 1));
  const terbilang = numberToTerbilang(hari);
  const startLabel = formatLongDateID(data.dariTanggalISO);
  const endLabel = formatLongDateID(data.sampaiTanggalISO);

  const statement = `Berdasarkan hasil pemeriksaan kesehatan yang telah dilakukan, yang bersangkutan saat ini dalam keadaan sakit sehingga perlu beristirahat selama ${hari} (${terbilang}) hari, terhitung mulai tanggal ${startLabel} sampai dengan tanggal ${endLabel}.`;
  const statementLines = doc.splitTextToSize(statement, contentWidth);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...darkText);
  doc.text(statementLines, marginX, y);
  y += statementLines.length * 5.6 + 6;

  // Kotak ringkasan masa istirahat
  doc.setFillColor(231, 243, 238);
  doc.setDrawColor(...primary);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, contentWidth, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...primary);
  doc.text('Masa Istirahat Sakit', marginX + 5, y + 6.2);
  doc.setTextColor(...darkText);
  doc.text(
    `${hari} (${terbilang}) hari — ${startLabel} s.d. ${endLabel}`,
    marginX + 5,
    y + 11.8
  );
  y += 23;

  if (data.catatan.trim()) {
    const noteLines = doc.splitTextToSize(`Catatan: ${data.catatan.trim()}`, contentWidth);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(...mutedText);
    doc.text(noteLines, marginX, y);
    y += noteLines.length * 5 + 5;
  }

  // Penutup
  const closing =
    'Demikian surat keterangan sakit ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.';
  const closingLines = doc.splitTextToSize(closing, contentWidth);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...darkText);
  doc.text(closingLines, marginX, y);
  y += closingLines.length * 5.6 + 16;

  // Blok tanda tangan dokter
  const sigX = pageWidth - marginX - 70;
  doc.setFontSize(9.8);
  doc.text(formatLongDateID(data.tanggalSuratISO), sigX, y);
  y += 5.5;
  doc.text('Dokter Pemeriksa,', sigX, y);
  y += 4.8;
  doc.setFont('helvetica', 'bold');
  doc.text(settings.nama || 'Griya Medistra', sigX, y);
  y += 26;

  doc.setDrawColor(...lightBorder);
  doc.setLineWidth(0.3);
  doc.line(sigX, y - 3.5, pageWidth - marginX, y - 3.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkText);
  doc.text(data.namaDokter.trim() || 'dr. Pemeriksa', sigX, y);
  if (data.noSipDokter.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...mutedText);
    doc.text(data.noSipDokter.trim(), sigX, y + 4.8);
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Surat keterangan sakit — ${settings.nama || 'Griya Medistra'} — No. RM ${p.noRM}`,
    pageWidth / 2,
    pageHeight - 9.5,
    { align: 'center' }
  );

  const fileName = `Surat_Sakit_${sanitizeFileSegment(p.noRM)}_${sanitizeFileSegment(p.nama)}.pdf`;
  doc.save(fileName);
  return fileName;
}
