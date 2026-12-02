"use strict";
/* Sinkron ke Sheet di Drive akun pengguna sendiri.
   Satu ketuk "Hubungkan Drive": masuk dengan Google (chrome.identity),
   lalu ekstensi mencari Sheet bernama "Database Kalkulator Munaqasyah"
   di Drive pengguna — dibuat otomatis bila belum ada. Tidak ada ID yang
   perlu disalin manual. Bila langkah ini dilewati, semua fitur tetap
   jalan lokal. Catatan penerbit: client_id OAuth di manifest.json harus
   diisi sekali oleh penerbit sebelum paket dibagikan lewat Web Store. */
const KMDrive = (() => {
  const DB_NAME = "Database Kalkulator Munaqasyah";
  const TABS = ["Rekap", "Pengaturan"];
  function clientIdReady() {
    try {
      const m = chrome.runtime.getManifest();
      return !!(m.oauth2 && m.oauth2.client_id && !m.oauth2.client_id.startsWith("ISI_"));
    } catch { return false; }
  }
  function getToken(interactive = true) {
    return new Promise((resolve, reject) => {
      if (typeof chrome === "undefined" || !chrome.identity) return reject(new Error("Fitur Google hanya tersedia saat berjalan sebagai ekstensi Chrome."));
      if (!clientIdReady()) return reject(new Error("Paket ini belum memiliki client_id Google. Penerbit perlu mengisi oauth2.client_id di manifest.json sekali sebelum tombol ini aktif. Untuk sekarang ekstensi tetap jalan lokal penuh — pakai Ekspor/Impor cadangan di Pengaturan bila perlu memindahkan data."));
      chrome.identity.getAuthToken({ interactive }, (token) => {
        if (chrome.runtime.lastError || !token) reject(new Error(chrome.runtime.lastError ? chrome.runtime.lastError.message : "Masuk Google dibatalkan."));
        else resolve(token);
      });
    });
  }
  async function api(token, url, options = {}) {
    const res = await fetch(url, { ...options, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(options.headers || {}) } });
    if (!res.ok) throw new Error(`Google menjawab ${res.status}. Coba putuskan lalu hubungkan lagi.`);
    return res.status === 204 ? null : res.json();
  }
  async function findOrCreate(token) {
    const q = encodeURIComponent(`name='${DB_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`);
    const found = await api(token, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`);
    if (found.files && found.files.length) return found.files[0].id;
    const created = await api(token, "https://sheets.googleapis.com/v4/spreadsheets", { method: "POST", body: JSON.stringify({ properties: { title: DB_NAME }, sheets: TABS.map((t) => ({ properties: { title: t } })) }) });
    return created.spreadsheetId;
  }
  async function connect() {
    const token = await getToken(true);
    const id = await findOrCreate(token);
    const drive = { spreadsheetId: id, connectedEmail: "", lastSync: "" };
    await KMStore.saveDrive(drive);
    return drive;
  }
  async function syncNow(settings, recaps) {
    const token = await getToken(false).catch(() => getToken(true));
    let drive = await KMStore.loadDrive();
    if (!drive.spreadsheetId) { drive = await connect(); }
    const id = drive.spreadsheetId;
    // Kolom statusKelulusan sengaja di ujung (indeks 13) agar posisi
    // payloadJSON/computedJSON rekap lama tidak bergeser.
    const rows = [["id", "tanggal", "nama", "nim", "prodi", "semester", "nilaiSkripsi", "huruf", "bobot", "ipk", "yudisium", "payloadJSON", "computedJSON", "statusKelulusan"],
      ...recaps.map((r) => [String(r.id), r.savedAt || "", r.payload.studentName || "", r.payload.nim || "", r.payload.studyProgram || "", r.payload.semester != null ? String(r.payload.semester) : "", r.computed.thesisScore != null ? String(r.computed.thesisScore) : "", r.computed.letter || "", r.computed.thesisWeight != null ? String(r.computed.thesisWeight) : "", r.computed.ipk != null ? String(r.computed.ipk) : "", r.payload.yudisium || "", JSON.stringify(r.payload), JSON.stringify(r.computed), r.payload.statusManual || ""])];
    await api(token, `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/Rekap!A1?valueInputOption=RAW`, { method: "PUT", body: JSON.stringify({ values: rows }) });
    await api(token, `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/Pengaturan!A1?valueInputOption=RAW`, { method: "PUT", body: JSON.stringify({ values: [["kunci", "nilai"], ["settingsJSON", JSON.stringify(settings)], ["disinkronPada", new Date().toISOString()]] }) });
    drive.lastSync = new Date().toISOString();
    await KMStore.saveDrive(drive);
    return drive;
  }
  async function pull() {
    const token = await getToken(false).catch(() => getToken(true));
    const drive = await KMStore.loadDrive();
    if (!drive.spreadsheetId) throw new Error("Belum terhubung. Ketuk Hubungkan Drive dulu.");
    const data = await api(token, `https://sheets.googleapis.com/v4/spreadsheets/${drive.spreadsheetId}/values/Rekap!A2:M10000`);
    const recaps = [];
    (data.values || []).forEach((row) => {
      try { recaps.push({ id: row[0], savedAt: row[1] || "", payload: JSON.parse(row[11]), computed: JSON.parse(row[12]) }); } catch {}
    });
    return recaps;
  }
  async function disconnect() {
    await KMStore.saveDrive({ spreadsheetId: "", connectedEmail: "", lastSync: "" });
  }
  return { connect, syncNow, pull, disconnect, clientIdReady, DB_NAME };
})();
