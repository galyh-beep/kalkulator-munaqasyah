# Panduan Instalasi — Kalkulator Munaqasyah

## Ekstensi Chrome

1. Unduh paket ZIP ekstensi dari **Releases** repo ini, lalu ekstrak.
2. Buka `chrome://extensions`.
3. Nyalakan **Developer mode** (kanan atas).
4. Klik **Load unpacked**, pilih folder hasil ekstrak.
5. Selesai — ikon Kalkulator Munaqasyah muncul di toolbar. Semua bawaan
   (Prodi Ilmu Hadis, 5 dosen, 2 tendik, komponen, tafsiran, yudisium)
   sudah terisi dan langsung bisa dipakai.

## PWA (web)

1. Buka tautan GitHub Pages repo ini di Chrome (HP atau laptop).
2. Ketuk **Instal aplikasi** (menu browser) — sekali ketuk, tanpa langkah
   teknis.
3. Setelah diinstal, aplikasi bisa dibuka offline; pembaruan mengalir saat
   online.

## Hubungkan Google Drive (opsional)

1. Di Pengaturan, ketuk **Hubungkan Google Drive** (satu tombol).
2. Aplikasi membuat/menemukan sendiri spreadsheet "Database Kalkulator
   Munaqasyah" di Drive akunmu — tanpa membuat spreadsheet atau menyalin
   ID manual.
3. Bila dilewati, aplikasi tetap jalan lokal penuh dan bisa dihubungkan
   kapan saja dari Pengaturan.

Catatan: `oauth2.client_id` di `extension/manifest.json` harus diisi sekali
oleh penerbit sebelum ekstensi dibagikan luas atau diajukan ke Chrome Web
Store. Selama belum diisi, tombol Hubungkan Drive menampilkan penjelasan
dan semua fitur lokal tetap berjalan normal.
