# Kalkulator Munaqasyah

Alat bantu sekretaris untuk menghitung nilai ujian munaqasyah (sidang skripsi):
rekap nilai tim penguji, lalu nilai mata kuliah skripsi dan IPK akhir muncul
otomatis dan akurat. Aturan mengikuti Fakultas Ushuluddin dan Studi Agama
(FUSA), UIN Sulthan Thaha Saifuddin Jambi — Buku Pedoman Akademik 2023–2024
dan Peraturan Rektor Nomor 715 Tahun 2025.

**Coba langsung (tanpa instal):** https://galyh-beep.github.io/kalkulator-munaqasyah/
**Unduh ekstensi Chrome v1.2.0:** https://github.com/galyh-beep/kalkulator-munaqasyah/releases/tag/v1.2.0

## Pilih cara memakai

| Cara | Untuk siapa | Data tersimpan di | Sinkron Google Drive |
| --- | --- | --- | --- |
| **PWA (GitHub Pages)** — buka tautan di atas, lalu "Instal aplikasi" / "Tambah ke layar utama" | Siapa saja, di HP maupun laptop; bisa dibuka offline | Browser masing-masing (localStorage) | Tidak ada |
| **Ekstensi Chrome — varian utama** (`ekstensi-chrome-kalkulator-munaqasyah.zip` di Releases) | Sekretaris utama | Browser + Sheet Drive sendiri bila dihubungkan | Ada (satu ketuk "Hubungkan Drive") |
| **Ekstensi Chrome — varian rekan** (`ekstensi-chrome-kalkulator-munaqasyah-rekan.zip` di Releases) | Rekan sekretaris di perangkat sendiri | Browser masing-masing | Tidak ada |
| **Aplikasi web di Galeri Muse** | Sekretaris utama (Ardian) | Server aplikasi Muse | Ada (melalui aplikasi) |

Semua versi memakai mesin hitung dan aturan yang sama. Formulir terbuka
kosong — tidak ada data mahasiswa bawaan.

## Fitur

- **Kalkulator lengkap** — 5 blangko penguji (Ketua Sidang, Penguji I,
  Penguji II, Pembimbing I, Pembimbing II), masing-masing 5 komponen; Nilai
  Komprehensif diisi satu kali dan dipakai kelima blangko.
- **Kehadiran penguji** — rata-rata hanya menghitung penguji yang hadir; yang
  tidak hadir bukan nol. Kehadiran diatur di bagian atas (Tim Penguji);
  blangko mengikuti otomatis.
- **Hasil otomatis** — nilai skripsi + huruf, bobot (mutu × SKS tugas akhir),
  Nilai Teori Akhir, Nilai SKS Akhir, dan IPK akhir, lengkap dengan rincian
  langkah hitungan.
- **Yudisium terbantu** — saran predikat berdasarkan IPK dan daftar periksa
  syarat, dengan alasan yang terbuka; keputusan akhir tetap bisa diubah
  manual oleh sekretaris.
- **Status kelulusan** — pilihan manual sekretaris (Lulus, Tidak Lulus, Lulus
  dengan Perbaikan, Ujian diulang karena tidak memenuhi syarat, Lainnya);
  bukan vonis otomatis dari IPK.
- **Riwayat** — rekap tersimpan sebagai snapshot; bisa dibuka ulang, dihapus,
  dan disalin sebagai ringkasan teks.
- **Pengaturan dinamis** — bobot komponen, tabel tafsiran, SKS tugas akhir,
  pembulatan, predikat yudisium, daftar prodi/dosen/tendik/status kelulusan;
  semuanya bisa diubah, bukan hardcode.
- **Impor konfigurasi** — isi aturan dan daftar lewat sheet `.xlsx` (format
  8 tab; lihat `docs/panduan-instalasi.md`).
- **Ekspor/Impor cadangan** — pindah data antar perangkat lewat berkas JSON.
- **Nyaman dipakai** — bilah navigasi bawah (Mahasiswa, Tim, Blangko,
  Hasil), tombol kembali ke atas, spinner dan notifikasi (toast) pada setiap
  aksi.

## Cara kerja hitungan

**Blangko penguji.** Tiap komponen: Hasil = Angka × Bobot. Total penguji =
jumlah kelima Hasil.

| Komponen | Bobot |
| --- | --- |
| Isi | 35% |
| Bentuk dan Metodologi | 20% |
| Cara Mempertahankan | 20% |
| Penyajian Bahasa | 10% |
| Komprehensif | 15% |

**Nilai skripsi** = rata-rata total penguji yang hadir, lalu disetarakan ke
huruf:

| Nilai | Mutu | Huruf |
| --- | --- | --- |
| 80,00–100 | 4 | A |
| 75,00–79,99 | 3,5 | B+ |
| 70,00–74,99 | 3 | B |
| 65,00–69,99 | 2,5 | C+ |
| 60,00–64,99 | 2 | C |
| 55,00–59,99 | 1 | D |
| 0,00–54,99 | 0 | E |

**IPK akhir.** Bobot = mutu × SKS tugas akhir (bawaan 6). Nilai Teori Akhir
= JNTS + Bobot; Nilai SKS Akhir = JSKSS + SKS tugas akhir; IPK akhir =
Nilai Teori Akhir ÷ Nilai SKS Akhir. JNTS/JSKSS adalah jumlah dari transkrip
nilai sementara mahasiswa. Pembulatan 2 desimal hanya pada hasil akhir;
nilai asli ditampilkan kecil di bawahnya.

