"use strict";
/* Antarmuka Kalkulator Munaqasyah (ekstensi) — vanilla JS, tanpa server.
   Semua data di chrome.storage.local lewat KMStore. */
let S = KM.mergeSettings(null); // settings aktif
let recaps = [];
let driveInfo = { spreadsheetId: "", lastSync: "" };
let view = "kalkulator";
let editingId = null;
let notice = "", error = "";
const $app = document.getElementById("app");
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const raw = (n) => (n == null || n === "" ? "" : String(n).replace(".", ","));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---- umpan balik aksi: spinner di tombol + toast ----
// Toast hidup di luar #app (render() mengganti isi #app), jadi tidak ikut terhapus.
let toastTimer = null, toastHideTimer = null;
function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.hidden = false;
  void t.offsetWidth;
  t.classList.add("show");
  clearTimeout(toastTimer); clearTimeout(toastHideTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove("show");
    toastHideTimer = setTimeout(() => { t.hidden = true; }, 200);
  }, 3000);
}
// Nonaktifkan tombol + tampilkan spinner selama aksi berjalan (min. 300 mdtk
// supaya sempat terlihat), lalu kembalikan tombol seperti semula. Satu jeda
// paint sebelum kerja dimulai supaya spinner sempat tampil.
async function withBusy(btn, busyText, fn) {
  if (!btn) return fn();
  const orig = btn.innerHTML;
  const started = Date.now();
  btn.disabled = true;
  btn.classList.add("busy");
  btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${esc(busyText)}`;
  await Promise.resolve();
  try { return await fn(); }
  finally {
    const elapsed = Date.now() - started;
    if (elapsed < 300) await new Promise((r) => setTimeout(r, 300 - elapsed));
    btn.disabled = false;
    btn.classList.remove("busy");
    btn.innerHTML = orig;
  }
}

// ---- navigasi lompat (jump link) di laman Kalkulator ----
// Bilah navigasi + FAB hidup di luar #app (render() mengganti isi #app),
// jadi tidak ikut terhapus; hanya ditampilkan saat tampilan Kalkulator aktif.
const JUMP_SECTIONS = ["sec-mahasiswa", "sec-tim", "sec-blangko", "sec-hasil"];
function jumpToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}
function updateJumpNav() {
  const nav = document.getElementById("jumpnav");
  const fab = document.getElementById("fab-top");
  if (!nav || !fab) return;
  if (view !== "kalkulator") { fab.hidden = true; return; }
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  fab.hidden = y <= 80;
  // Bagian aktif: bagian terakhir yang puncaknya sudah melewati 120px dari atas viewport.
  let cur = JUMP_SECTIONS[0];
  for (const id of JUMP_SECTIONS) {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top <= 120) cur = id;
  }
  nav.querySelectorAll("[data-jump]").forEach((b) => b.classList.toggle("active", b.dataset.jump === cur));
}
let jumpNavBound = false;
function bindJumpNav() {
  if (jumpNavBound) return; jumpNavBound = true;
  const nav = document.getElementById("jumpnav");
  const fab = document.getElementById("fab-top");
  if (nav) nav.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => jumpToSection(b.dataset.jump)));
  if (fab) fab.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  window.addEventListener("scroll", updateJumpNav, { passive: true });
}
bindJumpNav();

// ---- form state (angka disimpan sebagai teks agar "82,50" bisa diketik) ----
// Status Kelulusan: nilai tersimpan tetap satu teks (payload.statusManual).
// Di formulir ia dipecah jadi pilihan dropdown (statusSelect) dan isian
// tulis sendiri (statusCustom) yang muncul bila "lainnya" dipilih.
function statusOptions() { return Array.isArray(S.graduationStatuses) && S.graduationStatuses.length ? S.graduationStatuses : KM.DEFAULT_GRADUATION_STATUSES; }
function statusSelectOf(v) { const t = String(v || "").trim(); if (!t) return ""; return statusOptions().includes(t) ? t : "lainnya"; }
function statusCustomOf(v) { const t = String(v || "").trim(); if (!t || statusOptions().includes(t)) return ""; return t; }
// Program studi memakai pola yang sama: payload.studyProgram tetap satu teks,
// di formulir dipecah jadi studyProgramSelect + studyProgramCustom agar
// prodi yang belum ada di daftar bisa langsung ditulis bebas.
function studyProgramOptions() { return Array.isArray(S.studyPrograms) ? S.studyPrograms : []; }
function studyProgramSelectOf(v) { const t = String(v || "").trim(); if (!t) return ""; return studyProgramOptions().includes(t) ? t : "lainnya"; }
function studyProgramCustomOf(v) { const t = String(v || "").trim(); if (!t || studyProgramOptions().includes(t)) return ""; return t; }
function payloadToForm(p) {
  let shared = p.comprehensiveScore != null ? p.comprehensiveScore : null;
  if (shared == null) { const ci = KM.comprehensiveIndex(S); if (ci >= 0) for (const e of p.examiners) { if (e.scores[ci] != null) { shared = e.scores[ci]; break; } } }
  const sem = p.semester != null ? p.semester : null;
  const isPreset = sem != null && KM.SEMESTER_PRESETS.includes(sem);
  const ayOpts = KM.academicYearOptions();
  const ay = p.academicYear || "";
  return {
    studentName: p.studentName || "", nim: p.nim || "", thesisTitle: p.thesisTitle || "",
    examDate: p.examDate || "", examTime: p.examTime || "", place: p.place || "",
    studyProgramSelect: studyProgramSelectOf(p.studyProgram || ""),
    studyProgramCustom: studyProgramCustomOf(p.studyProgram || ""),
    semesterSelect: sem == null ? "" : isPreset ? String(sem) : "lainnya",
    semesterCustom: sem == null || isPreset ? "" : String(sem),
    semesterParity: p.semesterParity || "",
    academicYearSelect: ay === "" ? "" : ayOpts.includes(ay) ? ay : "lainnya",
    academicYearCustom: ay !== "" && !ayOpts.includes(ay) ? ay : "",
    teamKetua: (p.team && p.team.ketua) || (p.examiners.find((e) => e.role === "Ketua Sidang") || {}).name || "",
    teamSekretaris: (p.team && p.team.sekretaris) || "", teamPelaksana: (p.team && p.team.pelaksana) || "",
    jnts: raw(p.jnts), jskss: raw(p.jskss), thesisCredits: raw(p.thesisCredits),
    comprehensiveScore: raw(shared),
    examiners: p.examiners.map((e) => ({ role: e.role, name: e.name || "", present: e.present !== false, mode: e.mode || "components", scores: (e.scores || []).map(raw), directTotal: raw(e.directTotal) })),
    yudisium: p.yudisium || "",
    yudSemesters: raw(p.yudisiumCheck ? p.yudisiumCheck.semesters : null),
    yudEverPnSa: !p.yudisiumCheck || p.yudisiumCheck.everPnSa == null ? "" : p.yudisiumCheck.everPnSa ? "pernah" : "tidak",
    yudLanguages: !p.yudisiumCheck || p.yudisiumCheck.languages == null ? "" : p.yudisiumCheck.languages >= 2 ? "2" : String(p.yudisiumCheck.languages),
    yudHasE: !p.yudisiumCheck || p.yudisiumCheck.hasE == null ? "" : p.yudisiumCheck.hasE ? "ada" : "tidak",
    yudDPercent: raw(p.yudisiumCheck ? p.yudisiumCheck.dPercent : null),
    yudMkWajibOk: !p.yudisiumCheck || p.yudisiumCheck.mkWajibOk == null ? "" : p.yudisiumCheck.mkWajibOk ? "ya" : "tidak",
    yudOverrideReason: p.yudisiumOverrideReason || "",
    statusSelect: statusSelectOf(p.statusManual || ""),
    statusCustom: statusCustomOf(p.statusManual || ""),
  };
}
function formToPayload(f) {
  const shared = KM.parseNum(f.comprehensiveScore);
  const ci = KM.comprehensiveIndex(S);
  const custom = KM.parseNum(f.semesterCustom);
  const semester = f.semesterSelect === "lainnya" ? (custom == null || custom < 1 ? null : Math.trunc(custom)) : f.semesterSelect === "" ? null : Number(f.semesterSelect);
  return {
    studentName: f.studentName.trim(), nim: f.nim.trim(), thesisTitle: f.thesisTitle.trim(),
    examDate: f.examDate, examTime: f.examTime.trim(), place: f.place.trim(),
    studyProgram: f.studyProgramSelect === "lainnya" ? f.studyProgramCustom.trim() : (f.studyProgramSelect || ""), semester, semesterParity: f.semesterParity,
    academicYear: f.academicYearSelect === "lainnya" ? f.academicYearCustom.trim() : f.academicYearSelect,
    team: { ketua: f.teamKetua.trim(), sekretaris: f.teamSekretaris.trim(), pelaksana: f.teamPelaksana.trim() },
    jnts: KM.parseNum(f.jnts), jskss: KM.parseNum(f.jskss), thesisCredits: KM.parseNum(f.thesisCredits),
    comprehensiveScore: shared,
    examiners: f.examiners.map((e) => ({ role: e.role, name: e.name.trim(), present: e.present, mode: e.mode, scores: e.scores.map((s, i) => (i === ci && shared != null ? shared : KM.parseNum(s))), directTotal: KM.parseNum(e.directTotal) })),
    yudisium: f.yudisium.trim(),
    yudisiumCheck: { semesters: KM.parseNum(f.yudSemesters), everPnSa: f.yudEverPnSa === "" ? null : f.yudEverPnSa === "pernah", languages: f.yudLanguages === "" ? null : Number(f.yudLanguages), hasE: f.yudHasE === "" ? null : f.yudHasE === "ada", dPercent: KM.parseNum(f.yudDPercent), mkWajibOk: f.yudMkWajibOk === "" ? null : f.yudMkWajibOk === "ya" },
    yudisiumOverrideReason: f.yudOverrideReason.trim(),
    statusManual: f.statusSelect === "lainnya" ? f.statusCustom.trim() : (f.statusSelect || ""),
  };
}
let F = payloadToForm(KM.emptyPayload(KM.DEFAULT_SETTINGS));
function syncExaminerNames() {
  // Nama Ketua Sidang mengikuti Ketua Penguji; nama blangko lain mengikuti Tim.
  const kIdx = F.examiners.findIndex((e) => e.role === "Ketua Sidang");
  if (kIdx >= 0) F.examiners[kIdx].name = F.teamKetua;
}
function currentComputed() { syncExaminerNames(); return KM.computeRecap(formToPayload(F), S); }
function stableStringify(v) {
  if (v == null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(stableStringify).join(",") + "]";
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stableStringify(v[k])).join(",") + "}";
}
function formIsDirty() {
  // True bila formulir berisi isian (termasuk contoh yang dimuat) yang belum disimpan.
  try { syncExaminerNames(); return stableStringify(formToPayload(F)) !== stableStringify(KM.emptyPayload(S)); }
  catch { return true; }
}
function semesterNumber() {
  if (F.semesterSelect === "lainnya") { const v = KM.parseNum(F.semesterCustom); return v == null ? null : Math.trunc(v); }
  return F.semesterSelect === "" ? null : Number(F.semesterSelect);
}

// ---- render: Kalkulator ----
function field(label, inner, hint) { return `<div><label class="lbl">${esc(label)}</label>${inner}${hint ? `<p class="dim small" style="margin:4px 0 0">${hint}</p>` : ""}</div>`; }
function inp(id, val, extra = "") { return `<input class="inp" id="${id}" value="${esc(val)}" ${extra}>`; }

// ---- combobox buatan aplikasi (pengganti datalist bawaan browser) ----
// Panah selalu terlihat dan bisa diklik untuk menampilkan SELURUH daftar;
// mengetik menyaring pilihan seperti pencarian kata kunci. Perilaku sama di
// semua browser/perangkat, tidak bergantung datalist bawaan yang panahnya
// samar/tidak ada dan sarannya dikendalikan browser.
const COMBO_LISTS = {
  dosen: { items: () => S.lecturers, arrow: "Tampilkan daftar dosen", empty: "Belum ada di daftar — lanjutkan mengetik, lalu simpan ke daftar" },
  tendik: { items: () => S.tendikList, arrow: "Tampilkan daftar tendik", empty: "Belum ada di daftar — lanjutkan mengetik, lalu simpan ke daftar" },
  yudisium: { items: () => (Array.isArray(S.yudisiumOptions) ? S.yudisiumOptions : []), arrow: "Tampilkan daftar pilihan predikat", empty: "Belum ada di daftar pilihan — lanjutkan mengetik, lalu simpan ke daftar pilihan predikat" },
};
function comboInput(id, val, kind, extra = "") {
  return `<div class="combo" data-combo="${kind}"><input class="inp combo-input" id="${id}" value="${esc(val)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" ${extra}><button type="button" class="combo-arrow" data-combo-arrow="${id}" tabindex="-1" aria-label="${COMBO_LISTS[kind].arrow}" aria-expanded="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="combo-list" id="${id}-list" role="listbox" hidden></div></div>`;
}
function comboParts(wrap) { return { input: wrap.querySelector(".combo-input"), arrow: wrap.querySelector(".combo-arrow"), list: wrap.querySelector(".combo-list") }; }
function closeCombo(wrap) {
  const { input, arrow, list } = comboParts(wrap);
  list.hidden = true; wrap.classList.remove("open"); wrap._comboHi = -1;
  input.setAttribute("aria-expanded", "false"); arrow.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}
