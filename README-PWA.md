# Berkas PWA — Kalkulator Munaqasyah

Paket ini berisi 8 berkas untuk di-host di GitHub Pages (branch `main`, folder `/` / root):

- `index.html` — shell pasang PWA (halaman pembuka yang bisa dipasang dan dibuka offline)
- `manifest.webmanifest` — manifest PWA (nama, ikon, warna, mode standalone)
- `sw.js` — service worker shell (network-first untuk halaman, cache-first untuk aset)
- `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` — ikon logo final
- `.nojekyll` — supaya GitHub Pages tidak memproses situs sebagai Jekyll
- `README-PWA.md` — berkas ini

## Cara pasang

1. Ekstrak ZIP ini.
2. Unggah ke-8 berkas ke **root** repo `galyh-beep/kalkulator-munaqasyah` (sejajar `README.md`), lalu commit.
3. Di repo: **Settings → Pages → Build and deployment → Deploy from a branch** → Branch `main`, folder `/ (root)` → **Save**.
4. Tunggu 1–2 menit, lalu buka alamat Pages repo tersebut.

## Catatan

Halaman Pages ini adalah **shell pasang saja** — bisa dipasang di layar utama dan dibuka offline — bukan kalkulator lengkap. Kalkulator beserta database rekap tetap berjalan di aplikasi Muse, karena penyimpanannya memakai server aplikasi yang tidak tersedia di situs statis GitHub Pages.