**Yudisium** (Perrektor 715/2025): 3,91–4,00 Summa Cum Laude; 3,71–3,90
Magna Cum Laude; 3,51–3,70 Cum Laude; 3,01–3,50 Sangat Memuaskan; 2,76–3,00
Memuaskan; <2,75 Tanpa Predikat. Keluarga Cum Laude mensyaratkan maks
8 semester, tidak pernah PN/SA, dan min 144 SKS (ditambah bahasa asing
aktif: min 2 untuk Summa, min 1 untuk Magna). Tiga predikat terbawah
mensyaratkan min 144 SKS, min IPK 2,50, tanpa nilai E, nilai D maks 25%
total SKS, dan mata kuliah wajib min C. Aplikasi memeriksa syarat-syarat ini
dan menunjukkan alasannya; predikat akhir tetap bisa diubah manual dengan
alasan.

## Contoh hitungan (angka ilustrasi, bukan data mahasiswa asli)

Lima nilai penguji: 80,00 + 78,00 + 82,00 + 79,00 + 81,00 = 400,00 ÷ 5 =
**80,00 (A, mutu 4)**. Bobot skripsi: 4 × 6 = **24**. Nilai Teori Akhir:
500 + 24 = **524**; Nilai SKS Akhir: 138 + 6 = **144**; IPK: 524 ÷ 144 =
**3,64**. Yudisium terbantu: rentang Cum Laude (3,51–3,70), setelah seluruh
daftar syarat diperiksa aplikasi.

## Cara memakai

1. Buka PWA atau ekstensi; formulir terbuka kosong.
2. Isi **Data mahasiswa** (nama, NIM, prodi, semester, tahun akademik,
   hari/tanggal sidang, judul skripsi).
3. Isi **Transkrip nilai sementara** (JNTS, JSKSS) dan **Nilai Komprehensif**
   (satu kali).
4. Atur **kehadiran** tim penguji, lalu isi nilai tiap blangko.
5. Lihat **Hasil perhitungan** — nilai skripsi, IPK, dan saran yudisium
   beserta rinciannya.
6. Ketuk **Simpan rekap** untuk menyimpan ke Riwayat; **Salin ringkasan**
   untuk menyalin hasil sebagai teks.

Tombol "Muat contoh" memuat satu contoh fiktif (angka ilustrasi yang
hitungannya sudah terverifikasi) untuk mencoba dan memeriksa hitungan.

## Data dan privasi

- **Lokal per pengguna.** Tiap sekretaris memakai datanya sendiri di
  perangkatnya; data tidak tercampur antar pengguna. Tidak ada server bersama.
- **Tanpa akun, tanpa data bawaan.** Formulir terbuka kosong; tidak ada data
  mahasiswa yang sudah terisi.
- **Sinkron Drive hanya di ekstensi utama.** Bila dihubungkan, rekap dan
  pengaturan tersimpan ke spreadsheet "Database Kalkulator Munaqasyah" di
  Google Drive akun pengguna sendiri. PWA dan ekstensi rekan tidak memakai
  Drive — data pindah lewat Ekspor/Impor cadangan.
- **Kalkulator, bukan penentu.** Aplikasi menghitung dan menunjukkan
  langkahnya secara transparan; keputusan akhir (yudisium, status kelulusan)
  tetap di tangan sekretaris.

## Isi repo

| Folder / berkas | Isi |
| --- | --- |
| `index.html`, `app.js`, `calc.js`, `storage.js`, `sheetConfig.js`, `styles.css`, `vendor/`, `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | PWA statis lengkap (GitHub Pages) |
| `extension/` | Ekstensi Chrome varian utama (Manifest V3, v1.2.0) — kalkulator lengkap + sinkron Drive |
| `extension-rekan/` | Ekstensi Chrome varian rekan (v1.2.0) — kalkulator lengkap, tanpa Drive |
| `docs/aturan-kampus.md` | Aturan kampus: bobot blangko, tabel tafsiran, predikat yudisium |
| `docs/struktur-database.md` | Struktur database: tabel, relasi, prinsip snapshot rekap |
| `docs/panduan-instalasi.md` | Cara pasang ekstensi dan PWA, plus cara hubungkan Google Drive |
| `README-PWA.md` | Penjelasan berkas PWA statis |

Paket ekstensi siap pasang (ZIP) dibagikan lewat **Releases** (v1.2.0).

## Catatan

- Ekstensi utama memakai `oauth2.client_id` milik Ardian yang terikat ke ID
  ekstensi `njoijmbkghaicohbjahjhbmamhbclbnk`; sinkron Drive-nya hanya
  berlaku untuk akunnya (aplikasi OAuth masih berstatus Testing, hanya
  emailnya yang terdaftar sebagai test user). Rekan memakai varian rekan atau
  PWA — keduanya berjalan penuh tanpa Drive.
- Ekstensi unpacked tidak mengikuti Chrome Sync: di PC/laptop lain, pasang
  ulang ZIP yang sama (ID tetap sama), lalu pindah rekap lewat Sheet yang
  sama atau Ekspor/Impor cadangan. Jangan hapus ekstensi (data lokal ikut
  terhapus); untuk memperbarui, ekstrak ZIP baru menimpa folder lama lalu
  klik reload di `chrome://extensions`.
- Ikon ekstensi (`extension/icons/` dan `extension-rekan/icons/`, PNG
  16/32/48/128) diunggah terpisah lewat web GitHub, karena tidak bisa
  didorong lewat konektor ini.
