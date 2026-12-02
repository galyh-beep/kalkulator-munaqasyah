# Kalkulator Munaqasyah

Alat bantu sekretaris untuk menghitung nilai ujian munaqasyah (sidang skripsi) —
rekap nilai tim penguji, lalu nilai mata kuliah skripsi dan IPK muncul otomatis
dan akurat. Aturan mengikuti Fakultas Ushuluddin dan Studi Agama (FUSA),
UIN Sulthan Thaha Saifuddin Jambi: Buku Pedoman Akademik 2023–2024 dan
Peraturan Rektor Nomor 715 Tahun 2025.

## Yang ada di repo ini

| Folder / berkas | Isi |
| --- | --- |
| `extension/` | Ekstensi Chrome (Manifest V3, v1.2.0) — kalkulator lengkap |
| `docs/aturan-kampus.md` | Aturan kampus yang dipakai: bobot blangko, tabel tafsiran, predikat yudisium |
| `docs/struktur-database.md` | Struktur database: tabel, relasi, dan prinsip snapshot rekap |
| `docs/panduan-instalasi.md` | Cara pasang ekstensi dan PWA, plus cara hubungkan Google Drive |

Versi web (PWA) dari kalkulator ini di-host lewat GitHub Pages dari repo ini.
Paket ekstensi siap pasang (ZIP) dibagikan lewat **Releases**.

## Prinsip pemakaian

- **Lokal per pengguna.** Tiap sekretaris memakai datanya sendiri di
  perangkatnya; data tidak tercampur antar pengguna. Tidak ada server bersama.
- **Database di Sheet Drive sendiri.** Bila dihubungkan, rekap dan pengaturan
  tersimpan ke spreadsheet "Database Kalkulator Munaqasyah" di Google Drive
  akun pengguna masing-masing.
- **Kalkulator, bukan penentu.** Aplikasi menghitung dan menunjukkan
  langkahnya secara transparan; keputusan akhir (yudisium, status kelulusan)
  tetap di tangan sekretaris.
- **Semua aturan dinamis.** Bobot komponen, tabel tafsiran, SKS tugas akhir,
  pembulatan, predikat yudisium, daftar prodi/dosen/tendik/status kelulusan —
  semuanya bisa diubah di Pengaturan, bukan hardcode.

## Contoh terverifikasi

Fajri Munawir (Ilmu Hadis, NIM 306220041), munaqasyah 2 Desember 2026:

- Nilai penguji: 79 + 78,70 + 79,85 + 83 + 82,65 = 403,20 ÷ 5 = **80,64 (A)**
- Bobot skripsi: A = 4 × 6 SKS = **24**
- Nilai Teori Akhir: 526 + 24 = **550**; Nilai SKS Akhir: 140 + 6 = **146**
- IPK: 550 ÷ 146 = **3,77**; Yudisium: **Sangat Memuaskan**; Status: **Lulus**

## Catatan

- Ikon ekstensi (`extension/icons/`, PNG 16/32/48/128) diunggah terpisah lewat
  web GitHub, karena tidak bisa didorong lewat konektor ini.
- `oauth2.client_id` di `extension/manifest.json` masih penanda tempat dan
  harus diisi sekali oleh penerbit sebelum ekstensi dibagikan luas atau
  diajukan ke Chrome Web Store. Selama belum diisi, tombol Hubungkan Drive
  menampilkan penjelasan dan semua fitur lokal tetap berjalan normal.
