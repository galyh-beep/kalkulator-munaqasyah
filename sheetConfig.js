"use strict";
/* Impor/ekspor sheet konfigurasi .xlsx — format sama dengan versi web.
   Tab: Daftar Dosen, Daftar Tendik (tab lama "Pelaksana Tendik" tetap
   terbaca), Prodi, Status Kelulusan, Komponen Blangko, Tabel Tafsiran,
   Predikat Yudisium, Pengaturan Umum. Memakai SheetJS yang dibundel
   di vendor/. */
const KMSheet = (() => {
  const TAB_DOSEN = "Daftar Dosen", TAB_TENDIK = "Daftar Tendik", TAB_TENDIK_OLD = "Pelaksana Tendik",
    TAB_PRODI = "Prodi", TAB_STATUS = "Status Kelulusan", TAB_KOMP = "Komponen Blangko", TAB_TAF = "Tabel Tafsiran",
    TAB_PRED = "Predikat Yudisium", TAB_UMUM = "Pengaturan Umum";
  const txt = (v) => (v == null ? "" : String(v).trim());
  const num = (v) => (typeof v === "number" ? (Number.isFinite(v) ? v : null) : KM.parseNum(txt(v)));
  function rowsOf(wb, tab) { const sh = wb.Sheets[tab]; return sh ? XLSX.utils.sheet_to_json(sh, { header: 1, defval: "" }) : null; }
  function objsOf(wb, tab) {
    const sh = wb.Sheets[tab]; if (!sh) return null;
    return XLSX.utils.sheet_to_json(sh, { defval: "" }).map((row) => { const o = {}; Object.entries(row).forEach(([k, v]) => { o[k.trim().toLowerCase()] = v; }); return o; });
  }
  function pick(row, aliases) { for (const a of aliases) if (a in row) return row[a]; return undefined; }
  function nameList(wb, tab, words) {
    const rows = rowsOf(wb, tab); if (!rows) return undefined;
    const seen = new Set(), out = [];
    rows.forEach((row, i) => {
      let name = txt(row[0]);
      // Sheet format resmi: kolom pertama berisi nama, kecuali baris contoh.
      if (/^CONTOH/i.test(name)) return;
      if (i === 0 && words.some((w) => name.toLowerCase().includes(w))) return;
      if (!name || seen.has(name.toLowerCase())) return;
      seen.add(name.toLowerCase()); out.push(name);
    });
    return out;
  }
  function parseWorkbook(buf) {
    const wb = XLSX.read(buf, { type: "array" });
    const warnings = [], result = { presentTabs: [], warnings };
    const dosen = nameList(wb, TAB_DOSEN, ["nama"]);
    if (dosen) { result.presentTabs.push(TAB_DOSEN); result.lecturers = dosen; }
    const tendik = nameList(wb, TAB_TENDIK, ["nama"]) || nameList(wb, "Tendik", ["nama"]) || nameList(wb, TAB_TENDIK_OLD, ["nama"]);
    if (tendik) { result.presentTabs.push(TAB_TENDIK); result.tendikList = tendik; }
    const prodi = nameList(wb, TAB_PRODI, ["program", "prodi"]);
    if (prodi) { result.presentTabs.push(TAB_PRODI); result.studyPrograms = prodi; }
    const statusKel = nameList(wb, TAB_STATUS, ["status", "kelulusan"]);
    if (statusKel) { result.presentTabs.push(TAB_STATUS); result.graduationStatuses = statusKel; }
    const kr = objsOf(wb, TAB_KOMP);
    if (kr) {
      result.presentTabs.push(TAB_KOMP);
      const comps = [];
      kr.forEach((row, i) => {
        const name = txt(pick(row, ["materi yang diuji", "nama komponen", "komponen", "nama"]));
        const w = num(pick(row, ["bobot (%)", "bobot %", "bobot"]));
        if (/^total$/i.test(name) || /^contoh/i.test(name)) return;
        if (!name && w == null) return;
        if (!name || w == null || w < 0 || w > 100) { warnings.push(`Komponen Blangko baris ${i + 2} dilewati.`); return; }
        comps.push({ name, weight: w });
      });
      result.components = comps;
    }
    const tr = objsOf(wb, TAB_TAF);
    if (tr) {
      result.presentTabs.push(TAB_TAF);
      const bands = [];
      tr.forEach((row, i) => {
        const min = num(pick(row, ["skor bawah", "skor min", "min"])), max = num(pick(row, ["skor atas", "skor maks", "maks", "max"]));
        const mutu = num(pick(row, ["nilai (mutu)", "mutu", "nilai"])), letter = txt(pick(row, ["tafsiran (huruf)", "huruf", "tafsiran"]));
        if (/^contoh/i.test(letter)) return;
        if (min == null && max == null && mutu == null && !letter) return;
        if (min == null || max == null || mutu == null || !letter || min > max) { warnings.push(`Tabel Tafsiran baris ${i + 2} dilewati.`); return; }
        bands.push({ min, max, mutu, letter });
      });
      result.gradeBands = bands;
    }
    const pr = objsOf(wb, TAB_PRED);
    if (pr) {
      result.presentTabs.push(TAB_PRED);
      const bands = [];
      pr.forEach((row, i) => {
        const name = txt(pick(row, ["predikat", "nama predikat", "nama"]));
        const minIpk = num(pick(row, ["ipk bawah", "ipk min"])), maxIpk = num(pick(row, ["ipk atas", "ipk maks", "ipk max"]));
        if (/^contoh/i.test(name)) return;
        if (!name && minIpk == null && maxIpk == null) return;
        const famRaw = txt(pick(row, ["keluarga", "kategori"])).toLowerCase();
        const maxSemRaw = pick(row, ["maks semester", "maksimal semester"]);
        const maxSemesters = txt(maxSemRaw) === "" ? null : num(maxSemRaw);
        const pnsa = txt(pick(row, ["tidak pernah pn/sa (ya/tidak)", "wajib tanpa pn/sa", "tanpa pn/sa"])).toLowerCase();
        const minLang = num(pick(row, ["bahasa asing aktif minimal", "min bahasa asing", "bahasa asing"]));
        const minCred = num(pick(row, ["sks minimal", "sks min"]));
        // Format resmi sheet tidak punya kolom Keluarga: keluarga diturunkan
        // dari syaratnya (ada batas semester / syarat PN/SA / bahasa).
        const isCum = famRaw ? famRaw.includes("cum") : (maxSemesters != null || pnsa === "ya");
        if (!name || minIpk == null || maxIpk == null || minIpk > maxIpk || minLang == null || minCred == null) { warnings.push(`Predikat Yudisium baris ${i + 2} dilewati.`); return; }
        bands.push({ name, minIpk, maxIpk, family: isCum ? "cumlaude" : "umum", maxSemesters, requiresNoPnSa: pnsa === "ya" || pnsa === "true", minLanguages: Math.trunc(minLang), minCredits: minCred });
      });
      result.yudisiumBands = bands;
    }
    const ur = objsOf(wb, TAB_UMUM);
    if (ur) {
      result.presentTabs.push(TAB_UMUM);
      const general = {}, rules = {};
      ur.forEach((row) => {
        const key = txt(pick(row, ["pengaturan", "nama", "kunci"])).toLowerCase().replace(/\s+/g, " ");
        const value = num(pick(row, ["nilai", "value"]));
        if (!key || value == null || /^contoh/i.test(key)) return;
        if (key.includes("sks tugas akhir")) general.thesisCredits = value;
        else if (key.includes("desimal")) { general.scoreDecimals = Math.trunc(value); general.ipkDecimals = Math.trunc(value); }
        else if (key.includes("sks minimal")) rules.minCredits = value;
        else if (key.includes("nilai d")) rules.maxDPct = value;
      });
      if (Object.keys(rules).length) general.yudisiumRules = rules;
      result.general = general;
    }
    return result;
  }
  function buildWorkbook(s) {
    const wb = XLSX.utils.book_new();
    const add = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
    add("Petunjuk", [["Format Sheet Konfigurasi Kalkulator Munaqasyah"], [""], ["Isi tab-tab di berkas ini, lalu impor dari Pengaturan."], ["JANGAN mengubah baris header (baris 1) di setiap tab — impor membaca kolom dari header itu."], ["Hapus baris bertanda CONTOH sebelum mengimpor."]]);
    add(TAB_DOSEN, [["Nama Lengkap", "Peran yang biasa diampu", "Keterangan"], ...s.lecturers.map((n) => [n, "", ""])]);
    add(TAB_TENDIK, [["Nama Lengkap", "Peran", "Jabatan/Unit", "Keterangan"], ...s.tendikList.map((n) => [n, "", "", ""])]);
    add(TAB_PRODI, [["Program Studi", "Fakultas", "Keterangan"], ...s.studyPrograms.map((n) => [n, "", ""])]);
    add(TAB_STATUS, [["Status Kelulusan", "Keterangan"], ...(s.graduationStatuses || []).map((n) => [n, ""])]);
    add(TAB_KOMP, [["Materi Yang Diuji", "Bobot (%)", "Keterangan"], ...s.components.map((c) => [c.name, c.weight, ""]), ["TOTAL", s.components.reduce((a, c) => a + c.weight, 0), "Total harus 100."]]);
    add(TAB_TAF, [["Skor Bawah", "Skor Atas", "Nilai (mutu)", "Tafsiran (huruf)"], ...s.gradeBands.map((b) => [b.min, b.max, b.mutu, b.letter])]);
    add(TAB_PRED, [["IPK Bawah", "IPK Atas", "Predikat", "Maks Semester", "Tidak Pernah PN/SA (Ya/Tidak)", "Bahasa Asing Aktif Minimal", "SKS Minimal", "Catatan"], ...s.yudisiumBands.map((b) => [b.minIpk, b.maxIpk, b.name, b.maxSemesters != null ? b.maxSemesters : "", b.requiresNoPnSa ? "Ya" : "Tidak", b.minLanguages, b.minCredits, ""])]);
    add(TAB_UMUM, [["Pengaturan", "Nilai", "Keterangan"], ["SKS Tugas Akhir", s.thesisCredits, ""], ["Jumlah Desimal Pembulatan", s.scoreDecimals, ""], ["SKS Minimal Yudisium", s.yudisiumRules.minCredits, ""], ["Nilai D Maksimal %", s.yudisiumRules.maxDPct, ""]]);
    return XLSX.write(wb, { bookType: "xlsx", type: "array" });
  }
  function parseNameText(text) {
    // Tempel / CSV / TXT: satu nama per baris; CSV memakai kolom pertama.
    const out = [], seen = new Set();
    String(text).split(/\r?\n/).forEach((line) => {
      const name = line.split(/[,;\t]/)[0].trim().replace(/^"|"$/g, "");
      if (!name || seen.has(name.toLowerCase())) return;
      if (/^(nama|nama lengkap|program studi|nama dosen|nama tendik)$/i.test(name)) return;
      seen.add(name.toLowerCase()); out.push(name);
    });
    return out;
  }
  return { parseWorkbook, buildWorkbook, parseNameText };
})();
