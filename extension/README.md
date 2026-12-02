# Kalkulator Munaqasyah — Ekstensi Chrome

Hitung nilai munaqasyah skripsi: nilai skripsi, huruf, bobot, IPK, dan saran
yudisium terhitung otomatis. Semua isian awal sudah terisi — langsung bisa
dipakai, tidak ada pengaturan wajib.

## Cara pasang (sekali saja, ± 2 menit)

1. Ekstrak berkas ZIP ini ke sebuah folder di komputer Anda.
2. Buka Chrome, ketik `chrome://extensions` di kolom alamat, lalu Enter.
3. Nyalakan **Developer mode** (tombol di kanan atas).
4. Klik **Load unpacked**.
5. Pilih folder hasil ekstrak tadi.
6. Selesai. Klik ikon Kalkulator Munaqasyah di toolbar Chrome — panelnya
   terbuka di samping. Untuk layar yang lebih lega, klik tombol
   **Buka layar penuh** di dalam panel.

Tidak ada langkah lain. Tidak perlu membuat akun, tidak perlu menyalin
kode apa pun.

## Langsung pakai

- Prodi **Ilmu Hadis**, 5 nama dosen, nama Sekretaris dan Pelaksana,
  bobot komponen, tabel nilai, dan aturan yudisium sudah terisi.
- Isi data mahasiswa, set nama tim penguji (ketik beberapa huruf, nama
  yang cocok muncul sendiri), isi nilai, selesai.
- **Kehadiran penguji diset di bagian Tim Penguji**, tepat di samping
  kolom nama masing-masing penguji pemberi nilai (Ketua Penguji,
  Penguji I, Penguji II, Pembimbing I, Pembimbing II). Blangko nilai di
  bawah otomatis mengikuti: yang tidak hadir blangkonya tertutup dan
  tidak ikut dihitung, yang hadir langsung siap diisi. Sekretaris dan
  Pelaksana tidak memberi nilai, jadi tidak ada set kehadiran untuk
  mereka. Jumlah yang hadir (misal 4 dari 5) tampil di bagian hasil.
- Nilai **Komprehensif** cukup diisi satu kali — otomatis dipakai di
  semua blangko.
- **Status Kelulusan** dipilih dari dropdown di bagian Hasil:
  **Lulus**, **Tidak Lulus**, **Lulus dengan Perbaikan**, atau
  **Ujian diulang karena tidak memenuhi syarat**. Pilih
  **Lainnya (tulis sendiri)** bila statusnya di luar daftar — status
  baru yang ditulis bisa disimpan ke daftar pilihan. Status ini
  pilihan manual sekretaris, bukan vonis otomatis dari nilai/IPK,
  dan ikut tersimpan di rekap serta tampil di ringkasan dan salinan.
  Daftar pilihannya dikelola di **Pengaturan** (tambah, ubah, hapus,
  atau kembalikan ke bawaan), ikut tersimpan dalam sheet konfigurasi
  (.xlsx), dan ikut tersinkron ke Sheet database di Drive bila
  terhubung.
- Ketuk **Muat contoh terverifikasi** untuk mencoba contoh Fajri Munawir:
  hasilnya harus **80,64 (A), bobot 24, IPK 3,77, Sangat Memuaskan**,
  dengan Status Kelulusan **Lulus**.
- Ketuk **Reset / Bersihkan** di sampingnya untuk membatalkan contoh itu
  dan mengosongkan seluruh formulir kembali ke keadaan awal. Bila ada
  isian yang belum disimpan, tombol meminta satu ketuk lagi sebagai
  konfirmasi.
- Daftar prodi, dosen, tendik, dan status kelulusan bisa ditambah
  kapan saja di tab **Pengaturan**, termasuk impor dari sheet
  (.xlsx), tempel daftar, atau berkas CSV/TXT.

## Data Anda tersimpan di mana?

Di browser Anda sendiri, di komputer Anda sendiri. Tiap pengguna punya
data masing-masing dan tidak tercampur dengan pengguna lain. Menghapus
ekstensi akan menghapus data lokalnya — buat cadangan lewat
**Pengaturan → Ekspor cadangan** bila perlu.

## Hubungkan ke Google Drive (opsional, satu tombol)

1. Buka tab **Pengaturan**.
2. Ketuk **Hubungkan Drive** dan masuk dengan akun Google Anda.
3. Selesai — Sheet bernama **Database Kalkulator Munaqasyah** dibuat
   otomatis di Drive Anda. Ketuk **Sinkron sekarang** kapan pun untuk
   menyimpan rekap dan pengaturan ke Sheet itu.

Melewati langkah ini tidak masalah: ekstensi tetap bekerja penuh tanpa
Drive. Sheet itu milik akun Anda sendiri, bukan server bersama.

> Catatan untuk yang membagikan paket ini lewat Chrome Web Store:
> sebelum diajukan, isi `oauth2.client_id` di `manifest.json` dengan
> client ID Google milik penerbit (satu kali saja). Selama belum diisi,
> tombol Hubungkan Drive menampilkan penjelasan dan semua fitur lokal
> tetap berjalan normal.

## Untuk Chrome Web Store

Paket ini sudah Manifest V3 dan siap diajukan: unggah ZIP yang berisi
`manifest.json` di tingkat teratas, lengkapi deskripsi dan tangkapan
layar di dashboard developer, lalu kirim untuk ditinjau.
