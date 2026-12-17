"use strict";
/* Mesin hitung Kalkulator Munaqasyah — sama dengan versi web.
   Terverifikasi pada contoh fiktif: 80 + 78 + 82 + 79 + 81
   = 400 / 5 = 80,00 (A), bobot 4 x 6 = 24, teori 500 + 24 = 524,
   SKS 138 + 6 = 144, IPK 524 / 144 = 3,64, yudisium Cum Laude. */
const KM = (() => {
  // Daftar bawaan fiktif (tanpa nama asli).
  const DEFAULT_LECTURERS = ["Dosen 1", "Dosen 2", "Dosen 3", "Dosen 4", "Dosen 5"];
  const DEFAULT_TENDIK = ["Tendik 1", "Tendik 2"];
  // Daftar bawaan lama (nama asli) — hanya dipakai untuk migrasi baca di
  // mergeSettings: bila pengaturan tersimpan persis sama dengan daftar lama
  // ini, diganti ke daftar fiktif di atas. Tidak pernah ditampilkan.
  const LEGACY_LECTURERS = [
    "Mohd. Kailani, M.Ud.",
    "Drs. H. Abdul Latif, M.Ag.",
    "Sajida Putri, S.Ud., M.Hum.",
    "Dr. H. Izzat M. Daud, Lc., M.A.",
    "Muhammad Syachrofi, M.Ag.",
  ];
  const LEGACY_TENDIK = ["Ardiansah, S.Hum.", "Yuda Dasril Ilpat, S.Pd."];
  // Pilihan Status Kelulusan bawaan. "Lainnya" bukan isi daftar ini — itu
  // pilihan tetap di dropdown yang membuka isian tulis sendiri.
  const DEFAULT_GRADUATION_STATUSES = ["Lulus", "Tidak Lulus", "Lulus dengan Perbaikan", "Ujian diulang karena tidak memenuhi syarat"];
  // Pilihan urutan daftar Riwayat. "terbaru" adalah urutan simpan yang
  // sudah dikenal (rekap baru di atas); pilihan pengguna diingat di
  // settings.riwayatSort.
  const RIWAYAT_SORTS = ["terbaru", "terlama", "nama-az", "nama-za", "tanggal-baru", "tanggal-lama", "ipk", "nilai"];
  const DEFAULT_SETTINGS = {
    components: [
      { name: "Isi", weight: 35 },
      { name: "Bentuk dan Metodologi", weight: 20 },
      { name: "Cara Mempertahankan", weight: 20 },
      { name: "Penyajian Bahasa", weight: 10 },
      { name: "Komprehensif", weight: 15 },
    ],
    gradeBands: [
      { min: 80, max: 100, mutu: 4, letter: "A" },
      { min: 75, max: 79.99, mutu: 3.5, letter: "B+" },
      { min: 70, max: 74.99, mutu: 3, letter: "B" },
      { min: 65, max: 69.99, mutu: 2.5, letter: "C+" },
      { min: 60, max: 64.99, mutu: 2, letter: "C" },
      { min: 55, max: 59.99, mutu: 1, letter: "D" },
      { min: 0, max: 54.99, mutu: 0, letter: "E" },
    ],
    thesisCredits: 6, scoreDecimals: 2, ipkDecimals: 2,
    yudisiumOptions: ["Summa Cum Laude", "Magna Cum Laude", "Cum Laude", "Sangat Memuaskan", "Memuaskan", "Tanpa Predikat"],
    yudisiumBands: [
      { name: "Summa Cum Laude", minIpk: 3.91, maxIpk: 4, family: "cumlaude", maxSemesters: 8, requiresNoPnSa: true, minLanguages: 2, minCredits: 144 },
      { name: "Magna Cum Laude", minIpk: 3.71, maxIpk: 3.9, family: "cumlaude", maxSemesters: 8, requiresNoPnSa: true, minLanguages: 1, minCredits: 144 },
      { name: "Cum Laude", minIpk: 3.51, maxIpk: 3.7, family: "cumlaude", maxSemesters: 8, requiresNoPnSa: true, minLanguages: 0, minCredits: 144 },
      { name: "Sangat Memuaskan", minIpk: 3.01, maxIpk: 3.5, family: "umum", maxSemesters: null, requiresNoPnSa: false, minLanguages: 0, minCredits: 144 },
      { name: "Memuaskan", minIpk: 2.76, maxIpk: 3, family: "umum", maxSemesters: null, requiresNoPnSa: false, minLanguages: 0, minCredits: 144 },
      { name: "Tanpa Predikat", minIpk: 0, maxIpk: 2.75, family: "umum", maxSemesters: null, requiresNoPnSa: false, minLanguages: 0, minCredits: 144 },
    ],
    yudisiumRules: { minCredits: 144, minIpk: 2.5, warnIpkLow: 2, maxDPct: 25 },
    studyPrograms: ["Ilmu Hadis"],
    lecturers: DEFAULT_LECTURERS.slice(),
    tendikList: DEFAULT_TENDIK.slice(),
    graduationStatuses: DEFAULT_GRADUATION_STATUSES.slice(),
    riwayatSort: "terbaru",
  };
  const EXAMINER_ROLES = ["Ketua Sidang", "Penguji I", "Penguji II", "Pembimbing I", "Pembimbing II"];
  const SEMESTER_PRESETS = [7, 8, 9, 10, 11, 12, 13, 14];
  const EMPTY_YUDISIUM_CHECK = { semesters: null, everPnSa: null, languages: null, hasE: null, dPercent: null, mkWajibOk: null };

  function roundTo(v, d) { const f = 10 ** d; return Math.round((v + Number.EPSILON) * f) / f; }
  function parseNum(raw) {
    if (raw == null) return null;
    const c = String(raw).trim().replace(/\s/g, "").replace(",", ".");
    if (c === "") return null;
    const n = Number(c); return Number.isFinite(n) ? n : null;
  }
  const idNum = (d) => new Intl.NumberFormat("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  function fmt(v, d) { return v == null || !Number.isFinite(v) ? "—" : idNum(d).format(v); }
  function fmtTrim(v, m = 3) { return v == null || !Number.isFinite(v) ? "—" : new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: m }).format(v); }
  function rawNote(raw, rounded) {
    if (raw == null || rounded == null || Math.abs(raw - rounded) < 1e-9) return null;
    return fmtTrim(raw, 6);
  }
  function toRoman(n) {
    if (!Number.isFinite(n) || n < 1) return "";
    const t = [[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
    let r = Math.trunc(n), o = "";
    for (const [v, s] of t) while (r >= v) { o += s; r -= v; }
    return o;
  }
  const WORDS = {1:"satu",2:"dua",3:"tiga",4:"empat",5:"lima",6:"enam",7:"tujuh",8:"delapan",9:"sembilan",10:"sepuluh",11:"sebelas",12:"dua belas",13:"tiga belas",14:"empat belas",15:"lima belas",16:"enam belas",17:"tujuh belas",18:"delapan belas",19:"sembilan belas",20:"dua puluh"};
  function semesterLabel(n) { if (n == null) return ""; const w = WORDS[n]; return w ? `${toRoman(n)} (${w})` : toRoman(n); }
  function currentAcademicYear(now = new Date()) { const y = now.getFullYear(); return `${y}/${y + 1}`; }
  function academicYearOptions(now = new Date()) { const y = now.getFullYear(); return [-2, -1, 0, 1, 2].map((o) => `${y + o}/${y + o + 1}`); }
  function comprehensiveIndex(s) { return s.components.findIndex((c) => c.name.trim().toLowerCase() === "komprehensif"); }
  function findBand(bands, score) {
    const sorted = [...bands].sort((a, b) => b.min - a.min);
    for (const b of sorted) if (score >= b.min && score <= b.max) return b;
    for (const b of sorted) if (score >= b.min) return b;
    return sorted[sorted.length - 1] || null;
  }

  const statusWord = (s) => (s === "pass" ? "Terpenuhi" : s === "fail" ? "Tidak terpenuhi" : "Belum diperiksa");
  function computeYudisium(check, ipk, finalCredits, settings) {
    const d = settings.ipkDecimals;
    if (ipk == null) return { suggested: null, baseBand: null, steps: ["IPK akhir belum terhitung — lengkapi nilai penguji yang hadir serta JNTS dan JSKSS agar saran predikat muncul."], warnings: [], complete: false };
    const bands = [...settings.yudisiumBands].sort((a, b) => b.minIpk - a.minIpk);
    let band = bands.find((b) => ipk >= b.minIpk && ipk <= b.maxIpk) || bands.find((b) => ipk >= b.minIpk) || bands[bands.length - 1] || null;
    if (!band) return { suggested: null, baseBand: null, steps: ["Tidak ada rentang predikat yudisium yang terdaftar di Pengaturan."], warnings: [], complete: false };
    const steps = [], warnings = [];
    steps.push(`IPK ${fmt(ipk, d)} masuk rentang ${band.name} (${fmt(band.minIpk, d)}–${fmt(band.maxIpk, d)}).`);
    const cumLines = (b) => {
      const lines = [];
      if (b.maxSemesters != null) lines.push({ kind: "semester", status: check.semesters == null ? "unknown" : check.semesters <= b.maxSemesters ? "pass" : "fail", text: check.semesters == null ? `Jumlah semester belum diisi (syarat ${b.name}: maksimal ${b.maxSemesters} semester).` : `Semester ditempuh ${check.semesters} dari maksimal ${b.maxSemesters} semester.` });
      if (b.requiresNoPnSa) lines.push({ kind: "pnsa", status: check.everPnSa == null ? "unknown" : check.everPnSa ? "fail" : "pass", text: check.everPnSa == null ? "Riwayat PN/SA belum diperiksa (syarat: tidak pernah PN/SA)." : check.everPnSa ? "Pernah PN/SA." : "Tidak pernah PN/SA." });
      if (b.minLanguages > 0) lines.push({ kind: "bahasa", status: check.languages == null ? "unknown" : check.languages >= b.minLanguages ? "pass" : "fail", text: check.languages == null ? `Bahasa asing aktif belum diisi (syarat ${b.name}: minimal ${b.minLanguages}).` : `Bahasa asing dikuasai aktif: ${check.languages >= 2 ? "2 atau lebih" : check.languages} (syarat minimal ${b.minLanguages}).` });
      lines.push({ kind: "sks", status: finalCredits == null ? "unknown" : finalCredits >= b.minCredits ? "pass" : "fail", text: finalCredits == null ? `Total SKS akhir belum terhitung (syarat: paling sedikit ${fmtTrim(b.minCredits)} SKS).` : `Total SKS akhir ${fmtTrim(finalCredits)} dari syarat paling sedikit ${fmtTrim(b.minCredits)} SKS.` });
      return lines;
    };
    const rules = settings.yudisiumRules;
    const umumLines = () => [
      { kind: "sks", status: finalCredits == null ? "unknown" : finalCredits >= rules.minCredits ? "pass" : "fail", text: finalCredits == null ? `Total SKS akhir belum terhitung (syarat umum: paling sedikit ${fmtTrim(rules.minCredits)} SKS).` : `Total SKS akhir ${fmtTrim(finalCredits)} dari syarat paling sedikit ${fmtTrim(rules.minCredits)} SKS.` },
      { kind: "e", status: check.hasE == null ? "unknown" : check.hasE ? "fail" : "pass", text: check.hasE == null ? "Keberadaan nilai E belum diperiksa (syarat umum: tidak ada nilai E)." : check.hasE ? "Ada nilai E pada transkrip." : "Tidak ada nilai E." },
      { kind: "d", status: check.dPercent == null ? "unknown" : check.dPercent <= rules.maxDPct ? "pass" : "fail", text: check.dPercent == null ? `Persen SKS bernilai D belum diisi (syarat umum: paling banyak ${fmtTrim(rules.maxDPct)}% dari total SKS).` : `SKS bernilai D sebesar ${fmtTrim(check.dPercent)}% dari total SKS (batas ${fmtTrim(rules.maxDPct)}%).` },
      { kind: "mk", status: check.mkWajibOk == null ? "unknown" : check.mkWajibOk ? "pass" : "fail", text: check.mkWajibOk == null ? "Nilai MK wajib belum diperiksa (agama, Pancasila, kewarganegaraan, bahasa Indonesia, KKN — paling rendah C)." : check.mkWajibOk ? "Nilai MK wajib (agama, Pancasila, kewarganegaraan, bahasa Indonesia, KKN) paling rendah C." : "Ada nilai MK wajib di bawah C." },
    ];
    const render = (lines) => lines.forEach((l) => steps.push(`${statusWord(l.status)} — ${l.text}`));
    let suggested = band.name;
    if (band.family === "cumlaude") {
      const lines = cumLines(band); render(lines);
      const fails = lines.filter((l) => l.status === "fail");
      const langFail = fails.some((l) => l.kind === "bahasa");
      const otherFail = fails.some((l) => l.kind !== "bahasa");
      if (fails.length > 0 && !otherFail && langFail) {
        const target = bands.filter((b) => b.family === "cumlaude").sort((a, b) => a.minIpk - b.minIpk)[0];
        if (target && target.name !== band.name && cumLines(target).filter((l) => l.status === "fail").length === 0) {
          suggested = target.name;
          steps.push(`Bahasa asing aktif tidak memenuhi syarat ${band.name}; sesuai catatan ketentuan predikat yudisium, predikat diturunkan menjadi ${target.name} saja.`);
        }
      }
      if (otherFail) {
        const topUmum = bands.filter((b) => b.family === "umum").sort((a, b) => b.minIpk - a.minIpk)[0];
        if (topUmum) {
          suggested = topUmum.name;
          steps.push(`Syarat keluarga Cum Laude tidak terpenuhi, jadi predikat diturunkan ke ${topUmum.name} — predikat umum tertinggi — walaupun IPK berada di atas rentangnya.`);
          const lu = umumLines(); render(lu);
          lu.filter((l) => l.status === "fail").forEach((l) => warnings.push(`Syarat umum untuk ${topUmum.name} belum terpenuhi: ${l.text} Sekretaris yang memutuskan predikat akhirnya.`));
        }
      }
    } else {
      const lines = umumLines(); render(lines);
      lines.filter((l) => l.status === "fail").forEach((l) => warnings.push(`Syarat umum belum terpenuhi: ${l.text} Ini peringatan terbuka, bukan penolakan otomatis — sekretaris yang memutuskan predikat akhirnya.`));
    }
    if (ipk < rules.minIpk) {
      if (ipk >= rules.warnIpkLow) warnings.push(`IPK ${fmt(ipk, d)} berada pada rentang ${fmt(rules.warnIpkLow, d)}–${fmt(roundTo(rules.minIpk - 0.01, 2), d)}: menurut ketentuan, predikat pada rentang ini harus disertai alasan/pertimbangan. Ini peringatan, bukan vonis tidak lulus.`);
      else warnings.push(`IPK ${fmt(ipk, d)} berada di bawah ${fmt(rules.warnIpkLow, d)}, di luar rentang pertimbangan ${fmt(rules.warnIpkLow, d)}–${fmt(roundTo(rules.minIpk - 0.01, 2), d)}; perlu pertimbangan khusus dari pihak berwenang.`);
    }
    const complete = check.semesters != null && check.everPnSa != null && check.languages != null && check.hasE != null && check.dPercent != null && check.mkWajibOk != null && finalCredits != null;
    if (!complete) steps.push("Sebagian syarat belum diperiksa; saran ini sementara dan tidak menurunkan predikat karena item yang belum diisi.");
    return { suggested, baseBand: band.name, steps, warnings, complete };
  }

  function computeRecap(payload, settings) {
    const compIdx = comprehensiveIndex(settings);
    const shared = payload.comprehensiveScore != null ? payload.comprehensiveScore : null;
    const examiners = payload.examiners.map((ex) => {
      const lines = settings.components.map((c, i) => {
        const score = ex.mode === "components" ? (i === compIdx && shared != null ? shared : (ex.scores[i] != null ? ex.scores[i] : null)) : null;
        return { component: c.name, weight: c.weight, score, result: score == null ? null : (score * c.weight) / 100 };
      });
      let totalRaw = null;
      if (ex.present) {
        if (ex.mode === "total") totalRaw = ex.directTotal;
        else if (lines.every((l) => l.result != null)) totalRaw = lines.reduce((s, l) => s + (l.result || 0), 0);
      }
      return { role: ex.role, name: ex.name, present: ex.present, directTotal: ex.mode === "total" ? ex.directTotal : null, lines, total: totalRaw != null ? roundTo(totalRaw, settings.scoreDecimals) : null, totalRaw };
    });
    const present = examiners.filter((e) => e.present);
    const totals = present.map((e) => e.total).filter((t) => t != null);
    const complete = present.length > 0 && totals.length === present.length;
    const totalSum = complete ? roundTo(totals.reduce((a, b) => a + b, 0), settings.scoreDecimals) : null;
    const thesisScoreRaw = totalSum != null ? totalSum / present.length : null;
    const thesisScore = thesisScoreRaw != null ? roundTo(thesisScoreRaw, settings.scoreDecimals) : null;
    const band = thesisScore != null ? findBand(settings.gradeBands, thesisScore) : null;
    const credits = payload.thesisCredits != null ? payload.thesisCredits : settings.thesisCredits;
    const thesisWeight = band != null ? roundTo(band.mutu * credits, settings.scoreDecimals) : null;
    const finalTheory = payload.jnts != null && thesisWeight != null ? roundTo(payload.jnts + thesisWeight, settings.scoreDecimals) : null;
    const finalCredits = payload.jskss != null ? roundTo(payload.jskss + credits, 2) : null;
    const ipkRaw = finalTheory != null && finalCredits != null && finalCredits > 0 ? finalTheory / finalCredits : null;
    const ipk = ipkRaw != null ? roundTo(ipkRaw, settings.ipkDecimals) : null;
    const provisionalIpk = payload.jnts != null && payload.jskss != null && payload.jskss > 0 ? roundTo(payload.jnts / payload.jskss, settings.ipkDecimals) : null;
    return { examiners, presentCount: present.length, examinerCount: examiners.length, absentRoles: examiners.filter((e) => !e.present).map((e) => e.role), totalSum, thesisScore, thesisScoreRaw, letter: band ? band.letter : null, mutu: band ? band.mutu : null, thesisWeight, finalTheory, finalCredits, ipk, ipkRaw, provisionalIpk, yudisiumSuggestion: computeYudisium(payload.yudisiumCheck || { ...EMPTY_YUDISIUM_CHECK }, ipk, finalCredits, settings) };
  }

  function emptyPayload(s) {
    return { studentName: "", nim: "", thesisTitle: "", examDate: "", examTime: "", place: "", studyProgram: s.studyPrograms[0] || "", semester: null, semesterParity: "", academicYear: currentAcademicYear(), team: { ketua: "", sekretaris: "", pelaksana: "" }, jnts: null, jskss: null, thesisCredits: s.thesisCredits, comprehensiveScore: null, examiners: EXAMINER_ROLES.map((role) => ({ role, name: "", present: true, mode: "components", scores: s.components.map(() => null), directTotal: null })), yudisium: "", yudisiumCheck: { ...EMPTY_YUDISIUM_CHECK }, yudisiumOverrideReason: "", statusManual: "" };
  }
  function examplePayload(s) {
    const base = emptyPayload(s);
    // Contoh fiktif (bukan data mahasiswa asli) — dipakai tombol "Muat contoh".
    const names = { "Ketua Sidang": "Dosen Contoh 1", "Penguji I": "Dosen Contoh 2", "Penguji II": "Dosen Contoh 3", "Pembimbing I": "Dosen Contoh 4", "Pembimbing II": "Dosen Contoh 5" };
    const scores = {
      "Ketua Sidang": { "Isi": 80, "Bentuk dan Metodologi": 80, "Cara Mempertahankan": 80, "Penyajian Bahasa": 80, "Komprehensif": 80 },
      "Penguji I": { "Isi": 80, "Bentuk dan Metodologi": 80, "Cara Mempertahankan": 75, "Penyajian Bahasa": 70, "Komprehensif": 80 },
      "Penguji II": { "Isi": 80, "Bentuk dan Metodologi": 85, "Cara Mempertahankan": 85, "Penyajian Bahasa": 80, "Komprehensif": 80 },
      "Pembimbing I": { "Isi": 80, "Bentuk dan Metodologi": 80, "Cara Mempertahankan": 80, "Penyajian Bahasa": 70, "Komprehensif": 80 },
      "Pembimbing II": { "Isi": 80, "Bentuk dan Metodologi": 82, "Cara Mempertahankan": 82, "Penyajian Bahasa": 82, "Komprehensif": 80 },
    };
    return { ...base,
      studentName: "Mahasiswa Contoh", nim: "000000000",
      thesisTitle: "Contoh Judul Skripsi",
      examDate: "2026-12-01", examTime: "08:00 - 09:30 WIB", place: "Ruang Sidang Fakultas",
      studyProgram: "Ilmu Hadis", semester: 7, semesterParity: "ganjil", academicYear: "2026/2027",
      team: { ketua: "Dosen Contoh 1", sekretaris: "Tendik Contoh 1", pelaksana: "Tendik Contoh 2" },
      jnts: 500, jskss: 138, thesisCredits: s.thesisCredits, comprehensiveScore: 80,
      yudisium: "Cum Laude",
      statusManual: "Lulus",
      yudisiumCheck: { ...EMPTY_YUDISIUM_CHECK, semesters: 7 },
      examiners: base.examiners.map((ex) => ({ ...ex, name: names[ex.role] || ex.name, mode: "components", scores: s.components.map((c) => { const v = (scores[ex.role] || {})[c.name]; return v != null ? v : null; }) })) };
  }
  function formatTanggal(iso) {
    if (!iso) return "";
    const dt = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return iso;
    return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dt);
  }
  function recapText(p, c, s) {
    const d = s.scoreDecimals, L = [];
    L.push("REKAP NILAI MUNAQASYAH SKRIPSI");
    L.push(`Nama: ${p.studentName}`); if (p.nim) L.push(`NIM: ${p.nim}`);
    if (p.studyProgram) L.push(`Prodi: ${p.studyProgram}`);
    if (p.semester != null) L.push(`Semester: ${semesterLabel(p.semester)}${p.semesterParity ? " " + (p.semesterParity === "ganjil" ? "Ganjil" : "Genap") : ""}${p.academicYear ? ` — TA. ${p.academicYear}` : ""}`);
    else if (p.academicYear) L.push(`Tahun Akademik: ${p.academicYear}`);
    if (p.thesisTitle) L.push(`Judul Skripsi: ${p.thesisTitle}`);
    if (p.examDate) L.push(`Tanggal: ${formatTanggal(p.examDate)}`);
    const team = [["Ketua Penguji", (p.team && p.team.ketua) || (p.examiners.find((e) => e.role === "Ketua Sidang") || {}).name || ""], ["Sekretaris", (p.team && p.team.sekretaris) || ""], ...p.examiners.filter((e) => e.role !== "Ketua Sidang").map((e) => [e.role, e.name]), ["Pelaksana", (p.team && p.team.pelaksana) || ""]];
    if (team.some(([, n]) => n)) { L.push("", "Tim Penguji:"); team.forEach(([r, n]) => { if (n) L.push(`- ${r}: ${n}`); }); }
    if (p.comprehensiveScore != null) { const ci = comprehensiveIndex(s); const w = ci >= 0 ? s.components[ci].weight : undefined; L.push(`Nilai Komprehensif (sama untuk semua penguji): ${fmtTrim(p.comprehensiveScore)}${w != null ? ` x ${fmtTrim(w)}% = ${fmtTrim((p.comprehensiveScore * w) / 100)}` : ""}`); }
    L.push("", "Nilai per penguji:");
    c.examiners.forEach((e) => {
      if (!e.present) L.push(`- ${e.role}: tidak hadir`);
      else if (e.directTotal != null) L.push(`- ${e.role}${e.name ? ` (${e.name})` : ""}: Jumlah blangko ${fmt(e.total, d)}`);
      else L.push(`- ${e.role}${e.name ? ` (${e.name})` : ""}: ${e.lines.map((l) => `${l.component} ${fmtTrim(l.score)} x ${fmtTrim(l.weight)}% = ${fmtTrim(l.result)}`).join("; ")} -> Jumlah ${fmt(e.total, d)}`);
    });
    L.push("");
    const tr = rawNote(c.thesisScoreRaw, c.thesisScore);
    L.push(`Nilai Skripsi: ${fmt(c.totalSum, d)} / ${c.presentCount} = ${fmt(c.thesisScore, d)} (${c.letter || "—"})${tr ? ` — sebelum dibulatkan: ${tr}` : ""}`);
    L.push(`Bobot Nilai Skripsi = ${c.letter || "—"} = ${fmtTrim(c.mutu)} x ${fmtTrim(p.thesisCredits != null ? p.thesisCredits : s.thesisCredits)} = ${fmtTrim(c.thesisWeight)}`);
    L.push(`Nilai Teori = ${fmtTrim(p.jnts)} + ${fmtTrim(c.thesisWeight)} = ${fmtTrim(c.finalTheory)}`);
    L.push(`Nilai SKS = ${fmtTrim(p.jskss)} + ${fmtTrim(p.thesisCredits != null ? p.thesisCredits : s.thesisCredits)} = ${fmtTrim(c.finalCredits)}`);
    const ir = rawNote(c.ipkRaw, c.ipk);
    L.push(`IPK = ${fmt(c.ipk, s.ipkDecimals)}${ir ? ` — sebelum dibulatkan: ${ir}` : ""}`);
    if (c.yudisiumSuggestion && c.yudisiumSuggestion.suggested) { L.push("", `Saran predikat yudisium: ${c.yudisiumSuggestion.suggested}`); c.yudisiumSuggestion.steps.forEach((x) => L.push(`- ${x}`)); c.yudisiumSuggestion.warnings.forEach((x) => L.push(`- Peringatan: ${x}`)); }
    if (p.yudisium) L.push(`Yudisium = ${p.yudisium}`);
    if (p.yudisium && c.yudisiumSuggestion && c.yudisiumSuggestion.suggested && p.yudisium !== c.yudisiumSuggestion.suggested && p.yudisiumOverrideReason) L.push(`Alasan predikat akhir berbeda dari saran: ${p.yudisiumOverrideReason}`);
    if (p.statusManual) L.push(`Status Kelulusan: ${p.statusManual}`);
    if (p.place && p.examDate) L.push("", `${p.place}, ${formatTanggal(p.examDate)}`);
    return L.join("\n");
  }
  function mergeSettings(raw) {
    const base = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    if (!raw || typeof raw !== "object") return base;
    const out = { ...base, ...raw };
    out.yudisiumRules = { ...base.yudisiumRules, ...(raw.yudisiumRules || {}) };
    // Migrasi daftar bawaan lama (nama asli) ke daftar fiktif: hanya bila
    // daftar tersimpan persis sama dengan bawaan lama. Daftar yang sudah
    // diubah pengguna tidak disentuh. Daftar Prodi tidak ikut migrasi.
    const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
    if (sameList(out.lecturers, LEGACY_LECTURERS)) out.lecturers = base.lecturers.slice();
    if (sameList(out.tendikList, LEGACY_TENDIK)) out.tendikList = base.tendikList.slice();
    // Daftar status dari penyimpanan lama bisa belum ada / rusak: jaga agar
    // selalu berupa daftar teks tidak kosong, kalau tidak pakai bawaan.
    const gs = Array.isArray(out.graduationStatuses) ? out.graduationStatuses.map((x) => String(x == null ? "" : x).trim()).filter(Boolean) : [];
    out.graduationStatuses = gs.length ? gs : base.graduationStatuses.slice();
    // Pilihan sortir Riwayat dari penyimpanan lama bisa belum ada / tidak
    // dikenal: kembalikan ke bawaan "terbaru" (urutan simpan sekarang).
    out.riwayatSort = RIWAYAT_SORTS.includes(out.riwayatSort) ? out.riwayatSort : "terbaru";
    return out;
  }
  return { DEFAULT_SETTINGS, DEFAULT_LECTURERS, DEFAULT_TENDIK, DEFAULT_GRADUATION_STATUSES, EXAMINER_ROLES, SEMESTER_PRESETS, EMPTY_YUDISIUM_CHECK, roundTo, parseNum, fmt, fmtTrim, rawNote, toRoman, semesterLabel, currentAcademicYear, academicYearOptions, comprehensiveIndex, findBand, computeYudisium, computeRecap, emptyPayload, examplePayload, formatTanggal, recapText, mergeSettings, RIWAYAT_SORTS };
})();
if (typeof module !== "undefined" && module.exports) module.exports = KM;
