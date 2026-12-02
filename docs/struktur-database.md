# Struktur Database — Kalkulator Munaqasyah

Database relasional, lokal per pengguna. Tiap sekretaris memakai database
sendiri (di perangkatnya, dan/atau Sheet di Google Drive akunnya sendiri);
tidak ada server bersama dan data tidak tercampur antar pengguna.

## Tabel

- **Mahasiswa** — NIM (unik), nama, prodi, semester, ganjil/genap,
  tahun akademik, judul skripsi, tanggal ujian.
- **Ujian / Rekap** — satu baris per mahasiswa per ujian: JNTS, JSKSS, nilai
  skripsi, huruf, bobot, teori akhir, SKS akhir, IPK, yudisium saran,
  yudisium final + alasan, status kelulusan, siapa yang menginput dan kapan.
- **Nilai Penguji** — satu baris per penguji per ujian: peran, hadir/tidak,
  nilai tiap komponen, total. Lima penguji = lima baris, bukan lima kolom.
- **Dosen** — daftar dosen (Ketua, Penguji I/II, Pembimbing I/II).
- **Tendik** — Sekretaris dan Pelaksana.
- **Prodi** — daftar program studi.
- **Pengaturan** — komponen + bobot, tabel tafsiran, predikat yudisium,
  SKS tugas akhir, pembulatan, daftar status kelulusan; lengkap dengan
  versi dan tanggal berlakunya.

## Prinsip

1. **Simpan nilai mentahnya**, bukan hanya hasil hitungan, supaya bisa
   dihitung ulang kapan saja.
2. **Rekap adalah snapshot.** Bila aturan berubah belakangan, rekap yang
   sudah disimpan tidak ikut berubah.
3. **Sheet bukan database utama.** Sheet dipakai untuk impor konfigurasi,
   cadangan, dan sinkronisasi ke Drive pengguna — bukan sebagai pengganti
   tabel berelasi.
