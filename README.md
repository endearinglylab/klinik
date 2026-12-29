# Klinik - Griya Medistra

Aplikasi manajemen klinik berbasis web untuk mengelola antrean, data pasien, rekam medis, stok obat dan herbal, transaksi kasir, serta laporan keuangan. Antarmuka tersedia dalam bahasa Indonesia dan mendukung tema terang serta gelap.

## Fitur

- **Dashboard dan antrean**: melihat antrean harian, menambahkan pasien ke antrean, dan melanjutkan ke pemeriksaan.
- **Data pasien**: mencari, menambah, mengubah, menghapus, mencetak kartu pasien, dan mengekspor daftar berdasarkan desa.
- **Pemeriksaan dan rekam medis**: mencatat pemeriksaan SOAP, data vital, diagnosis ICD-10, tindakan, resep, dan riwayat kunjungan.
- **Stok obat dan herbal**: mengelola produk, harga, satuan, stok, dan penambahan persediaan.
- **Kasir dan tagihan**: membuat transaksi, mencatat pembayaran, mengelola status lunas/bon, mencetak struk, dan mengirim ringkasan melalui WhatsApp.
- **Laporan keuangan**: melihat pendapatan, transaksi, dan mengunduh laporan CSV.
- **Pengaturan klinik**: mengubah nama dan informasi klinik, latar login, tema, akun staf, PIN, backup JSON, pemulihan data, dan reset operasional (antrean, kasir, dan keuangan).
- **Cetak**: menyediakan pratinjau cetak untuk kartu pasien, resume pemeriksaan, riwayat kunjungan, dan struk.
- **Pembatasan akses**: menu laporan dan pengaturan hanya tersedia untuk pengguna Admin.

## Teknologi

- React 19
- TypeScript
- Vite 8
- Tailwind CSS 4
- Lucide React
- Penyimpanan browser dengan `localStorage`

## Persyaratan

- Node.js 20 atau yang lebih baru
- npm

## Instalasi dan Pengembangan

1. Clone repository:

   ```bash
   git clone https://github.com/endearinglylab/klinik.git
   cd klinik
   ```

2. Pasang dependensi:

   ```bash
   npm install
   ```

3. Jalankan server pengembangan:

   ```bash
   npm run dev
   ```

4. Buka `http://localhost:3000`.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan aplikasi dengan Vite pada port 3000 |
| `npm run build` | Membuat build produksi ke folder `dist` |
| `npm run preview` | Menjalankan build produksi secara lokal |
| `npm run lint` | Memeriksa tipe TypeScript tanpa menghasilkan file |

## Akun Contoh

Aplikasi membuat data awal dan akun staf secara otomatis. Semua PIN contoh menggunakan `1234`.

| Username | Role | PIN |
| --- | --- | --- |
| `admin` | Admin | `544323` |
| `dokter` | Dokter | `2334234` |
| `apoteker` | Apoteker | `3413414` |
| `kasir` | Kasir | `` |
| `resepsionis` | Resepsionis | `1341321` |

Untuk penggunaan nyata, ubah PIN dan kelola akun melalui menu **Pengaturan Klinik**.

## Penyimpanan dan Backup

Data disimpan di `localStorage` browser dengan kunci `griya_medistra_db_v1`. Data bersifat lokal untuk browser dan perangkat yang digunakan; data tidak otomatis sinkron antarperangkat.

Admin dapat mengunduh seluruh database sebagai file JSON melalui menu **Pengaturan Klinik**, lalu memulihkannya pada instalasi lain yang mendukung format backup tersebut. Gunakan data sensitif hanya pada lingkungan yang aman dan lakukan backup secara berkala.

> Aplikasi ini saat ini belum memiliki backend atau autentikasi server. Kredensial demo dan kontrol role hanya untuk kebutuhan antarmuka; jangan gunakan konfigurasi ini sebagai perlindungan sistem produksi tanpa lapisan keamanan server.

## Variabel Lingkungan

File `.env.example` disediakan untuk integrasi AI Studio. Pada implementasi saat ini, aplikasi tidak memanggil layanan Gemini dan dapat dijalankan tanpa variabel lingkungan.
