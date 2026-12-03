"use strict";
/* Penyimpanan lokal per pengguna di PWA Kalkulator Munaqasyah:
   localStorage dengan kunci berawalan 'km_'. Semua data hanya
   tersimpan di browser ini dan tidak pernah dikirim ke server. */
const KMStore = (() => {
  function get(keys) {
    return Promise.resolve(Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((k) => {
      try { const v = localStorage.getItem("km_" + k); return [k, v ? JSON.parse(v) : undefined]; } catch { return [k, undefined]; }
    })));
  }
  function set(obj) {
    Object.entries(obj).forEach(([k, v]) => { try { localStorage.setItem("km_" + k, JSON.stringify(v)); } catch {} });
    return Promise.resolve();
  }
  async function loadSettings() {
    const r = await get(["settings"]);
    return KM.mergeSettings(r.settings);
  }
  async function saveSettings(s) { await set({ settings: s }); }
  async function loadRecaps() {
    const r = await get(["recaps"]);
    return Array.isArray(r.recaps) ? r.recaps : [];
  }
  async function saveRecaps(list) { await set({ recaps: list }); }
  return { get, set, loadSettings, saveSettings, loadRecaps, saveRecaps };
})();
