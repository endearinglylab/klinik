import { jsPDF } from 'jspdf';
import { ClinicSettings, ExpenseEntry, Transaction } from '../types';
import { formatISOToID, formatRupiah, getTodayISO, getTransactionPaymentSummary } from '../utils';

export interface CommissionReportRow {
  nama: string;
  kunjungan: number;
  pendapatanJasa: number;
  pendapatanTindakan: number;
  pendapatanObat: number;
  komisiJasa: number;
  komisiTindakan: number;
  totalKomisi: number;
}

export interface LaporanKeuanganPdfPayload {
  settings: ClinicSettings;
  periodeLabel: string;
  metodeFilterLabel: string;
  kasMasuk: number;
  piutang: number;
  penjualanObat: number;
  hppObat: number;
  labaKotorObat: number;
  totalPengeluaran: number;
  labaBersih: number;
  marginBersihPct: number;
  komisiJasaPct: number;
  komisiTindakanPct: number;
  commissions: CommissionReportRow[];
  expenses: ExpenseEntry[];
  transactions: Transaction[];
}

export function exportLaporanKeuanganPdf(data: LaporanKeuanganPdfPayload): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const bottomLimit = pageH - 16;

  let y = 14;

  const drawHeader = (isFirstPage: boolean) => {
    if (isFirstPage) {
      doc.setFillColor(27, 107, 74);
      doc.rect(marginX, y, contentW, 2, 'F');
      y += 7;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(data.settings.nama || 'Griya Medistra', marginX, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      const infoLines = doc.splitTextToSize(data.settings.info || '', contentW);
      doc.text(infoLines, marginX, y);
      y += infoLines.length * 4 + 2;

      doc.setDrawColor(203, 213, 225);
      doc.line(marginX, y, pageW - marginX, y);
      y += 7;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('LAPORAN LABA RUGI & KEUANGAN KLINIK', marginX, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Periode: ${data.periodeLabel}  |  Filter Metode: ${data.metodeFilterLabel}  |  Dicetak: ${formatISOToID(getTodayISO())}`,
        marginX,
        y
      );
      y += 7;
    } else {
      y = 14;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `${data.settings.nama || 'Griya Medistra'} — Laporan Laba Rugi (${data.periodeLabel})`,
        marginX,
        y
      );
      doc.setDrawColor(203, 213, 225);
      doc.line(marginX, y + 2, pageW - marginX, y + 2);
      y += 8;
    }
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      drawHeader(false);
    }
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(27, 107, 74);
    doc.text(title, marginX, y);
    y += 2;
    doc.setDrawColor(27, 107, 74);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, pageW - marginX, y);
    doc.setLineWidth(0.2);
    y += 5;
  };

  drawHeader(true);

  // 1. Ringkasan Laba Rugi
  drawSectionTitle('1. Ringkasan Laba Rugi');
  const summaryRows: Array<[string, string, boolean?]> = [
    ['Pendapatan Kas Masuk (Termasuk DP)', formatRupiah(data.kasMasuk)],
    ['Sisa Piutang (BON / DP / Belum Lunas)', formatRupiah(data.piutang)],
    ['Penjualan Obat & Herbal', formatRupiah(data.penjualanObat)],
    ['Harga Pokok Penjualan (HPP) Obat', `- ${formatRupiah(data.hppObat)}`],
    ['Laba Kotor Obat & Herbal', formatRupiah(data.labaKotorObat)],
    ['Total Pengeluaran Operasional', `- ${formatRupiah(data.totalPengeluaran)}`],
    [
      `Laba Bersih (Margin ${data.marginBersihPct.toFixed(1)}%)`,
      formatRupiah(data.labaBersih),
      true,
    ],
  ];

  for (const [label, val, highlight] of summaryRows) {
    ensureSpace(7);
    if (highlight) {
      doc.setFillColor(240, 253, 244);
      doc.rect(marginX, y - 4, contentW, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(20, 83, 45);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
    }
    doc.setFontSize(9);
    doc.text(label, marginX + 2, y);
    doc.text(val, pageW - marginX - 2, y, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 2, pageW - marginX, y + 2);
    y += 7;
  }
  y += 4;

  // 2. Rekap Komisi Dokter / Terapis
  drawSectionTitle(
    `2. Rekap Komisi / Jasa Dokter & Terapis (Jasa ${data.komisiJasaPct}%, Tindakan ${data.komisiTindakanPct}%)`
  );
  if (data.commissions.length === 0) {
    ensureSpace(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada data pemeriksaan pada periode ini.', marginX + 2, y);
    y += 8;
  } else {
    const colX = [marginX + 2, marginX + 64, marginX + 82, marginX + 114, marginX + 148, pageW - marginX - 2];
    ensureSpace(8);
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y - 4, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Dokter / Terapis', colX[0], y);
    doc.text('Pasien', colX[1], y, { align: 'right' });
    doc.text('Jasa', colX[2], y, { align: 'right' });
    doc.text('Tindakan', colX[3], y, { align: 'right' });
    doc.text('Obat', colX[4], y, { align: 'right' });
    doc.text('Est. Komisi', colX[5], y, { align: 'right' });
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    for (const c of data.commissions) {
      ensureSpace(6);
      doc.setTextColor(30, 41, 59);
      doc.text(c.nama.slice(0, 32), colX[0], y);
      doc.text(`${c.kunjungan}x`, colX[1], y, { align: 'right' });
      doc.text(formatRupiah(c.pendapatanJasa), colX[2], y, { align: 'right' });
      doc.text(formatRupiah(c.pendapatanTindakan), colX[3], y, { align: 'right' });
      doc.text(formatRupiah(c.pendapatanObat), colX[4], y, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(formatRupiah(c.totalKomisi), colX[5], y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 1.8, pageW - marginX, y + 1.8);
      y += 6;
    }
    y += 4;
  }

  // 3. Rincian Pengeluaran Operasional
  drawSectionTitle('3. Pengeluaran Operasional');
  if (data.expenses.length === 0) {
    ensureSpace(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Tidak ada pengeluaran operasional pada periode ini.', marginX + 2, y);
    y += 8;
  } else {
    const expX = [marginX + 2, marginX + 26, marginX + 74, marginX + 132, pageW - marginX - 2];
    ensureSpace(8);
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y - 4, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Tanggal', expX[0], y);
    doc.text('Kategori', expX[1], y);
    doc.text('Deskripsi', expX[2], y);
    doc.text('Metode', expX[3], y);
    doc.text('Nominal', expX[4], y, { align: 'right' });
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    for (const e of data.expenses) {
      ensureSpace(6);
      doc.setTextColor(30, 41, 59);
      doc.text(formatISOToID(e.tanggalISO), expX[0], y);
      doc.text(e.kategori.slice(0, 24), expX[1], y);
      doc.text(e.deskripsi.slice(0, 32), expX[2], y);
      doc.text(e.metode, expX[3], y);
      doc.text(formatRupiah(e.nominal), expX[4], y, { align: 'right' });
      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 1.8, pageW - marginX, y + 1.8);
      y += 6;
    }
    y += 4;
  }

  // 4. Rincian Transaksi
  drawSectionTitle('4. Rincian Transaksi');
  if (data.transactions.length === 0) {
    ensureSpace(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Tidak ada transaksi pada periode & filter ini.', marginX + 2, y);
    y += 8;
  } else {
    const trxX = [marginX + 2, marginX + 22, marginX + 44, marginX + 86, marginX + 124, marginX + 152, pageW - marginX - 2];
    ensureSpace(8);
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y - 4, contentW, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Nota', trxX[0], y);
    doc.text('Tanggal', trxX[1], y);
    doc.text('Pasien', trxX[2], y);
    doc.text('Metode', trxX[3], y);
    doc.text('Status', trxX[4], y);
    doc.text('Terbayar', trxX[5], y, { align: 'right' });
    doc.text('Total', trxX[6], y, { align: 'right' });
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    for (const t of data.transactions) {
      ensureSpace(6);
      const p = getTransactionPaymentSummary(t);
      doc.setTextColor(30, 41, 59);
      doc.text(t.nota, trxX[0], y);
      doc.text(t.tgl, trxX[1], y);
      doc.text((t.nama || '-').slice(0, 22), trxX[2], y);
      doc.text(p.methodLabel.slice(0, 20), trxX[3], y);
      doc.text(t.status, trxX[4], y);
      doc.text(formatRupiah(p.terbayar), trxX[5], y, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(formatRupiah(p.total), trxX[6], y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 1.8, pageW - marginX, y + 1.8);
      y += 6;
    }
  }

  // Footer Halaman X dari Y
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageW - marginX,
      pageH - 8,
      { align: 'right' }
    );
    doc.text(data.settings.nama || 'Griya Medistra', marginX, pageH - 8);
  }

  doc.save(`laporan_laba_rugi_${getTodayISO()}.pdf`);
}
