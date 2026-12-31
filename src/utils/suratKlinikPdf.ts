import { jsPDF } from 'jspdf';
import {
  ClinicSettings,
  HealthyCertificateData,
  InformedConsentData,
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

export function getDefaultNomorInformedConsent(
  patient: Patient,
  tanggalSuratISO: string,
  namaKlinik: string
): string {
  return buildLetterNumber(patient, tanggalSuratISO, namaKlinik, 'IC');
}

export function getConsentTemplateForProcedure(namaTindakan: string, kategori?: string): {
  tujuanIndikasi: string;
  prosedurTataCara: string;
  risikoKomplikasi: string;
  alternatif: string;
} {
  const lower = (namaTindakan || '').toLowerCase();
  const kat = (kategori || '').toLowerCase();

  if (lower.includes('infus')) {
    return {
      tujuanIndikasi: 'Memenuhi kebutuhan cairan tubuh dan/atau pemberian obat melalui jalur intravena.',
      prosedurTataCara: 'Desinfeksi kulit, pemasangan jarum/kateter intravena pada pembuluh darah vena, fiksasi, dan pengaturan tetesan cairan.',
      risikoKomplikasi: 'Nyeri ringan, memar, bengkak/infiltrasi lokal, flebitis (radang pembuluh darah), atau reaksi alergi obat/cairan.',
      alternatif: 'Pemberian cairan dan obat secara oral sesuai kondisi klinis pasien.',
    };
  }
  if (lower.includes('luka') || lower.includes('perban') || lower.includes('jahit')) {
    return {
      tujuanIndikasi: 'Membersihkan luka, mencegah infeksi, serta mempercepat proses penyembuhan jaringan.',
      prosedurTataCara: 'Pencucian luka dengan cairan antiseptik/NaCl steril, pembersihan jaringan mati bila perlu, serta penutupan dengan kassa/perban steril.',
      risikoKomplikasi: 'Rasa perih sementara, perdarahan ringan, iritasi kulit terhadap antiseptik/plester, atau infeksi sekunder bila perawatan di rumah tidak higienis.',
      alternatif: 'Perawatan luka di fasilitas kesehatan lain atau rujukan bila luka luas/dalam.',
    };
  }
  if (lower.includes('bekam') || kat.includes('terapi')) {
    return {
      tujuanIndikasi: 'Terapi komplementer untuk membantu mengurangi keluhan nyeri otot, pegal, atau relaksasi tubuh.',
      prosedurTataCara: 'Desinfeksi area kulit, pemasangan kop bekam sesuai titik terapi, sayatan/tusukan steril tipis (bila bekam basah), pembersihan, dan perawatan pasca-tindakan.',
      risikoKomplikasi: 'Bekas kemerahan/memar sementara, nyeri ringan, pusing sementara, atau iritasi/infeksi ringan bila kebersihan area tidak terjaga.',
      alternatif: 'Terapi obat oral/topikal, fisioterapi, atau istirahat dan kompres hangat.',
    };
  }
  if (lower.includes('nebulizer') || lower.includes('uap')) {
    return {
      tujuanIndikasi: 'Mengencerkan dahak dan melegakan saluran napas yang menyempit.',
      prosedurTataCara: 'Pasien menghirup uap obat melalui masker/mouthpiece nebulizer selama ±10–15 menit dalam posisi duduk santai.',
      risikoKomplikasi: 'Jantung berdebar ringan, gemetar sementara, mulut terasa kering, atau iritasi tenggorokan.',
      alternatif: 'Obat bronkodilator/mukolitik oral atau inhaler sesuai resep dokter.',
    };
  }
  if (kat.includes('lab') || lower.includes('cek ')) {
    return {
      tujuanIndikasi: `Mengetahui nilai pemeriksaan ${namaTindakan || 'penunjang cepat'} guna membantu penegakan diagnosa dan evaluasi terapi.`,
      prosedurTataCara: 'Desinfeksi ujung jari dengan alkohol swab, pengambilan sampel darah kapiler menggunakan lancet steril sekali pakai, lalu pembacaan pada alat uji cepat.',
      risikoKomplikasi: 'Rasa nyeri sesaat saat penusukan, bercak memar kecil, atau perdarahan ringan di lokasi tusukan.',
      alternatif: 'Pemeriksaan laboratorium darah vena di laboratorium klinik/rumah sakit rujukan.',
    };
  }
  return {
    tujuanIndikasi: `Pelaksanaan tindakan ${namaTindakan || 'medis'} sesuai indikasi klinis untuk membantu diagnosis dan/atau penanganan keluhan pasien.`,
    prosedurTataCara: 'Persiapan pasien dan alat steril, desinfeksi area kerja, pelaksanaan tindakan sesuai standar operasional klinik, dan observasi pasca-tindakan.',
    risikoKomplikasi: 'Rasa tidak nyaman/nyeri ringan sementara, memar, iritasi lokal, reaksi alergi, atau risiko lain sesuai kondisi medis pasien.',
    alternatif: 'Terapi konservatif/observasi atau rujukan ke fasilitas kesehatan tingkat lanjut sesuai pertimbangan dokter.',
  };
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

export function exportInformedConsentPdf(
  settings: ClinicSettings,
  data: InformedConsentData
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2; // 174mm
  const footerReserved = 20; // bottom safe limit: 277mm
  const maxY = pageHeight - footerReserved;
  const contTopY = 20;

  const primary: [number, number, number] = [27, 107, 74];
  const danger: [number, number, number] = [185, 28, 28];
  const darkText: [number, number, number] = [15, 23, 42];
  const mutedText: [number, number, number] = [71, 85, 105];
  const borderCol: [number, number, number] = [203, 213, 225];
  const softBg: [number, number, number] = [241, 245, 249];
  const zebraBg: [number, number, number] = [248, 250, 252];
  const isAgreed = data.keputusan === 'SETUJU';
  const p = data.patient;

  let y = drawLetterhead(doc, settings, marginX, contentWidth, pageWidth);

  const addPageClean = () => {
    doc.addPage();
    y = contTopY;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > maxY) {
      addPageClean();
    }
  };

  const drawSectionHeader = (title: string, minFollowingSpace = 14) => {
    if (y + 7 + minFollowingSpace > maxY) {
      addPageClean();
    }
    doc.setFillColor(...softBg);
    doc.setDrawColor(...primary);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentWidth, 7, 'F');
    doc.setFillColor(...primary);
    doc.rect(marginX, y, 1.4, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...primary);
    doc.text(title, marginX + 4, y + 4.8);
    y += 7;
  };

  // Judul Resmi
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const titleText = `SURAT ${isAgreed ? 'PERSETUJUAN' : 'PENOLAKAN'} TINDAKAN MEDIS`;
  doc.text(titleText, pageWidth / 2, y, { align: 'center' });
  const titleW = doc.getTextWidth(titleText);
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - titleW) / 2, y + 1.2, (pageWidth + titleW) / 2, y + 1.2);
  y += 5.4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...(isAgreed ? primary : danger));
  doc.text('(INFORMED CONSENT)', pageWidth / 2, y, { align: 'center' });
  y += 6;

  // Bar Metadata Dokumen
  doc.setFillColor(...zebraBg);
  doc.setDrawColor(...borderCol);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, contentWidth, 8.5, 1.2, 1.2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...mutedText);
  doc.text('Nomor Surat :', marginX + 3, y + 5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkText);
  doc.text(data.nomorSurat || '-', marginX + 24, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedText);
  doc.text('Tanggal :', marginX + 94, y + 5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkText);
  doc.text(formatLongDateID(data.tanggalSuratISO), marginX + 109, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedText);
  const rmLabel = `RM: ${p.noRM || '-'}`;
  doc.text(rmLabel, pageWidth - marginX - 3, y + 5.5, { align: 'right' });
  y += 12.5;

  // Helper key-value table with borders (Sections I & III)
  const drawKvTable = (
    rows: Array<{ label: string; value: string; bold?: boolean; dangerText?: boolean }>
  ) => {
    const labelColW = 46;
    const valColW = contentWidth - labelColW;
    const padX = 3;
    const padY = 2.2;
    const lineH = 4.4;

    rows.forEach((row, idx) => {
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setFontSize(8.9);
      const valLines = doc.splitTextToSize(row.value || '-', valColW - padX * 2);
      const rowH = Math.max(7.2, valLines.length * lineH + padY * 2);

      if (y + rowH > maxY) {
        addPageClean();
      }

      if (idx % 2 === 1) {
        doc.setFillColor(...zebraBg);
        doc.rect(marginX, y, contentWidth, rowH, 'F');
      }
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.22);
      doc.rect(marginX, y, labelColW, rowH, 'S');
      doc.rect(marginX + labelColW, y, valColW, rowH, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...mutedText);
      doc.text(row.label, marginX + padX, y + padY + 3.2);

      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setFontSize(8.9);
      doc.setTextColor(...(row.dangerText ? danger : darkText));
      doc.text(valLines, marginX + labelColW + padX, y + padY + 3.2);

      y += rowH;
    });
  };

  // I. IDENTITAS PASIEN
  drawSectionHeader('I. IDENTITAS PASIEN', 18);
  drawKvTable([
    { label: 'Nama Lengkap', value: p.nama || '-', bold: true },
    { label: 'No. RM / NIK', value: `${p.noRM || '-'}  /  ${p.nik || '-'}` },
    { label: 'Umur / Jenis Kelamin', value: `${p.umur || '-'}  /  ${p.jk || '-'}` },
    {
      label: 'Gol. Darah / Alergi',
      value: `${p.golDarah || '-'}  /  ${p.alergi || 'Tidak ada catatan alergi'}`,
      bold: Boolean(p.alergi),
      dangerText: Boolean(p.alergi),
    },
    { label: 'Alamat Lengkap', value: p.alamat || '-' },
  ]);
  y += 5;

  // II. PEMBERIAN INFORMASI TINDAKAN MEDIS (Formal 4-Column Multi-Page Table)
  const colNoW = 9;
  const colJenisW = 39;
  const colParafW = 19;
  const colIsiW = contentWidth - colNoW - colJenisW - colParafW; // 107mm

  const drawInfoTableHeader = (continued = false) => {
    if (continued) {
      drawSectionHeader('II. PEMBERIAN INFORMASI TINDAKAN MEDIS (lanjutan)', 14);
    } else {
      drawSectionHeader('II. PEMBERIAN INFORMASI TINDAKAN MEDIS', 18);
    }
    const headerH = 7;
    doc.setFillColor(231, 243, 238);
    doc.setDrawColor(...borderCol);
    doc.setLineWidth(0.25);
    doc.rect(marginX, y, colNoW, headerH, 'FD');
    doc.rect(marginX + colNoW, y, colJenisW, headerH, 'FD');
    doc.rect(marginX + colNoW + colJenisW, y, colIsiW, headerH, 'FD');
    doc.rect(marginX + colNoW + colJenisW + colIsiW, y, colParafW, headerH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...primary);
    doc.text('No', marginX + colNoW / 2, y + 4.7, { align: 'center' });
    doc.text('Jenis Informasi', marginX + colNoW + 2.5, y + 4.7);
    doc.text('Isi Penjelasan / Keterangan', marginX + colNoW + colJenisW + 2.5, y + 4.7);
    doc.text('Paraf', marginX + contentWidth - colParafW / 2, y + 4.7, { align: 'center' });
    y += headerH;
  };

  const infoItems: Array<{ no: string; label: string; value: string; bold?: boolean }> = [
    { no: '1', label: 'Tindakan Medis', value: data.namaTindakan.trim() || '-', bold: true },
    { no: '2', label: 'Diagnosis / Dasar Medis', value: data.diagnosis.trim() || '-' },
    { no: '3', label: 'Tujuan & Indikasi', value: data.tujuanIndikasi.trim() || '-' },
    { no: '4', label: 'Tata Cara / Prosedur', value: data.prosedurTataCara.trim() || '-' },
    { no: '5', label: 'Risiko & Komplikasi', value: data.risikoKomplikasi.trim() || '-' },
    { no: '6', label: 'Alternatif Tindakan', value: data.alternatif.trim() || '-' },
  ];
  if (data.catatan.trim()) {
    infoItems.push({ no: '7', label: 'Catatan Tambahan', value: data.catatan.trim() });
  }

  drawInfoTableHeader(false);

  const cellPadX = 2.6;
  const cellPadY = 2.4;
  const lineHeight = 4.45;

  infoItems.forEach((item, idx) => {
    doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
    doc.setFontSize(8.8);
    const wrappedVal: string[] = doc.splitTextToSize(item.value, colIsiW - cellPadX * 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    const wrappedLabel: string[] = doc.splitTextToSize(item.label, colJenisW - cellPadX * 2);

    const minLabelH = wrappedLabel.length * 4.1 + cellPadY * 2;
    const totalFullH = Math.max(8.2, minLabelH, wrappedVal.length * lineHeight + cellPadY * 2);

    // If the entire row fits on current page, draw cleanly in one piece
    if (y + totalFullH <= maxY) {
      if (idx % 2 === 1) {
        doc.setFillColor(...zebraBg);
        doc.rect(marginX, y, contentWidth, totalFullH, 'F');
      }
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.22);
      doc.rect(marginX, y, colNoW, totalFullH, 'S');
      doc.rect(marginX + colNoW, y, colJenisW, totalFullH, 'S');
      doc.rect(marginX + colNoW + colJenisW, y, colIsiW, totalFullH, 'S');
      doc.rect(marginX + colNoW + colJenisW + colIsiW, y, colParafW, totalFullH, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...mutedText);
      doc.text(item.no, marginX + colNoW / 2, y + cellPadY + 3.2, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...darkText);
      doc.text(wrappedLabel, marginX + colNoW + cellPadX, y + cellPadY + 3.2);

      doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...darkText);
      doc.text(wrappedVal, marginX + colNoW + colJenisW + cellPadX, y + cellPadY + 3.2);

      y += totalFullH;
      return;
    }

    // Row does not fit in remaining space: if row fits on a fresh page, move it intact
    const usablePageH = maxY - (contTopY + 14);
    if (totalFullH <= usablePageH) {
      addPageClean();
      drawInfoTableHeader(true);
      if (idx % 2 === 1) {
        doc.setFillColor(...zebraBg);
        doc.rect(marginX, y, contentWidth, totalFullH, 'F');
      }
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.22);
      doc.rect(marginX, y, colNoW, totalFullH, 'S');
      doc.rect(marginX + colNoW, y, colJenisW, totalFullH, 'S');
      doc.rect(marginX + colNoW + colJenisW, y, colIsiW, totalFullH, 'S');
      doc.rect(marginX + colNoW + colJenisW + colIsiW, y, colParafW, totalFullH, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...mutedText);
      doc.text(item.no, marginX + colNoW / 2, y + cellPadY + 3.2, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...darkText);
      doc.text(wrappedLabel, marginX + colNoW + cellPadX, y + cellPadY + 3.2);

      doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...darkText);
      doc.text(wrappedVal, marginX + colNoW + colJenisW + cellPadX, y + cellPadY + 3.2);

      y += totalFullH;
      return;
    }

    // Very long row (>1 full page): split smoothly line-by-line across pages
    let lineIdx = 0;
    let partNum = 0;
    while (lineIdx < wrappedVal.length) {
      const availH = maxY - y;
      const maxLinesHere = Math.floor((availH - cellPadY * 2) / lineHeight);
      if (maxLinesHere < 2) {
        addPageClean();
        drawInfoTableHeader(true);
        continue;
      }

      const slice = wrappedVal.slice(lineIdx, lineIdx + maxLinesHere);
      const isFirstPart = partNum === 0;
      const partLabel = isFirstPart
        ? wrappedLabel
        : doc.splitTextToSize(`${item.label} (lanj.)`, colJenisW - cellPadX * 2);
      const sliceH = Math.max(
        partLabel.length * 4.1 + cellPadY * 2,
        slice.length * lineHeight + cellPadY * 2
      );

      if (idx % 2 === 1) {
        doc.setFillColor(...zebraBg);
        doc.rect(marginX, y, contentWidth, sliceH, 'F');
      }
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.22);
      doc.rect(marginX, y, colNoW, sliceH, 'S');
      doc.rect(marginX + colNoW, y, colJenisW, sliceH, 'S');
      doc.rect(marginX + colNoW + colJenisW, y, colIsiW, sliceH, 'S');
      doc.rect(marginX + colNoW + colJenisW + colIsiW, y, colParafW, sliceH, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...mutedText);
      doc.text(isFirstPart ? item.no : '↳', marginX + colNoW / 2, y + cellPadY + 3.2, {
        align: 'center',
      });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...darkText);
      doc.text(partLabel, marginX + colNoW + cellPadX, y + cellPadY + 3.2);

      doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...darkText);
      doc.text(slice, marginX + colNoW + colJenisW + cellPadX, y + cellPadY + 3.2);

      y += sliceH;
      lineIdx += slice.length;
      partNum += 1;

      if (lineIdx < wrappedVal.length) {
        addPageClean();
        drawInfoTableHeader(true);
      }
    }
  });

  // Note row under table for verification of information delivery
  ensureSpace(12);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(...mutedText);
  const ackLines = doc.splitTextToSize(
    'Dengan membubuhkan tanda tangan di bawah ini, pasien/keluarga menyatakan telah menerima dan memahami seluruh penjelasan di atas serta diberikan kesempatan untuk bertanya.',
    contentWidth - 2
  );
  doc.text(ackLines, marginX + 1, y + 4);
  y += ackLines.length * 3.8 + 5;

  // III. PERNYATAAN PERSETUJUAN / PENOLAKAN
  drawSectionHeader(`III. PERNYATAAN ${isAgreed ? 'PERSETUJUAN' : 'PENOLAKAN'}`, 24);
  y += 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.9);
  doc.setTextColor(...darkText);
  doc.text('Yang bertanda tangan di bawah ini:', marginX + 1, y + 2.5);
  y += 4.8;

  drawKvTable([
    { label: 'Nama Lengkap', value: data.pemberiNama.trim() || p.nama || '-', bold: true },
    { label: 'Hubungan dgn Pasien', value: data.pemberiHubungan.trim() || 'Diri Sendiri' },
    {
      label: 'Umur / NIK',
      value: `${data.pemberiUmur.trim() || '-'}  /  ${data.pemberiNik.trim() || '-'}`,
    },
    { label: 'Alamat Lengkap', value: data.pemberiAlamat.trim() || p.alamat || '-' },
  ]);

  y += 4;

  const statementText =
    'Setelah menerima dan memahami penjelasan dari dokter mengenai diagnosis, tujuan/indikasi, tata cara, risiko & komplikasi, serta alternatif tindakan medis di atas, dengan ini saya menyatakan secara sadar dan tanpa paksaan dari pihak mana pun bahwa saya:';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.9);
  const stmtLines = doc.splitTextToSize(statementText, contentWidth - 2);

  const boxText = `${isAgreed ? 'SETUJU' : 'MENOLAK'} dilakukan tindakan "${data.namaTindakan.trim() || '-'}" terhadap ${
    data.pemberiHubungan === 'Diri Sendiri'
      ? 'diri saya sendiri'
      : `pasien atas nama ${p.nama || '-'}`
  }.`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  const boxLines = doc.splitTextToSize(boxText, contentWidth - 12);
  const boxH = Math.max(14, boxLines.length * 5 + 7);

  const disclaimer =
    'Saya memahami bahwa segala bentuk tindakan medis memiliki risiko yang tidak selalu dapat diprediksi. Saya bertanggung jawab penuh atas keputusan yang saya ambil ini.';
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.2);
  const discLines = doc.splitTextToSize(disclaimer, contentWidth - 2);

  const statementBlockH =
    stmtLines.length * 4.4 + 3 + boxH + 3.5 + discLines.length * 3.9 + 4;
  ensureSpace(statementBlockH);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.9);
  doc.setTextColor(...darkText);
  doc.text(stmtLines, marginX + 1, y);
  y += stmtLines.length * 4.4 + 3;

  // Kotak Keputusan
  if (isAgreed) {
    doc.setFillColor(231, 243, 238);
    doc.setDrawColor(...primary);
  } else {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(...danger);
  }
  doc.setLineWidth(0.5);
  doc.roundedRect(marginX, y, contentWidth, boxH, 1.8, 1.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...(isAgreed ? primary : danger));
  const boxTextStartY = y + (boxH - boxLines.length * 4.6) / 2 + 3.5;
  doc.text(boxLines, pageWidth / 2, boxTextStartY, { align: 'center' });
  y += boxH + 3.5;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.2);
  doc.setTextColor(...mutedText);
  doc.text(discLines, marginX + 1, y);
  y += discLines.length * 3.9 + 7;

  // IV. TANDA TANGAN (Selalu utuh dalam 1 halaman agar tidak terpotong)
  const sigBlockH = 74;
  ensureSpace(sigBlockH);

  drawSectionHeader('IV. PENGESAHAN & TANDA TANGAN', 62);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...darkText);
  doc.text(
    `Ditetapkan pada tanggal ${formatLongDateID(data.tanggalSuratISO)}`,
    pageWidth - marginX,
    y,
    { align: 'right' }
  );
  y += 6.5;

  const colW = (contentWidth - 14) / 2;
  const leftX = marginX;
  const rightX = marginX + colW + 14;

  const drawSigBox = (
    x: number,
    topY: number,
    roleLabel: string,
    personName: string,
    sub?: string
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...mutedText);
    const roleLines = doc.splitTextToSize(roleLabel, colW - 4);
    doc.text(roleLines, x + colW / 2, topY, { align: 'center' });

    const lineY = topY + 20;
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.32);
    doc.line(x + 8, lineY, x + colW - 8, lineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.7);
    doc.setTextColor(...darkText);
    const nameLines = doc.splitTextToSize(
      personName || '( ............................ )',
      colW - 6
    );
    doc.text(nameLines[0], x + colW / 2, lineY + 4.4, { align: 'center' });

    if (sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...mutedText);
      doc.text(sub, x + colW / 2, lineY + 8, { align: 'center' });
    }
  };

  drawSigBox(
    leftX,
    y,
    `Yang Menyatakan (${data.pemberiHubungan || 'Pasien/Wali'}),`,
    data.pemberiNama.trim() || p.nama
  );
  drawSigBox(
    rightX,
    y,
    'Dokter Pelaksana / Pemberi Informasi,',
    data.namaDokter.trim() || 'dr. Pemeriksa',
    data.noSipDokter.trim() || undefined
  );
  y += 32;

  drawSigBox(leftX, y, 'Saksi Keluarga / Pasien,', data.saksiKeluarga.trim());
  drawSigBox(rightX, y, 'Saksi Klinik / Petugas,', data.saksiKlinik.trim());

  // Running Header (halaman 2+) & Footer Nomor Halaman (semua halaman)
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);

    if (i > 1) {
      // Slim brand accent bar & continuation header on pages 2..N
      doc.setFillColor(...primary);
      doc.rect(0, 0, pageWidth, 4, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...primary);
      doc.text(
        `SURAT ${isAgreed ? 'PERSETUJUAN' : 'PENOLAKAN'} TINDAKAN MEDIS — ${p.nama || '-'} (${p.noRM || '-'})`,
        marginX,
        11.5
      );
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...mutedText);
      doc.text(`No: ${data.nomorSurat || '-'}`, pageWidth - marginX, 11.5, {
        align: 'right',
      });
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.25);
      doc.line(marginX, 13.8, pageWidth - marginX, 13.8);
    }

    // Footer on every page
    doc.setDrawColor(...borderCol);
    doc.setLineWidth(0.22);
    doc.line(marginX, pageHeight - 13.5, pageWidth - marginX, pageHeight - 13.5);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Informed Consent — ${settings.nama || 'Griya Medistra'} — RM ${p.noRM || '-'}`,
      marginX,
      pageHeight - 9.2
    );
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 9.2,
      { align: 'right' }
    );
  }

  const fileName = `Informed_Consent_${sanitizeFileSegment(p.noRM)}_${sanitizeFileSegment(
    data.namaTindakan || 'tindakan'
  )}.pdf`;
  doc.save(fileName);
  return fileName;
}
