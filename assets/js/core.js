/* ==========================================================================
   Tutor Digitale · nucleo: archivio locale, navigazione, utilità
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

window.TD = window.TD || {};

(function () {
  "use strict";

  TD.VERSIONE = "1.21.0";
  TD.MODO = TD.MODO || "tutor";
  const KEY = TD.MODO === "allievo" ? "tutor-digitale-allievo:v1:db" : "tutor-digitale:v1:db";
  TD.CHIAVE = KEY;
  /* archivio cifrato con blocco automatico (38): l'archivio protetto sta in
     una chiave separata, così non resta mai una copia in chiaro accanto. */
  const FORMATO_ARCHIVIO = "tutor-digitale-archivio";
  const KEY_CIFRATO = KEY + ":cifrato";
  const KEY_MINUTI = KEY + ":minuti";
  const GIRI_ARCHIVIO = 310000;
  let bloccato = false;

  /* ------------------------------------------------------------ sicurezza dei dati che arrivano da fuori
     (kit, risposte, casella, aula, file importati): niente chiavi che toccano i prototipi, identificativi
     solo alfanumerici, indirizzi «data:» solo dei tipi attesi, testi di lunghezza ragionevole.
     Servono già all'avvio per rileggere l'archivio locale. */
  const CHIAVI_VIETATE = { "__proto__": 1, "constructor": 1, "prototype": 1 };
  TD.idOk = function (s) { return typeof s === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(s) && !CHIAVI_VIETATE[s]; };
  const TIPI_DATI = /^data:(image\/(png|jpeg|gif|webp)|application\/(pdf|json|octet-stream|zip|vnd\.[a-z0-9.+-]+|msword)|text\/plain|audio\/(mpeg|mp4|ogg|webm|wav)|video\/(mp4|webm))(;[a-z]+=[A-Za-z0-9._-]+)*;base64,[A-Za-z0-9+\/]*={0,2}$/;
  TD.urlDati = function (s, soloImmagini) {
    s = typeof s === "string" ? s : "";
    if (s.length > 12 * 1024 * 1024 || !TIPI_DATI.test(s)) return "";
    if (soloImmagini && !/^data:image\//.test(s)) return "";
    return s;
  };
  const CAMPI_ID = { id: 1, clienteId: 1, partecipante: 1, consegnaId: 1, lezione: 1, cliente: 1 };
  TD.pulisci = function (v, profondita) {
    profondita = profondita || 0;
    if (profondita > 40) return null;
    if (typeof v === "string") return v.length > 2e7 ? v.slice(0, 2e7) : v;
    if (Array.isArray(v)) return v.slice(0, 20000).map(function (x) { return TD.pulisci(x, profondita + 1); });
    if (!v || typeof v !== "object") return typeof v === "number" && !isFinite(v) ? 0 : v;
    const o = {};
    Object.keys(v).forEach(function (k) {
      if (CHIAVI_VIETATE[k]) return;
      let x = TD.pulisci(v[k], profondita + 1);
      if (CAMPI_ID[k] && x != null && x !== "" && typeof x !== "object") { x = String(x); if (!TD.idOk(x)) x = "x" + Array.from(x).reduce(function (h, ch) { return (h * 31 + ch.charCodeAt(0)) >>> 0; }, 7).toString(36); }
      o[k] = x;
    });
    return o;
  };
  TD.jsonSicuro = function (testo) { return TD.pulisci(JSON.parse(testo)); };

  /* ------------------------------------------------------------ archivio */
  function vuoto() {
    return {
      profilo: { nome: "Danilo D'Auria", qualifica: "Tutor e consulente digitale", email: "", telefono: "", indirizzo: "", citta: "", piva: "", cf: "", sito: "https://danilodauria.github.io/", firma: "" },
      clienti: [],
      listino: JSON.parse(JSON.stringify(TD.LISTINO_BASE || [])),
      documenti: [],
      attestati: [],
      memo: {},
      allievo: null, tutor: null, segreto: "", consegne: [], allenamenti: [], ripassate: [],
      impostazioni: { tema: "", caratteri: "normale", correzione: "subito", essenziale: false },
      creato: new Date().toISOString()
    };
  }
  function normalizza(d) {
    const base = vuoto();
    Object.keys(base).forEach(function (k) { if (d[k] == null) d[k] = base[k]; });
    Object.keys(base.profilo).forEach(function (k) { if (d.profilo[k] == null) d.profilo[k] = base.profilo[k]; });
    return d;
  }
  /* busta cifrata presente: non si legge nulla finché non si sblocca */
  function bustaGrezza() {
    try {
      const raw = localStorage.getItem(KEY_CIFRATO);
      if (!raw) return null;
      const o = TD.jsonSicuro(raw);
      return o && o.formato === FORMATO_ARCHIVIO && o.dati ? o : null;
    } catch (e) { return null; }
  }
  function carica() {
    if (TD.MODO === "tutor" && bustaGrezza()) { bloccato = true; return vuoto(); }
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return vuoto();
      return normalizza(TD.jsonSicuro(raw));
    } catch (e) { return vuoto(); }
  }
  TD.db = carica();

  /* lezioni e domande create dal tutor (editor) o arrivate con il kit: si aggiungono a quelle del programma */
  const BASE_LEZ = (TD.LEZIONI || []).slice(), BASE_DOM = (TD.DOMANDE || []).slice();
  /* una lezione «tua» (editor, kit, file di un collega) viene ricostruita con soli campi e tipi attesi */
  TD.lezioneSicura = function (l) {
    if (!l || typeof l !== "object" || !/^my-[A-Za-z0-9_-]{1,60}$/.test(String(l.id || ""))) return null;
    const dev = (TD.PERCORSI || []).some(function (p) { return p.id === l.dev; }) ? l.dev : null;
    const liv = Number(l.liv);
    if (!dev || !(liv >= 0 && liv <= 3) || Math.floor(liv) !== liv) return null;
    const t = function (x, max) { return String(x == null ? "" : x).slice(0, max || 2000); };
    const lista = function (a, n) { return (Array.isArray(a) ? a : []).slice(0, n || 30).map(function (x) { return t(x); }).filter(Boolean); };
    const es = l.esercizi || {};
    const out = { id: l.id, dev: dev, liv: liv, n: 9, titolo: t(l.titolo, 160), durata: Math.min(480, Math.max(5, Number(l.durata) || 60)),
      obiettivi: lista(l.obiettivi, 12), spiegazione: lista(l.spiegazione, 20), passi: lista(l.passi, 30),
      esercizi: { facile: t(es.facile), medio: t(es.medio), esperto: t(es.esperto) }, compito: t(l.compito),
      digcomp: (Array.isArray(l.digcomp) ? l.digcomp : []).map(Number).filter(function (a) { return TD.DIGCOMP && TD.DIGCOMP[a]; }).slice(0, 5),
      immagini: (Array.isArray(l.immagini) ? l.immagini : []).slice(0, 12).map(function (im) { const src = im && TD.urlDati(im.src, true); return src ? { src: src, didascalia: t(im.didascalia, 200) } : null; }).filter(Boolean),
      personale: true };
    if (!out.titolo || !out.obiettivi.length || out.passi.length < 2) return null;
    if (!out.digcomp.length) out.digcomp = [1];
    return out;
  };
  TD.domandaSicura = function (q) {
    if (!Array.isArray(q) || !(Number(q[0]) >= 0 && Number(q[0]) <= 3) || !(TD.PERCORSI || []).some(function (p) { return p.id === q[1]; })) return null;
    const t = function (x) { return String(x == null ? "" : x).slice(0, 400); };
    if (!q[2] || !q[3] || !Array.isArray(q[4]) || q[4].length !== 3) return null;
    return [Math.floor(Number(q[0])), q[1], t(q[2]), t(q[3]), q[4].map(t), t(q[5])];
  };
  TD.applicaPersonali = function () {
    const p = TD.db.personali || {};
    if (TD.LEZIONI) { TD.LEZIONI.length = 0; BASE_LEZ.concat((p.lezioni || []).map(TD.lezioneSicura).filter(Boolean)).forEach(function (l) { TD.LEZIONI.push(l); }); }
    if (TD.DOMANDE) { TD.DOMANDE.length = 0; BASE_DOM.concat((p.domande || []).map(TD.domandaSicura).filter(Boolean)).forEach(function (q) { TD.DOMANDE.push(q); }); }
  };
  TD.applicaPersonali();
  /* ------------------------------------------------------------ timbri per la sincronizzazione (13)
     ogni elemento riceve _m (ultima modifica) quando il suo contenuto cambia;
     gli elementi tolti finiscono in «eliminati», così l'altro dispositivo li toglie a sua volta */
  const COLLEZIONI = ["clienti", "documenti", "attestati", "percorsiMisura", "schermate", "personali.lezioni"];
  function prendi(db, k) { const p = k.split("."); let o = db; for (let i = 0; i < p.length; i++) { if (!o) return null; o = o[p[i]]; } return Array.isArray(o) ? o : null; }
  function chiave(x) { return x && (x.id || x.codice); }
  function impronta(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); }
  function senzaTimbri(k, v) { return k === "_m" || k === "_h" ? undefined : v; }
  const ID_VISTI = {};
  TD.timbra = function (db, primaVolta) {
    if (TD.MODO === "allievo") return;
    const ora = Date.now();
    db.eliminati = db.eliminati || [];
    COLLEZIONI.forEach(function (k) {
      const arr = prendi(db, k) || [], ids = {};
      arr.forEach(function (x) {
        const id = chiave(x); if (!id) return; ids[id] = 1;
        const h = impronta(JSON.stringify(x, senzaTimbri));
        if (x._h !== h) { x._h = h; x._m = x._m && primaVolta ? x._m : ora; }
      });
      if (!primaVolta && ID_VISTI[k]) Object.keys(ID_VISTI[k]).forEach(function (id) { if (!ids[id]) db.eliminati.push({ k: k, id: id, t: ora }); });
      ID_VISTI[k] = ids;
    });
    db._oggetti = db._oggetti || {};
    ["profilo", "listino"].forEach(function (k) {
      const h = impronta(JSON.stringify(db[k] || null, function (kk, v) { return kk === "chiavi" ? undefined : v; }));
      const o = db._oggetti[k] || {};
      if (o.h !== h) db._oggetti[k] = { h: h, m: o.h && !primaVolta ? ora : (o.m || ora) };
    });
    if (db.eliminati.length > 800) db.eliminati = db.eliminati.slice(-800);
  };
  TD.COLLEZIONI_SYNC = COLLEZIONI;
  TD.timbra(TD.db, true);

  /* ------------------------------------------------------------ archivio cifrato e blocco automatico (38)
     La password non viene mai salvata: serve a ricavare una chiave AES-GCM
     (PBKDF2), tenuta solo in memoria. Il file locale contiene solo la busta
     cifrata. Dopo i minuti scelti la chiave e i dati in memoria si cancellano. */
  const enc = new TextEncoder(), dec = new TextDecoder();
  const haCompressione = typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";
  function b64u(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function deb64u(str) {
    const s = atob(String(str || "").replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, ""));
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  async function comprimiBytes(bytes) {
    const flusso = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(flusso).arrayBuffer());
  }
  async function decomprimiBytes(bytes) {
    const flusso = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(flusso).arrayBuffer());
  }
  async function derivaArchivio(password, sale, giri) {
    const base = await crypto.subtle.importKey("raw", enc.encode(String(password)), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sale, iterations: giri, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  const ALF_RECUPERO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const LUNGH_CHIAVE_RECUPERO = 24;
  let chiaveArchivio = null, saleArchivio = "", giriArchivio = GIRI_ARCHIVIO;
  let chiaveMaestra = null, chiaveBusta = null, recuperoBusta = null;
  let attesaScrittura = null, codaScrittura = Promise.resolve();
  let timerBlocco = null, ultimaAttivita = Date.now();
  async function cifraDati(json, chiave) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    let dati = enc.encode(json), compresso = false;
    if (haCompressione) { try { dati = await comprimiBytes(dati); compresso = true; } catch (e) {} }
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, chiave, dati));
    return { cifra: { nome: "AES-GCM-256", iv: b64u(iv) }, compresso: compresso, dati: b64u(ct) };
  }
  function scriviCifrato(json) {
    return Promise.resolve().then(async function () {
      const dc = await cifraDati(json, chiaveArchivio);
      const busta = { formato: FORMATO_ARCHIVIO, versione: chiaveBusta ? 2 : 1, aggiornato: new Date().toISOString(),
        kdf: { nome: "PBKDF2-SHA-256", giri: giriArchivio, sale: saleArchivio },
        cifra: dc.cifra, compresso: dc.compresso, dati: dc.dati };
      if (chiaveBusta) busta.chiave = { nome: "AES-GCM-256", iv: chiaveBusta.iv, dati: chiaveBusta.dati };
      if (chiaveBusta && recuperoBusta) busta.recupero = Object.assign({}, recuperoBusta);
      try { localStorage.setItem(KEY_CIFRATO, JSON.stringify(busta)); }
      catch (e) { throw new Error("Spazio del browser pieno: esporta un backup e libera spazio."); }
    });
  }
  function pianificaSalvataggio() {
    attesaScrittura = JSON.stringify(TD.db);
    codaScrittura = codaScrittura.then(async function () {
      while (attesaScrittura) {
        const json = attesaScrittura; attesaScrittura = null;
        await scriviCifrato(json);
      }
      if (TD.backupAuto && typeof TD.backupAuto.programma === "function") TD.backupAuto.programma();
    }).catch(function (e) { TD.toast(e.message || "Non riesco a salvare l'archivio cifrato."); });
  }
  TD.attendiSalvataggio = function () { return codaScrittura; };
  TD.archivioAttivo = function () { return TD.MODO !== "allievo" && !!localStorage.getItem(KEY_CIFRATO); };
  TD.eBustaArchivio = function (obj) { return !!(obj && obj.formato === FORMATO_ARCHIVIO && obj.dati && obj.kdf && obj.cifra); };
  TD.archivioBloccato = function () { return TD.MODO !== "allievo" && bloccato; };
  function avvisaBackupAuto() {
    if (TD.backupAuto && typeof TD.backupAuto.dopoAccesso === "function") {
      try { Promise.resolve(TD.backupAuto.dopoAccesso()).catch(function () {}); } catch (e) {}
    }
  }
  /* ripristina una copia automatica dell'archivio protetto: sostituisce la busta e ricarica */
  TD.importaBustaArchivio = async function (busta) {
    if (TD.MODO === "allievo") throw new Error("Funzione solo del programma del tutor.");
    if (!TD.eBustaArchivio(busta)) throw new Error("Non è una copia valida dell'archivio protetto.");
    try { await codaScrittura; } catch (e) {}
    attesaScrittura = null;
    try {
      localStorage.setItem(KEY_CIFRATO, JSON.stringify(busta));
      localStorage.removeItem(KEY);
    } catch (e) { throw new Error("Spazio del browser pieno: esporta un backup e libera spazio."); }
    chiaveArchivio = null; chiaveMaestra = null; chiaveBusta = null; recuperoBusta = null; bloccato = true;
    fermaTimerBlocco();
    TD.db = vuoto();
    try { if (typeof location !== "undefined" && typeof location.reload === "function") location.reload(); } catch (e) {}
    return true;
  };
  /* i minuti stanno anche in una chiave semplice (non sono dati personali):
     così il valore resta giusto anche se l'ultimo salvataggio cifrato è in corso */
  function minutiPreferiti() {
    try { const m = Number(localStorage.getItem(KEY_MINUTI)); return m >= 1 && m <= 120 ? m : 0; } catch (e) { return 0; }
  }
  TD.minutiBlocco = function () {
    const n = minutiPreferiti() || Number((TD.db.impostazioni || {}).bloccoMinuti);
    return n >= 1 && n <= 120 ? n : 5;
  };
  function fermaTimerBlocco() { if (timerBlocco) { clearInterval(timerBlocco); timerBlocco = null; } }
  function avviaTimerBlocco() {
    fermaTimerBlocco();
    ultimaAttivita = Date.now();
    if (TD.MODO === "allievo" || !TD.archivioAttivo()) return;
    timerBlocco = setInterval(function () { TD.controllaBlocco(); }, 15000);
  }
  TD.controllaBlocco = function () {
    if (bloccato || !TD.archivioAttivo()) return false;
    if (Date.now() - ultimaAttivita < TD.minutiBlocco() * 60000) return false;
    TD.bloccaArchivio();
    return true;
  };
  function segnaAttivita() { ultimaAttivita = Date.now(); }
  if (typeof document !== "undefined" && document.addEventListener) {
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (n) { document.addEventListener(n, segnaAttivita, { passive: true }); });
  }
  TD.impostaMinutiBlocco = function (n) {
    const v = Math.min(120, Math.max(1, Number(n) || 5));
    TD.db.impostazioni.bloccoMinuti = v;
    try { localStorage.setItem(KEY_MINUTI, String(v)); } catch (e) {}
    TD.salva();
    avviaTimerBlocco();
    return v;
  };
  /* avvolge la chiave maestra (32 byte) con una chiave ricavata da un segreto:
     password dell'archivio oppure chiave di recupero */
  async function avvolgiMaestra(segreto, bytes, giri) {
    const sale = crypto.getRandomValues(new Uint8Array(16));
    const kek = await derivaArchivio(segreto, sale, giri);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, kek, bytes));
    return { sale: b64u(sale), giri: giri, iv: b64u(iv), dati: b64u(ct) };
  }
  function normalizzaRecupero(codice) { return String(codice || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  TD.formattaChiaveRecupero = function (codice) { return normalizzaRecupero(codice).replace(/(.{4})(?=.)/g, "$1-"); };
  function nuovaChiaveRecupero() {
    let out = "", buf = new Uint8Array(64);
    while (out.length < LUNGH_CHIAVE_RECUPERO) {
      crypto.getRandomValues(buf);
      for (let i = 0; i < buf.length && out.length < LUNGH_CHIAVE_RECUPERO; i++) {
        const lim = 256 - (256 % ALF_RECUPERO.length);
        if (buf[i] >= lim) continue;
        out += ALF_RECUPERO[buf[i] % ALF_RECUPERO.length];
      }
    }
    return out;
  }
  function leggiBusta() {
    const raw = localStorage.getItem(KEY_CIFRATO);
    if (!raw) throw new Error("Non c'è un archivio protetto su questo dispositivo.");
    let b;
    try { b = TD.jsonSicuro(raw); } catch (e) { throw new Error("Archivio protetto danneggiato."); }
    if (!b || b.formato !== FORMATO_ARCHIVIO || !b.dati || !b.kdf || !b.cifra) throw new Error("Archivio protetto non riconosciuto.");
    return b;
  }
  async function apriDati(chiave, b, msg) {
    let chiaro;
    try { chiaro = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deb64u(b.cifra.iv) }, chiave, deb64u(b.dati))); }
    catch (e) { throw new Error(msg || "Password sbagliata o archivio danneggiato."); }
    if (b.compresso) chiaro = await decomprimiBytes(chiaro);
    let obj; try { obj = TD.jsonSicuro(dec.decode(chiaro)); } catch (e) { throw new Error("Archivio protetto danneggiato."); }
    if (!obj || !Array.isArray(obj.clienti)) throw new Error("Archivio protetto non valido.");
    return normalizza(obj);
  }
  async function apriBusta(password) {
    if (!crypto || !crypto.subtle) throw new Error("Serve una connessione sicura (https) o l'app installata.");
    const b = leggiBusta();
    const giri = Math.min(2000000, Math.max(100000, Number(b.kdf.giri) || GIRI_ARCHIVIO));
    const sale = deb64u(b.kdf.sale);
    const kek = await derivaArchivio(password, sale, giri);
    let dataKey = kek, masterBytes = null, wrapper = null;
    if (b.chiave && b.chiave.iv && b.chiave.dati) {
      try { masterBytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deb64u(b.chiave.iv) }, kek, deb64u(b.chiave.dati))); }
      catch (e) { throw new Error("Password sbagliata o archivio danneggiato."); }
      if (masterBytes.length !== 32) throw new Error("Archivio protetto danneggiato.");
      dataKey = await crypto.subtle.importKey("raw", masterBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
      wrapper = { iv: b.chiave.iv, dati: b.chiave.dati };
    }
    const db = await apriDati(dataKey, b);
    return { db: db, chiave: dataKey, masterBytes: masterBytes, chiaveBusta: wrapper, sale: b.kdf.sale, giri: giri, recupero: b.recupero || null };
  }
  async function apriConRecupero(codice) {
    if (!crypto || !crypto.subtle) throw new Error("Serve una connessione sicura (https) o l'app installata.");
    const b = leggiBusta();
    if (!b.chiave || !b.recupero || !b.recupero.sale || !b.recupero.iv || !b.recupero.dati) throw new Error("Questo archivio non ha una chiave di recupero.");
    const norm = normalizzaRecupero(codice);
    if (norm.length !== LUNGH_CHIAVE_RECUPERO) throw new Error("Chiave di recupero non valida.");
    const giri = Math.min(2000000, Math.max(100000, Number(b.recupero.giri) || GIRI_ARCHIVIO));
    const kek = await derivaArchivio(norm, deb64u(b.recupero.sale), giri);
    let masterBytes;
    try { masterBytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deb64u(b.recupero.iv) }, kek, deb64u(b.recupero.dati))); }
    catch (e) { throw new Error("Chiave di recupero sbagliata."); }
    if (masterBytes.length !== 32) throw new Error("Chiave di recupero sbagliata.");
    const dataKey = await crypto.subtle.importKey("raw", masterBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
    const db = await apriDati(dataKey, b, "Archivio protetto danneggiato.");
    return { db: db, chiave: dataKey, masterBytes: masterBytes, chiaveBusta: { iv: b.chiave.iv, dati: b.chiave.dati }, recupero: b.recupero, busta: b };
  }
  TD.attivaArchivioCifrato = async function (password, minuti) {
    if (TD.MODO === "allievo") throw new Error("Questa protezione è solo del programma del tutor.");
    if (!crypto || !crypto.subtle) throw new Error("Serve una connessione sicura (https) o l'app installata.");
    if (String(password || "").length < 8) throw new Error("La password deve avere almeno 8 caratteri.");
    if (TD.archivioAttivo()) throw new Error("L'archivio è già protetto: sbloccalo prima di cambiare password.");
    TD.timbra(TD.db, false);
    TD.db.impostazioni.bloccoMinuti = Math.min(120, Math.max(1, Number(minuti) || 5));
    try { localStorage.setItem(KEY_MINUTI, String(TD.db.impostazioni.bloccoMinuti)); } catch (e) {}
    const masterBytes = crypto.getRandomValues(new Uint8Array(32));
    const chiave = await crypto.subtle.importKey("raw", masterBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
    const w = await avvolgiMaestra(password, masterBytes, GIRI_ARCHIVIO);
    const vecchiaChiave = chiaveArchivio, vecchiaMaestra = chiaveMaestra, vecchiaBusta = chiaveBusta, vecchiaRec = recuperoBusta;
    const vecchioSale = saleArchivio, vecchiGiri = giriArchivio;
    chiaveArchivio = chiave; chiaveMaestra = masterBytes; chiaveBusta = { iv: w.iv, dati: w.dati }; recuperoBusta = null;
    saleArchivio = w.sale; giriArchivio = w.giri;
    try {
      await scriviCifrato(JSON.stringify(TD.db));
      localStorage.removeItem(KEY);
      bloccato = false; avviaTimerBlocco();
      avvisaBackupAuto();
      return true;
    } catch (e) {
      chiaveArchivio = vecchiaChiave; chiaveMaestra = vecchiaMaestra; chiaveBusta = vecchiaBusta; recuperoBusta = vecchiaRec;
      saleArchivio = vecchioSale; giriArchivio = vecchiGiri;
      throw e;
    }
  };
  TD.sbloccaArchivio = async function (password) {
    const r = await apriBusta(password);
    TD.db = r.db; TD.timbra(TD.db, true);
    chiaveArchivio = r.chiave; chiaveMaestra = r.masterBytes; chiaveBusta = r.chiaveBusta; recuperoBusta = r.recupero;
    saleArchivio = r.sale; giriArchivio = r.giri;
    bloccato = false;
    TD.applicaPersonali(); avviaTimerBlocco();
    avvisaBackupAuto();
    return true;
  };
  TD.bloccaArchivio = async function () {
    if (TD.MODO === "allievo" || !TD.archivioAttivo() || bloccato) return false;
    try { await TD.attendiSalvataggio(); } catch (e) {}
    chiaveArchivio = null; chiaveMaestra = null; chiaveBusta = null; recuperoBusta = null; bloccato = true;
    fermaTimerBlocco();
    TD.db = vuoto();
    try { if (typeof CustomEvent !== "undefined") document.dispatchEvent(new CustomEvent("td:archivio-bloccato")); } catch (e) {}
    if (TD.mostraBloccoArchivio) TD.mostraBloccoArchivio();
    return true;
  };
  TD.disattivaArchivioCifrato = async function (password) {
    const r = await apriBusta(password);
    const db = bloccato ? r.db : TD.db;
    if (!bloccato) { try { await TD.attendiSalvataggio(); } catch (e) {} }
    TD.db = db; TD.timbra(TD.db, true);
    localStorage.setItem(KEY, JSON.stringify(TD.db));
    localStorage.removeItem(KEY_CIFRATO);
    chiaveArchivio = null; chiaveMaestra = null; chiaveBusta = null; recuperoBusta = null; bloccato = false;
    fermaTimerBlocco();
    try { localStorage.removeItem(KEY_MINUTI); } catch (e) {}
    TD.applicaPersonali();
    return true;
  };
  /* cambio password: la chiave maestra resta la stessa, cambia solo il suo involucro */
  TD.cambiaPasswordArchivio = async function (attuale, nuova) {
    if (TD.MODO === "allievo") throw new Error("Questa protezione è solo del programma del tutor.");
    if (!TD.archivioAttivo()) throw new Error("L'archivio non è protetto.");
    if (TD.archivioBloccato()) throw new Error("Sblocca prima l'archivio.");
    if (String(nuova || "").length < 8) throw new Error("La nuova password deve avere almeno 8 caratteri.");
    if (String(nuova) === String(attuale || "")) throw new Error("La nuova password deve essere diversa da quella attuale.");
    await TD.attendiSalvataggio();
    const r = await apriBusta(attuale);
    let masterBytes = r.masterBytes, dataKey = r.chiave;
    if (!masterBytes) {
      masterBytes = crypto.getRandomValues(new Uint8Array(32));
      dataKey = await crypto.subtle.importKey("raw", masterBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
      const w = await avvolgiMaestra(nuova, masterBytes, GIRI_ARCHIVIO);
      const dc = await cifraDati(JSON.stringify(TD.db), dataKey);
      const busta = { formato: FORMATO_ARCHIVIO, versione: 2, aggiornato: new Date().toISOString(),
        kdf: { nome: "PBKDF2-SHA-256", giri: w.giri, sale: w.sale }, chiave: { nome: "AES-GCM-256", iv: w.iv, dati: w.dati },
        cifra: dc.cifra, compresso: dc.compresso, dati: dc.dati };
      try { localStorage.setItem(KEY_CIFRATO, JSON.stringify(busta)); } catch (e) { throw new Error("Spazio del browser pieno: esporta un backup e libera spazio."); }
      chiaveArchivio = dataKey; chiaveMaestra = masterBytes; chiaveBusta = { iv: w.iv, dati: w.dati }; recuperoBusta = null;
      saleArchivio = w.sale; giriArchivio = w.giri;
    } else {
      const w = await avvolgiMaestra(nuova, masterBytes, GIRI_ARCHIVIO);
      const b = leggiBusta();
      b.kdf = { nome: "PBKDF2-SHA-256", giri: w.giri, sale: w.sale };
      b.chiave = { nome: "AES-GCM-256", iv: w.iv, dati: w.dati };
      b.aggiornato = new Date().toISOString();
      try { localStorage.setItem(KEY_CIFRATO, JSON.stringify(b)); } catch (e) { throw new Error("Spazio del browser pieno: esporta un backup e libera spazio."); }
      chiaveArchivio = dataKey; chiaveMaestra = masterBytes; chiaveBusta = { iv: w.iv, dati: w.dati }; recuperoBusta = r.recupero;
      saleArchivio = w.sale; giriArchivio = w.giri;
    }
    avviaTimerBlocco();
    return true;
  };
  TD.haChiaveRecupero = function () {
    if (TD.MODO === "allievo") return false;
    try { const b = TD.jsonSicuro(localStorage.getItem(KEY_CIFRATO) || "null"); return !!(b && b.formato === FORMATO_ARCHIVIO && b.chiave && b.recupero); } catch (e) { return false; }
  };
  TD.creaChiaveRecupero = async function (password) {
    if (TD.MODO === "allievo") throw new Error("Questa protezione è solo del programma del tutor.");
    if (!TD.archivioAttivo()) throw new Error("L'archivio non è protetto.");
    if (TD.archivioBloccato()) throw new Error("Sblocca prima l'archivio.");
    await TD.attendiSalvataggio();
    const r = await apriBusta(password);
    const raw = nuovaChiaveRecupero();
    let masterBytes = r.masterBytes, dataKey = r.chiave, wPass = null;
    if (!masterBytes) {
      masterBytes = crypto.getRandomValues(new Uint8Array(32));
      dataKey = await crypto.subtle.importKey("raw", masterBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
      wPass = await avvolgiMaestra(password, masterBytes, GIRI_ARCHIVIO);
    }
    const wRec = await avvolgiMaestra(raw, masterBytes, GIRI_ARCHIVIO);
    const rec = { nome: "PBKDF2-SHA-256", giri: wRec.giri, sale: wRec.sale, iv: wRec.iv, dati: wRec.dati, creato: new Date().toISOString() };
    let b;
    if (wPass) {
      const dc = await cifraDati(JSON.stringify(TD.db), dataKey);
      b = { formato: FORMATO_ARCHIVIO, versione: 2, aggiornato: new Date().toISOString(),
        kdf: { nome: "PBKDF2-SHA-256", giri: wPass.giri, sale: wPass.sale }, chiave: { nome: "AES-GCM-256", iv: wPass.iv, dati: wPass.dati },
        cifra: dc.cifra, compresso: dc.compresso, dati: dc.dati, recupero: rec };
    } else {
      b = leggiBusta();
      b.recupero = rec; b.aggiornato = new Date().toISOString();
    }
    try { localStorage.setItem(KEY_CIFRATO, JSON.stringify(b)); } catch (e) { throw new Error("Spazio del browser pieno: esporta un backup e libera spazio."); }
    chiaveArchivio = dataKey; chiaveMaestra = masterBytes; chiaveBusta = { iv: b.chiave.iv, dati: b.chiave.dati }; recuperoBusta = rec;
    saleArchivio = b.kdf.sale; giriArchivio = b.kdf.giri;
    avviaTimerBlocco();
    return TD.formattaChiaveRecupero(raw);
  };
  TD.sbloccaConRecupero = async function (codice, nuovaPassword) {
    if (TD.MODO === "allievo") throw new Error("Questa protezione è solo del programma del tutor.");
    if (String(nuovaPassword || "").length < 8) throw new Error("La nuova password deve avere almeno 8 caratteri.");
    const r = await apriConRecupero(codice);
    const w = await avvolgiMaestra(nuovaPassword, r.masterBytes, GIRI_ARCHIVIO);
    const b = r.busta;
    b.kdf = { nome: "PBKDF2-SHA-256", giri: w.giri, sale: w.sale };
    b.chiave = { nome: "AES-GCM-256", iv: w.iv, dati: w.dati };
    b.aggiornato = new Date().toISOString();
    try { localStorage.setItem(KEY_CIFRATO, JSON.stringify(b)); } catch (e) { throw new Error("Spazio del browser pieno: esporta un backup e libera spazio."); }
    TD.db = r.db; TD.timbra(TD.db, true);
    chiaveArchivio = r.chiave; chiaveMaestra = r.masterBytes; chiaveBusta = { iv: w.iv, dati: w.dati }; recuperoBusta = r.recupero;
    saleArchivio = w.sale; giriArchivio = w.giri;
    bloccato = false;
    TD.applicaPersonali(); avviaTimerBlocco();
    avvisaBackupAuto();
    return true;
  };

  /* unione di due archivi dello stesso tutor: vince la modifica più recente */
  TD.unisciDati = function (a, b) {
    const ris = { aggiunti: 0, aggiornati: 0, tolti: 0 };
    a.eliminati = a.eliminati || [];
    const elimA = {}; a.eliminati.forEach(function (e) { elimA[e.k + "|" + e.id] = Math.max(elimA[e.k + "|" + e.id] || 0, e.t); });
    const elimB = {}; (b.eliminati || []).forEach(function (e) { elimB[e.k + "|" + e.id] = Math.max(elimB[e.k + "|" + e.id] || 0, e.t); });
    COLLEZIONI.forEach(function (k) {
      let arrA = prendi(a, k);
      if (!arrA) { if (k === "personali.lezioni") { a.personali = a.personali || { lezioni: [], domande: [] }; a.personali.lezioni = a.personali.lezioni || []; arrA = a.personali.lezioni; } else { a[k] = []; arrA = a[k]; } }
      const arrB = prendi(b, k) || [];
      const indice = {}; arrA.forEach(function (x, i) { indice[chiave(x)] = i; });
      arrB.forEach(function (y) {
        const id = chiave(y); if (!id) return;
        if (indice[id] == null) {
          if ((elimA[k + "|" + id] || 0) >= (y._m || 0)) return;
          arrA.push(JSON.parse(JSON.stringify(y))); indice[id] = arrA.length - 1; ris.aggiunti++;
        } else if ((y._m || 0) > (arrA[indice[id]]._m || 0)) { arrA[indice[id]] = JSON.parse(JSON.stringify(y)); ris.aggiornati++; }
      });
      for (let i = arrA.length - 1; i >= 0; i--) {
        const t = elimB[k + "|" + chiave(arrA[i])];
        if (t && t >= (arrA[i]._m || 0)) { arrA.splice(i, 1); ris.tolti++; }
      }
    });
    if (b.personali && Array.isArray(b.personali.domande)) {
      a.personali = a.personali || { lezioni: [], domande: [] }; a.personali.domande = a.personali.domande || [];
      b.personali.domande.forEach(function (q) { if (!a.personali.domande.some(function (x) { return x[2] === q[2]; })) { a.personali.domande.push(q); ris.aggiunti++; } });
    }
    a._oggetti = a._oggetti || {};
    ["profilo", "listino"].forEach(function (k) {
      const ma = (a._oggetti[k] || {}).m || 0, mb = ((b._oggetti || {})[k] || {}).m || 0;
      if (b[k] && mb > ma) {
        const chiavi = k === "profilo" && a.profilo ? a.profilo.chiavi : null;
        a[k] = JSON.parse(JSON.stringify(b[k]));
        if (k === "profilo" && !a.profilo.chiavi && chiavi) a.profilo.chiavi = chiavi;
        a._oggetti[k] = b._oggetti[k]; ris.aggiornati++;
      }
    });
    const visti = {};
    a.eliminati = a.eliminati.concat(b.eliminati || []).filter(function (e) { const kk = e.k + "|" + e.id + "|" + e.t; if (visti[kk]) return false; visti[kk] = 1; return true; }).slice(-800);
    return ris;
  };

  TD.salva = function () {
    if (bloccato) return false;
    try { TD.timbra(TD.db, false); } catch (e) {}
    if (TD.MODO === "tutor" && TD.archivioAttivo()) {
      if (!chiaveArchivio) return false;
      pianificaSalvataggio();
      return true;
    }
    try { localStorage.setItem(KEY, JSON.stringify(TD.db)); return true; }
    catch (e) { TD.toast("Spazio del browser pieno: esporta un backup e libera spazio."); return false; }
  };
  TD.azzera = function () { if (bloccato) return false; TD.db = vuoto(); TD.timbra(TD.db, true); TD.salva(); TD.applicaPersonali(); };
  TD.importa = function (obj) {
    if (bloccato) throw new Error("Sblocca prima l'archivio.");
    if (!obj || !Array.isArray(obj.clienti)) throw new Error("File non valido");
    const base = vuoto();
    Object.keys(base).forEach(function (k) { if (obj[k] == null) obj[k] = base[k]; });
    TD.db = obj; TD.timbra(TD.db, true); TD.salva(); TD.applicaPersonali();
  };

  /* ------------------------------------------------------------ utilità */
  TD.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  /* celle CSV: niente formule eseguite da Excel o Calc (=, +, -, @ all'inizio) */
  TD.csv = function (v) { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

  TD.uid = function (pref) {
    return (pref || "") + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };
  TD.oggi = function () {
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  TD.dataIt = function (iso) {
    if (!iso) return "";
    const p = String(iso).slice(0, 10).split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
  };
  TD.dataLunga = function (iso) {
    try { return new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return TD.dataIt(iso); }
  };
  TD.euro = function (n) {
    return (Number(n) || 0).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
  };
  TD.rnd = function (n) {
    if (window.crypto && crypto.getRandomValues) {
      const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  };
  TD.mescola = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = TD.rnd(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  TD.nomeCliente = function (c) {
    if (!c) return "";
    return c.tipo === "ente" ? (c.ragione || "Ente senza nome") : ((c.nome || "") + " " + (c.cognome || "")).trim() || "Cliente senza nome";
  };
  TD.cliente = function (id) { return TD.db.clienti.find(function (c) { return c.id === id; }); };
  TD.livello = function (n) { return TD.LIVELLI[n] || TD.LIVELLI[0]; };
  TD.percorso = function (id) { return TD.PERCORSI.find(function (p) { return p.id === id; }) || { id: id, nome: id }; };
  TD.scarica = function (blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };
  TD.nomeFile = function (s) {
    return String(s || "documento").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  };

  /* ------------------------------------------------------------ icone */
  const IC = {
    home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    pc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    tablet: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    tv: '<rect x="2.5" y="5" width="19" height="12.5" rx="2"/><path d="M8 21h8M8.5 2.5 12 5l3.5-2.5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z"/><path d="M8 7h8M8 11h6"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    award: '<circle cx="12" cy="8.5" r="6"/><path d="m8.5 13.5-1.5 8 5-3 5 3-1.5-8"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4Z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    speaker: '<path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>',
    play: '<path d="m7 4 13 8-13 8Z"/>',
    pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',
    screen: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    euro: '<path d="M18 6.5A7 7 0 1 0 18 17.5M4 10h10M4 14h10"/>',
    bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2Z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    mouse: '<rect x="6" y="2.5" width="12" height="19" rx="6"/><path d="M12 6v4"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
    map: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0M12 20h.01"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>'
  };
  TD.icona = function (n, cls) {
    return '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (IC[n] || IC.info) + "</svg>";
  };
  TD.iconaPercorso = function (id) { return TD.icona(TD.percorso(id).icona || "info"); };

  /* ------------------------------------------------------------ messaggi */
  TD.toast = function (msg) {
    let box = document.getElementById("toast");
    if (!box) { box = document.createElement("div"); box.id = "toast"; box.className = "toast"; box.setAttribute("role", "status"); document.body.appendChild(box); }
    box.textContent = msg; box.classList.add("on");
    clearTimeout(box._t); box._t = setTimeout(function () { box.classList.remove("on"); }, 3200);
  };
  TD.conferma = function (msg) { return window.confirm(msg); };

  /* finestra per chiedere una password (con conferma quando si cifra) */
  TD.chiediPassword = function (titolo, testo, conConferma) {
    return new Promise(function (risolvi) {
      const box = document.createElement("div");
      box.className = "modal";
      box.innerHTML = '<form class="modal-box form" role="dialog" aria-modal="true"><h2>' + TD.esc(titolo) + "</h2><p>" + testo + "</p>" +
        '<label class="field"><span>Password</span><input type="password" name="p1" autocomplete="new-password" minlength="8" required></label>' +
        (conConferma ? '<label class="field"><span>Ripeti la password</span><input type="password" name="p2" autocomplete="new-password" required></label>' : "") +
        '<label class="check"><input type="checkbox" name="vedi"> Mostra la password</label><p class="muted text-small" data-err></p>' +
        '<div class="actions"><button class="btn btn-primary" type="submit">' + TD.icona("lock") + 'Conferma</button><button class="btn btn-ghost" type="button" data-annulla>Annulla</button></div></form>';
      document.body.appendChild(box);
      const f = box.querySelector("form");
      f.p1.focus();
      f.vedi.onchange = function () { f.querySelectorAll('input[type="password"],input[data-pw]').forEach(function (i) { i.setAttribute("data-pw", "1"); i.type = f.vedi.checked ? "text" : "password"; }); };
      function chiudi(v) { box.remove(); risolvi(v); }
      box.querySelector("[data-annulla]").onclick = function () { chiudi(null); };
      box.addEventListener("click", function (e) { if (e.target === box) chiudi(null); });
      f.onsubmit = function (e) {
        e.preventDefault();
        const err = f.querySelector("[data-err]");
        if (f.p1.value.length < 8) { err.textContent = "Almeno 8 caratteri: meglio una frase di 3 o 4 parole."; return; }
        if (conConferma && f.p1.value !== f.p2.value) { err.textContent = "Le due password non coincidono."; return; }
        chiudi(f.p1.value);
      };
    });
  };

  /* chiavi di firma del tutor (ECDSA): create alla prima occorrenza, restano nel backup */
  TD.chiaviTutor = async function () {
    if (TD.MODO === "allievo" || !TD.scambio || !TD.scambio.sicuro) return null;
    const pr = TD.db.profilo;
    if (!pr.chiavi || !pr.chiavi.privata) { pr.chiavi = await TD.scambio.nuoveChiavi(); TD.salva(); }
    return pr.chiavi;
  };

  /* ------------------------------------------------------------ voce */
  TD.leggi = function (testo) {
    if (!("speechSynthesis" in window)) { TD.toast("Questo dispositivo non ha la lettura ad alta voce."); return; }
    speechSynthesis.cancel();
    const voci = speechSynthesis.getVoices().filter(function (v) { return /^it/i.test(v.lang); });
    const migliore = voci.find(function (v) { return /natural|neural|premium|enhanced/i.test(v.name); }) || voci[0];
    String(testo).split(/(?<=[.!?:])\s+/).forEach(function (frase) {
      if (!frase.trim()) return;
      const u = new SpeechSynthesisUtterance(frase);
      u.lang = "it-IT"; u.rate = 0.95; if (migliore) u.voice = migliore;
      speechSynthesis.speak(u);
    });
  };
  TD.zitto = function () { if ("speechSynthesis" in window) speechSynthesis.cancel(); };

  /* ------------------------------------------------------------ spia online */
  TD.aggiornaSpia = function () {
    const on = navigator.onLine;
    document.documentElement.classList.toggle("is-online", on);
    document.documentElement.classList.toggle("is-offline", !on);
    document.querySelectorAll("[data-spia]").forEach(function (el) {
      el.classList.toggle("on", on);
      const t = el.querySelector(".spia-testo");
      if (t) t.textContent = on ? "Online" : "Offline";
      el.title = on ? "Connesso a Internet. Tutti i contenuti sono comunque già sul dispositivo." : "Senza Internet: tutto funziona allo stesso modo.";
    });
  };
  window.addEventListener("online", TD.aggiornaSpia);
  window.addEventListener("offline", TD.aggiornaSpia);

  /* ------------------------------------------------------------ navigazione */
  const rotte = [];
  TD.rotta = function (pattern, fn) {
    const chiavi = [];
    const re = new RegExp("^" + pattern.replace(/:([a-z]+)/gi, function (_, k) { chiavi.push(k); return "([^/]+)"; }) + "$");
    rotte.push({ re: re, chiavi: chiavi, fn: fn, pattern: pattern });
  };
  TD.vai = function (h) { if (location.hash === h) TD.render(); else location.hash = h; };
  TD.render = function () {
    if (TD.archivioBloccato()) { if (TD.mostraBloccoArchivio) TD.mostraBloccoArchivio(); return; }
    TD.zitto();
    document.querySelectorAll(".modal").forEach(function (m) { m.remove(); });
    const percorso = (location.hash || "#/").slice(1) || "/";
    const [path, qs] = percorso.split("?");
    const query = {};
    const dec = function (x) { try { return decodeURIComponent(x); } catch (e) { return ""; } };
    if (qs) qs.split("&").forEach(function (kv) { const p = kv.split("="); const k = dec(p[0]); if (!CHIAVI_VIETATE[k]) query[k] = dec(p[1] || ""); });
    const app = document.getElementById("app");
    for (const r of rotte) {
      const m = path.match(r.re);
      if (m) {
        const par = {};
        r.chiavi.forEach(function (k, i) { par[k] = dec(m[i + 1]); });
        if (app._cleanup) { try { app._cleanup(); } catch (e) {} app._cleanup = null; }
        app.innerHTML = "";
        try { r.fn(app, par, query); }
        catch (e) { console.error(e); app.innerHTML = '<div class="wrap"><div class="card"><h1>Qualcosa non va</h1><p>' + TD.esc(e.message) + '</p><a class="btn" href="#/">Torna alla home</a></div></div>'; }
        document.querySelectorAll("[data-nav]").forEach(function (a) {
          const seg = path.split("/")[1] || "";
          const on = !!seg && (a.getAttribute("data-nav") === seg || (a.dataset.alias || "").split(" ").indexOf(seg) >= 0);
          a.classList.toggle("active", on);
          if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
        });
        TD.aggiornaSpia();
        window.scrollTo(0, 0);
        const h = app.querySelector("h1");
        const marchio = TD.MODO === "allievo" ? "Tutor Digitale · Allievo" : "Tutor Digitale";
        if (h) document.title = (h.textContent === "Tutor Digitale" || h.textContent.indexOf("Ciao") === 0 ? "" : h.textContent + " · ") + marchio;
        return;
      }
    }
    location.hash = "#/";
  };

  /* ------------------------------------------------------------ piccoli componenti */
  TD.intest = function (titolo, sotto, extra) {
    return '<header class="page-head"><div class="wrap"><h1>' + titolo + "</h1>" + (sotto ? '<p class="lead">' + sotto + "</p>" : "") + (extra || "") + "</div></header>";
  };
  TD.badgeLiv = function (n) {
    const l = TD.livello(n);
    return '<span class="badge liv-' + l.id + '">' + TD.esc(l.breve) + "</span>";
  };
  TD.barra = function (val, max, colore) {
    const p = max ? Math.round(100 * val / max) : 0;
    return '<div class="bar" role="progressbar" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + p + "%" + (colore ? ";background:" + colore : "") + '"></span></div>';
  };
  TD.opzioniClienti = function (sel) {
    return '<option value="">— nessun cliente —</option>' + TD.db.clienti.slice().sort(function (a, b) { return TD.nomeCliente(a).localeCompare(TD.nomeCliente(b)); })
      .map(function (c) { return '<option value="' + c.id + '"' + (c.id === sel ? " selected" : "") + ">" + TD.esc(TD.nomeCliente(c)) + "</option>"; }).join("");
  };
  TD.form = function (root) {
    const o = {};
    root.querySelectorAll("[name]").forEach(function (el) {
      if (el.type === "checkbox") {
        if (el.dataset.multi) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); }
        else o[el.name] = el.checked;
      } else if (el.type === "radio") { if (el.checked) o[el.name] = el.value; }
      else o[el.name] = el.value.trim();
    });
    return o;
  };
})();