function closeAllCombos(except) { document.querySelectorAll(".combo.open").forEach((w) => { if (w !== except) closeCombo(w); }); }
function openCombo(wrap, items) {
  const { input, arrow, list } = comboParts(wrap);
  wrap._comboItems = items; wrap._comboHi = -1;
  list.innerHTML = items.length
    ? items.map((n, i) => `<button type="button" class="combo-opt" role="option" id="${input.id}-opt-${i}" data-combo-value="${esc(n)}">${esc(n)}</button>`).join("")
    : `<div class="combo-empty">${esc(COMBO_LISTS[wrap.dataset.combo].empty)}</div>`;
  closeAllCombos(wrap);
  list.hidden = false; wrap.classList.add("open");
  input.setAttribute("aria-expanded", "true"); arrow.setAttribute("aria-expanded", "true");
}
function comboFiltered(wrap) {
  const q = comboParts(wrap).input.value.trim().toLowerCase();
  const all = COMBO_LISTS[wrap.dataset.combo].items();
  return q ? all.filter((n) => String(n).toLowerCase().includes(q)) : [...all];
}
function comboHighlight(wrap, dir) {
  const items = wrap._comboItems || []; if (!items.length) return;
  let hi = (wrap._comboHi == null ? -1 : wrap._comboHi) + dir;
  if (hi < 0) hi = items.length - 1; if (hi >= items.length) hi = 0;
  wrap._comboHi = hi;
  const { input, list } = comboParts(wrap);
  const opts = list.querySelectorAll(".combo-opt");
  opts.forEach((el, i) => el.classList.toggle("hi", i === hi));
  const el = opts[hi];
  if (el) { input.setAttribute("aria-activedescendant", el.id); if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" }); }
}
function selectCombo(wrap, value) {
  const { input } = comboParts(wrap);
  input.value = value; closeCombo(wrap);
  // Alur yang sama seperti meninggalkan kolom: captureForm + render.
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
let comboOutsideBound = false;
function bindCombos() {
  if (!comboOutsideBound) {
    comboOutsideBound = true;
    const outside = (ev) => { if (!(ev.target.closest && ev.target.closest(".combo"))) closeAllCombos(null); };
    document.addEventListener("mousedown", outside);
    document.addEventListener("click", outside);
  }
  $app.querySelectorAll(".combo").forEach((wrap) => {
    const { input, arrow, list } = comboParts(wrap);
    input.addEventListener("input", () => openCombo(wrap, comboFiltered(wrap)));
    input.addEventListener("keydown", (ev) => {
      const open = !list.hidden;
      if (ev.key === "ArrowDown") { ev.preventDefault(); if (!open) openCombo(wrap, comboFiltered(wrap)); comboHighlight(wrap, 1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); if (!open) openCombo(wrap, comboFiltered(wrap)); comboHighlight(wrap, -1); }
      else if (ev.key === "Enter" && open && wrap._comboHi >= 0) { ev.preventDefault(); selectCombo(wrap, wrap._comboItems[wrap._comboHi]); }
      else if (ev.key === "Escape" && open) { ev.preventDefault(); closeCombo(wrap); }
    });
    input.addEventListener("blur", () => closeCombo(wrap));
    // Cegah blur (yang memicu render ulang) saat panah/pilihan diklik dari kolom aktif.
    arrow.addEventListener("mousedown", (ev) => { if (document.activeElement === input) ev.preventDefault(); });
    arrow.addEventListener("click", () => { if (list.hidden) openCombo(wrap, [...COMBO_LISTS[wrap.dataset.combo].items()]); else closeCombo(wrap); });
    list.addEventListener("mousedown", (ev) => { if (ev.target.closest && ev.target.closest(".combo-opt")) ev.preventDefault(); });
    list.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest(".combo-opt"); if (b) selectCombo(wrap, b.dataset.comboValue); });
  });
}

function teamField(id, label, val, listId, listNoun) {
  const list = listId === "daftar-tendik" ? S.tendikList : S.lecturers;
  const known = val.trim() !== "" && list.some((n) => n.toLowerCase() === val.trim().toLowerCase());
  return field(label, comboInput(id, val, listId === "daftar-tendik" ? "tendik" : "dosen") + (!known && val.trim() ? `<button type="button" class="btn small save-name" data-save-name="${esc(val.trim())}" data-list="${listId}">Simpan ke ${esc(listNoun)}</button>` : ""));
}
function teamExaminerField(idx, id, label, val) {
  // Kolom nama penguji pemberi nilai + set kehadiran tepat di sampingnya.
  // Kehadiran hanya diset di sini; blangko nilai di bawah mengikutinya otomatis.
  const e = F.examiners[idx];
  const known = val.trim() !== "" && S.lecturers.some((n) => n.toLowerCase() === val.trim().toLowerCase());
  const toggle = `<div class="seg team-pres" role="group" aria-label="Kehadiran ${esc(label)}"><button type="button" data-pres-top="${idx}" data-v="1" class="${e.present ? "on" : ""}">Hadir</button><button type="button" data-pres-top="${idx}" data-v="0" class="${!e.present ? "on" : ""}">Tidak hadir</button></div>`;
  const status = e.present
    ? `<p class="dim small" style="margin:4px 0 0">Hadir — blangko nilainya di bawah siap diisi.</p>`
    : `<p class="dim small" style="margin:4px 0 0">Tidak hadir — blangko nilainya di bawah tertutup dan tidak ikut dihitung.</p>`;
  return field(label, `<div class="row" style="align-items:flex-start"><div style="flex:1;min-width:130px">${comboInput(id, val, "dosen")}</div>${toggle}</div>` + status + (!known && val.trim() ? `<button type="button" class="btn small save-name" data-save-name="${esc(val.trim())}" data-list="daftar-dosen">Simpan ke Daftar Dosen</button>` : ""));
}
function renderKalkulator() {
  const c = currentComputed();
  const ci = KM.comprehensiveIndex(S);
  const comp = ci >= 0 ? S.components[ci] : null;
  const compVal = KM.parseNum(F.comprehensiveScore);
  const compRes = compVal != null && comp ? (compVal * comp.weight) / 100 : null;
  const wTotal = S.components.reduce((a, x) => a + x.weight, 0);
  const prodiOpts = [...studyProgramOptions()];
  if (F.studyProgramSelect && F.studyProgramSelect !== "lainnya" && !prodiOpts.includes(F.studyProgramSelect)) prodiOpts.push(F.studyProgramSelect);
  const prodiCustomKnown = F.studyProgramCustom.trim() !== "" && prodiOpts.some((n) => n.toLowerCase() === F.studyProgramCustom.trim().toLowerCase());
  const semNum = semesterNumber();
  const sug = c.yudisiumSuggestion;
  const presentNow = F.examiners.filter((e) => e.present).length;
  const absentNow = F.examiners.filter((e) => !e.present).map((e) => e.role);
  $app.innerHTML = `
  <h1>Hitung nilai munaqasyah</h1>
  <p class="dim">Isi nilai dari blangko kelima penguji dan data transkrip sementara — nilai skripsi dan IPK terhitung otomatis. Formulir terbuka kosong; isi dari awal.</p>
  ${Math.abs(wTotal - 100) > 0.001 ? `<p class="warn">Perhatian: total bobot komponen di Pengaturan saat ini ${KM.fmtTrim(wTotal)}%, bukan 100%.</p>` : ""}
  ${error ? `<p class="warn err" role="alert">${esc(error)}</p>` : ""}${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}
  <section id="sec-mahasiswa" class="jumpsec">
  <h2>Data mahasiswa</h2>
  <div class="grid g2">
    ${field("Nama mahasiswa", inp("f-studentName", F.studentName, 'placeholder="Nama lengkap mahasiswa"'))}
    ${field("NIM", inp("f-nim", F.nim, 'placeholder="Nomor induk mahasiswa"'))}
    ${field("Program studi", `<select class="inp" id="f-studyProgramSelect"><option value="" ${F.studyProgramSelect === "" ? "selected" : ""}>— Pilih program studi —</option>${prodiOpts.map((p) => `<option value="${esc(p)}" ${p === F.studyProgramSelect ? "selected" : ""}>${esc(p)}</option>`).join("")}<option value="lainnya" ${F.studyProgramSelect === "lainnya" ? "selected" : ""}>Lainnya (tulis sendiri)</option></select>` + (F.studyProgramSelect === "lainnya" ? inp("f-studyProgramCustom", F.studyProgramCustom, 'placeholder="Tulis nama program studi, misal Hukum Ekonomi Syariah" style="margin-top:8px"') + (F.studyProgramCustom.trim() && !prodiCustomKnown ? `<button type="button" class="btn small" id="btn-save-prodi" style="margin-top:8px">Simpan “${esc(F.studyProgramCustom.trim())}” ke daftar prodi</button>` : `<p class="dim small" style="margin:4px 0 0">Setelah ditulis dan kolom ini ditinggalkan, prodi baru bisa disimpan ke daftar prodi agar berikutnya tinggal dipilih dari dropdown.</p>`) : ""), "Belum ada di daftar? Pilih Lainnya lalu tulis sendiri. Daftar lengkap dikelola di Pengaturan.")}
    <div><label class="lbl">Semester</label>
      <select class="inp" id="f-semesterSelect"><option value="">— Pilih semester —</option>
      ${KM.SEMESTER_PRESETS.map((n) => `<option value="${n}" ${F.semesterSelect === String(n) ? "selected" : ""}>${esc(KM.semesterLabel(n))}</option>`).join("")}
      <option value="lainnya" ${F.semesterSelect === "lainnya" ? "selected" : ""}>Lainnya (tulis sendiri)</option></select>
      ${F.semesterSelect === "lainnya" ? inp("f-semesterCustom", F.semesterCustom, 'placeholder="Tulis angka semester, misal 16" inputmode="numeric" style="margin-top:8px"') : ""}
      ${semNum != null ? `<p class="dim small" style="margin:4px 0 0">Semester ${esc(KM.semesterLabel(semNum))}${F.semesterParity ? ` — ${F.semesterParity === "ganjil" ? "Ganjil" : "Genap"}` : ""}</p>` : ""}
    </div>
    ${field("Ganjil / Genap", `<select class="inp" id="f-semesterParity"><option value="">— Ikuti pilihan semester —</option><option value="ganjil" ${F.semesterParity === "ganjil" ? "selected" : ""}>Ganjil</option><option value="genap" ${F.semesterParity === "genap" ? "selected" : ""}>Genap</option></select>`, "Terisi otomatis dari semester; tetap bisa diubah sendiri.")}
    <div><label class="lbl">Tahun akademik</label>
      <select class="inp" id="f-academicYearSelect"><option value="">— Pilih tahun akademik —</option>
      ${KM.academicYearOptions().map((y) => `<option ${F.academicYearSelect === y ? "selected" : ""}>${y}</option>`).join("")}
      <option value="lainnya" ${F.academicYearSelect === "lainnya" ? "selected" : ""}>Lainnya (tulis sendiri)</option></select>
      ${F.academicYearSelect === "lainnya" ? inp("f-academicYearCustom", F.academicYearCustom, 'placeholder="Misal 2023/2024" style="margin-top:8px"') : ""}
    </div>
    ${field("Hari, tanggal sidang", inp("f-examDate", F.examDate, 'type="date"') + (F.examDate ? `<p class="dim small" style="margin:4px 0 0">${esc(KM.formatTanggal(F.examDate))}</p>` : ""))}
    <div class="grid g2">
      ${field("Jam", inp("f-examTime", F.examTime, 'placeholder="Contoh: 08:00 - 09:30 WIB"'))}
      ${field("Tempat", inp("f-place", F.place, 'placeholder="Contoh: Ruang sidang fakultas"'))}
    </div>
    <div style="grid-column:1/-1">${field("Judul skripsi", `<textarea class="inp" id="f-thesisTitle" rows="2" placeholder="Judul skripsi yang diujikan">${esc(F.thesisTitle)}</textarea>`)}</div>
  </div>
  <h2>Transkrip nilai sementara</h2>
  <div class="grid g2">
    ${field("JNTS (Jumlah Nilai Teori Sementara)", inp("f-jnts", F.jnts, 'inputmode="decimal" placeholder="Contoh: 500"'))}
    ${field("JSKSS (Jumlah SKS Sementara)", inp("f-jskss", F.jskss, 'inputmode="decimal" placeholder="Contoh: 138"'))}
    ${field("SKS tugas akhir (skripsi)", inp("f-thesisCredits", F.thesisCredits, 'inputmode="decimal"'), `Bawaan dari Pengaturan: ${KM.fmtTrim(S.thesisCredits)} SKS.${c.provisionalIpk != null ? ` IPK sementara: ${KM.fmt(c.provisionalIpk, S.ipkDecimals)}.` : ""}`)}
  </div>
  ${comp ? `<div class="card"><h3 style="margin-top:0">Nilai Komprehensif — diisi satu kali</h3>
    <p class="dim">Nilai ini sama di semua blangko, cukup dientri di sini. Otomatis dipakai pada baris Komprehensif (bobot ${KM.fmtTrim(comp.weight)}%) di kelima blangko.</p>
    <div class="row"><div style="width:180px">${field("Nilai Komprehensif", inp("f-comprehensiveScore", F.comprehensiveScore, 'inputmode="decimal" placeholder="Contoh: 80,00"'))}</div>
    <p class="dim">Hasil tertimbang di tiap blangko: <strong class="tnum">${KM.fmtTrim(compRes)}</strong>${compVal != null ? ` (${KM.fmtTrim(compVal)} × ${KM.fmtTrim(comp.weight)}%)` : ""}</p></div></div>` : ""}
  </section>
  <section id="sec-tim" class="jumpsec">
  <h2>Tim Penguji</h2>
  <p class="dim">Set nama tim dan kehadiran sekali di sini — blangko nilai di bawah otomatis mengikuti: penguji yang hadir blangkonya langsung siap diisi, yang tidak hadir blangkonya tertutup dan tidak ikut dihitung. Ketik beberapa huruf, saran nama muncul — atau ketuk panah di kanan kolom untuk melihat seluruh daftar: dosen untuk Ketua/Penguji/Pembimbing, tendik untuk Sekretaris dan Pelaksana. Sekretaris dan Pelaksana tidak memberi nilai, jadi tidak ada set kehadiran untuk mereka.</p>
  <p class="notice" role="status">Kehadiran penguji pemberi nilai: <strong>${presentNow} dari ${F.examiners.length} hadir</strong>${absentNow.length ? ` — tidak hadir: ${esc(absentNow.join(", "))}` : ""}</p>
  <div class="grid g2">
    ${teamExaminerField(0, "f-teamKetua", "Ketua Penguji", F.teamKetua)}
    ${teamField("f-teamSekretaris", "Sekretaris (tidak memberi nilai)", F.teamSekretaris, "daftar-tendik", "Daftar Tendik")}
    ${F.examiners.filter((e) => e.role !== "Ketua Sidang").map((e) => teamExaminerField(F.examiners.indexOf(e), "f-exname-" + F.examiners.indexOf(e), e.role, e.name)).join("")}
    ${teamField("f-teamPelaksana", "Pelaksana (tidak memberi nilai)", F.teamPelaksana, "daftar-tendik", "Daftar Tendik")}
  </div>
  </section>
  <section id="sec-blangko" class="jumpsec">
  <h2>Blangko tim penguji</h2>
  <p class="dim">Kehadiran diatur di bagian Tim Penguji di atas dan blangko ini mengikutinya otomatis. Penguji yang tidak hadir blangkonya tertutup dan tidak ikut dihitung — bukan dihitung nol.</p>
  <div class="grid g2">${F.examiners.map((e, idx) => examinerCard(e, idx, c.examiners[idx], ci)).join("")}</div>
  </section>
  <section id="sec-hasil" class="jumpsec">
  ${renderHasil(c, sug)}
  </section>
  <div class="row" style="margin-top:16px">
    <button type="button" class="btn primary" id="btn-save">Simpan rekap</button>
    <button type="button" class="btn" id="btn-copy">Salin ringkasan</button>
    <button type="button" class="btn" id="btn-example">Muat contoh</button>
    <button type="button" class="btn danger" id="btn-reset">Reset / Bersihkan</button>
  </div>
  <p class="dim small" style="margin:6px 0 0">Reset / Bersihkan membatalkan contoh yang dimuat dan mengosongkan seluruh formulir kembali ke keadaan awal. Bila ada isian yang belum disimpan, tombol meminta satu ketuk lagi sebagai konfirmasi sebelum membersihkan.</p>
  <div id="copybox"></div>`;
  bindKalkulator();
}
function examinerCard(e, idx, res, ci) {
  const name = e.role === "Ketua Sidang" ? F.teamKetua : e.name;
  return `<div class="card${e.present ? "" : " absent"}">
    <div class="exam-head"><div><strong>${esc(e.role)}</strong><div class="dim small">${esc(name || "Nama belum diset di Tim Penguji")}</div></div>
    <span class="pres-badge ${e.present ? "on" : "off"}">${e.present ? "Hadir" : "Tidak hadir"}</span></div>
    ${e.present ? `<div class="seg" style="margin-top:10px"><button type="button" data-mode="${idx}" data-v="components" class="${e.mode === "components" ? "on" : ""}">Per komponen</button><button type="button" data-mode="${idx}" data-v="total" class="${e.mode === "total" ? "on" : ""}">Jumlah langsung</button></div>
    ${e.mode === "total" ? `<div style="margin-top:10px;max-width:200px">${field("Jumlah blangko", inp("ex-total-" + idx, e.directTotal, 'inputmode="decimal"'))}</div>`
      : `<table class="tbl" style="margin-top:8px">${S.components.map((comp, i) => {
          const line = res ? res.lines[i] : null;
          if (i === ci) return `<tr><td>${esc(comp.name)}<div class="dim small">Bobot ${KM.fmtTrim(comp.weight)}% · Sama untuk semua penguji</div></td><td class="tnum">${KM.fmtTrim(line ? line.score : null)}</td><td class="tnum">${KM.fmtTrim(line ? line.result : null)}</td></tr>`;
          return `<tr><td>${esc(comp.name)}<div class="dim small">Bobot ${KM.fmtTrim(comp.weight)}%</div></td><td style="width:96px"><input class="inp tnum" data-score="${idx}:${i}" value="${esc(e.scores[i] || "")}" inputmode="decimal" aria-label="${esc(comp.name)} ${esc(e.role)}"></td><td class="tnum" style="width:70px">${KM.fmtTrim(line ? line.result : null)}</td></tr>`;
        }).join("")}</table>`}
    <p style="margin:10px 0 0">Jumlah blangko: <strong class="tnum big" style="font-size:24px">${KM.fmt(res ? res.total : null, S.scoreDecimals)}</strong>
    ${res && KM.rawNote(res.totalRaw, res.total) ? `<span class="dim small">sebelum dibulatkan: ${KM.rawNote(res.totalRaw, res.total)}</span>` : ""}</p>`
    : `<p class="dim" style="margin:10px 0 0">Tidak hadir — blangko tertutup dan tidak ikut dihitung. Bila ternyata hadir, ubah kehadirannya di bagian <strong>Tim Penguji</strong> di atas; blangko ini langsung terbuka dan siap diisi.</p>`}
  </div>`;
}

