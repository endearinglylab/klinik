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

export const DEFAULT_IC_OPENING =
  'Saya selaku pasien atau orang tua pasien dengan penuh kesadaran tanpa adanya paksaan dari pihak manapun membuat pernyataan berobat yang dapat digunakan sebagai bukti hukum umum.';

export const DEFAULT_IC_POINTS: string[] = [
  'Saya meyakini bahwa kesembuhan semata-mata datang dari Allah SWT.',
  'Saya berikhtiar dan menerima tindakan pemeriksaan dan pengobatan yang dilakukan oleh pihak klinik / terapis klinik kepada diri saya.',
  'Saya bersedia mengikuti aturan / saran yang dianjurkan pihak klinik / terapis.',
  'Saya bertawakal kepada Allah SWT, ikhlas atas hasil pengobatan dan saya tidak akan menuntut secara hukum kepada pihak klinik / terapis.',
  'Perjanjian ini berlaku selamanya selama saya menjalani pengobatan.',
];

export const DEFAULT_IC_CLOSING =
  'Demikian surat pernyataan ini dibuat dengan sebenar-benarnya.\nSemoga Allah SWT yang Maha Penyembuh memberikan kesembuhan, kesabaran, & berkah kepada kita.';

export function extractClinicCity(info?: string): string {
  const txt = (info || '').trim();
  const known = ['Purbalingga', 'Purwokerto', 'Banyumas', 'Cilacap', 'Banjarnegara', 'Pemalang', 'Kebumen'];
  for (const city of known) {
    if (txt.toLowerCase().includes(city.toLowerCase())) return city;
  }
  return 'Purbalingga';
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
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2; // 170mm
  const footerReserved = 20;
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
  const showInfoTable = Boolean(data.tampilkanInfoTindakan);
  const kota = (data.kotaSurat || '').trim() || extractClinicCity(settings.info);
  const p = data.patient;

  const openingText = (data.pembukaPernyataan || '').trim() || DEFAULT_IC_OPENING;
  const statementPoints =
    Array.isArray(data.poinPernyataan) && data.poinPernyataan.some((s) => s.trim())
      ? data.poinPernyataan.map((s) => s.trim()).filter(Boolean)
      : DEFAULT_IC_POINTS;
  const closingText = (data.penutupPernyataan || '').trim() || DEFAULT_IC_CLOSING;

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
    doc.rect(marginX, y, contentWidth, 6.8, 'F');
    doc.setFillColor(...primary);
    doc.rect(marginX, y, 1.4, 6.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...primary);
    doc.text(title, marginX + 4, y + 4.7);
    y += 6.8;
  };

  // Judul Resmi
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const titleText = isAgreed
    ? 'SURAT PERNYATAAN BEROBAT'
    : 'SURAT PENOLAKAN TINDAKAN MEDIS';
  doc.text(titleText, pageWidth / 2, y, { align: 'center' });
  const titleW = doc.getTextWidth(titleText);
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - titleW) / 2, y + 1.2, (pageWidth + titleW) / 2, y + 1.2);
  y += 5.4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...(isAgreed ? primary : danger));
  doc.text(
    isAgreed
      ? '(INFORMED CONSENT / PERSETUJUAN TINDAKAN)'
      : '(INFORMED CONSENT / PENOLAKAN TINDAKAN)',
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 5.8;

  // Bar Metadata Dokumen
  doc.setFillColor(...zebraBg);
  doc.setDrawColor(...borderCol);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, contentWidth, 8.2, 1.2, 1.2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...mutedText);
  doc.text('Nomor :', marginX + 3, y + 5.3);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkText);
  doc.text(data.nomorSurat || '-', marginX + 16, y + 5.3);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedText);
  doc.text('Tanggal :', marginX + 90, y + 5.3);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkText);
  doc.text(formatLongDateID(data.tanggalSuratISO), marginX + 105, y + 5.3);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedText);
  doc.text(`RM: ${p.noRM || '-'}`, pageWidth - marginX - 3, y + 5.3, { align: 'right' });
  y += 12;

  // Helper key-value table with borders
  const drawKvTable = (
    rows: Array<{ label: string; value: string; bold?: boolean; dangerText?: boolean }>
  ) => {
    const labelColW = 46;
    const valColW = contentWidth - labelColW;
    const padX = 3;
    const padY = 2.0;
    const lineH = 4.35;

    rows.forEach((row, idx) => {
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setFontSize(8.9);
      const valLines = doc.splitTextToSize(row.value || '-', valColW - padX * 2);
      const rowH = Math.max(6.8, valLines.length * lineH + padY * 2);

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
      doc.setFontSize(8.6);
      doc.setTextColor(...mutedText);
      doc.text(row.label, marginX + padX, y + padY + 3.0);

      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setFontSize(8.9);
      doc.setTextColor(...(row.dangerText ? danger : darkText));
      doc.text(valLines, marginX + labelColW + padX, y + padY + 3.0);

      y += rowH;
    });
  };

  // Identitas Pasien & Pemberi Pernyataan
  drawSectionHeader('I. IDENTITAS PASIEN & PEMBERI PERNYATAAN', 24);
  const idRows: Array<{ label: string; value: string; bold?: boolean; dangerText?: boolean }> = [
    { label: 'Nama Pasien', value: p.nama || '-', bold: true },
    { label: 'No. RM / NIK', value: `${p.noRM || '-'}  /  ${p.nik || '-'}` },
    { label: 'Umur / Jenis Kelamin', value: `${p.umur || '-'}  /  ${p.jk || '-'}` },
    {
      label: 'Gol. Darah / Alergi',
      value: `${p.golDarah || '-'}  /  ${p.alergi || 'Tidak ada catatan alergi'}`,
      bold: Boolean(p.alergi),
      dangerText: Boolean(p.alergi),
    },
    { label: 'Alamat', value: p.alamat || '-' },
  ];
  if (data.namaTindakan.trim()) {
    idRows.push({
      label: 'Tindakan / Pemeriksaan',
      value: data.namaTindakan.trim(),
      bold: true,
    });
  }
  const giverName = data.pemberiNama.trim() || p.nama || '-';
  const giverRel = data.pemberiHubungan.trim() || 'Diri Sendiri';
  if (giverRel !== 'Diri Sendiri' || giverName !== (p.nama || '-')) {
    idRows.push({
      label: 'Pemberi Pernyataan',
      value: `${giverName} (${giverRel})${data.pemberiUmur.trim() ? `, ${data.pemberiUmur.trim()}` : ''}${data.pemberiNik.trim() ? `, NIK: ${data.pemberiNik.trim()}` : ''}`,
    });
  }
  drawKvTable(idRows);
  y += 5;

  // Opsional II. Tabel Rincian Informasi Tindakan Medis (multi-page capable)
  if (showInfoTable) {
    const colNoW = 9;
    const colJenisW = 38;
    const colParafW = 18;
    const colIsiW = contentWidth - colNoW - colJenisW - colParafW;

    const drawInfoTableHeader = (continued = false) => {
      drawSectionHeader(
        continued
          ? 'II. RINCIAN INFORMASI TINDAKAN MEDIS (lanjutan)'
          : 'II. RINCIAN INFORMASI TINDAKAN MEDIS',
        16
      );
      const headerH = 6.8;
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
      doc.text('No', marginX + colNoW / 2, y + 4.6, { align: 'center' });
      doc.text('Jenis Informasi', marginX + colNoW + 2.5, y + 4.6);
      doc.text('Isi Penjelasan / Keterangan', marginX + colNoW + colJenisW + 2.5, y + 4.6);
      doc.text('Paraf', marginX + contentWidth - colParafW / 2, y + 4.6, { align: 'center' });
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
    const cellPadY = 2.2;
    const lineHeight = 4.4;

    const drawInfoRow = (
      noTxt: string,
      labelLines: string[],
      valLines: string[],
      bold: boolean,
      zebra: boolean,
      rowH: number
    ) => {
      if (zebra) {
        doc.setFillColor(...zebraBg);
        doc.rect(marginX, y, contentWidth, rowH, 'F');
      }
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.22);
      doc.rect(marginX, y, colNoW, rowH, 'S');
      doc.rect(marginX + colNoW, y, colJenisW, rowH, 'S');
      doc.rect(marginX + colNoW + colJenisW, y, colIsiW, rowH, 'S');
      doc.rect(marginX + colNoW + colJenisW + colIsiW, y, colParafW, rowH, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(...mutedText);
      doc.text(noTxt, marginX + colNoW / 2, y + cellPadY + 3.1, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      doc.setTextColor(...darkText);
      doc.text(labelLines, marginX + colNoW + cellPadX, y + cellPadY + 3.1);

      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...darkText);
      doc.text(valLines, marginX + colNoW + colJenisW + cellPadX, y + cellPadY + 3.1);
      y += rowH;
    };

    infoItems.forEach((item, idx) => {
      doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
      doc.setFontSize(8.7);
      const wrappedVal: string[] = doc.splitTextToSize(item.value, colIsiW - cellPadX * 2);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      const wrappedLabel: string[] = doc.splitTextToSize(item.label, colJenisW - cellPadX * 2);

      const minLabelH = wrappedLabel.length * 4.0 + cellPadY * 2;
      const totalFullH = Math.max(8, minLabelH, wrappedVal.length * lineHeight + cellPadY * 2);

      if (y + totalFullH <= maxY) {
        drawInfoRow(item.no, wrappedLabel, wrappedVal, Boolean(item.bold), idx % 2 === 1, totalFullH);
        return;
      }
      const usablePageH = maxY - (contTopY + 14);
      if (totalFullH <= usablePageH) {
        addPageClean();
        drawInfoTableHeader(true);
        drawInfoRow(item.no, wrappedLabel, wrappedVal, Boolean(item.bold), idx % 2 === 1, totalFullH);
        return;
      }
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
        const isFirst = partNum === 0;
        const partLabel = isFirst
          ? wrappedLabel
          : doc.splitTextToSize(`${item.label} (lanj.)`, colJenisW - cellPadX * 2);
        const sliceH = Math.max(
          partLabel.length * 4.0 + cellPadY * 2,
          slice.length * lineHeight + cellPadY * 2
        );
        drawInfoRow(isFirst ? item.no : '↳', partLabel, slice, Boolean(item.bold), idx % 2 === 1, sliceH);
        lineIdx += slice.length;
        partNum += 1;
        if (lineIdx < wrappedVal.length) {
          addPageClean();
          drawInfoTableHeader(true);
        }
      }
    });
    y += 5;
  }

  // Pernyataan Berobat (sesuai format tulisan tangan)
  const statementSecTitle = showInfoTable
    ? `III. PERNYATAAN ${isAgreed ? 'BEROBAT / PERSETUJUAN' : 'PENOLAKAN'}`
    : `II. PERNYATAAN ${isAgreed ? 'BEROBAT / PERSETUJUAN' : 'PENOLAKAN'}`;
  drawSectionHeader(statementSecTitle, 28);
  y += 4;

  if (!isAgreed) {
    const rejectText = `MENOLAK dilakukan tindakan "${data.namaTindakan.trim() || '-'}" terhadap ${
      giverRel === 'Diri Sendiri' ? 'diri saya sendiri' : `pasien atas nama ${p.nama || '-'}`
    }.`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    const rejLines = doc.splitTextToSize(rejectText, contentWidth - 12);
    const rejH = Math.max(13, rejLines.length * 4.8 + 6);
    ensureSpace(rejH + 4);
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(...danger);
    doc.setLineWidth(0.5);
    doc.roundedRect(marginX, y, contentWidth, rejH, 1.8, 1.8, 'FD');
    doc.setTextColor(...danger);
    doc.text(rejLines, pageWidth / 2, y + (rejH - rejLines.length * 4.5) / 2 + 3.4, {
      align: 'center',
    });
    y += rejH + 4.5;
  }

  // Paragraf Pembuka
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...darkText);
  const openLines: string[] = doc.splitTextToSize(openingText, contentWidth - 2);
  ensureSpace(openLines.length * 5.2 + 12);
  doc.text(openLines, marginX + 1, y);
  y += openLines.length * 5.2 + 4.5;

  // Judul Poin
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Adapun poin pernyataan saya sebagai berikut:', marginX + 1, y);
  y += 6.2;

  // 5 Poin Pernyataan Bernomor (aman multi-halaman)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const numColW = 7.5;
  const ptLineH = 5.15;
  statementPoints.forEach((pt, idx) => {
    const ptLines: string[] = doc.splitTextToSize(pt, contentWidth - numColW - 2);
    const ptH = ptLines.length * ptLineH + 2.4;
    ensureSpace(ptH);
    doc.setFont('helvetica', 'bold');
    doc.text(`${idx + 1}.`, marginX + 1.5, y);
    doc.setFont('helvetica', 'normal');
    doc.text(ptLines, marginX + numColW, y);
    y += ptH;
  });

  y += 4;

  // Paragraf Penutup & Doa
  const closingLines: string[] = doc.splitTextToSize(closingText, contentWidth - 2);
  ensureSpace(closingLines.length * 5.2 + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...darkText);
  doc.text(closingLines, marginX + 1, y);
  y += closingLines.length * 5.2 + 10;

  // Blok Tanda Tangan sesuai foto ke-2:
  // Kanan atas: Purbalingga, [tanggal]
  // Baris 1: [Kiri] Kel. Pasien   |   [Kanan] Pemberi Izin / Pasien
  // Baris 2:                          [Kanan] Pihak Klinik / Terapis
  const sigTotalH = 74;
  ensureSpace(sigTotalH);

  const colW = (contentWidth - 16) / 2;
  const leftX = marginX;
  const rightX = marginX + colW + 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.6);
  doc.setTextColor(...darkText);
  doc.text(
    `${kota}, ${formatLongDateID(data.tanggalSuratISO)}`,
    rightX + colW / 2,
    y,
    { align: 'center' }
  );
  y += 7;

  const drawParenthesesSig = (
    x: number,
    topY: number,
    roleLabel: string,
    personName: string,
    sub?: string
  ) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.3);
    doc.setTextColor(...darkText);
    doc.text(roleLabel, x + colW / 2, topY, { align: 'center' });

    const nameY = topY + 23;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    const display = personName.trim()
      ? `( ${personName.trim()} )`
      : '( .................................... )';
    const wrapped = doc.splitTextToSize(display, colW - 2);
    doc.text(wrapped[0], x + colW / 2, nameY, { align: 'center' });

    if (sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...mutedText);
      doc.text(sub, x + colW / 2, nameY + 4.3, { align: 'center' });
      doc.setTextColor(...darkText);
    }
  };

  // Baris 1: Kel. Pasien (kiri) & Pemberi Izin / Pasien (kanan)
  drawParenthesesSig(leftX, y, 'Kel. Pasien', data.saksiKeluarga.trim());
  drawParenthesesSig(rightX, y, 'Pemberi Izin / Pasien', giverName);
  y += 33;

  // Baris 2: Pihak Klinik / Terapis (kanan bawah, persis seperti foto)
  const clinicSignerName =
    data.namaDokter.trim() || data.saksiKlinik.trim() || settings.nama || '';
  drawParenthesesSig(
    rightX,
    y,
    'Pihak Klinik / Terapis',
    clinicSignerName,
    data.noSipDokter.trim() || undefined
  );

  // Running Header (halaman 2+) & Footer Nomor Halaman (semua halaman)
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    if (i > 1) {
      doc.setFillColor(...primary);
      doc.rect(0, 0, pageWidth, 4, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...primary);
      doc.text(
        `${isAgreed ? 'SURAT PERNYATAAN BEROBAT' : 'SURAT PENOLAKAN TINDAKAN'} — ${p.nama || '-'} (${p.noRM || '-'})`,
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
    data.namaTindakan || 'pernyataan_berobat'
  )}.pdf`;
  doc.save(fileName);
  return fileName;
}
