"use strict";
/* Penyimpanan lokal per pengguna: chrome.storage.local di ekstensi,
   localStorage sebagai cadangan saat berkas dibuka di luar ekstensi.
   Data tidak pernah dikirim ke server bersama. */
const KMStore = (() => {
  const hasChrome = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  function get(keys) {
    if (hasChrome) return new Promise((res) => chrome.storage.local.get(keys, res));
    return Promise.resolve(Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((k) => {
      try { const v = localStorage.getItem("km_" + k); return [k, v ? JSON.parse(v) : undefined]; } catch { return [k, undefined]; }
    })));
  }
  function set(obj) {
    if (hasChrome) return new Promise((res) => chrome.storage.local.set(obj, res));
    Object.entries(obj).forEach(([k, v]) => { try { localStorage.setItem("km_" + k, JSON.stringify(v)); } catch {} });
    return Promise.resolve();
  }
  async function loadSettings() {
    const r = await get(["km_settings"]);
    return KM.mergeSettings(r.km_settings);
  }
  async function saveSettings(s) { await set({ km_settings: s }); }
  async function loadRecaps() {
    const r = await get(["km_recaps"]);
    return Array.isArray(r.km_recaps) ? r.km_recaps : [];
  }
  async function saveRecaps(list) { await set({ km_recaps: list }); }
  async function loadDrive() {
    const r = await get(["km_drive"]);
    return r.km_drive || { spreadsheetId: "", connectedEmail: "", lastSync: "" };
  }
  async function saveDrive(d) { await set({ km_drive: d }); }
  return { get, set, loadSettings, saveSettings, loadRecaps, saveRecaps, loadDrive, saveDrive, hasChrome: !!hasChrome };
})();