function renderHasil(c, sug) {
  const p = formToPayload(F);
  const statusOpts = [...statusOptions()];
  if (F.statusSelect && F.statusSelect !== "lainnya" && !statusOpts.includes(F.statusSelect)) statusOpts.push(F.statusSelect);
  const statusCustomKnown = F.statusCustom.trim() !== "" && statusOpts.some((n) => n.toLowerCase() === F.statusCustom.trim().toLowerCase());
  const yudisiumValue = F.yudisium.trim();
  const yudisiumKnown = yudisiumValue !== "" && (Array.isArray(S.yudisiumOptions) ? S.yudisiumOptions : []).some((n) => String(n).toLowerCase() === yudisiumValue.toLowerCase());
  const row = (l, v) => `<tr><td class="dim">${esc(l)}</td><td class="tnum" style="text-align:right"><strong>${esc(v)}</strong></td></tr>`;
  return `<div class="card"><h3 style="margin-top:0">Hasil perhitungan</h3>
  <div class="grid g2">
    <div><p class="dim small" style="margin:0">Nilai skripsi</p><p class="big tnum">${KM.fmt(c.thesisScore, S.scoreDecimals)}${c.letter ? ` <span class="gold" style="font-size:28px">${esc(c.letter)}</span>` : ""}</p>
    ${KM.rawNote(c.thesisScoreRaw, c.thesisScore) ? `<p class="dim small">Sebelum dibulatkan: ${KM.rawNote(c.thesisScoreRaw, c.thesisScore)}</p>` : ""}
    <p class="dim small">${c.presentCount} dari ${c.examinerCount} penguji hadir${c.absentRoles.length ? ` — tidak hadir: ${esc(c.absentRoles.join(", "))}` : ""}</p></div>
    <div><p class="dim small" style="margin:0">IPK akhir</p><p class="big tnum gold">${KM.fmt(c.ipk, S.ipkDecimals)}</p>
    ${KM.rawNote(c.ipkRaw, c.ipk) ? `<p class="dim small">Sebelum dibulatkan: ${KM.rawNote(c.ipkRaw, c.ipk)}</p>` : ""}
    <p class="dim small">IPK sementara: ${KM.fmt(c.provisionalIpk, S.ipkDecimals)}</p></div>
  </div>
  <table class="tbl" style="margin-top:10px">
    ${row(`Jumlah nilai ${c.presentCount} penguji hadir`, KM.fmt(c.totalSum, S.scoreDecimals))}
    ${row(`Nilai skripsi (${KM.fmt(c.totalSum, S.scoreDecimals)} ÷ ${c.presentCount})`, `${KM.fmt(c.thesisScore, S.scoreDecimals)}${c.letter ? ` — huruf ${c.letter}, mutu ${KM.fmtTrim(c.mutu)}` : ""}`)}
    ${row(`Bobot nilai skripsi (${KM.fmtTrim(c.mutu)} × ${KM.fmtTrim(p.thesisCredits != null ? p.thesisCredits : S.thesisCredits)} SKS)`, KM.fmtTrim(c.thesisWeight))}
    ${row(`Nilai teori akhir (${KM.fmtTrim(p.jnts)} + ${KM.fmtTrim(c.thesisWeight)})`, KM.fmtTrim(c.finalTheory))}
    ${row(`SKS akhir (${KM.fmtTrim(p.jskss)} + ${KM.fmtTrim(p.thesisCredits != null ? p.thesisCredits : S.thesisCredits)})`, KM.fmtTrim(c.finalCredits))}
    ${row("IPK akhir", KM.fmt(c.ipk, S.ipkDecimals))}
    ${row("Status kelulusan (dipilih sekretaris)", p.statusManual || "— belum dipilih —")}
  </table>
  <h3>Yudisium terbantu</h3>
  <p class="dim">Predikat disarankan dari rentang IPK, lalu syaratnya diperiksa satu per satu. Saran ini bukan keputusan otomatis — predikat akhir tetap ditetapkan sekretaris.</p>
  <div class="grid g2">
    ${field("Jumlah semester ditempuh", inp("f-yudSemesters", F.yudSemesters, 'inputmode="numeric" placeholder="Contoh: 8"'))}
    ${field("Pernah PN / SA?", `<select class="inp" id="f-yudEverPnSa"><option value="">Belum diperiksa</option><option value="tidak" ${F.yudEverPnSa === "tidak" ? "selected" : ""}>Tidak pernah</option><option value="pernah" ${F.yudEverPnSa === "pernah" ? "selected" : ""}>Pernah</option></select>`)}
    ${field("Bahasa asing dikuasai aktif", `<select class="inp" id="f-yudLanguages"><option value="">Belum diperiksa</option><option value="0" ${F.yudLanguages === "0" ? "selected" : ""}>Tidak ada</option><option value="1" ${F.yudLanguages === "1" ? "selected" : ""}>1 bahasa</option><option value="2" ${F.yudLanguages === "2" ? "selected" : ""}>2 bahasa atau lebih</option></select>`)}
    ${field("Ada nilai E di transkrip?", `<select class="inp" id="f-yudHasE"><option value="">Belum diperiksa</option><option value="tidak" ${F.yudHasE === "tidak" ? "selected" : ""}>Tidak ada</option><option value="ada" ${F.yudHasE === "ada" ? "selected" : ""}>Ada</option></select>`)}
    ${field("SKS bernilai D (% dari total SKS)", inp("f-yudDPercent", F.yudDPercent, 'inputmode="decimal" placeholder="Contoh: 4,5"'))}
    ${field("Nilai MK wajib paling rendah C?", `<select class="inp" id="f-yudMkWajibOk"><option value="">Belum diperiksa</option><option value="ya" ${F.yudMkWajibOk === "ya" ? "selected" : ""}>Ya — agama, Pancasila, kewarganegaraan, bahasa Indonesia, KKN semua ≥ C</option><option value="tidak" ${F.yudMkWajibOk === "tidak" ? "selected" : ""}>Ada yang di bawah C</option></select>`)}
  </div>
  <p class="dim small">Total SKS akhir diambil otomatis: <strong class="tnum">${KM.fmtTrim(c.finalCredits)} SKS</strong> — syarat paling sedikit ${KM.fmtTrim(S.yudisiumRules.minCredits)} SKS.</p>
  ${sug ? `<div class="notice"><p class="dim small" style="margin:0">Saran predikat</p><p style="font-size:24px;font-weight:800;margin:2px 0">${esc(sug.suggested || "—")}</p>
    ${!sug.complete ? `<p class="small" style="margin:0"><strong>Saran sementara</strong> — sebagian syarat belum diperiksa.</p>` : ""}
    <ul class="steps">${sug.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${sug.warnings.map((w) => `<p class="warn">${esc(w)}</p>`).join("")}</div>` : ""}
  <div class="grid g2" style="margin-top:12px">
    <div><label class="lbl">Predikat yudisium akhir</label><div class="row"><div style="flex:1;min-width:0">${comboInput("f-yudisium", F.yudisium, "yudisium", 'placeholder="Pilih atau tulis predikat akhir"')}</div><button type="button" class="btn" id="btn-use-sug" ${sug && sug.suggested ? "" : "disabled"}>Pakai saran</button></div>${yudisiumValue && !yudisiumKnown ? `<button type="button" class="btn small" id="btn-save-yudisium" style="margin-top:8px">Simpan “${esc(yudisiumValue)}” ke daftar pilihan predikat</button>` : ""}</div>
    ${field("Alasan bila berbeda dari saran", inp("f-yudOverrideReason", F.yudOverrideReason, 'placeholder="Alasan atau pertimbangan sekretaris"'))}
    <div><label class="lbl">Status Kelulusan</label>
    <select class="inp" id="f-statusSelect"><option value="" ${F.statusSelect === "" ? "selected" : ""}>— Belum dipilih —</option>${statusOpts.map((n) => `<option value="${esc(n)}" ${F.statusSelect === n ? "selected" : ""}>${esc(n)}</option>`).join("")}<option value="lainnya" ${F.statusSelect === "lainnya" ? "selected" : ""}>Lainnya (tulis sendiri)</option></select>
    <p class="dim small" style="margin:4px 0 0">Dipilih manual oleh sekretaris — bukan vonis otomatis dari nilai atau IPK. Daftar pilihan dikelola di Pengaturan.</p>
    ${F.statusSelect === "lainnya" ? inp("f-statusCustom", F.statusCustom, 'placeholder="Tulis status kelulusan lain, misal status khusus dari fakultas" style="margin-top:8px"') + (F.statusCustom.trim() && !statusCustomKnown ? `<button type="button" class="btn small" id="btn-save-status" style="margin-top:8px">Simpan “${esc(F.statusCustom.trim())}” ke daftar pilihan</button>` : `<p class="dim small" style="margin:4px 0 0">Setelah ditulis dan kolom ini ditinggalkan, status baru bisa disimpan ke daftar pilihan agar berikutnya tinggal dipilih dari dropdown.</p>`) : ""}
    </div>
  </div></div>`;
}
function captureForm() {
  const g = (id) => { const el = document.getElementById(id); return el ? el.value : undefined; };
  const map = { studentName: "f-studentName", nim: "f-nim", thesisTitle: "f-thesisTitle", examDate: "f-examDate", examTime: "f-examTime", place: "f-place", studyProgramSelect: "f-studyProgramSelect", studyProgramCustom: "f-studyProgramCustom", semesterSelect: "f-semesterSelect", semesterCustom: "f-semesterCustom", semesterParity: "f-semesterParity", academicYearSelect: "f-academicYearSelect", academicYearCustom: "f-academicYearCustom", teamKetua: "f-teamKetua", teamSekretaris: "f-teamSekretaris", teamPelaksana: "f-teamPelaksana", jnts: "f-jnts", jskss: "f-jskss", thesisCredits: "f-thesisCredits", comprehensiveScore: "f-comprehensiveScore", yudisium: "f-yudisium", yudSemesters: "f-yudSemesters", yudEverPnSa: "f-yudEverPnSa", yudLanguages: "f-yudLanguages", yudHasE: "f-yudHasE", yudDPercent: "f-yudDPercent", yudMkWajibOk: "f-yudMkWajibOk", yudOverrideReason: "f-yudOverrideReason", statusSelect: "f-statusSelect", statusCustom: "f-statusCustom" };
  Object.entries(map).forEach(([k, id]) => { const v = g(id); if (v !== undefined) F[k] = v; });
  F.examiners.forEach((e, idx) => {
    if (e.role !== "Ketua Sidang") { const v = g("f-exname-" + idx); if (v !== undefined) e.name = v; }
    const t = g("ex-total-" + idx); if (t !== undefined) e.directTotal = t;
  });
  document.querySelectorAll("[data-score]").forEach((el) => { const [i, j] = el.dataset.score.split(":").map(Number); F.examiners[i].scores[j] = el.value; });
}
function refresh() { captureForm(); render(); }
function bindKalkulator() {
  $app.querySelectorAll("input,select,textarea").forEach((el) => {
    el.addEventListener("change", () => {
      captureForm();
      if (el.id === "f-semesterSelect") { const n = Number(F.semesterSelect); if (F.semesterSelect !== "" && F.semesterSelect !== "lainnya" && Number.isFinite(n)) F.semesterParity = n % 2 === 1 ? "ganjil" : "genap"; }
      if (el.id === "f-semesterCustom") { const v = KM.parseNum(F.semesterCustom); if (v != null && v >= 1) F.semesterParity = Math.trunc(v) % 2 === 1 ? "ganjil" : "genap"; }
      render();
    });
  });
  bindCombos();
  $app.querySelectorAll("[data-pres-top]").forEach((b) => b.addEventListener("click", () => { captureForm(); F.examiners[Number(b.dataset.presTop)].present = b.dataset.v === "1"; render(); }));
  $app.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { captureForm(); F.examiners[Number(b.dataset.mode)].mode = b.dataset.v; render(); }));
  $app.querySelectorAll("[data-save-name]").forEach((b) => b.addEventListener("click", async () => {
    const name = b.dataset.saveName; const isTendik = b.dataset.list === "daftar-tendik";
    const list = isTendik ? S.tendikList : S.lecturers;
    if (!list.some((n) => n.toLowerCase() === name.toLowerCase())) list.push(name);
    await KMStore.saveSettings(S); notice = `“${name}” tersimpan ke ${isTendik ? "Daftar Tendik" : "Daftar Dosen"}.`; error = ""; render();
  }));
  const useSug = document.getElementById("btn-use-sug");
  if (useSug) useSug.addEventListener("click", () => { captureForm(); const s = currentComputed().yudisiumSuggestion; if (s && s.suggested) { F.yudisium = s.suggested; render(); } });
  const saveYudisium = document.getElementById("btn-save-yudisium");
  if (saveYudisium) saveYudisium.addEventListener("click", async () => {
    captureForm();
    const v = F.yudisium.trim();
    if (!v) return;
    if (!Array.isArray(S.yudisiumOptions)) S.yudisiumOptions = [];
    if (!S.yudisiumOptions.some((n) => String(n).toLowerCase() === v.toLowerCase())) S.yudisiumOptions.push(v);
    error = "";
    await persistSettings(`Predikat “${v}” tersimpan ke daftar pilihan predikat.`);
    showToast(`Predikat “${v}” tersimpan ke daftar pilihan predikat`);
  });
  const saveStatus = document.getElementById("btn-save-status");
  if (saveStatus) saveStatus.addEventListener("click", async () => {
    captureForm();
    const v = F.statusCustom.trim();
    if (!v) return;
    if (!S.graduationStatuses.some((n) => n.toLowerCase() === v.toLowerCase())) S.graduationStatuses.push(v);
    await KMStore.saveSettings(S);
    F.statusSelect = v; F.statusCustom = "";
    notice = `Status “${v}” tersimpan ke daftar pilihan Status Kelulusan dan langsung terpilih.`; error = "";
    render();
  });
  const saveProdi = document.getElementById("btn-save-prodi");
  if (saveProdi) saveProdi.addEventListener("click", async () => {
    captureForm();
    const v = F.studyProgramCustom.trim();
    if (!v) return;
    if (!Array.isArray(S.studyPrograms)) S.studyPrograms = [];
    if (!S.studyPrograms.some((n) => n.toLowerCase() === v.toLowerCase())) S.studyPrograms.push(v);
    F.studyProgramSelect = v; F.studyProgramCustom = "";
    error = "";
    await persistSettings(`Program studi “${v}” tersimpan ke daftar prodi dan langsung terpilih.`);
    showToast(`Prodi “${v}” tersimpan ke daftar prodi`);
  });
  document.getElementById("btn-save").addEventListener("click", (ev) => withBusy(ev.currentTarget, "Menyimpan…", async () => {
    if (await saveRecap()) showToast("Rekap tersimpan");
    else if (error) showToast(error);
  }));
  document.getElementById("btn-copy").addEventListener("click", (ev) => withBusy(ev.currentTarget, "Menyalin…", async () => {
    captureForm(); const p = formToPayload(F); const text = KM.recapText(p, KM.computeRecap(p, S), S);
    try { await navigator.clipboard.writeText(text); notice = "Ringkasan rekap tersalin."; error = ""; render(); showToast("Ringkasan tersalin"); }
    catch { document.getElementById("copybox").innerHTML = `<div style="margin-top:12px"><label class="lbl">Ringkasan rekap (salin manual)</label><textarea class="inp copybox" rows="12" readonly>${esc(text)}</textarea></div>`; showToast("Ringkasan siap disalin manual"); }
  }));
  let armEx = false, armReset = false;
  document.getElementById("btn-example").addEventListener("click", (ev) => {
    if (!armEx) { armEx = true; ev.target.textContent = "Ketuk lagi untuk mengganti isi formulir"; return; }
    withBusy(ev.currentTarget, "Memuat contoh…", async () => {
      F = payloadToForm(KM.examplePayload(S)); editingId = null; notice = "Contoh dimuat: Mahasiswa Contoh — hasil seharusnya 80,00 (A), bobot 24, IPK 3,64, Cum Laude, Status Kelulusan: Lulus. Ketuk Reset / Bersihkan untuk membatalkannya."; error = ""; render();
      showToast("Contoh dimuat");
    });
  });
  document.getElementById("btn-reset").addEventListener("click", (ev) => {
    captureForm();
    if (formIsDirty() && !armReset) { armReset = true; ev.target.textContent = "Ada isian belum disimpan — ketuk lagi untuk tetap membersihkan"; return; }
    withBusy(ev.currentTarget, "Membersihkan…", async () => {
      F = payloadToForm(KM.emptyPayload(S)); editingId = null; notice = "Formulir dibersihkan — kembali ke keadaan awal. Contoh dan isian sebelumnya sudah dibatalkan."; error = ""; render();
      showToast("Formulir dibersihkan");
    });
  });
}
async function saveRecap() {
  captureForm(); syncExaminerNames();
  const p = formToPayload(F); const c = KM.computeRecap(p, S);
  if (!p.studentName) { error = "Nama mahasiswa wajib diisi sebelum rekap disimpan."; render(); return false; }
  if (c.thesisScore == null) { error = "Lengkapi nilai semua penguji yang hadir dulu agar nilai skripsi terhitung."; render(); return false; }
  if (c.ipk == null) { error = "Isi JNTS dan JSKSS dari transkrip sementara agar IPK akhir terhitung."; render(); return false; }
  const rec = { id: editingId || uid(), savedAt: new Date().toISOString(), payload: p, computed: c };
  const i = recaps.findIndex((r) => r.id === rec.id);
  if (i >= 0) recaps[i] = rec; else recaps.unshift(rec);
  editingId = rec.id;
  await KMStore.saveRecaps(recaps);
  error = ""; notice = i >= 0 ? "Rekap diperbarui dan tersimpan lokal." : "Rekap tersimpan lokal di Riwayat.";
  render();
  return true;
}

