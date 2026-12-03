# PWA Kalkulator Munaqasyah (lengkap, statis)

Kalkulator Munaqasyah versi lengkap yang berjalan sepenuhnya di GitHub Pages
(branch `main`, folder `/` / root) — tanpa server, tanpa aplikasi Muse.

## Berkas

- `index.html` — halaman kalkulator (bukan shell peluncur)
- `app.js`, `calc.js`, `storage.js`, `sheetConfig.js`, `styles.css` — aplikasi
- `vendor/xlsx.full.min.js` — SheetJS untuk impor/ekspor `.xlsx`
- `manifest.webmanifest` — manifest PWA (nama, ikon, warna, mode standalone)
- `sw.js` — service worker (network-first untuk halaman, cache-first untuk aset;
  cache `kalkulator-munaqasyah-full-v1`) supaya bisa dipasang dan dibuka offline
- `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` — ikon logo final
- `.nojekyll` — supaya GitHub Pages tidak memproses situs sebagai Jekyll
- `README-PWA.md` — berkas ini

## Cara pasang

Berkas-berkas di atas sudah berada di root repo `galyh-beep/kalkulator-munaqasyah`.
Di repo: **Settings → Pages → Build and deployment → Deploy from a branch** →
Branch `main`, folder `/ (root)` → **Save**. Tunggu 1–2 menit, lalu buka alamat
Pages repo tersebut.

## Catatan

- Semua data (pengaturan, rekap) tersimpan di **localStorage browser**
  masing-masing pengguna dan tidak pernah dikirim ke server. Data tidak
  tercampur antar pengguna.
- **Tanpa sinkron Google Drive** — sinkron Drive hanya tersedia di ekstensi
  Chrome (varian utama). Untuk memindah data antar perangkat/browser, pakai
  **Ekspor/Impor cadangan** (JSON) di dalam aplikasi.
- Fitur sama seperti ekstensi: hitungan lengkap, bilah navigasi footer +
  tombol kembali ke atas, spinner + toast, Riwayat, Pengaturan, impor
  konfigurasi `.xlsx`.
