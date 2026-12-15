/* ==========================================================================
   Tutor Digitale · backup automatico su una cartella scelta (39)
   Copia la busta cifrata dell'archivio in una cartella scelta dal tutor
   usando la File System Access API. Tiene le ultime copie e avvisa quando
   il backup è vecchio o il permesso alla cartella va rinnovato.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";

  if (!window.TD || TD.MODO === "allievo") return;

  const GIORNI_VECCHIO = 7;
  const COPIE_PREDEFINITE = 5;
  const MAX_COPIE = 20;
  const RITARDO_MS = 15000;
  const PREFISSO = "tutor-digitale-backup-auto_";
  const KEY_CONF = (TD.CHIAVE || "tutor-digitale:v1:db") + ":backup-auto";
  const DB_NAME = "tutor-digitale-backup-auto";
  const MAGAZZINO = "cartelle";

  let timer = null, handleMemoria = null;

  function eSupportato() {
    return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
  }
  function copieValide(n) {
    const v = Math.round(Number(n));
    return Number.isFinite(v) && v >= 1 ? Math.min(MAX_COPIE, v) : COPIE_PREDEFINITE;
  }
  function leggiConf() {
    let c = null;
    try { c = TD.jsonSicuro(localStorage.getItem(KEY_CONF) || "null"); } catch (e) { c = null; }
    c = c && typeof c === "object" ? c : {};
    return {
      attivo: !!c.attivo,
      cartella: typeof c.cartella === "string" ? c.cartella.slice(0, 120) : "",
      copie: copieValide(c.copie),
      ultimo: typeof c.ultimo === "string" ? c.ultimo : "",
      permesso: typeof c.permesso === "string" ? c.permesso : "",
      errore: typeof c.errore === "string" ? c.errore.slice(0, 240) : ""
    };
  }
  function scriviConf(c) {
    try { localStorage.setItem(KEY_CONF, JSON.stringify(c)); } catch (e) {}
  }
  function aggiornaConf(campi) {
    const c = leggiConf();
    Object.keys(campi || {}).forEach(function (k) { c[k] = campi[k]; });
    c.copie = copieValide(c.copie);
    scriviConf(c);
    return c;
  }

  /* ------------------------------------------------------------ file e cartella */
  function dueCifre(n) { return String(n).padStart(2, "0"); }
  function nomeFile(data) {
    const d = data instanceof Date ? data : new Date(data == null ? Date.now() : data);
    return PREFISSO + d.getFullYear() + "-" + dueCifre(d.getMonth() + 1) + "-" + dueCifre(d.getDate()) + "_" +
      dueCifre(d.getHours()) + dueCifre(d.getMinutes()) + dueCifre(d.getSeconds()) + ".tdcifrato";
  }
  const RE_FILE = /^tutor-digitale-backup-auto_\d{4}-\d{2}-\d{2}_\d{6}\.tdcifrato$/;
  function ruota(nomi, massimo) {
    const max = copieValide(massimo);
    const nostri = (Array.isArray(nomi) ? nomi : []).filter(function (n) { return typeof n === "string" && RE_FILE.test(n); })
      .sort(function (a, b) { return b.localeCompare(a); });
    return nostri.slice(max);
  }
  function scaduto(ultimo, adesso, giorni) {
    if (!ultimo) return true;
    const t = new Date(ultimo).getTime();
    if (!Number.isFinite(t)) return true;
    const g = Number.isFinite(Number(giorni)) ? Math.max(0, Number(giorni)) : GIORNI_VECCHIO;
    const a = adesso == null ? Date.now() : new Date(adesso).getTime();
    return a - t > g * 86400000;
  }
  async function elencoFile(dir) {
    const nomi = [];
    if (!dir) return nomi;
    if (typeof dir.entries === "function") {
      for await (const voce of dir.entries()) {
        if (Array.isArray(voce)) nomi.push(voce[0]);
        else if (voce && voce.name) nomi.push(voce.name);
      }
    } else if (typeof dir.values === "function") {
      for await (const f of dir.values()) { if (f && f.name) nomi.push(f.name); }
    }
    return nomi;
  }
  async function queryPermesso(h) {
    if (!h) return "assente";
    if (typeof h.queryPermission === "function") {
      try { return await h.queryPermission({ mode: "readwrite" }); } catch (e) { return "prompt"; }
    }
    return "granted";
  }
  async function chiediPermesso(h) {
    if (!h) return "assente";
    if (typeof h.requestPermission === "function") {
      try { return await h.requestPermission({ mode: "readwrite" }); } catch (e) { return "denied"; }
    }
    return "granted";
  }

  /* ------------------------------------------------------------ memoria della cartella */
  function apriIdb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === "undefined") { reject(new Error("indexedDB non disponibile")); return; }
      let r;
      try { r = indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
      r.onupgradeneeded = function () {
        const db = r.result;
        if (!db.objectStoreNames.contains(MAGAZZINO)) db.createObjectStore(MAGAZZINO);
      };
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error || new Error("Errore di memoria")); };
    });
  }
  async function salvaHandle(h) {
    handleMemoria = h;
    try {
      const db = await apriIdb();
      await new Promise(function (resolve, reject) {
        const tx = db.transaction(MAGAZZINO, "readwrite");
        tx.objectStore(MAGAZZINO).put(h, "corrente");
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error || new Error("Salvataggio cartella non riuscito")); };
        tx.onabort = function () { reject(tx.error || new Error("Salvataggio cartella annullato")); };
      });
    } catch (e) {
      /* alcuni browser non conservano la cartella fra le ricariche: resta valida in questa sessione */
    }
  }
  async function caricaHandle() {
    if (handleMemoria) return handleMemoria;
    try {
      const db = await apriIdb();
      const h = await new Promise(function (resolve, reject) {
        const tx = db.transaction(MAGAZZINO, "readonly");
        const r = tx.objectStore(MAGAZZINO).get("corrente");
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error || new Error("Lettura cartella non riuscita")); };
      });
      if (h) handleMemoria = h;
      return h || null;
    } catch (e) { return null; }
  }
  async function dimenticaHandle() {
    handleMemoria = null;
    try {
      const db = await apriIdb();
      await new Promise(function (resolve) {
        const tx = db.transaction(MAGAZZINO, "readwrite");
        tx.objectStore(MAGAZZINO).delete("corrente");
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    } catch (e) {}
  }

  /* ------------------------------------------------------------ stato e avvisi */
  function stato(adesso) {
    const c = leggiConf();
    const protetto = typeof TD.archivioAttivo === "function" ? TD.archivioAttivo() : true;
    const attivo = !!c.attivo && protetto;
    return {
      attivo: attivo,
      cartella: c.cartella,
      copie: c.copie,
      ultimo: c.ultimo,
      permesso: c.permesso,
      errore: c.errore,
      supportato: eSupportato(),
      vecchio: scaduto(c.ultimo, adesso, GIORNI_VECCHIO),
      giorni: c.ultimo && Number.isFinite(new Date(c.ultimo).getTime()) ? Math.floor((Date.now() - new Date(c.ultimo).getTime()) / 86400000) : null
    };
  }
  function avviso(adesso) {
    const s = stato(adesso);
    if (!s.attivo) return null;
    if (s.permesso !== "granted") {
      return { grave: true, titolo: "Il backup automatico è in pausa",
        testo: "Riapri il permesso alla cartella «" + (s.cartella || "Backup") + "» nelle Impostazioni: senza permesso le copie non vengono salvate." };
    }
    if (s.vecchio) {
      return { grave: true,
        titolo: s.ultimo ? "Il backup automatico non è aggiornato dal " + TD.dataIt(s.ultimo) : "Il backup automatico non ha ancora salvato una copia",
        testo: "Apri le Impostazioni e premi «Backup adesso»: controlla che la cartella «" + (s.cartella || "Backup") + "» sia disponibile." };
    }
    return null;
  }

  /* ------------------------------------------------------------ copia nella cartella */
  function eBusta(obj) {
    return !!(TD.eBustaArchivio ? TD.eBustaArchivio(obj) : (obj && obj.formato === "tutor-digitale-archivio" && obj.dati));
  }
  async function esegui(dirForza, adesso) {
    if (!TD.archivioAttivo()) throw new Error("Proteggi prima l'archivio: il backup automatico salva copie cifrate con la password dell'archivio.");
    if (TD.archivioBloccato()) throw new Error("Sblocca prima l'archivio.");
    const dir = dirForza || await caricaHandle();
    if (!dir) throw new Error("Scegli una cartella per il backup automatico.");
    const perm = await queryPermesso(dir);
    if (perm !== "granted") {
      aggiornaConf({ permesso: perm, errore: "Riapri il permesso alla cartella." });
      throw new Error("Riapri il permesso alla cartella del backup.");
    }
    await TD.attendiSalvataggio();
    let busta = null;
    try { busta = TD.jsonSicuro(localStorage.getItem(TD.CHIAVE + ":cifrato") || "null"); } catch (e) { busta = null; }
    if (!eBusta(busta)) throw new Error("Manca la busta cifrata da copiare.");
    const quando = adesso == null ? new Date() : (adesso instanceof Date ? adesso : new Date(adesso));
    if (!Number.isFinite(quando.getTime())) throw new Error("Data del backup non valida.");
    const nome = nomeFile(quando);
    const file = await dir.getFileHandle(nome, { create: true });
    if (!file || typeof file.createWritable !== "function") throw new Error("La cartella scelta non permette di scrivere file.");
    const w = await file.createWritable();
    try {
      await w.write(JSON.stringify(busta));
    } catch (e) {
      try { await w.abort(); } catch (x) {}
      throw e;
    }
    await w.close();
    const c = leggiConf();
    const massimo = copieValide(c.copie);
    const nomi = await elencoFile(dir);
    const daTogliere = ruota(nomi, massimo);
    for (let i = 0; i < daTogliere.length; i++) {
      try { await dir.removeEntry(daTogliere[i]); } catch (e) {}
    }
    const tenute = nomi.filter(function (n) { return typeof n === "string" && RE_FILE.test(n); }).length;
    aggiornaConf({ attivo: true, cartella: dir.name || c.cartella || "Cartella scelta", ultimo: quando.toISOString(), permesso: "granted", errore: "" });
    return { nome: nome, file: nome, cartella: dir.name || c.cartella || "Cartella scelta", ultimo: quando.toISOString(),
      tenute: Math.min(tenute, massimo), rimosse: daTogliere.length };
  }
  function programma(ritardo) {
    const c = leggiConf();
    if (!c.attivo || !TD.archivioAttivo() || TD.archivioBloccato()) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = null;
      esegui().catch(function (e) { aggiornaConf({ errore: e.message || "Backup automatico non riuscito." }); });
    }, typeof ritardo === "number" ? ritardo : RITARDO_MS);
  }

  /* ------------------------------------------------------------ comandi dal tutor */
  async function scegliCartella() {
    if (!eSupportato()) throw new Error("Questo browser non permette di scegliere una cartella: usa il backup cifrato con password.");
    if (!TD.archivioAttivo()) throw new Error("Per il backup automatico proteggi prima l'archivio con una password.");
    if (TD.archivioBloccato()) throw new Error("Sblocca prima l'archivio.");
    let h;
    try {
      h = await window.showDirectoryPicker({ id: "tutor-digitale-backup", mode: "readwrite" });
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("Scelta della cartella annullata.");
      throw new Error("Non riesco ad aprire la cartella: " + (e && e.message ? e.message : "errore del browser"));
    }
    if (!h) throw new Error("Nessuna cartella scelta.");
    const perm = await chiediPermesso(h);
    if (perm !== "granted") throw new Error("Permesso alla cartella non concesso.");
    const c = leggiConf();
    scriviConf({ attivo: true, cartella: h.name || "Cartella scelta", copie: c.copie, ultimo: c.ultimo, permesso: "granted", errore: "" });
    await salvaHandle(h);
    try {
      return await esegui(h);
    } catch (e) {
      aggiornaConf({ errore: e.message || "Backup automatico non riuscito." });
      throw e;
    }
  }
  async function riprendi() {
    if (!TD.archivioAttivo()) throw new Error("Proteggi prima l'archivio con una password.");
    if (TD.archivioBloccato()) throw new Error("Sblocca prima l'archivio.");
    const h = await caricaHandle();
    if (!h) throw new Error("La cartella non è più disponibile: scegline una nuova.");
    const perm = await chiediPermesso(h);
    if (perm !== "granted") throw new Error("Permesso alla cartella non concesso.");
    aggiornaConf({ permesso: "granted", errore: "" });
    return await esegui(h);
  }
  async function dopoAccesso() {
    const c = leggiConf();
    if (!c.attivo || !TD.archivioAttivo() || TD.archivioBloccato()) return null;
    const h = await caricaHandle();
    if (!h) {
      aggiornaConf({ permesso: "assente", errore: "La cartella scelta non è più disponibile." });
      return stato();
    }
    const perm = await queryPermesso(h);
    if (perm !== "granted") {
      aggiornaConf({ permesso: perm, errore: "Riapri il permesso alla cartella." });
      return stato();
    }
    aggiornaConf({ permesso: "granted", errore: "" });
    const ultimo = leggiConf().ultimo;
    if (!ultimo || Date.now() - new Date(ultimo).getTime() > 86400000) {
      try { await esegui(h); } catch (e) { aggiornaConf({ errore: e.message || "Backup automatico non riuscito." }); }
    }
    return stato();
  }
  async function disattiva() {
    if (timer) { clearTimeout(timer); timer = null; }
    aggiornaConf({ attivo: false, cartella: "", ultimo: "", permesso: "", errore: "" });
    await dimenticaHandle();
    return stato();
  }
  function impostaCopie(n) {
    const v = copieValide(n);
    aggiornaConf({ copie: v });
    return v;
  }

  TD.backupAuto = {
    GIORNI: GIORNI_VECCHIO,
    RITARDO_MS: RITARDO_MS,
    supportato: eSupportato,
    nomeFile: nomeFile,
    ruota: ruota,
    scaduto: scaduto,
    stato: stato,
    avviso: avviso,
    eBusta: eBusta,
    scegliCartella: scegliCartella,
    riprendi: riprendi,
    esegui: esegui,
    programma: programma,
    dopoAccesso: dopoAccesso,
    disattiva: disattiva,
    impostaCopie: impostaCopie
  };
})();