// ---- render: Riwayat ----
// Kartu riwayat minimalis: nama, NIM · prodi, nilai skripsi + IPK.
// Rincian lengkapnya ada di lembar detail (overlay) yang isinya murni dari
// potret tersimpan (payload + computed), tanpa hitung ulang memakai aturan
// Pengaturan saat ini.
let riwayatQuery = "";
let detailId = null; // id rekap yang lembar detailnya sedang terbuka
let detailKeyBound = false;
const RIWAYAT_SORT_OPTIONS = [
  ["terbaru", "Terbaru disimpan"],
  ["terlama", "Terlama disimpan"],
  ["nama-az", "Nama A–Z"],
  ["nama-za", "Nama Z–A"],
  ["tanggal-baru", "Tanggal ujian terbaru"],
  ["tanggal-lama", "Tanggal ujian terlama"],
  ["ipk", "IPK tertinggi"],
  ["nilai", "Nilai skripsi tertinggi"],
];
function riwayatSortMode() { return KM.RIWAYAT_SORTS.includes(S.riwayatSort) ? S.riwayatSort : "terbaru"; }
function sortRecaps(list) {
  // Diterapkan sesudah saringan pencarian. "terbaru" mempertahankan urutan
  // simpan yang sudah dikenal (rekap baru di atas, hasil unshift saat simpan)
  // dan "terlama" kebalikannya persis. Nilai kosong (tanpa nama/tanggal/IPK/
  // nilai) selalu di bawah apa pun arahnya; nilai yang sama mempertahankan
  // urutan semula (stabil).
  const mode = riwayatSortMode();
  if (mode === "terbaru") return list;
  if (mode === "terlama") return [...list].reverse();
  const keyOf = {
    "nama-az": (r) => (r.payload.studentName || "").trim() || null,
    "nama-za": (r) => (r.payload.studentName || "").trim() || null,
    "tanggal-baru": (r) => (/^\d{4}-\d{2}-\d{2}/.test(r.payload.examDate || "") ? r.payload.examDate : null),
    "tanggal-lama": (r) => (/^\d{4}-\d{2}-\d{2}/.test(r.payload.examDate || "") ? r.payload.examDate : null),
    "ipk": (r) => (r.computed && Number.isFinite(r.computed.ipk) ? r.computed.ipk : null),
    "nilai": (r) => (r.computed && Number.isFinite(r.computed.thesisScore) ? r.computed.thesisScore : null),
  }[mode];
  const dir = mode === "nama-az" || mode === "tanggal-lama" ? 1 : -1;
  return list.map((r, i) => ({ r, i, k: keyOf(r) })).sort((a, b) => {
    if (a.k == null && b.k == null) return a.i - b.i;
    if (a.k == null) return 1;
    if (b.k == null) return -1;
    const cmp = typeof a.k === "string" ? a.k.localeCompare(b.k, "id", { sensitivity: "base" }) : a.k - b.k;
    return cmp !== 0 ? dir * cmp : a.i - b.i;
  }).map((x) => x.r);
}
function detailSettings(r) {
  // recapText membaca bobot Komprehensif dari settings; ganti daftar
  // komponennya dengan yang tersimpan di potret agar teks salinan sesuai
  // keadaan saat rekap disimpan, bukan Pengaturan hari ini.
  const ex = ((r.computed && r.computed.examiners) || []).find((e) => e.lines && e.lines.length);
  if (!ex) return S;
  return { ...S, components: ex.lines.map((l) => ({ name: l.component, weight: l.weight })) };
}
function detailSheet(r) {
  if (!r) return "";
  const p = r.payload || {}, c = r.computed || {};
  const d = S.scoreDecimals;
  const credits = p.thesisCredits != null ? p.thesisCredits : S.thesisCredits;
  const meta = [];
  if (p.nim) meta.push(esc(p.nim));
  if (p.studyProgram) meta.push(esc(p.studyProgram));
  if (p.semester != null) meta.push(`Semester ${esc(KM.semesterLabel(p.semester))}${p.semesterParity ? " " + (p.semesterParity === "ganjil" ? "Ganjil" : "Genap") : ""}`);
  if (p.academicYear) meta.push(`TA. ${esc(p.academicYear)}`);
  const chips = [];
  if (p.statusManual) chips.push(`<span class="chip">Status Kelulusan: ${esc(p.statusManual)}</span>`);
  if (p.yudisium) chips.push(`<span class="chip">Predikat: ${esc(p.yudisium)}</span>`);
  const execRows = [];
  if (p.examDate) execRows.push(["Hari, tanggal", KM.formatTanggal(p.examDate)]);
  if (p.examTime) execRows.push(["Jam", p.examTime]);
  if (p.place) execRows.push(["Tempat", p.place]);
  const exByRole = {};
  (c.examiners || []).forEach((e) => { exByRole[e.role] = e; });
  const payloadName = (role) => ((p.examiners || []).find((e) => e.role === role) || {}).name || "";
  const scorerName = (role) => (exByRole[role] && exByRole[role].name) || payloadName(role);
  const teamRows = [
    ["Ketua Penguji", (p.team && p.team.ketua) || scorerName("Ketua Sidang"), exByRole["Ketua Sidang"]],
    ["Sekretaris", (p.team && p.team.sekretaris) || "", null],
    ["Penguji I", scorerName("Penguji I"), exByRole["Penguji I"]],
    ["Penguji II", scorerName("Penguji II"), exByRole["Penguji II"]],
    ["Pembimbing I", scorerName("Pembimbing I"), exByRole["Pembimbing I"]],
    ["Pembimbing II", scorerName("Pembimbing II"), exByRole["Pembimbing II"]],
    ["Pelaksana", (p.team && p.team.pelaksana) || "", null],
  ];
  let compWeight = null;
  for (const e of c.examiners || []) {
    const l = (e.lines || []).find((x) => String(x.component).trim().toLowerCase() === "komprehensif");
    if (l) { compWeight = l.weight; break; }
  }
  const scoreBlocks = (c.examiners || []).map((e) => {
    const head = `<div class="detail-score-head"><span><strong>${esc(e.role)}</strong>${e.name ? ` <span class="dim">(${esc(e.name)})</span>` : ""}</span>${e.present ? `<strong class="tnum">${KM.fmt(e.total, d)}</strong>` : `<span class="pres-badge off">Tidak hadir</span>`}</div>`;
    let sub;
    if (!e.present) sub = `<p class="dim small detail-sub">Tidak hadir — tidak ikut rata-rata.</p>`;
    else if (e.directTotal != null) sub = `<p class="dim small detail-sub">Jumlah langsung (total blangko).</p>`;
    else sub = `<p class="dim small detail-sub tnum">${(e.lines || []).map((l) => `${esc(l.component)} ${KM.fmtTrim(l.score)} × ${KM.fmtTrim(l.weight)}% = ${KM.fmtTrim(l.result)}`).join(" · ")}</p>`;
    return `<div class="detail-score">${head}${sub}</div>`;
  }).join("");
  const row = (l, v) => `<tr><td class="dim">${esc(l)}</td><td class="tnum" style="text-align:right"><strong>${esc(v)}</strong></td></tr>`;
  const sug = c.yudisiumSuggestion && c.yudisiumSuggestion.suggested ? c.yudisiumSuggestion.suggested : "";
  const savedAt = r.savedAt && !Number.isNaN(new Date(r.savedAt).getTime()) ? new Date(r.savedAt).toLocaleString("id-ID") : "";
  return `<div class="sheet-backdrop" id="detail-backdrop">
  <div class="sheet" id="detail-sheet" role="dialog" aria-modal="true" aria-labelledby="detail-title">
    <div class="sheet-head"><div>
      <h2 class="sheet-name" id="detail-title">${esc(p.studentName || "(tanpa nama)")}</h2>
      ${meta.length ? `<div class="dim small" style="margin-top:2px">${meta.join(" · ")}</div>` : ""}
      ${chips.length ? `<div class="row" style="margin-top:8px">${chips.join("")}</div>` : ""}
    </div><button type="button" class="btn small" id="detail-close" aria-label="Tutup detail">Tutup</button></div>
    ${p.thesisTitle ? `<h3>Judul skripsi</h3><p style="margin:0">${esc(p.thesisTitle)}</p>` : ""}
    ${execRows.length ? `<h3>Pelaksanaan</h3><table class="tbl">${execRows.map(([l, v]) => `<tr><td class="dim" style="width:130px">${esc(l)}</td><td>${esc(v)}</td></tr>`).join("")}</table>` : ""}
    <h3>Tim Penguji</h3>
    <table class="tbl">${teamRows.map(([role, name, ex]) => `<tr><td class="dim" style="width:130px">${esc(role)}</td><td>${name ? esc(name) : `<span class="dim">—</span>`}${ex ? ` <span class="pres-badge ${ex.present ? "on" : "off"}">${ex.present ? "Hadir" : "Tidak hadir"}</span>` : ""}</td></tr>`).join("")}</table>
    <h3>Nilai per penguji</h3>
    ${p.comprehensiveScore != null ? `<p class="dim small" style="margin:0 0 4px">Nilai Komprehensif (sama untuk semua penguji): <strong class="tnum">${KM.fmtTrim(p.comprehensiveScore)}${compWeight != null ? ` × ${KM.fmtTrim(compWeight)}% = ${KM.fmtTrim((p.comprehensiveScore * compWeight) / 100)}` : ""}</strong></p>` : ""}
    ${scoreBlocks}
    <h3>Hasil akhir</h3>
    <table class="tbl">
      ${row(`Jumlah nilai ${c.presentCount != null ? c.presentCount : "—"} penguji hadir`, KM.fmt(c.totalSum, d))}
      ${row(`Nilai skripsi (rata-rata ${KM.fmt(c.totalSum, d)} ÷ ${c.presentCount != null ? c.presentCount : "—"})`, `${KM.fmt(c.thesisScore, d)}${c.letter ? ` — huruf ${c.letter}, mutu ${KM.fmtTrim(c.mutu)}` : ""}`)}
      ${row(`Bobot nilai skripsi (${KM.fmtTrim(c.mutu)} × ${KM.fmtTrim(credits)} SKS)`, KM.fmtTrim(c.thesisWeight))}
      ${row(`Nilai Teori Akhir (JNTS ${KM.fmtTrim(p.jnts)} + Bobot ${KM.fmtTrim(c.thesisWeight)})`, KM.fmtTrim(c.finalTheory))}
      ${row(`SKS akhir (JSKSS ${KM.fmtTrim(p.jskss)} + SKS tugas akhir ${KM.fmtTrim(credits)})`, KM.fmtTrim(c.finalCredits))}
      ${row("IPK akhir", KM.fmt(c.ipk, S.ipkDecimals))}
      ${row("Predikat yudisium akhir", p.yudisium || "— belum ditetapkan —")}
      ${row("Status kelulusan", p.statusManual || "— belum dipilih —")}
    </table>
    ${sug && sug !== p.yudisium ? `<p class="dim small" style="margin:8px 0 0">Saran predikat saat disimpan: ${esc(sug)}.${p.yudisiumOverrideReason ? ` Alasan predikat akhir berbeda dari saran: ${esc(p.yudisiumOverrideReason)}` : ""}</p>` : ""}
    <p class="dim small" style="margin:12px 0 0">Detail ini potret persis saat rekap disimpan${savedAt ? ` (${esc(savedAt)})` : ""} — mengubah aturan di Pengaturan tidak mengubahnya.</p>
    <div class="sheet-foot">
      <button type="button" class="btn" id="detail-copy">Salin ringkasan</button>
      <button type="button" class="btn primary" id="detail-open">Buka di Kalkulator</button>
      <button type="button" class="btn" id="detail-close-foot">Tutup</button>
    </div>
    <div id="detail-copybox"></div>
  </div></div>`;
}
function openDetail(id) {
  detailId = id;
  render();
  const closeBtn = document.getElementById("detail-close");
  if (closeBtn) closeBtn.focus();
}
function closeDetail() {
  const id = detailId;
  detailId = null;
  render();
  if (id) {
    const b = $app.querySelector(`[data-detail="${attrEsc(id)}"]`);
    if (b) b.focus();
  }
}
function bindDetailKeys() {
  if (detailKeyBound) return; detailKeyBound = true;
  document.addEventListener("keydown", (ev) => {
    if (!detailId || view !== "riwayat") return;
    if (ev.key === "Escape") { ev.preventDefault(); closeDetail(); return; }
    if (ev.key !== "Tab") return;
    // Jebak Tab di dalam lembar selama detail terbuka.
    const sheet = document.getElementById("detail-sheet");
    if (!sheet) return;
    const focusables = [...sheet.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])")];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (!sheet.contains(document.activeElement)) { ev.preventDefault(); (ev.shiftKey ? last : first).focus(); }
    else if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  });
}
function renderRiwayat() {
  bindDetailKeys();
  const q = riwayatQuery.toLowerCase();
  const list = sortRecaps(recaps.filter((r) => !q || `${r.payload.studentName} ${r.payload.nim} ${r.payload.studyProgram}`.toLowerCase().includes(q)));
  const detailRecap = detailId ? recaps.find((r) => r.id === detailId) : null;
  if (detailId && !detailRecap) detailId = null;
  $app.innerHTML = `<h1>Riwayat rekap</h1>
  <p class="dim">Rekap tersimpan lokal di browser ini saja — tidak tercampur dengan pengguna lain. Hasil tersimpan adalah potret hitungan saat disimpan; mengubah aturan di Pengaturan tidak mengubah rekap lama.</p>
  ${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="warn err" role="alert">${esc(error)}</p>` : ""}
  <div class="row" style="margin-top:10px;align-items:flex-end">
    <div style="flex:1;min-width:200px;max-width:420px">${inp("rq", riwayatQuery, 'placeholder="Cari nama, NIM, atau prodi"')}</div>
    <div><label class="lbl" for="riwayat-sort">Urutkan:</label><select class="inp" id="riwayat-sort">${RIWAYAT_SORT_OPTIONS.map(([v, label]) => `<option value="${v}" ${riwayatSortMode() === v ? "selected" : ""}>${label}</option>`).join("")}</select></div>
  </div>
  ${list.length === 0 ? `<p class="dim" style="margin-top:16px">${recaps.length ? "Tidak ada rekap yang cocok dengan pencarian." : "Belum ada rekap tersimpan. Hitung di tab Kalkulator lalu ketuk Simpan rekap."}</p>` : list.map((r) => {
    const sub = [r.payload.nim, r.payload.studyProgram].filter(Boolean).map(esc).join(" · ");
    return `
  <div class="list-item"><div><strong>${esc(r.payload.studentName || "(tanpa nama)")}</strong>
    ${sub ? `<div class="dim small">${sub}</div>` : ""}
    <div class="tnum">Nilai skripsi <strong>${KM.fmt(r.computed.thesisScore, S.scoreDecimals)} (${esc(r.computed.letter || "—")})</strong> · IPK <strong>${KM.fmt(r.computed.ipk, S.ipkDecimals)}</strong></div></div>
  <div class="row"><button type="button" class="btn small" data-detail="${esc(r.id)}" aria-haspopup="dialog">Lihat detail</button><button type="button" class="btn small" data-open="${esc(r.id)}">Buka</button><button type="button" class="btn small danger" data-del="${esc(r.id)}">Hapus</button></div></div>`;
  }).join("")}
  ${detailRecap ? detailSheet(detailRecap) : ""}`;
  const rq = document.getElementById("rq");
  rq.addEventListener("change", () => { riwayatQuery = rq.value; render(); });
  const sortSel = document.getElementById("riwayat-sort");
  sortSel.addEventListener("change", async () => {
    S.riwayatSort = sortSel.value;
    // Simpan langsung seperti handler simpan-nama: form Pengaturan tidak
    // tampil di Riwayat, jadi captureSettings/persistSettings tidak dipakai
    // agar pengaturan lain tidak tertimpa dan tidak muncul notice Pengaturan.
    // Di ekstensi utama pilihan ini ikut tersinkron ke Sheet bersama
    // pengaturan lain; di rekan/PWA tersimpan lokal.
    await KMStore.saveSettings(S);
    render();
  });
  const openRecap = (r) => {
    detailId = null;
    F = payloadToForm(JSON.parse(JSON.stringify(r.payload))); editingId = r.id; view = "kalkulator"; notice = "Rekap dibuka. Ubah bila perlu, lalu Simpan rekap."; error = ""; render();
  };
  $app.querySelectorAll("[data-detail]").forEach((b) => b.addEventListener("click", () => openDetail(b.dataset.detail)));
  $app.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => {
    const r = recaps.find((x) => x.id === b.dataset.open); if (r) openRecap(r);
  }));
  $app.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async (ev) => {
    if (ev.target.dataset.armed !== "1") { ev.target.dataset.armed = "1"; ev.target.textContent = "Ketuk lagi untuk menghapus"; return; }
    recaps = recaps.filter((x) => x.id !== b.dataset.del);
    if (detailId === b.dataset.del) detailId = null;
    await KMStore.saveRecaps(recaps); notice = "Rekap dihapus."; render();
  }));
  const backdrop = document.getElementById("detail-backdrop");
  if (backdrop) {
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) closeDetail(); });
    document.getElementById("detail-close").addEventListener("click", closeDetail);
    document.getElementById("detail-close-foot").addEventListener("click", closeDetail);
    document.getElementById("detail-open").addEventListener("click", () => {
      const r = recaps.find((x) => x.id === detailId); if (r) openRecap(r);
    });
    document.getElementById("detail-copy").addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      let copied = false;
      await withBusy(btn, "Menyalin…", async () => {
        const r = recaps.find((x) => x.id === detailId); if (!r) return;
        const text = KM.recapText(r.payload, r.computed, detailSettings(r));
        try { await navigator.clipboard.writeText(text); copied = true; showToast("Ringkasan tersalin"); }
        catch {
          const box = document.getElementById("detail-copybox");
          if (box) {
            box.innerHTML = `<div style="margin-top:12px"><label class="lbl">Ringkasan rekap (salin manual)</label><textarea class="inp copybox" rows="10" readonly>${esc(text)}</textarea></div>`;
            const ta = box.querySelector("textarea"); if (ta) { ta.focus(); ta.select(); }
          }
          showToast("Ringkasan siap disalin manual");
        }
      });
      // withBusy menonaktifkan tombol sesaat sehingga fokusnya lepas;
      // kembalikan ke tombol salin bila lembar masih terbuka.
      if (copied && detailId) { const b = document.getElementById("detail-copy"); if (b) b.focus(); }
    });
  }
}
// ---- render: Pengaturan ----
function nameManager(title, listKey, noun) {
  const list = S[listKey];
  return `<h3>${esc(title)}</h3>
  ${list.map((n, i) => `<div class="row" style="margin-top:6px"><input class="inp" data-name-edit="${listKey}:${i}" value="${esc(n)}" style="flex:1"><button type="button" class="btn small danger" data-name-del="${listKey}:${i}">Hapus</button></div>`).join("")}
  <div class="row" style="margin-top:8px"><input class="inp" id="add-${listKey}" placeholder="Tambah nama baru" style="flex:1"><button type="button" class="btn small" data-name-add="${listKey}">Tambah</button></div>
  <details class="adv"><summary>Impor ${esc(noun)} sekaligus (tempel / CSV / TXT)</summary>
    <p class="dim small">Tempel daftar nama (satu per baris), atau pilih berkas .csv/.txt. Kolom pertama yang dipakai bila formatnya CSV.</p>
    <textarea class="inp" id="paste-${listKey}" rows="4" placeholder="Satu nama per baris"></textarea>
    <div class="row" style="margin-top:8px"><input type="file" id="file-${listKey}" accept=".csv,.txt,text/csv,text/plain">
    <label class="small"><input type="radio" name="mode-${listKey}" value="tambah" checked> Tambah ke daftar</label>
    <label class="small"><input type="radio" name="mode-${listKey}" value="ganti"> Ganti daftar</label>
    <button type="button" class="btn small" data-import-names="${listKey}">Pratinjau &amp; impor</button></div>
    <div id="prev-${listKey}"></div></details>`;
}
function renderPengaturan() {
  const wTotal = S.components.reduce((a, x) => a + x.weight, 0);
  $app.innerHTML = `<h1>Pengaturan</h1>
  <p class="dim">Semua bawaan sudah terisi dan langsung bisa dipakai — bagian ini hanya dibuka bila aturan kampus berubah atau daftar nama perlu ditambah. Perubahan tersimpan lokal otomatis saat ketuk Simpan pengaturan.</p>
  ${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="warn err" role="alert">${esc(error)}</p>` : ""}
  <div class="card"><h3 style="margin-top:0">Database Sheet di Drive saya</h3>
    <p class="dim">Opsional. Bila terhubung, rekap dan pengaturan disinkronkan ke Sheet bernama “${esc(KMDrive.DB_NAME)}” di Drive akun Google Anda sendiri — dibuat otomatis, tanpa menyalin ID apa pun. Bila dilewati, ekstensi tetap jalan lokal penuh.</p>
    <p class="small">${driveInfo.spreadsheetId ? `Status: <strong>Terhubung</strong>${driveInfo.lastSync ? ` · Sinkron terakhir ${esc(new Date(driveInfo.lastSync).toLocaleString("id-ID"))}` : ""}` : "Status: <strong>Belum terhubung</strong> — data hanya tersimpan lokal di browser ini."}</p>
    <div class="row"><button type="button" class="btn primary" id="btn-drive-connect">Hubungkan Drive</button>
    <button type="button" class="btn" id="btn-drive-sync" ${driveInfo.spreadsheetId ? "" : "disabled"}>Sinkron sekarang</button>
    <button type="button" class="btn" id="btn-drive-pull" ${driveInfo.spreadsheetId ? "" : "disabled"}>Ambil dari Sheet</button>
    <button type="button" class="btn danger" id="btn-drive-off" ${driveInfo.spreadsheetId ? "" : "disabled"}>Putuskan</button></div>
    <div id="drive-msg"></div>
    <details class="adv"><summary>Lanjutan: ID Sheet manual</summary><p class="dim small">Hanya bila Anda ingin memakai Sheet yang sudah ada. Kosongkan untuk memakai Sheet otomatis.</p>
    <div class="row"><input class="inp" id="drive-id" value="${esc(driveInfo.spreadsheetId)}" placeholder="ID spreadsheet" style="flex:1"><button type="button" class="btn small" id="btn-drive-id">Simpan ID</button></div></details>
  </div>
  <h2>Komponen blangko &amp; bobot</h2>
  <p class="dim small">Total bobot saat ini: <strong class="tnum">${KM.fmtTrim(wTotal)}%</strong> (seharusnya 100%).</p>
  ${S.components.map((c, i) => `<div class="row" style="margin-top:6px"><input class="inp" data-comp-name="${i}" value="${esc(c.name)}" style="flex:2"><input class="inp tnum" data-comp-weight="${i}" value="${esc(raw(c.weight))}" style="flex:1" inputmode="decimal" aria-label="Bobot"><button type="button" class="btn small danger" data-comp-del="${i}">Hapus</button></div>`).join("")}
  <div class="row" style="margin-top:8px"><button type="button" class="btn small" id="btn-comp-add">Tambah komponen</button></div>
  <h2>Tabel Tafsiran (skor → mutu &amp; huruf)</h2>
  ${S.gradeBands.map((b, i) => `<div class="row" style="margin-top:6px"><input class="inp tnum" data-band-min="${i}" value="${esc(raw(b.min))}" style="flex:1" aria-label="Skor bawah"><input class="inp tnum" data-band-max="${i}" value="${esc(raw(b.max))}" style="flex:1" aria-label="Skor atas"><input class="inp tnum" data-band-mutu="${i}" value="${esc(raw(b.mutu))}" style="flex:1" aria-label="Mutu"><input class="inp" data-band-letter="${i}" value="${esc(b.letter)}" style="flex:1" aria-label="Huruf"><button type="button" class="btn small danger" data-band-del="${i}">Hapus</button></div>`).join("")}
  <div class="row" style="margin-top:8px"><button type="button" class="btn small" id="btn-band-add">Tambah baris tafsiran</button></div>
  <h2>Predikat Yudisium</h2>
  ${S.yudisiumBands.map((b, i) => `<div class="card yb-card">
    <label class="yb-field yb-name"><span class="yb-label">Predikat</span><input class="inp" data-yb-name="${i}" value="${esc(b.name)}" aria-label="Predikat"></label>
    <div class="yb-grid">
      <label class="yb-field"><span class="yb-label">IPK bawah</span><input class="inp tnum" data-yb-min="${i}" value="${esc(raw(b.minIpk))}" inputmode="decimal" aria-label="IPK bawah"></label>
      <label class="yb-field"><span class="yb-label">IPK atas</span><input class="inp tnum" data-yb-max="${i}" value="${esc(raw(b.maxIpk))}" inputmode="decimal" aria-label="IPK atas"></label>
      <label class="yb-field"><span class="yb-label">Keluarga</span><select class="inp" data-yb-family="${i}" aria-label="Keluarga"><option value="cumlaude" ${b.family === "cumlaude" ? "selected" : ""}>Cum Laude</option><option value="umum" ${b.family === "umum" ? "selected" : ""}>Umum</option></select></label>
      <label class="yb-field"><span class="yb-label">Maks semester</span><input class="inp tnum" data-yb-sem="${i}" value="${b.maxSemesters == null ? "" : esc(raw(b.maxSemesters))}" inputmode="numeric" placeholder="Tanpa batas" aria-label="Maks semester"></label>
      <label class="yb-field"><span class="yb-label">Min bahasa asing</span><input class="inp tnum" data-yb-lang="${i}" value="${esc(raw(b.minLanguages))}" inputmode="numeric" aria-label="Min bahasa asing"></label>
      <label class="yb-field"><span class="yb-label">SKS minimal</span><input class="inp tnum" data-yb-cred="${i}" value="${esc(raw(b.minCredits))}" inputmode="decimal" aria-label="SKS minimal"></label>
    </div>
    <div class="yb-foot"><label class="yb-pnsa small"><input type="checkbox" data-yb-pnsa="${i}" ${b.requiresNoPnSa ? "checked" : ""}> Tanpa PN/SA</label><button type="button" class="btn small danger" data-yb-del="${i}">Hapus</button></div>
  </div>`).join("")}
  <div class="row" style="margin-top:8px"><button type="button" class="btn small" id="btn-yb-add">Tambah predikat</button></div>
  <h2>Pengaturan umum</h2>
  <div class="grid g2">
    ${field("SKS tugas akhir (bawaan)", inp("s-thesisCredits", raw(S.thesisCredits), 'inputmode="decimal"'))}
    ${field("Desimal nilai skripsi", inp("s-scoreDecimals", raw(S.scoreDecimals), 'inputmode="numeric"'))}
    ${field("Desimal IPK", inp("s-ipkDecimals", raw(S.ipkDecimals), 'inputmode="numeric"'))}
    ${field("SKS minimal yudisium", inp("s-minCredits", raw(S.yudisiumRules.minCredits), 'inputmode="decimal"'))}
    ${field("IPK minimal yudisium", inp("s-minIpk", raw(S.yudisiumRules.minIpk), 'inputmode="decimal"'))}
    ${field("Batas bawah peringatan IPK", inp("s-warnIpkLow", raw(S.yudisiumRules.warnIpkLow), 'inputmode="decimal"'))}
    ${field("Nilai D maksimal (% SKS)", inp("s-maxDPct", raw(S.yudisiumRules.maxDPct), 'inputmode="decimal"'))}
    ${field("Pilihan cepat predikat (satu per baris)", `<textarea class="inp" id="s-yudOptions" rows="4">${esc(S.yudisiumOptions.join("\n"))}</textarea>`)}
  </div>
  ${nameManager("Daftar Program Studi", "studyPrograms", "prodi")}
  ${nameManager("Daftar Dosen", "lecturers", "dosen")}
  ${nameManager("Daftar Tendik (Sekretaris & Pelaksana)", "tendikList", "tendik")}
  ${nameManager("Daftar Status Kelulusan", "graduationStatuses", "status kelulusan")}
  <p class="dim small">Daftar ini menjadi pilihan dropdown Status Kelulusan di Kalkulator. Pilihan “Lainnya (tulis sendiri)” selalu tersedia di dropdown itu dan tidak perlu dimasukkan ke daftar — status yang ditulis lewat Lainnya juga bisa disimpan ke daftar dari Kalkulator.</p>
  <div class="row" style="margin-top:8px"><button type="button" class="btn small danger" id="btn-status-reset">Kembalikan daftar status ke bawaan</button></div>
  <p class="dim small">Bawaan: ${esc(KM.DEFAULT_GRADUATION_STATUSES.join(" · "))}.</p>
  <h2>Sheet konfigurasi (.xlsx)</h2>
  <p class="dim">Satu berkas berisi seluruh konfigurasi. Unduh formatnya, isi, lalu impor kembali — ada pratinjau sebelum diterapkan. <strong>Jangan mengubah baris header (baris 1)</strong> di setiap tab sheet, dan hapus baris bertanda CONTOH sebelum mengimpor.</p>
  <div class="row"><button type="button" class="btn" id="btn-xlsx-down">Unduh format sheet</button>
  <input type="file" id="file-xlsx" accept=".xlsx"><button type="button" class="btn" id="btn-xlsx-import">Pratinjau &amp; impor sheet</button></div>
  <div id="xlsx-prev"></div>
  <h2>Cadangan</h2>
  <div class="row"><button type="button" class="btn" id="btn-backup">Ekspor cadangan (JSON)</button>
  <input type="file" id="file-backup" accept=".json"><button type="button" class="btn" id="btn-restore">Impor cadangan</button></div>
  <div class="row" style="margin-top:18px"><button type="button" class="btn primary" id="btn-settings-save">Simpan pengaturan</button>
  <button type="button" class="btn danger" id="btn-settings-reset">Kembalikan aturan bawaan</button></div>`;
  bindPengaturan();
}

function captureSettings() {
  const g = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  const num = (id, cur) => { const v = g(id); const n = v == null ? null : KM.parseNum(v); return n == null ? cur : n; };
  S.thesisCredits = num("s-thesisCredits", S.thesisCredits);
  S.scoreDecimals = Math.trunc(num("s-scoreDecimals", S.scoreDecimals));
  S.ipkDecimals = Math.trunc(num("s-ipkDecimals", S.ipkDecimals));
  S.yudisiumRules.minCredits = num("s-minCredits", S.yudisiumRules.minCredits);
  S.yudisiumRules.minIpk = num("s-minIpk", S.yudisiumRules.minIpk);
  S.yudisiumRules.warnIpkLow = num("s-warnIpkLow", S.yudisiumRules.warnIpkLow);
  S.yudisiumRules.maxDPct = num("s-maxDPct", S.yudisiumRules.maxDPct);
  const yo = g("s-yudOptions"); if (yo != null) S.yudisiumOptions = yo.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  document.querySelectorAll("[data-comp-name]").forEach((el) => { S.components[Number(el.dataset.compName)].name = el.value; });
  document.querySelectorAll("[data-comp-weight]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.components[Number(el.dataset.compWeight)].weight = n; });
  document.querySelectorAll("[data-band-min]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.gradeBands[Number(el.dataset.bandMin)].min = n; });
  document.querySelectorAll("[data-band-max]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.gradeBands[Number(el.dataset.bandMax)].max = n; });
  document.querySelectorAll("[data-band-mutu]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.gradeBands[Number(el.dataset.bandMutu)].mutu = n; });
  document.querySelectorAll("[data-band-letter]").forEach((el) => { S.gradeBands[Number(el.dataset.bandLetter)].letter = el.value; });
  document.querySelectorAll("[data-yb-name]").forEach((el) => { S.yudisiumBands[Number(el.dataset.ybName)].name = el.value; });
  document.querySelectorAll("[data-yb-min]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.yudisiumBands[Number(el.dataset.ybMin)].minIpk = n; });
  document.querySelectorAll("[data-yb-max]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.yudisiumBands[Number(el.dataset.ybMax)].maxIpk = n; });
  document.querySelectorAll("[data-yb-family]").forEach((el) => { S.yudisiumBands[Number(el.dataset.ybFamily)].family = el.value; });
  document.querySelectorAll("[data-yb-sem]").forEach((el) => { const n = KM.parseNum(el.value); S.yudisiumBands[Number(el.dataset.ybSem)].maxSemesters = n == null ? null : Math.trunc(n); });
  document.querySelectorAll("[data-yb-pnsa]").forEach((el) => { S.yudisiumBands[Number(el.dataset.ybPnsa)].requiresNoPnSa = el.checked; });
  document.querySelectorAll("[data-yb-lang]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.yudisiumBands[Number(el.dataset.ybLang)].minLanguages = Math.trunc(n); });
  document.querySelectorAll("[data-yb-cred]").forEach((el) => { const n = KM.parseNum(el.value); if (n != null) S.yudisiumBands[Number(el.dataset.ybCred)].minCredits = n; });
  document.querySelectorAll("[data-name-edit]").forEach((el) => { const [k, i] = el.dataset.nameEdit.split(":"); S[k][Number(i)] = el.value; });
}
async function persistSettings(msg) { captureSettings(); S.lecturers = S.lecturers.map((x) => x.trim()).filter(Boolean); S.tendikList = S.tendikList.map((x) => x.trim()).filter(Boolean); S.studyPrograms = S.studyPrograms.map((x) => x.trim()).filter(Boolean); S.graduationStatuses = (S.graduationStatuses || []).map((x) => x.trim()).filter(Boolean); S.yudisiumOptions = (Array.isArray(S.yudisiumOptions) ? S.yudisiumOptions : []).map((x) => String(x).trim()).filter(Boolean); await KMStore.saveSettings(S); notice = msg || "Pengaturan tersimpan lokal."; error = ""; render(); }
function download(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function bindPengaturan() {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
  on("btn-settings-save", (ev) => withBusy(ev.currentTarget, "Menyimpan…", async () => { await persistSettings(); showToast("Pengaturan tersimpan"); }));
  on("btn-settings-reset", async (ev) => { if (ev.target.dataset.armed !== "1") { ev.target.dataset.armed = "1"; ev.target.textContent = "Ketuk lagi untuk mengembalikan bawaan"; return; } S = KM.mergeSettings(null); await KMStore.saveSettings(S); notice = "Aturan bawaan FUSA dipulihkan."; error = ""; render(); });
  on("btn-status-reset", async (ev) => { if (ev.target.dataset.armed !== "1") { ev.target.dataset.armed = "1"; ev.target.textContent = "Ketuk lagi untuk mengembalikan daftar status bawaan"; return; } captureSettings(); S.graduationStatuses = KM.DEFAULT_GRADUATION_STATUSES.slice(); await KMStore.saveSettings(S); notice = "Daftar Status Kelulusan dikembalikan ke bawaan."; error = ""; render(); });
  on("btn-comp-add", async () => { captureSettings(); S.components.push({ name: "Komponen baru", weight: 0 }); await KMStore.saveSettings(S); render(); });
  on("btn-band-add", async () => { captureSettings(); S.gradeBands.push({ min: 0, max: 0, mutu: 0, letter: "" }); await KMStore.saveSettings(S); render(); });
  on("btn-yb-add", async () => { captureSettings(); S.yudisiumBands.push({ name: "Predikat baru", minIpk: 0, maxIpk: 0, family: "umum", maxSemesters: null, requiresNoPnSa: false, minLanguages: 0, minCredits: 144 }); await KMStore.saveSettings(S); render(); });
  [["comp", "components"], ["band", "gradeBands"], ["yb", "yudisiumBands"]].forEach(([pre, key]) => {
    $app.querySelectorAll(`[data-${pre}-del]`).forEach((b) => b.addEventListener("click", async () => { captureSettings(); S[key].splice(Number(b.dataset[pre + "Del"]), 1); await KMStore.saveSettings(S); render(); }));
  });
  $app.querySelectorAll("[data-name-add]").forEach((b) => b.addEventListener("click", async () => { const k = b.dataset.nameAdd; const v = document.getElementById("add-" + k).value.trim(); if (!v) return; captureSettings(); if (!S[k].some((n) => n.toLowerCase() === v.toLowerCase())) S[k].push(v); await KMStore.saveSettings(S); notice = `“${v}” ditambahkan.`; render(); }));
  $app.querySelectorAll("[data-name-del]").forEach((b) => b.addEventListener("click", async () => { const [k, i] = b.dataset.nameDel.split(":"); captureSettings(); S[k].splice(Number(i), 1); await KMStore.saveSettings(S); render(); }));
  $app.querySelectorAll("[data-import-names]").forEach((b) => b.addEventListener("click", async () => {
    const k = b.dataset.importNames; const fileEl = document.getElementById("file-" + k);
    let text = document.getElementById("paste-" + k).value;
    if (fileEl.files && fileEl.files[0]) text = await fileEl.files[0].text();
    const names = KMSheet.parseNameText(text);
    const mode = (document.querySelector(`input[name="mode-${k}"]:checked`) || {}).value || "tambah";
    const existing = mode === "ganti" ? [] : S[k];
    const fresh = names.filter((n) => !existing.some((x) => x.toLowerCase() === n.toLowerCase()));
    document.getElementById("prev-" + k).innerHTML = `<p class="notice">${names.length} nama terbaca — ${fresh.length} nama baru, ${names.length - fresh.length} sudah ada. Mode: ${mode === "ganti" ? "Ganti daftar" : "Tambah"}. <button type="button" class="btn small primary" id="apply-${k}">Terapkan impor</button></p>`;
    document.getElementById("apply-" + k).addEventListener("click", async () => { captureSettings(); S[k] = mode === "ganti" ? names : [...S[k], ...fresh]; await KMStore.saveSettings(S); notice = `${names.length} nama diimpor.`; render(); });
  }));
  on("btn-xlsx-down", () => { captureSettings(); const buf = KMSheet.buildWorkbook(S); download("format-konfigurasi-kalkulator-munaqasyah.xlsx", new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); });
  on("btn-xlsx-import", async () => {
    const f = document.getElementById("file-xlsx").files[0];
    if (!f) { document.getElementById("xlsx-prev").innerHTML = `<p class="warn">Pilih berkas .xlsx dulu.</p>`; return; }
    try {
      const imp = KMSheet.parseWorkbook(await f.arrayBuffer());
      const parts = [];
      if (imp.lecturers) parts.push(`Dosen: ${imp.lecturers.length}`); if (imp.tendikList) parts.push(`Tendik: ${imp.tendikList.length}`);
      if (imp.studyPrograms) parts.push(`Prodi: ${imp.studyPrograms.length}`); if (imp.graduationStatuses) parts.push(`Status Kelulusan: ${imp.graduationStatuses.length}`); if (imp.components) parts.push(`Komponen: ${imp.components.length} (total ${imp.components.reduce((a, c) => a + c.weight, 0)}%)`);
      if (imp.gradeBands) parts.push(`Tafsiran: ${imp.gradeBands.length}`); if (imp.yudisiumBands) parts.push(`Predikat: ${imp.yudisiumBands.length}`);
      document.getElementById("xlsx-prev").innerHTML = `<div class="notice"><p style="margin:0 0 6px"><strong>Pratinjau impor</strong> — tab terbaca: ${esc(imp.presentTabs.join(", ") || "tidak ada")}. ${esc(parts.join(" · "))}</p>
      ${imp.warnings.map((w) => `<p class="warn" style="margin:6px 0 0">${esc(w)}</p>`).join("")}
      <div class="row" style="margin-top:8px"><button type="button" class="btn small primary" id="xlsx-apply-ganti">Terapkan: ganti bagian yang ada di sheet</button><button type="button" class="btn small" id="xlsx-apply-tambah">Terapkan: tambah daftar nama saja</button></div></div>`;
      const apply = async (replaceLists) => {
        captureSettings();
        if (imp.lecturers) S.lecturers = replaceLists ? imp.lecturers : [...new Set([...S.lecturers, ...imp.lecturers])];
        if (imp.tendikList) S.tendikList = replaceLists ? imp.tendikList : [...new Set([...S.tendikList, ...imp.tendikList])];
        if (imp.studyPrograms) S.studyPrograms = replaceLists ? imp.studyPrograms : [...new Set([...S.studyPrograms, ...imp.studyPrograms])];
        if (imp.graduationStatuses) S.graduationStatuses = replaceLists ? imp.graduationStatuses : [...new Set([...S.graduationStatuses, ...imp.graduationStatuses])];
        if (replaceLists) {
          if (imp.components && imp.components.length) S.components = imp.components;
          if (imp.gradeBands && imp.gradeBands.length) S.gradeBands = imp.gradeBands;
          if (imp.yudisiumBands && imp.yudisiumBands.length) S.yudisiumBands = imp.yudisiumBands;
          if (imp.general) { if (imp.general.thesisCredits != null) S.thesisCredits = imp.general.thesisCredits; if (imp.general.scoreDecimals != null) S.scoreDecimals = imp.general.scoreDecimals; if (imp.general.ipkDecimals != null) S.ipkDecimals = imp.general.ipkDecimals; if (imp.general.yudisiumRules) S.yudisiumRules = { ...S.yudisiumRules, ...imp.general.yudisiumRules }; }
        }
        await KMStore.saveSettings(S); notice = "Konfigurasi dari sheet diterapkan dan tersimpan lokal."; error = ""; render();
      };
      document.getElementById("xlsx-apply-ganti").addEventListener("click", () => apply(true));
      document.getElementById("xlsx-apply-tambah").addEventListener("click", () => apply(false));
    } catch (e) { document.getElementById("xlsx-prev").innerHTML = `<p class="warn err">Berkas tidak terbaca: ${esc(e.message || e)}</p>`; }
  });
  on("btn-backup", (ev) => withBusy(ev.currentTarget, "Mengekspor…", async () => { download("cadangan-kalkulator-munaqasyah.json", new Blob([JSON.stringify({ settings: S, recaps }, null, 2)], { type: "application/json" })); showToast("Cadangan diekspor"); }));
  on("btn-restore", (ev) => withBusy(ev.currentTarget, "Mengimpor…", async () => {
    const f = document.getElementById("file-backup").files[0];
    if (!f) { showToast("Pilih berkas cadangan (.json) dulu."); return; }
    try { const data = JSON.parse(await f.text()); if (data.settings) { S = KM.mergeSettings(data.settings); await KMStore.saveSettings(S); } if (Array.isArray(data.recaps)) { recaps = data.recaps; await KMStore.saveRecaps(recaps); } notice = "Cadangan dipulihkan."; error = ""; render(); showToast("Cadangan diimpor"); }
    catch (e) { error = "Berkas cadangan tidak terbaca."; render(); showToast("Berkas cadangan tidak terbaca."); }
  }));
  const dmsg = (html) => { document.getElementById("drive-msg").innerHTML = html; };
  on("btn-drive-connect", (ev) => withBusy(ev.currentTarget, "Menghubungkan…", async () => { dmsg(`<p class="notice">Menghubungkan…</p>`); try { driveInfo = await KMDrive.connect(); notice = "Terhubung ke Drive. Sheet database dibuat/ditemukan otomatis di akun Anda."; error = ""; render(); showToast("Terhubung ke Drive"); } catch (e) { dmsg(`<p class="warn">${esc(e.message || e)}</p>`); showToast(String(e.message || e)); } }));
  on("btn-drive-sync", (ev) => withBusy(ev.currentTarget, "Menyinkronkan…", async () => { dmsg(`<p class="notice">Menyinkronkan…</p>`); try { captureSettings(); driveInfo = await KMDrive.syncNow(S, recaps); notice = "Sinkron selesai — Sheet di Drive Anda sudah diperbarui."; error = ""; render(); showToast("Sinkron selesai"); } catch (e) { dmsg(`<p class="warn">${esc(e.message || e)}</p>`); showToast(String(e.message || e)); } }));
  on("btn-drive-pull", (ev) => withBusy(ev.currentTarget, "Mengambil…", async () => { dmsg(`<p class="notice">Mengambil dari Sheet…</p>`); try { const pulled = await KMDrive.pull(); if (pulled.length) { recaps = pulled; await KMStore.saveRecaps(recaps); } notice = `Berhasil mengambil ${pulled.length} rekap dari Sheet.`; error = ""; render(); showToast(`Berhasil mengambil ${pulled.length} rekap dari Sheet.`); } catch (e) { dmsg(`<p class="warn">${esc(e.message || e)}</p>`); showToast(String(e.message || e)); } }));
  on("btn-drive-off", (ev) => withBusy(ev.currentTarget, "Memutuskan…", async () => { await KMDrive.disconnect(); driveInfo = await KMStore.loadDrive(); notice = "Koneksi Drive diputuskan. Data lokal tidak dihapus."; render(); showToast("Koneksi Drive diputuskan."); }));
  on("btn-drive-id", (ev) => withBusy(ev.currentTarget, "Menyimpan…", async () => { driveInfo.spreadsheetId = document.getElementById("drive-id").value.trim(); await KMStore.saveDrive(driveInfo); notice = "ID Sheet disimpan."; render(); showToast("ID Sheet disimpan."); }));
}
// ---- preservasi fokus melintasi render ----
// render() mengganti seluruh isi #app. Tanpa penjagaan ini, elemen yang baru
// saja menerima fokus (tujuan Tab/klik/ketuk dari kolom yang isinya berubah)
// ikut terhapus saat handler 'change' menggambar ulang, fokus jatuh ke body,
// dan Tab berikutnya mulai lagi dari paling atas. Jadi: catat elemen aktif di
// dalam #app sebelum render, lalu fokuskan kembali padanannya sesudahnya.
// Elemen di luar #app (tab, jumpnav, FAB) tidak disentuh; bila padanannya
// tidak ada di render baru (mis. pindah tampilan), tidak ada yang difokuskan.
const cssEsc = (v) => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/[^a-zA-Z0-9_-]/g, "\\$&"));
const attrEsc = (v) => String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
function focusKeyOf(el) {
  if (el.id) return { selector: "#" + cssEsc(el.id), index: 0 };
  let selector = el.tagName.toLowerCase();
  // Kolom nilai blangko dan tombol tanpa id dibedakan lewat atribut data-*
  // (data-score="i:j", data-pres-top + data-v, data-save-name + data-list, dst).
  const dataAttrs = [...el.attributes].filter((a) => a.name.startsWith("data-")).sort((x, y) => (x.name < y.name ? -1 : 1));
  dataAttrs.forEach((a) => { selector += `[${a.name}="${attrEsc(a.value)}"]`; });
  const name = el.getAttribute("name");
  if (name) {
    selector += `[name="${attrEsc(name)}"]`;
    const val = el.getAttribute("value");
    if (val != null) selector += `[value="${attrEsc(val)}"]`;
  }
  if (!dataAttrs.length && !name) {
    // Elemen tanpa id/data-*/name (mis. summary): kelas stabil + urutan.
    const cls = [...el.classList].filter((c) => !["on", "open", "hi", "active", "busy"].includes(c));
    if (cls.length) selector += "." + cls.map(cssEsc).join(".");
  }
  // Urutan di antara padanan yang sama membedakan kunci yang kembar
  // (mis. dua tombol simpan nama yang sama dari kolom berbeda).
  return { selector, index: [...$app.querySelectorAll(selector)].indexOf(el) };
}
function captureFocus() {
  const el = document.activeElement;
  if (!el || el === document.body || !$app.contains(el)) return null;
  const saved = { ...focusKeyOf(el), selStart: null, selEnd: null, selDir: null };
  try {
    if (typeof el.selectionStart === "number") { saved.selStart = el.selectionStart; saved.selEnd = el.selectionEnd; saved.selDir = el.selectionDirection; }
  } catch { /* tipe input tertentu (number/date) melempar saat dibaca */ }
  return saved;
}
// Gulir seperlunya hanya bila elemen berada di zona yang tertutup topbar
// sticky (atas) atau bilah jumpnav (bawah). Batas zona dibaca dari
// scroll-padding akar di styles.css supaya angkanya cukup hidup di satu
// tempat. scrollIntoView block:"nearest" menghormati scroll-padding itu
// dan tidak menggerakkan tampilan bila elemen sudah terlihat aman.
function scrollIntoSafeZone(el) {
  if (!el || typeof el.scrollIntoView !== "function" || typeof el.getBoundingClientRect !== "function") return;
  let padTop = 0, padBottom = 0;
  try {
    const cs = getComputedStyle(document.documentElement);
    padTop = parseFloat(cs.scrollPaddingTop) || 0;
    padBottom = parseFloat(cs.scrollPaddingBottom) || 0;
  } catch { /* tanpa bantalan terhitung pun nearest tetap aman */ }
  const r = el.getBoundingClientRect();
  if (r.top < padTop || r.bottom > window.innerHeight - padBottom) el.scrollIntoView({ block: "nearest" });
}
function restoreFocus(saved) {
  if (!saved) return;
  const el = $app.querySelectorAll(saved.selector)[saved.index];
  if (!el || el.disabled) return;
  try { el.focus({ preventScroll: true }); } catch { el.focus(); }
  if (saved.selStart != null) {
    try {
      const len = String(el.value == null ? "" : el.value).length;
      el.setSelectionRange(Math.min(saved.selStart, len), Math.min(saved.selEnd, len), saved.selDir || undefined);
    } catch { /* seleksi tidak didukung tipe ini; fokusnya saja cukup */ }
  }
  // Render tidak melompatkan halaman; hanya bila kolom hasil restore
  // ternyata berada di zona tertutup bilah atas/bawah ia digulir seperlunya.
  scrollIntoSafeZone(el);
}
// ---- pengingat kolom terakhir ----
// Preservasi di atas menjaga fokus melintasi render, tetapi tidak bisa menolong
// bila fokus jendela/panel lepas saat jeda (pindah jendela, klik di luar kolom):
// fokus jatuh ke body dan Tab berikutnya mulai lagi dari paling atas. Jadi
// elemen terakhir yang difokuskan di dalam #app diingat per tampilan; bila Tab
// ditekan saat fokus sedang lepas (activeElement body), fokus dikembalikan
// dulu ke elemen itu dan Tab berikutnya berpindah normal dari sana. Fokus yang
// sedang berada di tombol tab/jumpnav/FAB tidak dibajak, dan selama lembar
// detail Riwayat terbuka jebakan Tab lembar yang berkuasa.
const lastFocusByView = {};
document.addEventListener("focusin", (ev) => {
  const el = ev.target;
  if (!el || el === document.body || !$app.contains(el)) return;
  // Isi lembar detail tidak dicatat: ingatan Riwayat tetap tombol/kolom di
  // belakang lembar, supaya fokus tidak pernah dipulihkan ke dalam lembar
  // yang sudah tertutup.
  if (el.closest && el.closest("#detail-sheet")) return;
  if (!el.matches("input, select, textarea, button, summary, a[href], [tabindex]")) return;
  lastFocusByView[view] = focusKeyOf(el);
});
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Tab" || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (document.activeElement !== document.body) return;
  if (detailId && view === "riwayat") return;
  const saved = lastFocusByView[view];
  if (!saved) return;
  const el = $app.querySelectorAll(saved.selector)[saved.index];
  if (!el || el.disabled || !$app.contains(el)) return;
  ev.preventDefault();
  try { el.focus({ preventScroll: true }); } catch { el.focus(); }
  // Kolom hasil penyelamatan digulir ke zona aman bila perlu (mis. sesudah
  // jeda pengguna sempat menggulir jauh atau kolomnya di belakang jumpnav);
  // bila sudah terlihat, tampilan tidak bergerak.
  scrollIntoSafeZone(el);
});
// ---- utama ----
function render() {
  const savedFocus = captureFocus();
  if (view !== "riwayat") detailId = null;
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
  const onKalk = view === "kalkulator";
  document.body.classList.toggle("has-jumpnav", onKalk);
  const nav = document.getElementById("jumpnav");
  if (nav) nav.hidden = !onKalk;
  if (view === "kalkulator") renderKalkulator();
  else if (view === "riwayat") renderRiwayat();
  else renderPengaturan();
  updateJumpNav();
  restoreFocus(savedFocus);
}
document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => { if (view === "kalkulator" && t.dataset.view !== "kalkulator") { try { captureForm(); } catch {} } view = t.dataset.view; notice = ""; error = ""; render(); }));
document.getElementById("btn-fullpage").addEventListener("click", () => {
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) window.open(chrome.runtime.getURL("kalkulator.html"), "_blank");
  else window.open(location.href, "_blank");
});
(async () => {
  S = await KMStore.loadSettings();
  recaps = await KMStore.loadRecaps();
  driveInfo = await KMStore.loadDrive();
  F = payloadToForm(KM.emptyPayload(S));
  render();
})();
