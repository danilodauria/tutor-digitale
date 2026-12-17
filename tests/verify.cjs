/* Tutor Digitale · verifiche automatiche (node tests/verify.cjs)
   Codice: © 2026 Danilo D'Auria · licenza MIT */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const R = path.join(__dirname, "..");
let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.error("✗ " + msg); } }
function leggi(f) { return fs.readFileSync(path.join(R, f), "utf8"); }

/* 1. sintassi di tutti i file JavaScript */
const js = fs.readdirSync(path.join(R, "assets/js")).filter((f) => f.endsWith(".js"));
js.forEach((f) => { try { new vm.Script(leggi("assets/js/" + f), { filename: f }); ok(true); } catch (e) { ok(false, "sintassi " + f + ": " + e.message); } });

/* 2. index.html e service worker citano tutti i file, e i file esistono */
const html = leggi("index.html"), sw = leggi("sw.js");
const VER = JSON.parse(leggi("package.json")).version;
const SOLO_ALLIEVO = ["app-allievo.js"];
const SOLO_VERIFICA = ["verifica.js"];
const SOLO_TUTOR = ["views-clienti.js", "views-documenti.js", "views-altro.js", "views-allievi.js", "views-lavoro.js", "views-percorsi.js", "views-editor.js", "fattura.js", "sync.js", "schermo.js", "avvisi.js", "corsi.js"];
js.forEach((f) => {
  if (SOLO_ALLIEVO.includes(f) || SOLO_VERIFICA.includes(f)) return;
  ok(html.includes('src="assets/js/' + f + '?v=' + VER + '"'), "index.html non carica " + f + " con ?v=" + VER);
  ok(sw.includes('"assets/js/' + f + '?v=' + VER + '"'), "sw.js non mette in cache " + f + " con ?v=" + VER);
});
/* app Allievo */
const htmlA = leggi("allievo/index.html"), swA = leggi("allievo/sw.js");
const jsA = [...htmlA.matchAll(/src="\.\.\/assets\/js\/([^"?]+)\?v=([^"]+)"/g)].map((m) => { ok(m[2] === VER, "allievo: " + m[1] + " ha ?v=" + m[2]); return m[1]; });
ok(jsA.includes("app-allievo.js") && jsA.includes("scambio.js") && jsA.includes("remoto.js"), "l'app Allievo non carica i suoi moduli");
ok(jsA.indexOf("app-allievo.js") < jsA.indexOf("views-lezioni.js"), "app-allievo.js deve venire prima di views-lezioni.js (pagina iniziale)");
SOLO_TUTOR.forEach((f) => ok(!jsA.includes(f), "l'app Allievo non deve contenere " + f));
jsA.forEach((f) => { ok(fs.existsSync(path.join(R, "assets/js", f)), "allievo: manca " + f); ok(swA.includes('"../assets/js/' + f + '?v=' + VER + '"'), "allievo/sw.js non mette in cache " + f); });
[...swA.matchAll(/^\s+"([^"]+)",?$/gm)].map((m) => m[1].split("?")[0]).filter((a) => a !== "./").forEach((a) => ok(fs.existsSync(path.join(R, "allievo", a)), "allievo/sw.js cita un file che non esiste: " + a));
ok(swA.includes('VERSION = "tda-v' + JSON.parse(leggi("package.json")).version + '"'), "versione di allievo/sw.js diversa da package.json");
JSON.parse(leggi("allievo/manifest.webmanifest"));
ok(jsA.includes("cerca.js"), "allievo: carica il modulo della ricerca rapida");
ok(htmlA.includes('id="cercaBtn"') && htmlA.includes('id="cercaModal"') && htmlA.includes('id="cercaNav"'), "allievo: ricerca rapida nell'intestazione e nel menu a cassetto");
ok(html.includes('id="cercaNav"'), "tutor: «Cerca nel programma» è anche nel menu a cassetto");
ok(leggi("assets/js/cerca.js").includes('getElementById("cercaNav")'), "ricerca: la voce del menu apre la finestra");
{
  const cssCerca = leggi("assets/css/styles.css");
  ok(cssCerca.includes("@media (max-width: 1180px) { .cerca-btn kbd { display: none; } }") && !/\.cerca-etichetta[^{]*\{[^}]*display:\s*none/.test(cssCerca), "ricerca: la parola Cerca resta visibile a ogni larghezza");
  ok(cssCerca.includes(".nav-cerca { display: none;") && cssCerca.includes(".nav-cerca { display: flex; }"), "ricerca: la voce del menu compare in quello a cassetto");
}
ok(htmlA.indexOf('MODO: "allievo"') > 0 && htmlA.indexOf('MODO: "allievo"') < htmlA.indexOf("core.js"), "l'app Allievo deve dichiarare la modalità prima di core.js");
const asset = [...sw.matchAll(/^\s+"([^"]+)",?$/gm)].map((m) => m[1].split("?")[0]).filter((a) => a !== "./");
asset.forEach((a) => ok(fs.existsSync(path.join(R, a)), "sw.js cita un file che non esiste: " + a));
const pkg = JSON.parse(leggi("package.json"));
ok(sw.includes('VERSION = "td-v' + pkg.version + '"'), "la versione di sw.js non coincide con package.json (" + pkg.version + ")");
ok(leggi("assets/js/core.js").includes('TD.VERSIONE = "' + pkg.version + '"'), "TD.VERSIONE diversa da package.json");
JSON.parse(leggi("manifest.webmanifest"));
/* pagina di verifica degli attestati */
const htmlV = leggi("verifica/index.html");
["scambio.js", "verifica.js"].forEach((f) => ok(htmlV.includes('src="../assets/js/' + f + '?v=' + VER + '"'), "verifica/index.html non carica " + f + " con ?v=" + VER));
ok(htmlV.includes('<span data-versione>' + VER + "</span>"), "verifica/index.html: versione diversa da package.json");
JSON.parse(leggi("verifica/chiavi.json")); JSON.parse(leggi("verifica/registro.json"));
ok(fs.existsSync(path.join(R, "scripts/build_vademecum.py")), "manca lo script del vademecum");
["", "-a4", "-libricino-a4", "-libricino-a4-solo-fronti", "-libricino-a4-solo-retri"].forEach((x) => ok(fs.existsSync(path.join(R, "assets/pdf/vademecum-tutor-digitale" + x + ".pdf")), "manca il vademecum" + x + ".pdf"));

/* 3. ambiente simulato per caricare i dati e il motore dei quiz */
const store = {};
const ctx = {
  console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval: () => 0, Blob: class {}, TextEncoder,
  crypto: globalThis.crypto, URL, navigator: { onLine: true }, Response, CompressionStream, DecompressionStream, TextDecoder, btoa, atob, Uint8Array, Uint32Array, ArrayBuffer, File,
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
  location: { hash: "#/" }, history: { replaceState() {} },
  matchMedia: () => ({ matches: false }), addEventListener() {},
  document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, documentElement: { classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} }, createElement: () => ({ getContext: () => ({}) }) }
};
ctx.window = ctx; ctx.self = ctx; ctx.Blob = Blob;
vm.createContext(ctx);
["data-lezioni.js", "data-quiz.js", "data-documenti.js", "data-segni.js", "core.js", "pdf.js", "scambio.js", "backup-auto.js", "views-lezioni.js", "views-quiz.js", "views-palestra.js", "views-clienti.js", "views-documenti.js", "views-altro.js", "views-allievi.js", "views-lavoro.js", "remoto.js", "qr.js", "relay.js", "fattura.js", "guide.js", "ripasso.js", "avvisi.js", "corsi.js", "conferme.js", "firme.js", "views-percorsi.js", "views-editor.js", "aula.js", "segni.js", "accessibilita.js", "sync.js", "casella.js", "aiuto.js", "assistente.js", "marchio.js"]
  .forEach((f) => vm.runInContext(leggi("assets/js/" + f), ctx, { filename: f }));
const TD = ctx.TD;

/* 4. programma delle lezioni */
ok(TD.LEZIONI.length === 49, "attese 49 lezioni, trovate " + TD.LEZIONI.length);
const ids = new Set();
TD.LEZIONI.forEach((l) => {
  ok(!ids.has(l.id), "id lezione doppio: " + l.id); ids.add(l.id);
  ok(l.obiettivi.length >= 3, l.id + ": servono 3 obiettivi");
  ok(l.passi.length >= 4, l.id + ": servono almeno 4 passi");
  ok(l.esercizi.facile && l.esercizi.medio && l.esercizi.esperto, l.id + ": mancano esercizi");
  ok(l.compito && l.compito.length > 10, l.id + ": manca il compito");
  ok(l.digcomp.every((a) => TD.DIGCOMP[a]), l.id + ": area DigComp sconosciuta");
});
/* almeno due lezioni per livello: un livello può averne una in più (Accessori,
   con lo scanner accanto a videochiamate e postazione) */
TD.PERCORSI.forEach((p) => TD.LIVELLI.forEach((lv) => ok(TD.lezioniDi(p.id, lv.id).length >= 2, p.id + " livello " + lv.id + ": servono almeno 2 lezioni")));

/* 5. banca delle domande */
const devs = TD.PERCORSI.map((p) => p.id);
const testi = new Set();
TD.DOMANDE.forEach((q) => {
  ok(q[0] >= 0 && q[0] <= 3, "livello non valido: " + q[2]);
  ok(devs.includes(q[1]), "percorso non valido: " + q[2]);
  ok(Array.isArray(q[4]) && q[4].length === 3, "servono 3 risposte sbagliate: " + q[2]);
  ok(!q[4].includes(q[3]), "la giusta è anche tra le sbagliate: " + q[2]);
  ok(new Set(q[4]).size === 3, "risposte sbagliate ripetute: " + q[2]);
  ok(!testi.has(q[2]), "domanda doppia: " + q[2]); testi.add(q[2]);
  ok(q[5] && q[5].length > 10, "manca la spiegazione: " + q[2]);
});
ok(TD.DOMANDE.length >= 80, "poche domande: " + TD.DOMANDE.length);
TD.COMPLETA.forEach((q) => ok(q[2].includes("___") && !q[4].includes(q[3]), "frase da completare non valida: " + q[2]));
TD.SEQUENZE.forEach((s) => ok(s[3].length >= 3 && new Set(s[3]).size === s[3].length, "sequenza non valida: " + s[2]));
TD.TRUFFE.forEach((t) => ok(typeof t[2] === "boolean" && t[3], "messaggio truffa non valido"));
TD.PERCORSI.forEach((p) => ok((TD.TEST_INGRESSO[p.id] || []).length === 4, "test d'ingresso " + p.id + ": servono 4 frasi"));
TD.PERCORSI.forEach((p) => TD.LIVELLI.forEach((lv) => ok(TD.DOMANDE.some((q) => q[1] === p.id && q[0] === lv.id), p.id + " livello " + lv.id + ": almeno una domanda")));

/* 6. quiz: domande casuali, risposta giusta che cambia posto e lettera ogni volta */
const tutteChiavi = {};
let cambiPos = 0, confronti = 0, stessaEtichetta = 0;
for (let partita = 0; partita < 40; partita++) {
  const qz = TD.generaQuiz({ liv: "", dev: "tutti", n: 15, tipi: ["mc", "vf", "completa", "seq", "abbina"], cumulativo: true });
  ok(qz.length === 15, "il quiz deve avere 15 domande, ne ha " + qz.length);
  const tipi = new Set(qz.map((q) => q.tipo));
  ok(tipi.size >= 4, "il quiz deve mescolare i tipi di domanda");
  qz.forEach((q) => {
    if (!q.opzioni) return;
    ok(q.opzioni.filter((o) => o.ok).length === 1, "una sola risposta giusta: " + q.testo);
    const pos = q.opzioni.findIndex((o) => o.ok);
    const et = q.etichette[0];
    const prima = tutteChiavi[q.key];
    if (prima && q.opzioni.length > 2) {
      confronti++;
      if (prima.pos !== pos) cambiPos++;
      if (prima.et === et) stessaEtichetta++;
    }
    tutteChiavi[q.key] = { pos, et };
  });
}
ok(confronti > 20, "troppe poche domande ripetute per misurare la rotazione (" + confronti + ")");
ok(cambiPos === confronti, "la risposta giusta deve cambiare posizione ogni volta: " + cambiPos + "/" + confronti);
ok(stessaEtichetta === 0, "lo stile delle lettere deve cambiare ogni volta: ripetuto " + stessaEtichetta + " volte");

const f = TD.generaQuiz({ liv: 0, dev: "tv", n: 5, tipi: ["mc"], cumulativo: false });
ok(f.length === 5 && f.every((q) => q.liv === 0), "filtro livello 0 non rispettato");

/* 7. codici attestato e forza password */
ok(TD.codiceValido("TD-2026-0001-" + (() => { let s = 0; const b = "TD-2026-0001"; for (let i = 0; i < b.length; i++) s += b.charCodeAt(i) * (i + 1); return s % 10; })()), "codice attestato valido rifiutato");
ok(!TD.codiceValido("TD-2026-0001-X"), "codice attestato non valido accettato");
ok(TD.forzaPassword("123456").punti < 30, "123456 deve risultare debole");
ok(TD.forzaPassword("lampada-Fiume-ottobre-gatto-73!").punti >= 70, "una frase-password lunga deve risultare molto forte");

/* 8. testi: nessun riferimento a risorse esterne caricate a runtime */
js.concat(["index.html", "assets/css/styles.css"]).forEach((f) => {
  const t = f.endsWith(".js") ? leggi("assets/js/" + f) : leggi(f);
  ok(!/<script[^>]+src="https?:/i.test(t) && !/@import\s+url\(["']?https?:/i.test(t) && !/fonts\.googleapis/i.test(t), f + " carica risorse esterne");
});

/* 8b. QR: dimensioni e versioni attese, testi lunghi e accentati */
{
  const a = TD.qr.codifica("HELLO", "M");
  ok(a.versione === 1 && a.dimensione === 21, "QR di HELLO: attesa versione 1 (21×21)");
  ok(a.moduli[0][0] === true && a.moduli[6][6] === true && a.moduli[1][1] === false, "QR: segni di posizionamento non corretti");
  const b = TD.qr.codifica("https://danilodauria.github.io/tutor-digitale/allievo/#/attiva?k=TD1." + "x".repeat(1680));
  ok(b.versione >= 30 && b.versione <= 40, "QR lungo: versione " + b.versione);
  ok(TD.qr.adatto("x".repeat(1800)) && !TD.qr.adatto("x".repeat(1801)), "soglia di leggibilità del QR");
  let troppo = false; try { TD.qr.codifica("x".repeat(3500)); } catch (e) { troppo = true; }
  ok(troppo, "un testo oltre la capacità deve essere rifiutato");
  ok(TD.qr.codifica("Città àèìòù €").dimensione > 0, "QR con caratteri accentati");
}

/* 9. scambio tutor ↔ allievo: kit senza soluzioni, firma, compressione, correzione automatica */
(async () => {
  const S = TD.scambio;
  const segreto = S.segreto();
  const domande = TD.generaQuiz({ liv: 2, dev: "tutti", n: 10, cumulativo: true });
  const pub = S.senzaSoluzioni(domande);
  const chiavi = new Set(); JSON.stringify(pub, (k, v) => { chiavi.add(k); return v; });
  ok(!["ok", "giusto", "corrette", "spiegazione", "mescolato"].some((k) => chiavi.has(k)), "il kit per l'allievo non deve contenere le soluzioni");
  ok(pub.every((q) => !q.opzioni || q.opzioni.every((o) => typeof o === "string")), "le opzioni pubbliche devono essere solo testo");
  const kit = await S.impacchetta("kit", { id: "c1" }, { consegna: { quiz: pub } }, segreto);
  const codice = await S.comprimi(kit);
  ok(codice.startsWith("TD1."), "il kit deve essere compresso");
  const letto = await S.leggi("https://x/allievo/#/attiva?k=" + codice);
  ok(JSON.stringify(letto) === JSON.stringify(kit), "il kit letto dal link deve essere identico");
  ok(await S.verifica(letto, segreto) === true, "la firma del kit deve risultare valida");
  // l'allievo risponde tutto giusto usando solo i dati pubblici
  const giuste = {};
  domande.forEach((q, i) => {
    if (q.tipo === "seq") giuste[i] = q.giusto.slice();
    else if (q.tipo === "abbina") giuste[i] = q.corrette.slice();
    else giuste[i] = q.opzioni.find((o) => o.ok).t;
    if (q.opzioni) ok(pub[i].opzioni.includes(giuste[i]), "la risposta giusta deve essere tra le opzioni pubbliche");
  });
  const risp = await S.impacchetta("risposte", { id: "c1" }, { risposte: JSON.parse(JSON.stringify(giuste)) }, segreto);
  const viaggio = await S.leggi(JSON.stringify(risp));
  ok(await S.verifica(viaggio, segreto) === true, "firma delle risposte non valida");
  const es = S.correggi(domande, viaggio.dati.risposte);
  ok(es.perc === 100 && es.totale === 10, "risposte tutte giuste devono valere 100%, risulta " + es.perc + "%");
  const sbagliate = JSON.parse(JSON.stringify(giuste)); const primo = domande.findIndex((q) => q.opzioni);
  sbagliate[primo] = domande[primo].opzioni.find((o) => !o.ok).t;
  ok(S.correggi(domande, sbagliate).giuste === 9, "una risposta sbagliata deve togliere un punto");
  ok(S.correggi(domande, {}).giuste === 0, "nessuna risposta deve valere 0");
  viaggio.dati.risposte[0] = "manomessa";
  ok(await S.verifica(viaggio, segreto) === false, "un pacchetto modificato deve essere rifiutato");
  ok(await S.verifica(risp, "altro-segreto") === false, "il segreto sbagliato deve essere rifiutato");
  const cif = await S.cifraPin("123456", { sdp: { type: "offer", sdp: "v=0" } });
  ok((await S.decifraPin("123456", cif)).sdp.sdp === "v=0", "decifratura con la password giusta");
  let rif = false; try { await S.decifraPin("654321", cif); } catch (e) { rif = true; }
  ok(rif, "la password sbagliata deve essere rifiutata");

  /* 10. backup cifrato (miglioria 5) */
  const finto = { clienti: [{ id: "c1", nome: "Maria", cognome: "Rossi", note: "dati riservati àèì" }], profilo: { nome: "Tutor" } };
  const cifB = await S.cifraBackup("lampada-fiume-ottobre", finto);
  ok(S.eBackupCifrato(cifB) && !JSON.stringify(cifB).includes("Maria") && !JSON.stringify(cifB).includes("riservati"), "il backup cifrato non deve contenere dati in chiaro");
  ok(JSON.stringify(await S.decifraBackup("lampada-fiume-ottobre", cifB)) === JSON.stringify(finto), "il backup cifrato deve tornare identico con la password giusta");
  let rifB = false; try { await S.decifraBackup("password-sbagliata", cifB); } catch (e) { rifB = true; }
  ok(rifB, "il backup cifrato deve rifiutare la password sbagliata");
  let corta = false; try { await S.cifraBackup("1234", finto); } catch (e) { corta = true; }
  ok(corta, "password troppo corta accettata");

  /* 11. firma ECDSA del tutor sui kit (miglioria 4) */
  const ch = await S.nuoveChiavi(), altre = await S.nuoveChiavi();
  ok(/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/.test(await S.impronta(ch.pubblica)), "impronta della chiave nel formato XXXX-XXXX-XXXX-XXXX");
  const kitF = await S.firmaPacchetto(await S.impacchetta("kit", { id: "c1" }, { consegna: { quiz: pub } }, segreto), ch);
  ok((await S.verificaPacchetto(kitF)).stato === "valida", "kit firmato dal tutor: firma valida");
  const viaggioF = await S.leggi("https://x/allievo/#/attiva?k=" + await S.comprimi(kitF));
  ok((await S.verificaPacchetto(viaggioF)).stato === "valida", "la firma del tutor deve sopravvivere a compressione e link");
  viaggioF.dati.consegna.quiz = [];
  ok((await S.verificaPacchetto(viaggioF)).stato === "alterata", "kit modificato: la firma del tutor deve risultare alterata");
  const kitAltro = await S.firmaPacchetto(await S.impacchetta("kit", { id: "c1" }, { x: 1 }, segreto), altre);
  ok((await S.verificaPacchetto(kitAltro)).chiave !== ch.pubblica, "chiavi diverse devono essere riconoscibili");
  ok((await S.verificaPacchetto(kit)).stato === "assente", "kit senza firma del tutor: stato «assente»");

  /* 12. attestato con QR di verifica (miglioria 18) */
  const url = await S.firmaAttestato({ codice: "TD-2026-0001-7", intestatario: "Maria Rossi", data: "2026-11-14", livello: "Intermedio", ore: "12", percorsi: ["smartphone", "rete"], tutor: "Danilo D'Auria" }, ch);
  ok(url.indexOf(S.URL_VERIFICA + "#a=") === 0, "il link di verifica deve puntare alla pagina verifica/");
  ok(TD.qr.adatto(url) && url.length < 520, "il link di verifica deve stare in un QR piccolo e leggibile (" + url.length + " caratteri)");
  ok(TD.qr.codifica(url, "M").versione <= 15, "QR dell'attestato troppo fitto: versione " + TD.qr.codifica(url, "M").versione);
  const va = await S.verificaAttestato(url);
  ok(va.stato === "valida" && va.dati.n === "Maria Rossi" && va.dati.data === "2026-11-14" && va.dati.c === "TD-2026-0001-7", "attestato: verifica dei dati firmati");
  const parti = url.split("#a=")[1].split(".");
  const falso = S.b64u(new TextEncoder().encode(JSON.stringify([1, "TD-2026-0001-7", "Mario Bianchi", "20261114", "Intermedio", "12", "smartphone,rete", "Danilo D'Auria"])));
  ok((await S.verificaAttestato(S.URL_VERIFICA + "#a=" + falso + "." + parti[1] + "." + parti[2])).stato === "alterata", "attestato con nome cambiato: deve risultare alterato");
  ok((await S.verificaAttestato("https://x/verifica/")).stato === "illeggibile", "link senza dati: illeggibile");

  /* 13. statistiche (miglioria 10) e registro presenze (miglioria 6) */
  const dbS = { clienti: [
    { id: "a", nome: "Anna", cognome: "Bianchi", luogo: "A domicilio", citta: "Roma", completate: ["x"], quiz: [{ data: "2026-01-02", perc: 50 }, { data: "2026-02-01", perc: 80 }],
      registro: [{ data: "2026-01-10", durata: 60, importo: 30, pagato: true, stato: "svolta", argomenti: [TD.LEZIONI[0].id] }, { data: "2026-02-10", durata: 90, importo: 45, pagato: false, stato: "svolta", argomenti: [TD.LEZIONI[0].id, TD.LEZIONI[1].id] }, { data: "2026-03-01", durata: 60, stato: "pianificata" }, { data: "2025-12-01", durata: 60, importo: 30, pagato: true, stato: "svolta" }] },
    { id: "b", tipo: "ente", ragione: "Centro anziani", luogo: "Centro anziani", citta: "Roma", partecipanti: [{ id: "p1", nome: "Ugo" }, { id: "p2", nome: "Lia" }],
      registro: [{ data: "2026-01-20", ora: "10:00", durata: 120, importo: 100, pagato: true, stato: "svolta", presenti: ["p1"], argomenti: [TD.LEZIONI[0].id] }] }] };
  const st = TD.calcolaStatistiche(dbS, "2026");
  ok(st.minuti === 270 && st.incontri === 3, "statistiche: ore e incontri dell'anno (" + st.minuti + " min, " + st.incontri + ")");
  ok(st.incassato === 130 && st.daIncassare === 45, "statistiche: incassato e da incassare");
  ok(st.mesi[0].minuti === 180 && st.mesi[1].minuti === 90 && st.mesi[2].minuti === 0, "statistiche: ore per mese (pianificate escluse)");
  ok(st.argomenti[0][0] === TD.LEZIONI[0].id && st.argomenti[0][1] === 3, "statistiche: argomento più richiesto");
  ok(st.clientiAttivi === 2 && st.luoghi.length === 2 && st.citta[0][0] === "Roma" && st.citta[0][1] === 2, "statistiche: clienti per luogo e città");
  ok(JSON.stringify(st.clienti.find((c) => c.id === "a").quiz) === "[50,80]", "statistiche: andamento dei quiz in ordine di data");

  /* quiz di gruppo: i risultati dei partecipanti sono una sola sessione */
  const gc = { quiz: [
    { data: "2026-03-01", perc: 100, aula: true, sessione: "s1", nome: "Anna" },
    { data: "2026-03-01", perc: 100, aula: true, sessione: "s1", nome: "Bruno" },
    { data: "2026-03-01", perc: 100, aula: true, sessione: "s1", nome: "Carla" },
    { data: "2026-03-01", perc: 100, aula: true, sessione: "s1", nome: "Dino" },
    { data: "2026-03-02", perc: 0, individuale: true },
    { data: "2026-03-03", perc: 0, individuale: true }
  ] };
  ok(TD.quizSessioni(gc).length === 3, "quiz di gruppo: i quattro risultati sono una sola sessione");
  ok(TD.contaQuiz(gc) === 3, "quiz di gruppo: il conteggio è per sessione, non per risultato");
  ok(TD.mediaQuiz(gc) === 33, "media quiz: un quiz di gruppo pesa una volta sola (33%)");
  const gl = { quiz: [
    { data: "2026-04-01", perc: 50, aula: true },
    { data: "2026-04-01", perc: 70, aula: true },
    { data: "2026-04-02", perc: 100 }
  ] };
  ok(TD.quizSessioni(gl).length === 2 && TD.mediaQuiz(gl) === 80, "quiz di gruppo già salvati: raggruppati per data (media 80%)");
  ok(leggi("assets/js/aula.js").includes("voce.sessione = sessione"), "aula: il salvataggio lega i risultati alla stessa sessione");

  /* 13b. abbinamento dei nomi nel quiz di gruppo (1.12.0) */
  {
    ok(TD.aula.nomeChiave("  Nicolò   ROSSI ") === "nicolo rossi", "aula: nomi confrontati senza accenti, maiuscole e spazi doppi");
    const elenco = [{ id: "p1", nome: "Maria Rossi" }, { id: "p2", nome: "Nicola Bianchi" }, { id: "p3", nome: "Nicola Verdi" }];
    ok(TD.aula.trovaPartecipante("maria rossi", elenco) === "p1", "aula: nome e cognome trovano il partecipante");
    ok(TD.aula.trovaPartecipante("Maria", elenco) === "p1", "aula: il solo nome basta se è l'unico");
    ok(TD.aula.trovaPartecipante("Nicola", elenco) === "", "aula: con due omonimi non si indovina");
    ok(TD.aula.trovaPartecipante("Sconosciuto", elenco) === "" && TD.aula.trovaPartecipante("", elenco) === "", "aula: chi non è in elenco resta senza abbinamento");
    const letta = TD.aula.testoDaLeggere({ testo: "Quale tasto?", proposta: "Invio", opzioni: ["Esc", "Invio"] });
    ok(letta.indexOf("Quale tasto?") === 0 && letta.indexOf("Proposta: Invio.") > 0 && letta.indexOf("A, Esc") > 0 && letta.indexOf("B, Invio") > 0, "aula: la lettura dice domanda, proposta e risposte con la lettera");
    ok(TD.aula.testoDaLeggere(null) === "", "aula: senza domanda la lettura è vuota");
    ok(leggi("assets/js/aula.js").includes("data-part") && leggi("assets/js/aula.js").includes("TD.aula.trovaPartecipante"), "aula: la schermata finale abbina i telefoni all'elenco del gruppo");
    const aula = leggi("assets/js/aula.js");
    ok(aula.includes("corpo = abbinamentoHtml() + '<section class=\"aula-tv\"><h2>'"), "aula: l'abbinamento dei nomi viene prima del pulsante Salva");
    ok(!/\+\s*abbinamentoHtml\(\);/.test(aula), "aula: la scheda non resta dopo le azioni");
    ok(leggi("assets/js/aula.js").includes("id=\"gLeggi\"") && leggi("assets/js/aula.js").includes("id=\"aLeggi\""), "aula: la lettura ad alta voce c'è sul telefono e sul monitor");
  }

  /* 13c. esportazione dei dati di un solo cliente (1.12.0) */
  {
    const cli = { id: "exp", tipo: "persona", nome: "Elena", cognome: "Prova", registro: [{ data: "2026-05-01", durata: 60, stato: "svolta" }, { data: "2026-05-08", durata: 30, stato: "pianificata" }], compiti: [], quiz: [{ data: "2026-05-02", perc: 80 }] };
    const vecchiD = TD.db.documenti, vecchiA = TD.db.attestati;
    TD.db.documenti = [{ id: "d1", cliente: "exp" }, { id: "d2", cliente: "altro" }];
    TD.db.attestati = [{ id: "a1", cliente: "exp" }, { id: "a2", cliente: "altro" }];
    const ex = TD.datiCliente(cli);
    TD.db.documenti = vecchiD; TD.db.attestati = vecchiA;
    ok(ex.riepilogo.nome === "Elena Prova" && ex.riepilogo.lezioniSvolte === 1 && ex.riepilogo.ore === 1 && ex.riepilogo.quiz === 1 && ex.riepilogo.mediaQuiz === 80, "esporta: riepilogo del cliente (nome, lezioni svolte, ore, quiz)");
    ok(ex.documenti.length === 1 && ex.documenti[0].id === "d1" && ex.attestati.length === 1 && ex.attestati[0].id === "a1", "esporta: solo documenti e attestati di quel cliente");
    ok(ex.cliente.id === "exp" && ex.programma === "Tutor Digitale" && ex.versione === VER, "esporta: file leggibile con la versione del programma");
    ok(leggi("assets/js/views-clienti.js").includes("id=\"esportaDati\""), "esporta: il pulsante è nella scheda del cliente");
    const avviso = TD.avvisoEsportazione(cli);
    ok(avviso.indexOf("Elena Prova") >= 0 && /in chiaro/.test(avviso) && /firme/.test(avviso) && /backup cifrato/.test(avviso), "esporta: avviso chiaro su dati in chiaro e firme, con l'alternativa del backup cifrato");
    ok(leggi("assets/js/views-clienti.js").includes("if (!TD.conferma(TD.avvisoEsportazione(c))) return;"), "esporta: senza conferma il file non viene scaricato");
  }
  ok(TD.incontriDelMese(dbS.clienti[0], "2026-03", false).length === 0 && TD.incontriDelMese(dbS.clienti[0], "2026-03", true).length === 1, "presenze: incontri pianificati solo se richiesti");
  ok(TD.incontriDelMese(dbS.clienti[1], "2026-01").length === 1, "presenze: incontri del mese dell'ente");

  /* 14. percorsi su misura (7) */
  TD.PERCORSI_MODELLO.forEach((m) => {
    ok(m.incontri.length >= 2, "modello " + m.id + ": troppo pochi incontri");
    m.incontri.forEach((inc) => inc.lezioni.forEach((id) => ok(!!TD.lezione(id), "modello " + m.id + ": lezione inesistente " + id)));
  });
  {
    const cl = { id: "x", luogo: "A domicilio", partecipanti: [] };
    const r = TD.assegnaPercorso(cl, TD.PERCORSI_MODELLO[0], { dal: "2026-12-01", ogni: 7, ora: "15:00" });
    ok(r.appuntamenti === 4 && cl.registro.length === 4 && cl.registro[3].data === "2026-12-22" && cl.registro.every((x) => x.stato === "pianificata"), "percorso: 4 appuntamenti settimanali in agenda");
    ok(r.compiti === TD.lezioniPercorso(TD.PERCORSI_MODELLO[0]).length, "percorso: un compito per ogni lezione diversa (" + r.compiti + ")");
    ok(cl.compiti[0].scadenza === "2026-12-07", "percorso: scadenza del compito prima dell'incontro successivo");
    TD.assegnaPercorso(cl, TD.PERCORSI_MODELLO[0], {});
    ok(cl.compiti.length === r.compiti, "percorso: assegnare due volte non duplica i compiti aperti");
  }

  /* 14b. percorso di partenza dal test d'ingresso e riepilogo lezione (1.7.0) */
  {
    const pm = TD.percorsoDalTest({ pc: 0, smartphone: 2 }, { id: "x", nome: "Anna", cognome: "Rossi" });
    ok(pm && pm.incontri.length === 2 && pm.origine === "test" && pm.clienteId === "x", "percorso dal test: due percorsi e origine test");
    const ids = pm.incontri.reduce((a, inc) => a.concat(inc.lezioni), []);
    ok(new Set(ids).size === ids.length, "percorso dal test: nessuna lezione ripetuta");
    ok(pm.incontri.every((inc) => inc.lezioni.length >= 2 && inc.lezioni.every((id) => !!TD.lezione(id))), "percorso dal test: lezioni esistenti");
    ok(pm.incontri[0].lezioni.every((id) => TD.lezione(id).dev === "pc"), "percorso dal test: le lezioni restano nel percorso giusto");
    ok(TD.percorsoDalTest({}, null) === null, "percorso dal test: senza livelli non si crea nulla");
    ok(TD.db.impostazioni.essenziale === false, "modalità essenziale: spenta di default");

    const l0 = TD.LEZIONI[0];
    const cR = { id: "r", nome: "Anna", cognome: "Rossi", compiti: [{ id: "k1", testo: "Esercizio", lezione: l0.id, fatto: false }], registro: [
      { id: "r1", data: "2026-11-20", ora: "10:00", stato: "svolta", argomenti: [l0.id], note: "Bene" },
      { id: "r2", data: "2026-11-27", ora: "10:00", stato: "pianificata", argomenti: [] }
    ] };
    const rp = TD.riepilogoLezione(cR, cR.registro[0]);
    ok(rp.lezioni.length === 1 && rp.passi.length >= 2 && rp.compiti.length >= 1 && rp.prossimo.id === "r2", "riepilogo: lezioni, passi, compiti e prossimo incontro");
    const txt = TD.testoRiepilogo(cR, cR.registro[0]);
    ok(txt.includes("Prossimo incontro") && txt.includes("Esercizio") && txt.includes(l0.titolo), "riepilogo: testo pronto per WhatsApp");
  }

  /* 15. chiusura della lezione in un flusso unico */
  {
    const l0 = TD.LEZIONI[0], l1 = TD.LEZIONI[1];
    const cL = { id: "cl", tipo: "ente", luogo: "Casa", partecipanti: [{ id: "p1", nome: "Anna" }, { id: "p2", nome: "Bruno" }], completate: [], registro: [
      { id: "r1", data: "2026-11-25", ora: "10:00", durata: 60, stato: "pianificata", argomenti: [l0.id], presenti: ["p1", "p2"], note: "Prevista", luogo: "Casa" },
      { id: "r2", data: "2026-12-02", ora: "10:00", durata: 60, stato: "pianificata", argomenti: [], presenti: ["p1", "p2"], luogo: "Casa" }
    ] };
    const info = TD.incontroDaChiudere(cL, "2026-11-25");
    ok(info.previsto.id === "r1" && info.prossimo.id === "r2", "chiusura: propone l'incontro di oggi e il prossimo in agenda");
    ok(TD.presenzeLezione(cL, info.previsto).length === 2 && TD.presenzeLezione(cL, { presenti: ["p1"] }).join(",") === "p1", "chiusura: presenze precompilate dall'incontro o da tutto il gruppo");
    const res = TD.chiudiLezione(cL, { incontro: "r1", data: "2026-11-25", ora: "10:00", durata: 90, argomenti: [l0.id], presenti: ["p1"], note: "Fatto bene", prossimo: { data: "2026-12-09", ora: "10:00", durata: 60, argomenti: [l1.id] } });
    ok(res.incontro.id === "r1" && cL.registro.filter((x) => x.id === "r1").length === 1 && res.incontro.stato === "svolta" && res.incontro.durata === 90 && res.incontro.presenti.join(",") === "p1" && res.incontro.note === "Fatto bene", "chiusura: l'incontro pianificato diventa svolta, senza duplicati");
    ok(cL.completate.indexOf(l0.id) >= 0 && res.prossimo && res.prossimo.stato === "pianificata" && res.prossimo.presenti.length === 2, "chiusura: competenze e prossimo appuntamento");
    const res2 = TD.chiudiLezione(cL, { incontro: "r2", data: "2026-12-02", ora: "10:00", durata: 60, argomenti: [l1.id], presenti: ["p1", "p2"], note: "", prossimo: { data: "2026-12-09", ora: "10:00", durata: 60, argomenti: [l0.id] } });
    ok(cL.registro.filter((x) => x.data === "2026-12-09").length === 1 && res2.prossimo.id === res.prossimo.id, "chiusura: il prossimo appuntamento esistente viene aggiornato, non duplicato");
    const cN = { id: "cn", tipo: "persona", nome: "Nadia", cognome: "Prova", luogo: "Casa", partecipanti: [], registro: [], completate: [] };
    const res3 = TD.chiudiLezione(cN, { data: "2026-11-25", ora: "15:00", durata: 45, argomenti: [l0.id], presenti: [], note: "Prima lezione" });
    ok(cN.registro.length === 1 && res3.incontro.stato === "svolta" && res3.incontro.ora === "15:00" && res3.prossimo === null, "chiusura: senza incontro pianificato ne crea uno nuovo");
    let errore = false; try { TD.chiudiLezione(cN, { data: "25/11/2026" }); } catch (e) { errore = true; }
    ok(errore, "chiusura: una data non valida viene rifiutata");
    const src = leggi("assets/js/views-clienti.js");
    ok(src.includes('TD.rotta("/chiudi-lezione/:id"') && src.includes("#/chiudi-lezione/") && src.includes("Prossimo appuntamento"), "chiusura: il flusso è nella scheda cliente");
    ok(src.includes('id="tuttiP"') && src.includes("Presenze, registro, note e prossimo appuntamento"), "chiusura: presenze precompilate e azione unica");
  }

  /* 16. import dell'elenco partecipanti da CSV/Excel */
  {
    const p = TD.partecipantiDaCSV("\uFEFFNome;Cognome\nAnna;Prova\nBruno;Prova\n\nAnna;Prova\n");
    ok(p.nomi.length === 3 && p.nomi[0] === "Anna Prova" && p.nomi[1] === "Bruno Prova" && p.scartate === 0, "import: CSV con intestazione Nome;Cognome e riga vuota");
    const q = TD.partecipantiDaCSV('Partecipante\n"Prova, Anna"\n"Bianchi, Carla"\n');
    ok(q.nomi.length === 2 && q.nomi[0] === "Prova, Anna" && q.nomi[1] === "Bianchi, Carla", "import: CSV con virgole dentro le virgolette");
    const t = TD.partecipantiDaCSV("Anna\tProva\nCarla\tBianchi\n");
    ok(t.nomi.length === 2 && t.nomi[0] === "Anna Prova" && t.nomi[1] === "Carla Bianchi", "import: testo copiato da Excel con tabulazioni");
    ok(TD.partecipantiDaCSV("\n\n").nomi.length === 0, "import: un file vuoto non produce nomi");
    const conf = TD.confrontaPartecipanti(["Anna Prova", "Bruno Prova", "bruno prova", "Carla Bianchi", "Nicolò Verdi"], ["anna prova", "NICOLO VERDI"]);
    ok(conf.nuovi.length === 2 && conf.nuovi[0] === "Bruno Prova" && conf.nuovi[1] === "Carla Bianchi", "import: solo i nomi nuovi vanno aggiunti");
    ok(conf.esistenti === 2 && conf.doppioni === 1 && conf.voci.filter((v) => v.stato === "doppione").length === 1, "import: già presenti e doppioni nel file vengono riconosciuti");
    const src = leggi("assets/js/views-clienti.js");
    ok(src.includes("Importa da CSV/Excel") && src.includes("id=\"impPart\"") && src.includes("id=\"impPartAnteprima\""), "import: il modulo cliente ha il caricamento e l'anteprima");
    ok(src.includes("già presente") && src.includes("doppione nel file") && src.includes("TD.confrontaPartecipanti"), "import: l'anteprima distingue nuovi, presenti e doppioni");
  }

  /* 18. attestati in blocco dal registro */
  {
    const lez = TD.LEZIONI[0];
    const cG = {
      id: "prova-gruppo", tipo: "ente", ragione: "Prova gruppo",
      partecipanti: [{ id: "p1", nome: "Anna Prova" }, { id: "p2", nome: "Bruno Prova" }, { id: "p3", nome: "Carla Bianchi" }],
      registro: [
        { data: "2026-11-02", stato: "svolta", durata: 90, presenti: ["p1", "p2"] },
        { data: "2026-11-09", stato: "svolta", durata: 60, presenti: ["p1"] },
        { data: "2026-11-16", stato: "svolta", durata: 120, presenti: ["p1", "p2"] },
        { data: "2026-11-23", stato: "pianificata", durata: 60, presenti: ["p1", "p2"] }
      ],
      completate: [lez.id],
      quiz: [
        { partecipante: "p1", data: "2026-11-10", perc: 80 },
        { partecipante: "p1", data: "2026-11-17", perc: 100 },
        { partecipante: "p2", data: "2026-11-17", perc: 50 }
      ]
    };
    const st1 = TD.statistichePartecipante(cG, cG.partecipanti[0]);
    const st2 = TD.statistichePartecipante(cG, cG.partecipanti[1]);
    const st3 = TD.statistichePartecipante(cG, cG.partecipanti[2]);
    ok(st1.ore === 4.5 && st1.incontri === 3 && st1.quiz === 90 && st1.dal === "2026-11-02" && st1.al === "2026-11-16", "attestati gruppo: ore, presenze, quiz e date della prima persona");
    ok(st2.ore === 3.5 && st2.incontri === 2 && st2.quiz === 50, "attestati gruppo: ogni persona ha le sue ore e il suo quiz");
    ok(st3.ore === 0 && st3.incontri === 0 && st3.quiz === null, "attestati gruppo: chi non ha presenze resta a zero");
    const recs = TD.preparaAttestatiGruppo(cG, ["p1", "p2"], { titolo: "Prova del gruppo", livello: 1 });
    ok(recs.length === 2 && recs[0].intestatario === "Anna Prova" && recs[1].intestatario === "Bruno Prova", "attestati gruppo: un record per partecipante scelto");
    ok(recs.every((r) => r.partecipante && r.cliente === cG.id && r.titolo === "Prova del gruppo" && r.pubblico === false), "attestati gruppo: cliente, titolo e nessun consenso pubblico implicito");
    ok(recs[0].ore === 4.5 && recs[1].ore === 3.5 && recs.every((r) => r.dal === "2026-11-02"), "attestati gruppo: ore dal registro, lezione pianificata esclusa");
    ok(recs.every((r) => TD.codiceValido(r.codice)) && new Set(recs.map((r) => r.codice)).size === 2, "attestati gruppo: codici validi e diversi tra loro");
    ok(recs[0].livello === TD.livello(1).nome && recs[0].competenze.indexOf(lez.obiettivi[0]) >= 0 && recs[0].percorsi.indexOf(lez.dev) >= 0, "attestati gruppo: livello, competenze e percorso dalle lezioni svolte");
    ok(recs[0].esito === "Media dei quiz: 90%" && recs[1].esito === "Media dei quiz: 50%", "attestati gruppo: esito personale");
    ok(TD.preparaAttestatiGruppo(cG, ["p3"], { livello: 1 })[0].ore === 0, "attestati gruppo: si può attestare anche chi ha zero ore, ma il dato resta zero");
    const cNessuno = { partecipanti: cG.partecipanti, registro: [{ data: "2026-11-02", stato: "svolta", durata: 60, presenti: [] }], completate: [] };
    ok(TD.statistichePartecipante(cNessuno, cNessuno.partecipanti[0]).ore === 0, "attestati gruppo: una lezione senza nessun presente non regala ore a tutti");
    const doc = leggi("assets/js/views-documenti.js");
    ok(doc.includes('TD.rotta("/attestati-gruppo/:id"') && doc.includes("statistichePartecipante") && doc.includes("preparaAttestatiGruppo"), "attestati gruppo: percorso e dati condivisi con l'attestato singolo");
    ok(doc.includes("id=\"prevB\"") && doc.includes("Rilascia") && doc.includes("QR di verifica"), "attestati gruppo: anteprima, rilascio e QR nell'interfaccia");
    ok(leggi("assets/js/views-clienti.js").includes("#/attestati-gruppo/"), "attestati gruppo: link dalla scheda cliente");
    const riep = TD.riepilogoAttestati(recs);
    ok(riep.numero === 2 && riep.livello === TD.livello(1).nome && riep.ore === 8, "attestati gruppo: il riepilogo dice quanti attestati, il livello e le ore totali");
    ok(riep.voci.length === 2 && riep.voci[0].nome === "Anna Prova" && riep.voci[0].ore === 4.5 && riep.voci[1].ore === 3.5, "attestati gruppo: il riepilogo mostra ogni persona con le sue ore");
    ok(riep.testo.indexOf("Anna Prova") >= 0 && riep.testo.indexOf("4,5 ore") >= 0 && riep.testo.indexOf("Bruno Prova") >= 0, "attestati gruppo: il riepilogo è leggibile");
    ok(TD.riepilogoAttestati([]).numero === 0 && TD.riepilogoAttestati([]).testo === "", "attestati gruppo: nessun partecipante, nessun riepilogo");
    ok(doc.includes("TD.riepilogoAttestati") && doc.includes("id=\"confB\"") && doc.includes("Confermo e rilascio") && doc.includes("id=\"confSi\""), "attestati gruppo: la conferma mostra il riepilogo e chiede un secondo clic");
    const blocco = doc.slice(doc.indexOf("f.onsubmit = function (e) {", doc.indexOf('TD.rotta("/attestati-gruppo/:id"')), doc.indexOf("function attestatoCanvas"));
    ok(blocco.length > 0 && blocco.includes("mostraConferma(recs)") && blocco.indexOf("TD.db.attestati.push") < 0, "attestati gruppo: il modulo non rilascia al primo clic");
    const an3 = TD.controlloLotto(cG, ["p1", "p2", "p3"]);
    ok(an3.length === 2 && an3[0].partecipante === "p3" && an3[0].tipo === "ore" && an3[1].tipo === "quiz", "controllo lotto: 0 ore e nessun quiz segnalati sulla persona giusta");
    ok(TD.controlloLotto(cG, ["p1", "p2"]).length === 0, "controllo lotto: chi ha ore e quiz non produce segnalazioni");
    ok(TD.controlloLotto(cG, []).length === 0, "controllo lotto: nessun partecipante scelto, nessun controllo");
    const cOmo = { id: "prova-omo", partecipanti: [{ id: "a", nome: "Anna Prova" }, { id: "b", nome: "anna prova" }], registro: [], completate: [], quiz: [] };
    const anOmo = TD.controlloLotto(cOmo, ["a", "b"]).filter((x) => x.tipo === "nome");
    ok(anOmo.length === 2 && anOmo[0].nome !== anOmo[1].nome, "controllo lotto: il nome doppio è segnalato su entrambe le persone");
    const primaA = TD.db.attestati.slice();
    TD.db.attestati.push({ codice: "TD-2026-0099-1", cliente: cG.id, partecipante: "p1", intestatario: "Anna Prova", data: "2026-11-20" });
    const anGia = TD.controlloLotto(cG, ["p1"]).filter((x) => x.tipo === "gia");
    ok(anGia.length === 1 && anGia[0].testo.indexOf("TD-2026-0099-1") >= 0, "controllo lotto: l'attestato già emesso è segnalato con il codice");
    TD.db.attestati = primaA;
    ok(TD.controlloLotto(cG, ["p1"]).length === 0, "controllo lotto: senza attestati emessi la persona torna pulita");
    ok(doc.includes("TD.controlloLotto") && doc.includes("segnalazioni da controllare") && doc.includes("Confermo lo stesso e rilascio") && doc.includes("confCorreggi"), "controllo lotto: segnalazioni nel riepilogo e possibilità di correggere");
    const pdfSrc = leggi("assets/js/pdf.js");
    ok(TD.qualitaPdf(true) === 0.62 && TD.qualitaPdf(false) === 0.9 && TD.qualitaPdf(true) < TD.qualitaPdf(false), "PDF: qualità leggera più bassa di quella alta");
    ok(pdfSrc.includes("TD.qualitaPdf") && pdfSrc.includes("info.leggero"), "PDF: la qualità scelta arriva alla creazione del file");
    const att1 = { codice: "TD-2026-0100-0", cliente: cG.id, partecipante: "p1", intestatario: "Anna Prova", data: "2026-11-20", livello: TD.livello(1).nome, ore: 5, verifica: "https://esempio/verifica", pubblico: false };
    const primaP = TD.db.attestati.slice();
    TD.db.attestati.push(att1);
    ok(TD.attestatoDi(cG, cG.partecipanti[0]) === att1 && TD.attestatoDi(cG, { id: "x", nome: "Anna Prova" }) === att1, "pagina singola: l'attestato si trova per id o per nome");
    ok(TD.attestatoDi({ id: "altro" }, cG.partecipanti[0]) === null, "pagina singola: un altro cliente non vede l'attestato");
    const rr1 = TD.recordDaAttestato(cG, cG.partecipanti[0], att1);
    ok(rr1 && rr1.codice === att1.codice && rr1.verifica === att1.verifica && rr1.ore === 5 && rr1.intestatario === "Anna Prova", "pagina singola: riusa codice, firma e ore dell'attestato emesso");
    ok(rr1.competenze && rr1.competenze.length > 0 && rr1.titolo && rr1.livello === att1.livello, "pagina singola: ricostruisce anche titolo, livello e competenze");
    const att2 = Object.assign({}, att1, { codice: "TD-2026-0101-2", titolo: "Corso salvato", competenze: ["Competenza salvata A", "Competenza salvata B"], percorsi: ["tablet"], luogo: "Roma, 1 dicembre 2026" });
    const cDopo = Object.assign({}, cG, { completate: [TD.LEZIONI[0].id] });
    const rr2 = TD.recordDaAttestato(cDopo, cG.partecipanti[0], att2);
    ok(rr2.titolo === "Corso salvato" && rr2.competenze.length === 2 && rr2.competenze[0] === "Competenza salvata A" && rr2.competenze[1] === "Competenza salvata B", "pagina singola: competenze e titolo sono quelli salvati, non quelli attuali del cliente");
    ok(rr2.percorsi.length === 1 && rr2.percorsi[0] === "tablet" && rr2.luogo === "Roma, 1 dicembre 2026", "pagina singola: percorsi e luogo restano quelli del rilascio");
    const att3 = Object.assign({}, att1, { codice: "TD-2026-0102-3", ore: 7, dal: "2026-01-05", al: "2026-03-09", esito: "", competenze: [], titolo: "Corso salvato 2" });
    const cCambiato = Object.assign({}, cG, { completate: [TD.LEZIONI[0].id], registro: [{ data: "2026-12-01", stato: "svolta", durata: 600, presenti: ["p1"] }], quiz: [{ partecipante: "p1", data: "2026-12-01", perc: 10 }] });
    const rr3 = TD.recordDaAttestato(cCambiato, cG.partecipanti[0], att3);
    ok(rr3.ore === 7 && rr3.dal === "2026-01-05" && rr3.al === "2026-03-09", "pagina singola: ore e date salvate non si ricalcolano col registro nuovo");
    ok(rr3.esito === "" && rr3.competenze.length === 0 && rr3.titolo === "Corso salvato 2", "pagina singola: anche esito vuoto e competenze vuote restano quelli salvati");
    ok(rr3.data === "2026-11-20" && rr3.codice === "TD-2026-0102-3", "pagina singola: data e codice restano quelli del rilascio");
    TD.db.attestati = primaP;
    const primaR = TD.db.attestati.slice();
    const aRev = { codice: "TD-2026-0200-0", cliente: cG.id, partecipante: "p1", intestatario: "Anna Prova", data: "2026-11-20", livello: TD.livello(1).nome, ore: 4.5, titolo: "Corso salvato", competenze: ["A"], percorsi: ["pc"], dal: "2026-11-02", al: "2026-11-16", esito: "Media dei quiz: 90%", luogo: "Roma" };
    TD.db.attestati.push(aRev);
    TD.revocaAttestato(aRev, "Nome sbagliato");
    ok(aRev.revocato && aRev.revocato.data === TD.oggi() && aRev.revocato.motivo === "Nome sbagliato", "revoca: data e motivo salvati sull'attestato");
    ok(TD.revochePubbliche().length === 1 && TD.revochePubbliche()[0].codice === "TD-2026-0200-0" && TD.revochePubbliche()[0].intestatario === undefined, "revoca: elenco pubblico senza nomi");
    const aNuovo = await TD.sostituisciAttestato(cG, aRev, "Correzione");
    ok(aNuovo && aNuovo.codice !== aRev.codice && aNuovo.sostituisce === aRev.codice && aRev.revocato.nuovo === aNuovo.codice, "revoca: il sostituto ha un codice nuovo e ricorda il vecchio");
    ok(aNuovo.ore === 4.5 && aNuovo.competenze[0] === "A" && aNuovo.dal === "2026-11-02" && aNuovo.esito === "Media dei quiz: 90%" && aNuovo.titolo === "Corso salvato", "revoca: il sostituto conserva ore, date, competenze, esito e titolo");
    ok(TD.revochePubbliche()[0].nuovo === aNuovo.codice && TD.attestatoDi(cG, cG.partecipanti[0]) === aNuovo, "revoca: l'elenco indica il nuovo codice e la pagina singola usa il sostituto");
    TD.db.attestati = primaR;
    const verSrc = leggi("assets/js/verifica.js");
    ok(verSrc.includes("revoche.json") && verSrc.includes("Attestato annullato") && verSrc.includes("Nuovo codice") && verSrc.includes("Elenco delle revoche non disponibile"), "verifica: annullamento, nuovo codice e avviso se l'elenco manca");
    ok(JSON.parse(leggi("verifica/revoche.json")).revoche.length === 0, "verifica: elenco delle revoche presente e vuoto");
    const cliSrc = leggi("assets/js/views-clienti.js");
    ok(cliSrc.includes("data-revoca") && cliSrc.includes("Revoca o sostituisci") && cliSrc.includes("revoche.json") && doc.includes("TD.sostituisciAttestato") && doc.includes("TD.revochePubbliche"), "cliente: revoca e sostituzione dall'elenco attestati");
    ok(doc.includes("pdfLeggero") && doc.includes("Scarica la pagina") && doc.includes("data-scarica") && doc.includes("TD.recordDaAttestato") && doc.indexOf("leggero: qualita()") > 0, "attestati gruppo: PDF leggero e pagina singola nell'interfaccia");
    /* dimensioni e pagine: canvas finti, senza browser, bastano al generatore PDF */
    const finto = function () { return { width: 2339, height: 1654, toDataURL: function (tipo, q) { return "data:image/jpeg;base64," + Buffer.alloc(Math.round(120000 * (q == null ? 0.9 : q)), 7).toString("base64"); } }; };
    const cv2 = [finto(), finto()];
    const pdfAlto = TD.pdfDaCanvas(cv2, { leggero: false });
    const pdfLeggero = TD.pdfDaCanvas(cv2, { leggero: true });
    ok(pdfLeggero.size < pdfAlto.size && pdfLeggero.size < pdfAlto.size * 0.8, "PDF: la qualità leggera riduce il peso di almeno un quinto (" + pdfLeggero.size + " contro " + pdfAlto.size + ")");
    const binAlto = Buffer.from(await pdfAlto.arrayBuffer()).toString("latin1");
    const binLeggero = Buffer.from(await pdfLeggero.arrayBuffer()).toString("latin1");
    ok(/\/Count 2\b/.test(binAlto) && (binAlto.match(/\/Type \/Page /g) || []).length === 2 && binAlto.trim().endsWith("%%EOF"), "PDF: due canvas danno due pagine complete");
    ok(/\/Count 2\b/.test(binLeggero) && (binLeggero.match(/\/Type \/Page /g) || []).length === 2, "PDF leggero: stesse pagine del PDF alto");
    const cv24 = []; for (let i = 0; i < 24; i++) cv24.push(finto());
    const pdf24 = TD.pdfDaCanvas(cv24, { leggero: true });
    const bin24 = Buffer.from(await pdf24.arrayBuffer()).toString("latin1");
    ok(/\/Count 24\b/.test(bin24) && (bin24.match(/\/Type \/Page /g) || []).length === 24, "PDF: 24 partecipanti danno 24 pagine");
    const pdf1 = TD.pdfDaCanvas([finto()], { leggero: true });
    const bin1 = Buffer.from(await pdf1.arrayBuffer()).toString("latin1");
    ok(/\/Count 1\b/.test(bin1) && (bin1.match(/\/Type \/Page /g) || []).length === 1 && pdf1.size < pdf24.size / 10, "PDF: la pagina singola ha una pagina ed è molto più piccola del lotto");
  }

  /* 17. editor: lezioni e domande proprie (8) */
  {
    const prima = TD.LEZIONI.length, primaD = TD.DOMANDE.length;
    const lez = { id: "my-prova", dev: "pc", liv: 1, n: 9, titolo: "Lezione di prova", durata: 60, obiettivi: ["Uno"], spiegazione: ["Testo"], passi: ["A", "B"], esercizi: { facile: "f", medio: "m", esperto: "e" }, compito: "Fai la prova", digcomp: [1], immagini: [], personale: true };
    ok(TD.validaLezione(lez).length === 0 && TD.validaLezione({ titolo: "" }).length >= 3, "editor: validazione delle lezioni");
    ok(TD.validaDomanda([0, "pc", "D?", "Sì", ["No", "Forse", "Mai"], ""]).length === 0 && TD.validaDomanda([0, "pc", "D?", "Sì", ["Sì", "No", "Forse"], ""]).length === 1, "editor: validazione delle domande");
    const n = TD.importaContenuti({ formato: "tutor-digitale-contenuti", lezioni: [lez, { id: "rotta" }], domande: [[0, "pc", "Domanda nuova di prova?", "Sì", ["No", "Forse", "Mai"], "Perché sì."], [0, "pc", TD.DOMANDE[0][2], "x", ["a", "b", "c"], ""]] });
    ok(n.lezioni === 1 && n.domande === 1, "editor: importazione filtra i contenuti non validi o doppi");
    ok(TD.LEZIONI.length === prima + 1 && TD.lezioniDi("pc", 1).some((l) => l.id === "my-prova") && TD.DOMANDE.length === primaD + 1, "editor: lezioni e domande proprie entrano nel programma");
    const exp = TD.esportaContenuti();
    ok(exp.lezioni.length === 1 && exp.domande.length === 1, "editor: esportazione");
    let rif = false; try { TD.importaContenuti({ formato: "altro" }); } catch (e) { rif = true; }
    ok(rif, "editor: un file estraneo deve essere rifiutato");
    TD.db.personali = { lezioni: [], domande: [] }; TD.applicaPersonali();
    ok(TD.LEZIONI.length === prima && TD.DOMANDE.length === primaD, "editor: togliendo i contenuti propri il programma torna come prima");
  }

  /* 16. schermate guida */
  TD.GUIDE.forEach((g) => {
    ok(g.passi.length >= 2, "guida " + g.id + ": servono almeno due passi");
    g.lezioni.forEach((id) => ok(!!TD.lezione(id), "guida " + g.id + ": lezione inesistente " + id));
    g.passi.forEach((x, i) => { const svg = TD.svgPasso(x[0], x[1], i + 1); ok(svg.includes("stroke-dasharray") && svg.startsWith("<svg"), "guida " + g.id + " passo " + (i + 1) + ": manca il segno su «" + x[1] + "» in " + x[0]); });
  });
  ok(TD.GUIDE.length > 0 && new Set(TD.GUIDE.map((g) => g.id)).size === TD.GUIDE.length, "guide: id unici");
  ok(TD.GUIDE.every((g) => TD.GUIDE_DISPOSITIVI.indexOf(g.dispositivo) >= 0), "guide: ogni dispositivo ha il suo filtro");
  TD.GUIDE_DISPOSITIVI.forEach((d) => ok(TD.GUIDE.some((g) => g.dispositivo === d), "guide: almeno una per «" + d + "»"));
  /* filtro per lezione: l'elenco si ricava dalle guide, non da un numero fisso */
  const lezioniConGuide = TD.LEZIONI.filter((l) => TD.guidePer(l).length > 0);
  ok(lezioniConGuide.length >= 5, "guide: poche lezioni con guide collegate: " + lezioniConGuide.length);
  ok(lezioniConGuide.every((l) => TD.guidePer(l).every((g) => g.lezioni.indexOf(l.id) >= 0)), "guide: il filtro per lezione pesca guide non collegate");
  ok(lezioniConGuide.every((l) => TD.guidePer(l).length < TD.GUIDE.length), "guide: una lezione le mostra tutte");
  {
    const g = TD.GUIDE[0];
    ok(TD.linkPasso(g.id, 2) === "#/guida/" + g.id + "/2", "guide: link al singolo passo");
    ok(TD.linkGuida("Smart TV", g.lezioni[0], "stampa").includes("cerca=stampa"), "guide: la ricerca resta nel link");
    const solo = TD.guidaHtml(g, false, { passo: 2 });
    ok(solo.includes("guida-solo") && solo.includes(g.passi[1][2].slice(0, 12)) && !solo.includes(TD.linkPasso(g.id, 1)), "guide: pagina del singolo passo");
    ok(TD.guidaHtml(g, false).includes(TD.linkPasso(g.id, 1)), "guide: ogni passo ha il suo link");
  }

  /* 13b. cruscotto del tutor (1.7.0) */
  {
    const dbP = { attestati: [], clienti: [
      { id: "p1", nome: "Anna", cognome: "Bianchi", stato: "attivo", completate: ["x"], compiti: [{ testo: "Foto", fatto: false, scadenza: "2026-11-01" }], quiz: [{ data: "2026-11-10", perc: 40 }],
        registro: [{ data: "2026-10-01", stato: "svolta", importo: 30, pagato: false, durata: 60 }, { data: "2026-12-01", stato: "pianificata", durata: 60 }] },
      { id: "p2", nome: "Bruno", cognome: "Neri", stato: "concluso", compiti: [{ testo: "Vecchio", fatto: false, scadenza: "2026-01-01" }] }
    ] };
    const pp = TD.prioritaTutor(dbP, "2026-11-23");
    ok(pp.length === 1 && pp[0].cliente.id === "p1" && pp[0].scaduti === 1 && pp[0].daIncassare === 30, "cruscotto: solo clienti attivi con priorità");
    ok(pp[0].flags.some((f) => f.tipo === "compiti") && pp[0].flags.some((f) => f.tipo === "fermo") && pp[0].flags.some((f) => f.tipo === "quiz") && pp[0].flags.some((f) => f.tipo === "incasso"), "cruscotto: compiti, fermo, quiz e incasso");
    ok(pp[0].prossimo && pp[0].prossimo.data === "2026-12-01", "cruscotto: prossimo incontro");
    ok(pp[0].peso >= 10, "cruscotto: priorità pesata");
  }

  /* 17. fattura elettronica (11) */
  {
    const F = TD.fattura;
    ok(F.ePiva("12345678903") && !F.ePiva("12345678901") && F.eCf("RSSMRA70A41H501X") && !F.eCf("RSSMRA70A41H501"), "fattura: controllo di partita IVA e codice fiscale");
    const prof = { nome: "Danilo D'Auria", cf: "DRADNL80A01H501U", piva: "12345678903", indirizzo: "Via Roma 1", cap: "00100", citta: "Roma", provincia: "RM", regimeFiscale: "RF19" };
    const cli = { tipo: "persona", nome: "Maria", cognome: "Rossi", cf: "RSSMRA70A41H501X", indirizzo: "Via Po 2", cap: "00198", citta: "Roma" };
    const f = F.xml(prof, cli, { numero: "12/2026", data: "2026-11-14", bolloAlCliente: true }, [{ voce: "Pacchetto 5 lezioni", qta: 1, prezzo: 135 }]);
    ok(f.nomeFile === "ITDRADNL80A01H501U_05KMK.xml", "fattura: nome del file e progressivo (" + f.nomeFile + ")");
    ok(f.xml.includes("<Natura>N2.2</Natura>") && f.xml.includes("<BolloVirtuale>SI</BolloVirtuale>") && f.xml.includes("<ImportoTotaleDocumento>137.00</ImportoTotaleDocumento>") && f.xml.includes("<CodiceDestinatario>0000000</CodiceDestinatario>") && f.xml.includes("<RegimeFiscale>RF19</RegimeFiscale>"), "fattura forfettaria: natura N2.2, bollo, totale");
    const fo = F.xml(Object.assign({}, prof, { regimeFiscale: "RF01" }), cli, { numero: "1/2026", data: "2026-11-14" }, [{ voce: "Lezione", qta: 2, prezzo: 50 }]);
    ok(fo.xml.includes("<AliquotaIVA>22.00</AliquotaIVA>") && fo.xml.includes("<Imposta>22.00</Imposta>") && fo.xml.includes("<ImportoTotaleDocumento>122.00</ImportoTotaleDocumento>") && !fo.xml.includes("DatiBollo"), "fattura ordinaria: IVA 22%");
    let manca = null; try { F.xml({ nome: "X" }, cli, { numero: "1/2026", data: "2026-11-14" }, [{ voce: "a", qta: 1, prezzo: 1 }]); } catch (e) { manca = e.mancanti; }
    ok(manca && manca.length >= 3, "fattura: senza partita IVA, codice fiscale e indirizzo non si genera");
    { const sx = F.xml(prof, Object.assign({}, cli, { cognome: "Rossi & <C>" }), { numero: "2/2026", data: "2026-11-14" }, [{ voce: "Voce & <prova>", qta: 1, prezzo: 1 }]).xml; ok(sx.includes("<Cognome>Rossi &amp; &lt;C&gt;</Cognome>") && sx.includes("Voce &amp; &lt;prova&gt;"), "fattura: caratteri speciali protetti"); }
  }

  /* 18. modalità aula (12) e canale cifrato */
  {
    const qz = TD.aula.domandePubbliche(TD.generaQuiz({ liv: "", dev: "tutti", n: 8, tipi: ["mc", "vf", "completa"], cumulativo: true }));
    ok(qz.length === 8 && qz.every((q) => q.giusta >= 0 && q.giusta < q.opzioni.length && q.opzioni.every((o) => typeof o === "string")), "aula: domande pronte per la TV");
    ok(TD.aula.punti(true, 0, 30000) === 1000 && TD.aula.punti(true, 30000, 30000) === 500 && TD.aula.punti(false, 1, 30000) === 0, "aula: punteggio veloce/lento");
    const cl = TD.aula.classifica({ a: { nome: "Ugo", punti: 900, giuste: 1 }, b: { nome: "Lia", punti: 1500, giuste: 2 } });
    ok(cl[0].nome === "Lia" && cl[1].nome === "Ugo", "aula: classifica");
    ok(JSON.stringify(TD.aula.distribuzione({ a: { scelta: 1 }, b: { scelta: 1 }, c: { scelta: 3 } }, 4)) === "[0,2,0,1]", "aula: distribuzione delle risposte");
    const R = TD.relay._test;
    const pk = R.publish("tutordigitale/v1/abc", new Uint8Array(300));
    const lett = R.leggiPacchetti(new Uint8Array([...pk, ...pk.slice(0, 10)]));
    ok(lett.pacchetti.length === 1 && lett.pacchetti[0].tipo === 3 && lett.resto.length === 10, "canale: pacchetti MQTT spezzati ricomposti");
    const k1 = await R.chiaveAes(TD.relay.nuovaChiave()), k2 = await R.chiaveAes(TD.relay.nuovaChiave());
    const cif = await R.cifra(k1, { t: "ciao", x: "àè" });
    ok((await R.decifra(k1, cif)).x === "àè", "canale: cifratura e decifratura");
    let altra = false; try { await R.decifra(k2, cif); } catch (e) { altra = true; }
    ok(altra, "canale: con un'altra chiave il messaggio è illeggibile");
    /* stessa stanza = stesso broker: il nome della stanza porta l'indice scelto dal monitor */
    const st1 = TD.relay.nuovaStanza(1);
    ok(/^b1-[a-z0-9]{12}$/.test(st1) && /^[a-z0-9]{12}$/.test(TD.relay.nuovaStanza()), "canale: la stanza può portare il broker scelto");
    ok(TD.relay.indiceStanza("b2-abcdefghjkmn") === 2 && TD.relay.indiceStanza("b9-abcdefghjkmn") === -1 && TD.relay.indiceStanza("abcdefghjkmn") === -1, "canale: il broker si legge dalla stanza solo se valido");
    const ordineB = TD.relay.ordineBroker(st1);
    ok(ordineB[0] === TD.relay.BROKER[1] && ordineB[1] === TD.relay.BROKER[2] && ordineB[2] === TD.relay.BROKER[0], "canale: il broker della stanza è il primo, poi gli altri a giro");
    ok(JSON.stringify(TD.relay.ordineBroker("abcdefghjkmn")) === JSON.stringify(TD.relay.BROKER), "canale: senza broker nella stanza resta l'ordine di sempre");
    const srcAula = leggi("assets/js/aula.js");
    ok(srcAula.includes("scelta = await TD.relay.scegli();") && srcAula.includes("H.stanza = TD.relay.nuovaStanza(scelta.indice);"), "aula: il monitor sceglie il broker e lo scrive nella stanza");
    ok(TD.relay.ordineBroker("b1-abcdefghjkmn", 2)[0] === TD.relay.BROKER[2] && TD.relay.ordineBroker("senza-prefisso", 9).length === 3 && TD.relay.ordineBroker("senza-prefisso", 9)[0] === TD.relay.BROKER[0], "canale: l'indice nel link ha la precedenza, ma solo se valido");
    const linkQr = TD.aula.link("b2-abcdefghjkmn", "chiave-prova", 2);
    ok(linkQr === "https://danilodauria.github.io/tutor-digitale/allievo/#/aula?s=b2-abcdefghjkmn&k=chiave-prova&b=2", "aula: il link del QR porta il broker scelto (" + linkQr + ")");
    ok(TD.aula.link("s1", "k1", -1).indexOf("&b=") < 0 && TD.aula.link("s1", "k1", "x").indexOf("&b=") < 0, "aula: senza un broker valido il link resta senza b");
    ok(TD.aula.brokerLink({ b: "1" }) === 1 && TD.aula.brokerLink({ b: "2" }) === 2 && TD.aula.brokerLink({ b: "9" }) === -1 && TD.aula.brokerLink({}) === -1, "aula: dal link si legge il broker solo se valido");
    ok(srcAula.includes("H.broker = scelta.indice") && srcAula.includes("TD.aula.link(H.stanza, H.chiave, H.broker)"), "aula: il monitor passa il suo broker al link");
    ok(srcAula.includes("In attesa del monitor") && srcAula.includes("Il monitor non risponde") && srcAula.includes("ATTESA_MONITOR = 8000"), "aula: il telefono aspetta il primo stato prima di dire «Ci sei»");
    ok(srcAula.includes("else if (!st)") && srcAula.includes("else if (st.fase === \"attesa\")"), "aula: «Ci sei» compare solo quando arriva lo stato del monitor");
    ok(typeof TD.aula.canaleDiverso === "function" && TD.aula.canaleDiverso(TD.relay.BROKER[1], TD.relay.BROKER[0]) === true && TD.aula.canaleDiverso(TD.relay.BROKER[1], TD.relay.BROKER[1]) === false && TD.aula.canaleDiverso("", TD.relay.BROKER[0]) === false, "aula: il telefono riconosce un canale diverso da quello della stanza");
    ok(srcAula.includes("Sei su un altro canale") && srcAula.includes("id=\"gRiprova\"") && srcAula.indexOf("Sei su un altro canale") < srcAula.indexOf("else if (st.fase === \"attesa\")"), "aula: sul canale sbagliato avvisa e propone Riprova prima di mostrare «Ci sei»");
    const ramoCanale = srcAula.indexOf("TD.aula.canaleDiverso(brokerAtteso(), G.canale.broker)");
    ok(ramoCanale > 0 && ramoCanale < srcAula.indexOf("else if (G.attesaPosto)") && ramoCanale < srcAula.indexOf("else if (!st)"), "aula: l'avviso di canale diverso viene prima di attesa e di qualsiasi stato");
    ok(TD.aula.brokerSuccessivo(0) === 1 && TD.aula.brokerSuccessivo(TD.relay.BROKER.length - 1) === 0 && TD.aula.brokerSuccessivo(-1) === -1 && TD.aula.brokerSuccessivo(9) === -1, "aula: dopo il timeout il tentativo riparte dal broker successivo");
    ok(srcAula.includes("const daTimeout = G.monitorAssente") && srcAula.includes("if (daTimeout) G.avvio = TD.aula.brokerSuccessivo(base)") && srcAula.includes("indice: avvio >= 0 ? avvio : (G.b >= 0 ? G.b : undefined)"), "aula: Riprova dopo il timeout usa l'indice di avvio successivo");
    /* quiz dal telefono: una sola persona, riepilogo e trasmissione sullo schermo */
    const rs = TD.aula.riepilogoSolo({ g1: { nome: "Piero", punti: 780, giuste: 6 } }, 8);
    ok(rs && rs.perc === 75 && rs.totale === 8 && rs.nome === "Piero", "aula: riepilogo del quiz individuale");
    /* chi chiude il telefono non deve tenere occupato il posto per sempre */
    ok(JSON.stringify(TD.aula.scaduti({ a: { visto: 1000 }, b: { visto: 9000 } }, 10000, 5000)) === '["a"]', "aula: chi non si annuncia più libera il posto");
    ok(TD.aula.scaduti({ a: { visto: 9500 } }, 10000, 5000).length === 0, "aula: chi si è appena annunciato resta collegato");
    ok(TD.aula.riepilogoSolo({}, 8) === null, "aula: senza partecipanti non c'è riepilogo");
    ok(TD.aula.maxPartecipanti(true, "1") === 1 && TD.aula.maxPartecipanti(true, 1) === 1 && TD.aula.maxPartecipanti(true, "4") === 4 && TD.aula.maxPartecipanti(true, "99") === 4 && TD.aula.maxPartecipanti(false, "4") === 200, "aula: limite di partecipanti (quiz dal telefono 1 o 4, aula senza limite)");
    const ind = TD.trasmissione.indirizzo("https://esempio.test/tutor-digitale/", "stanza1", "chiave1");
    ok(ind === "https://esempio.test/tutor-digitale/schermo/index.html#/schermo?s=stanza1&k=chiave1", "trasmissione: indirizzo dello schermo (" + ind + ")");
    const indA = TD.trasmissione.indirizzo("https://esempio.test/tutor-digitale/allievo/", "s2", "k2");
    ok(indA.indexOf("/tutor-digitale/schermo/index.html#/schermo?s=s2&k=k2") > 0, "trasmissione: dall'app Allievo si usa la cartella giusta (" + indA + ")");
    ok(TD.trasmissione.finestra.constructor.name === "Function", "trasmissione: la finestra si apre in modo sincrono, dentro il clic");
    ok(TD.trasmissione.dispositivo.constructor.name === "AsyncFunction", "trasmissione: il selettore dei dispositivi è un'azione separata che può attendere");
    ok(/<meta http-equiv="Content-Security-Policy"/.test(leggi("schermo/index.html")), "schermo: la pagina grande ha la Content-Security-Policy");
  }

  /* 18b. Segni e voce: comunicatore a frasi e video in lingua dei segni */
  {
    ok(TD.segni.frase(["Sì", " Grazie "]) === "Sì Grazie.", "segni: la frase mette in fila le scelte");
    ok(TD.segni.frase([]) === "" && TD.segni.frase(["Non ho capito?"]) === "Non ho capito?", "segni: frase vuota e punteggiatura");
    ok(TD.segni.durata(65) === "1:05" && TD.segni.durata(5) === "0:05" && TD.segni.durata(-3) === "0:00", "segni: durata dei video");
    ok(TD.segni.nomeVideo("LIS · Come accendere il PC", "video/webm") === "lis-come-accendere-il-pc.webm", "segni: nome del file video (" + TD.segni.nomeVideo("LIS · Come accendere il PC", "video/webm") + ")");
    ok(TD.segni.nomeVideo("", "video/mp4") === "video-lis.mp4", "segni: nome del file di riserva");
    const vv = [{ titolo: "Accendere il computer", lezioneNome: "Primi passi" }, { titolo: "Spegnere", lezioneNome: "Sicurezza" }];
    ok(TD.segni.cerca(vv, "computer").length === 1 && TD.segni.cerca(vv, "SICUREZZA").length === 1 && TD.segni.cerca(vv, "").length === 2, "segni: ricerca tra i video");
    ok(TD.SEGNI.categorie.length >= 5 && TD.SEGNI.categorie.every((c) => c.voci.length >= 5 && c.voci.every((v) => v.t && v.t.length > 3 && v.e)), "segni: frasi pronte per il comunicatore");
    ok(TD.SEGNI.rapide.some((v) => v.t === "Sì") && TD.SEGNI.rapide.some((v) => v.t === "No"), "segni: risposte rapide sì e no");
  }

  /* 26. chiusura del corso e attestati nell'app Allievo (61 e 62) */
  {
    const lez1 = TD.LEZIONI[0], lez2 = TD.LEZIONI[1];
    const cC = {
      id: "corso-uno", tipo: "ente", ragione: "Ente Prova", referente: "Sig.ra Bianchi",
      partecipanti: [{ id: "x", nome: "Anna Corso" }, { id: "y", nome: "Bruno Corso" }],
      registro: [
        { data: "2026-02-02", stato: "svolta", durata: 120, presenti: ["x"], argomenti: [lez1.id] },
        { data: "2026-02-09", stato: "svolta", durata: 60, presenti: ["x", "y"], argomenti: [lez2.id] },
        { data: "2026-03-02", stato: "pianificata", durata: 60, presenti: ["x", "y"] }
      ],
      completate: [lez1.id, lez2.id],
      quiz: [{ partecipante: "x", data: "2026-02-10", perc: 80 }],
      liberatoria: { firmata: true }
    };
    const chk = TD.checklistCorso(cC);
    const testi = chk.voci.map((v) => v.testo).join(" | ");
    ok(chk.voci.length > 0 && chk.avvisi > 0 && testi.includes("Bruno Corso: nessun quiz") && testi.includes("incontro pianificato da chiudere"), "chiusura corso: la checklist segnala quiz mancante e incontro da chiudere");
    ok(testi.includes("Anna Corso: attestato da rilasciare") && !testi.includes("Liberatoria non firmata"), "chiusura corso: attestato mancante segnalato, liberatoria firmata non segnalata");
    ok(chk.ore === 3 && chk.incontri === 2 && chk.emessi === 0, "chiusura corso: ore e incontri escludono le lezioni pianificate");
    const rel = TD.relazioneCorso(cC);
    ok(rel.ore === 3 && rel.incontri === 2 && rel.dal === "2026-02-02" && rel.al === "2026-02-09" && rel.persone.length === 2, "relazione: periodo, ore, incontri e persone dal registro");
    ok(rel.presenze === 3 && rel.possibili === 4 && rel.quiz === 80, "relazione: presenze effettive e media dei quiz senza inventare dati");
    ok(rel.argomenti.indexOf(lez1.titolo) >= 0 && rel.argomenti.indexOf(lez2.titolo) >= 0, "relazione: l'attività svolta elenca le lezioni del registro");
    ok(rel.controlli.some((t) => t.includes("nessun quiz")) && rel.controlli.some((t) => t.includes("attestato da rilasciare")), "relazione: i punti da controllare vengono dalla checklist");
    const senzaQuiz = TD.relazioneCorso({ id: "v", nome: "Solo", registro: [{ data: "2026-02-02", stato: "svolta", durata: 60, presenti: [] }] });
    ok(senzaQuiz.quiz === null && senzaQuiz.persone.length === 1 && senzaQuiz.persone[0].nome === "Solo", "relazione: senza quiz la media resta vuota, non zero");
    const dosX = TD.dossierPartecipante(cC, cC.partecipanti[0]);
    const dosY = TD.dossierPartecipante(cC, cC.partecipanti[1]);
    ok(dosX.ore === 3 && dosX.incontri === 2 && dosX.quiz === 80 && dosX.dal === "2026-02-02", "dossier: ore, incontri e quiz della persona");
    ok(dosX.argomenti.length === 2 && dosY.argomenti.length === 1 && dosY.argomenti[0] === lez2.titolo, "dossier: gli argomenti seguono le presenze della persona");
    ok(dosX.competenze.length > 0 && dosX.attestato === null, "dossier: competenze dalle lezioni e nessun attestato inventato");
    const primaC = TD.db.attestati.slice();
    const aVecchio = { codice: "TD-2026-0300-0", cliente: cC.id, partecipante: "x", intestatario: "Anna Corso", data: "2026-03-01", livello: "Base", ore: 3, titolo: "Corso di prova", verifica: "https://danilodauria.github.io/tutor-digitale/verifica/#a=abc", tutor: "Danilo", revocato: { data: "2026-03-05", motivo: "Refuso", nuovo: "TD-2026-0301-1" } };
    TD.db.attestati.push(aVecchio, { codice: "TD-2026-0302-2", cliente: "altro-cliente", partecipante: "x", intestatario: "Anna Corso", data: "2026-03-01" });
    const listaX = TD.attestatiPerAllievo(cC, "x");
    const listaY = TD.attestatiPerAllievo(cC, "y");
    ok(listaX.length === 1 && listaY.length === 0, "app Allievo: ogni persona riceve solo i propri attestati");
    ok(listaX[0].codice === aVecchio.codice && listaX[0].revocato.nuovo === "TD-2026-0301-1" && listaX[0].intestatario === undefined, "app Allievo: codice, stato annullato e nuovo codice, senza nomi");
    ok(TD.attestatiPerAllievo(cC, "").length === 0, "app Allievo: il kit del gruppo senza partecipante scelto non porta attestati altrui");
    const cSolo = { id: "solo-uno", tipo: "cliente", nome: "Mario", cognome: "Solo", partecipanti: [] };
    const primaSolo = TD.db.attestati.slice();
    TD.db.attestati.push({ codice: "TD-2026-0310-0", cliente: cSolo.id, intestatario: "Mario Solo", data: "2026-03-01" },
      { codice: "TD-2026-0311-1", cliente: cSolo.id, intestatario: "Altra Persona", data: "2026-03-01" });
    const listaSolo = TD.attestatiPerAllievo(cSolo, "");
    ok(listaSolo.length === 1 && listaSolo[0].codice === "TD-2026-0310-0", "app Allievo: per la persona singola il kit senza partecipante porta solo il suo attestato");
    TD.db.attestati = primaSolo;
    const dopoRevoca = S.unisciAttestati([Object.assign({}, aVecchio, { revocato: { data: "2026-03-05", motivo: "Refuso", nuovo: "" } })], listaX);
    ok(dopoRevoca.length === 1 && dopoRevoca[0].revocato.nuovo === "", "app Allievo: un nuovo kit aggiorna lo stato dello stesso codice");
    ok(S.unisciAttestati([], listaX).length === 1, "app Allievo: senza attestati nel kit resta l'elenco già salvato (offline)");
    const sporco = S.attestatoSicuro({ codice: "non-valido", verifica: "javascript:alert(1)" });
    const sano = S.attestatoSicuro({ codice: "TD-2026-0400-4", verifica: "javascript:alert(1)", ore: "-5", revocato: { data: "ieri", nuovo: "x" } });
    ok(sporco === null && sano && sano.verifica === "" && sano.ore === 0 && sano.revocato.data === "" && sano.revocato.nuovo === "", "app Allievo: codici e link pericolosi scartati, valori ripuliti");
    const dosRev = TD.dossierPartecipante(cC, cC.partecipanti[0]);
    ok(dosRev.attestato && dosRev.attestato.stato === "annullato" && dosRev.attestato.nuovo === "TD-2026-0301-1", "dossier: l'attestato annullato è indicato come tale, con il nuovo codice");
    TD.db.attestati = primaC;
    const docC = leggi("assets/js/views-documenti.js");
    ok(docC.includes('TD.rotta("/chiudi-corso/:id"') && docC.includes("TD.checklistCorso") && docC.includes("Documento per l") && docC.includes("Dossier per partecipante") && docC.includes("Scarica tutti i dossier"), "chiusura corso: schermata con checklist, documento per l'ente e dossier");
    ok(docC.includes("TD.relazioneCorso") && docC.includes("TD.dossierPartecipante") && docC.includes("Relazione di fine corso") && docC.includes("Registro delle presenze"), "chiusura corso: relazione e registro nel PDF dell'ente");
    ok(leggi("assets/js/views-clienti.js").includes("#/chiudi-corso/") && leggi("assets/js/views-clienti.js").includes("Chiudi il corso"), "chiusura corso: il pulsante è nella scheda cliente");
    ok(leggi("assets/js/views-allievi.js").includes("attestati: TD.attestatiPerAllievo"), "app Allievo: il kit porta gli attestati");
    const appA = leggi("assets/js/app-allievo.js");
    ok(appA.includes("unisciAttestati") && appA.includes('TD.rotta("/attestati"') && appA.includes('TD.rotta("/attestato/:codice"') && appA.includes("TD.qr.svg") && appA.includes("annullato"), "app Allievo: elenco, dettaglio con QR e stato annullato");
    ok(appA.includes("I miei attestati") && appA.includes("#/attestati") && appA.includes("attestati.length"), "app Allievo: gli attestati sono in home e nel profilo");
  }

  /* 28. PDF di fine corso: pagine piene, testi e tabelle senza sovrapposizioni */
  {
    function misuraTesto(font, testo) {
      const size = Number((String(font).match(/(\d+(?:\.\d+)?)px/) || [])[1] || 30);
      const grassetto = /\b(600|700|800|900)\b/.test(String(font));
      let w = 0;
      for (const ch of String(testo)) {
        let f = 0.55;
        if (ch === " ") f = 0.31;
        else if (/[A-ZÀÁÈÉÌÍÒÓÙÚ]/.test(ch)) f = 0.69;
        else if (/[0-9]/.test(ch)) f = 0.62;
        else if (/[.,:;'!|ilI]/.test(ch)) f = 0.3;
        if (grassetto) f += 0.025;
        w += f * size;
      }
      return { w: w, asc: size * 0.8, desc: size * 0.22, size: size };
    }
    function contestoFinto(cv) {
      const st = { font: "400 30px sans-serif", fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, textAlign: "left", textBaseline: "alphabetic" };
      const ops = [];
      let punti = [];
      const x = {
        get font() { return st.font; }, set font(v) { st.font = String(v); },
        get fillStyle() { return st.fillStyle; }, set fillStyle(v) { st.fillStyle = String(v); },
        get strokeStyle() { return st.strokeStyle; }, set strokeStyle(v) { st.strokeStyle = String(v); },
        get lineWidth() { return st.lineWidth; }, set lineWidth(v) { st.lineWidth = Number(v); },
        get textAlign() { return st.textAlign; }, set textAlign(v) { st.textAlign = String(v); },
        get textBaseline() { return st.textBaseline; }, set textBaseline(v) { st.textBaseline = String(v); },
        save() {}, restore() {},
        fillRect(px, py, pw, ph) {
          if (pw >= cv.width && ph >= cv.height && st.fillStyle.toLowerCase() === "#ffffff") return;
          ops.push({ tipo: "rect", x: px, y: py, w: pw, h: ph, colore: st.fillStyle, pieno: true });
        },
        strokeRect(px, py, pw, ph) { ops.push({ tipo: "rect", x: px, y: py, w: pw, h: ph, colore: st.strokeStyle, pieno: false }); },
        fillText(testo, px, py) {
          const dim = misuraTesto(st.font, testo);
          let sx = px;
          if (st.textAlign === "center") sx = px - dim.w / 2;
          else if (st.textAlign === "right") sx = px - dim.w;
          ops.push({ tipo: "testo", testo: String(testo), x: sx, y: py - dim.asc, w: dim.w, h: dim.asc + dim.desc, base: py, size: dim.size });
        },
        measureText(testo) { return { width: misuraTesto(st.font, testo).w }; },
        beginPath() { punti = []; },
        moveTo(px, py) { punti.push([px, py]); },
        lineTo(px, py) { punti.push([px, py]); },
        closePath() {},
        stroke() {
          for (let i = 1; i < punti.length; i++) ops.push({ tipo: "linea", x1: punti[i - 1][0], y1: punti[i - 1][1], x2: punti[i][0], y2: punti[i][1], colore: st.strokeStyle });
          punti = [];
        },
        drawImage() {}, fill() {}, clearRect() {}
      };
      return { x: x, ops: ops };
    }
    function canvasFinto() {
      const c = { width: 0, height: 0, _x: null, _ops: null };
      c.getContext = function () { if (!c._x) { const r = contestoFinto(c); c._x = r.x; c._ops = r.ops; } return c._x; };
      c.toDataURL = function (tipo, q) {
        const quanti = c._ops || [];
        let peso = 0;
        quanti.forEach(function (o) { peso += o.tipo === "testo" ? o.testo.length * 260 : (o.tipo === "rect" ? Math.min(40000, o.w * o.h / 4) : 80); });
        const len = Math.max(1200, Math.min(300000, Math.round(peso * 0.25) + (q && q < 1 ? 3000 : 6000)));
        const b = Buffer.alloc(len, 32);
        b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0;
        b[4] = 0x00; b[5] = 0x10; b.write("JFIF", 6, "ascii"); b[len - 2] = 0xff; b[len - 1] = 0xd9;
        return "data:image/jpeg;base64," + b.toString("base64");
      };
      return c;
    }
    function disegnaDocumento(fn) {
      const vero = ctx.document.createElement;
      ctx.document.createElement = function (tag) { return tag === "canvas" ? canvasFinto() : vero.call(ctx.document, tag); };
      try { return fn(); } finally { ctx.document.createElement = vero; }
    }
    function controllaPagine(nome, canvases) {
      canvases.forEach(function (cv, i) {
        const ops = cv._ops || [], W = cv.width, H = cv.height, etichetta = nome + " pagina " + (i + 1);
        const testi = ops.filter(function (o) { return o.tipo === "testo"; });
        const corpo = testi.filter(function (t) { return t.base > (i === 0 ? 350 : 110) && t.base < H - 120; });
        const areaCorpo = corpo.reduce(function (s, t) { return s + t.w * t.h; }, 0);
        ok(corpo.length >= 2 && areaCorpo > 2500, etichetta + ": pagina non vuota (" + corpo.length + " testi, area " + Math.round(areaCorpo) + ")");
        const fuoriMargine = [], accavallati = [];
        testi.forEach(function (t) {
          if (t.x < 129 || t.x + t.w > W - 129 || t.y < 15 || t.y + t.h > H - 15) fuoriMargine.push(t.testo.slice(0, 24));
        });
        for (let a = 0; a < testi.length; a++) for (let b = a + 1; b < testi.length; b++) {
          const t1 = testi[a], t2 = testi[b];
          const ox = Math.min(t1.x + t1.w, t2.x + t2.w) - Math.max(t1.x, t2.x);
          const oy = Math.min(t1.y + t1.h, t2.y + t2.h) - Math.max(t1.y, t2.y);
          if (ox > 1.5 && oy > 1.5) accavallati.push(t1.testo.slice(0, 18) + " / " + t2.testo.slice(0, 18));
        }
        const linee = ops.filter(function (o) { return o.tipo === "linea"; });
        const attraversati = [];
        linee.forEach(function (l) {
          const oriz = Math.abs(l.y1 - l.y2) < 0.5;
          testi.forEach(function (t) {
            if (oriz) {
              const y = l.y1;
              if (y > t.y + 1.5 && y < t.y + t.h - 1.5 && Math.min(l.x1, l.x2) < t.x + t.w - 1.5 && Math.max(l.x1, l.x2) > t.x + 1.5) attraversati.push(t.testo.slice(0, 20));
            } else if (Math.abs(l.x1 - l.x2) < 0.5) {
              const xx = l.x1;
              if (xx > t.x + 1.5 && xx < t.x + t.w - 1.5 && Math.min(l.y1, l.y2) < t.y + t.h - 1.5 && Math.max(l.y1, l.y2) > t.y + 1.5) attraversati.push(t.testo.slice(0, 20));
            }
          });
        });
        const sfondi = ops.filter(function (o) { return o.tipo === "rect" && o.pieno && o.w < W && o.h < H; });
        const fuoriTabelle = [];
        sfondi.forEach(function (r) {
          testi.forEach(function (t) {
            const ox = Math.min(t.x + t.w, r.x + r.w) - Math.max(t.x, r.x);
            const oy = Math.min(t.y + t.h, r.y + r.h) - Math.max(t.y, r.y);
            if (ox > 1 && oy > 1) {
              const dentro = t.x >= r.x - 1.5 && t.x + t.w <= r.x + r.w + 1.5 && t.y >= r.y - 1.5 && t.y + t.h <= r.y + r.h + 1.5;
              if (!dentro && r.w * r.h < W * H * 0.2) fuoriTabelle.push(t.testo.slice(0, 20));
            }
          });
        });
        ok(fuoriMargine.length === 0, etichetta + ": testi dentro i margini" + (fuoriMargine.length ? " (" + fuoriMargine.join(", ") + ")" : ""));
        ok(accavallati.length === 0, etichetta + ": nessun testo sopra un altro" + (accavallati.length ? " (" + accavallati.slice(0, 3).join("; ") + ")" : ""));
        ok(attraversati.length === 0, etichetta + ": nessun testo attraversa righe o tabelle" + (attraversati.length ? " (" + attraversati.slice(0, 3).join("; ") + ")" : ""));
        ok(fuoriTabelle.length === 0, etichetta + ": il testo resta dentro le righe della tabella" + (fuoriTabelle.length ? " (" + fuoriTabelle.slice(0, 3).join("; ") + ")" : ""));
      });
    }
    async function controllaPdf(nome, blob, canvases) {
      const buf = Buffer.from(await blob.arrayBuffer());
      const s = buf.toString("latin1");
      const n = canvases.length;
      ok(s.startsWith("%PDF-1.4") && /%%EOF\s*$/.test(s), nome + ": il PDF si apre e si chiude come PDF 1.4");
      ok(new RegExp("/Count " + n + "\\b").test(s) && (s.match(/\/Type \/Page /g) || []).length === n, nome + ": il PDF contiene " + n + " pagine");
      const sx = s.match(/startxref\s+(\d+)\s+%%EOF/);
      let xrefOk = false;
      if (sx) {
        const off = Number(sx[1]);
        xrefOk = s.slice(off, off + 4) === "xref";
        const blocco = s.slice(off).split("trailer")[0].trim().split("\n");
        const tot = Number((blocco[1] || "").split(" ")[1]);
        if (xrefOk && tot === 4 + n * 3) {
          for (let i = 1; i < tot; i++) {
            const o = Number((blocco[2 + i] || "").slice(0, 10));
            if (!s.startsWith(i + " 0 obj", o)) xrefOk = false;
          }
        } else xrefOk = false;
      }
      ok(xrefOk, nome + ": l'indice del PDF punta a ogni oggetto");
      let imgOk = true, paginePiene = true, pgOk = 0;
      for (let i = 0; i < n; i++) {
        const p = 4 + i * 3;
        const cont = s.slice(s.indexOf(p + 1 + " 0 obj"), s.indexOf(p + 2 + " 0 obj"));
        if (cont.indexOf("/Im" + i + " Do") < 0) imgOk = false;
        const inizio = s.indexOf(p + 2 + " 0 obj");
        const m = s.slice(inizio).match(/^\d+ 0 obj\n<< \/Type \/XObject \/Subtype \/Image \/Width (\d+) \/Height (\d+) \/ColorSpace \/DeviceRGB \/BitsPerComponent 8 \/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/);
        if (!m) { imgOk = false; continue; }
        const len = Number(m[3]), da = inizio + m[0].length, jpg = buf.subarray(da, da + len);
        const jpgOk = jpg[0] === 0xff && jpg[1] === 0xd8 && jpg[len - 2] === 0xff && jpg[len - 1] === 0xd9 && len > 3000;
        if (!jpgOk || Number(m[1]) !== canvases[i].width || Number(m[2]) !== canvases[i].height) imgOk = false; else pgOk++;
        if (len <= 3000) paginePiene = false;
        if (s.slice(da + len, da + len + 10) !== "\nendstream") imgOk = false;
      }
      ok(imgOk && pgOk === n, nome + ": ogni pagina ha la sua immagine completa e piena");
      ok(paginePiene, nome + ": nessuna pagina del PDF è vuota");
    }
    const profPrima = TD.db.profilo, attPrima = TD.db.attestati;
    TD.db.profilo = { nome: "Danilo D'Auria", qualifica: "Formatore digitale", email: "danilo@example.org", telefono: "333 1234567", piva: "IT01234567890" };
    TD.db.attestati = [{ codice: "TD-2026-0900-3", cliente: "corso-pdf", partecipante: "p0", intestatario: "Alessandra Maria Francesca Di Sant'Agostino", data: "2026-04-10", livello: "Base", ore: 12, titolo: "Corso" }];
    const nomiLunghi = ["Alessandra Maria Francesca Di Sant'Agostino", "Giovanni Battista Della Porta", "Maria Grazia De Luca", "Francesco Saverio Esposito", "Anna Chiara Lombardi"];
    const persone = nomiLunghi.map(function (nome, i) { return { id: "p" + i, nome: nome }; });
    const registro = [];
    for (let i = 0; i < 16; i++) {
      const l1 = TD.LEZIONI[(i * 2) % TD.LEZIONI.length], l2 = TD.LEZIONI[(i * 2 + 1) % TD.LEZIONI.length];
      registro.push({ data: "2026-" + String(1 + Math.floor(i / 4)).padStart(2, "0") + "-" + String(5 + (i % 4) * 7).padStart(2, "0"), stato: "svolta", durata: i % 3 === 0 ? 120 : 60, presenti: persone.filter(function (_, k) { return k !== i % 5; }).map(function (p) { return p.id; }), argomenti: [l1.id, l2.id] });
    }
    const corso = {
      id: "corso-pdf", tipo: "ente", ragione: "Associazione Culturale Il Girasole di Monteriggioni", referente: "Dott.ssa Elisabetta Maria Francesca Conti",
      partecipanti: persone, registro: registro, completate: TD.LEZIONI.slice(0, 12).map(function (l) { return l.id; }),
      quiz: persone.map(function (p, i) { return { partecipante: p.id, data: "2026-04-01", perc: 70 + i * 5 }; }), liberatoria: { firmata: true }
    };
    const ente = disegnaDocumento(function () { return TD.documentoEnte(corso, TD.relazioneCorso(corso), null); });
    ok(ente.length >= 3, "PDF ente: con 5 partecipanti e 16 incontri servono più pagine (" + ente.length + ")");
    controllaPagine("PDF ente", ente);
    await controllaPdf("PDF ente", TD.pdfDaCanvas(ente, { titolo: "Chiusura del corso" }), ente);
    const dossier = disegnaDocumento(function () { return TD.documentoDossier(corso, TD.dossierPartecipante(corso, persone[0]), null); });
    controllaPagine("PDF dossier", dossier);
    await controllaPdf("PDF dossier", TD.pdfDaCanvas(dossier, { titolo: "Dossier" }), dossier);
    const tutti = [];
    persone.forEach(function (p) {
      const pagineDos = disegnaDocumento(function () { return TD.documentoDossier(corso, TD.dossierPartecipante(corso, p), null); });
      controllaPagine("PDF dossier " + p.nome.split(" ")[0], pagineDos);
      tutti.push.apply(tutti, pagineDos);
    });
    ok(tutti.length >= persone.length, "PDF dossier del corso: una o più pagine per ogni partecipante (" + tutti.length + ")");
    await controllaPdf("PDF dossier del corso", TD.pdfDaCanvas(tutti, { titolo: "Dossier del corso", leggero: true }), tutti);
    TD.db.profilo = profPrima; TD.db.attestati = attPrima;
    const docPdfSrc = leggi("assets/js/views-documenti.js");
    ok(docPdfSrc.includes("TD.documentoEnte = documentoEnte") && docPdfSrc.includes("TD.documentoDossier = documentoDossier"), "chiusura corso: i generatori dei PDF sono esposti alle verifiche che aprono i PDF");
  }

  /* 27. archivio cifrato con blocco automatico (38) */
  {
    const chiave = TD.CHIAVE, chiaveCifrata = chiave + ":cifrato";
    const primoDb = TD.db, primoRaw = store[chiave];
    TD.db = JSON.parse(JSON.stringify(primoDb));
    TD.db.clienti = (TD.db.clienti || []).concat([{ id: "seg1", nome: "Maria", cognome: "Riservata" }]);
    TD.db.impostazioni = Object.assign({}, TD.db.impostazioni);
    delete store[chiave]; delete store[chiaveCifrata];
    await TD.attivaArchivioCifrato("lampada-fiume-ottobre", 5);
    ok(TD.archivioAttivo() && !TD.archivioBloccato(), "archivio cifrato: protezione attiva e archivio aperto");
    ok(!ctx.localStorage.getItem(chiave), "archivio cifrato: la copia in chiaro viene tolta dal browser");
    const busta1 = ctx.localStorage.getItem(chiaveCifrata);
    ok(!!busta1 && JSON.parse(busta1).formato === "tutor-digitale-archivio" && busta1.indexOf("Riservata") < 0, "archivio cifrato: busta cifrata senza nomi in chiaro");
    ok(JSON.parse(busta1).kdf.giri >= 300000 && JSON.parse(busta1).kdf.sale && JSON.parse(busta1).cifra.iv, "archivio cifrato: PBKDF2, sale e IV presenti");
    TD.db.clienti.push({ id: "seg2", nome: "Luca" });
    ok(TD.salva() === true, "archivio cifrato: il salvataggio è accettato mentre è aperto");
    await TD.attendiSalvataggio();
    const busta2 = ctx.localStorage.getItem(chiaveCifrata);
    ok(busta2 !== busta1 && busta2.indexOf("Luca") < 0, "archivio cifrato: ogni salvataggio riscrive la busta senza nomi");
    ok(TD.minutiBlocco() === 5, "archivio cifrato: blocco predefinito dopo 5 minuti");
    TD.impostaMinutiBlocco(10); await TD.attendiSalvataggio();
    ok(TD.minutiBlocco() === 10 && ctx.localStorage.getItem(chiave + ":minuti") === "10", "archivio cifrato: i minuti di blocco si salvano anche fuori dalla busta");
    ok(TD.controllaBlocco() === false, "archivio cifrato: non si blocca subito dopo l'uso");
    await TD.bloccaArchivio();
    ok(TD.archivioBloccato() && TD.db.clienti.length === 0, "archivio cifrato: il blocco toglie i dati dalla memoria");
    const bustaBloccata = ctx.localStorage.getItem(chiaveCifrata);
    ok(TD.salva() === false && ctx.localStorage.getItem(chiaveCifrata) === bustaBloccata, "archivio cifrato: da bloccato non scrive e non cancella la busta");
    let rifiutata = false;
    try { await TD.sbloccaArchivio("password-sbagliata"); } catch (e) { rifiutata = true; }
    ok(rifiutata && TD.archivioBloccato(), "archivio cifrato: la password sbagliata non apre l'archivio");
    await TD.sbloccaArchivio("lampada-fiume-ottobre");
    ok(!TD.archivioBloccato() && TD.db.clienti.some((c) => c.id === "seg2"), "archivio cifrato: la password giusta riapre tutti i dati");
    const cif = await S.cifraBackup("backup-frase-2026", TD.db);
    ok(S.eBackupCifrato(cif) && JSON.stringify(cif).indexOf("Riservata") < 0, "archivio cifrato: il backup cifrato funziona con l'archivio protetto");
    const riaperto = await S.decifraBackup("backup-frase-2026", cif);
    ok(riaperto.clienti.length === TD.db.clienti.length && riaperto.clienti.some((c) => c.id === "seg2"), "archivio cifrato: il backup riapre gli stessi dati");
    const altro = JSON.parse(JSON.stringify(TD.db));
    altro.clienti.push({ id: "seg3", nome: "Sara", _m: Date.now() + 1000 });
    const ris = TD.unisciDati(TD.db, altro); TD.salva(); await TD.attendiSalvataggio();
    ok(ris.aggiunti === 1 && TD.db.clienti.some((c) => c.id === "seg3"), "archivio cifrato: la sincronizzazione unisce i dati");
    ok(ctx.localStorage.getItem(chiaveCifrata).indexOf("Sara") < 0 && !ctx.localStorage.getItem(chiave), "archivio cifrato: dopo la sincronizzazione resta solo la busta cifrata");
    const bustaV2 = JSON.parse(ctx.localStorage.getItem(chiaveCifrata));
    ok(bustaV2.versione === 2 && !!bustaV2.chiave && !!bustaV2.chiave.iv && !!bustaV2.chiave.dati, "archivio cifrato: busta a chiave maestra con involucro della password");
    let cpErr = false;
    try { await TD.cambiaPasswordArchivio("password-sbagliata", "nuova-password-uno"); } catch (e) { cpErr = true; }
    ok(cpErr && TD.archivioAttivo() && !TD.archivioBloccato(), "cambio password: la password attuale sbagliata viene rifiutata");
    let cpUguale = false;
    try { await TD.cambiaPasswordArchivio("lampada-fiume-ottobre", "lampada-fiume-ottobre"); } catch (e) { cpUguale = true; }
    ok(cpUguale, "cambio password: la nuova password deve essere diversa da quella attuale");
    await TD.cambiaPasswordArchivio("lampada-fiume-ottobre", "nuova-password-uno");
    ok(JSON.parse(ctx.localStorage.getItem(chiaveCifrata)).kdf.sale !== JSON.parse(busta2).kdf.sale, "cambio password: la busta usa un sale nuovo");
    await TD.bloccaArchivio();
    let vecchia = false;
    try { await TD.sbloccaArchivio("lampada-fiume-ottobre"); } catch (e) { vecchia = true; }
    ok(vecchia && TD.archivioBloccato(), "cambio password: la vecchia password non apre più");
    await TD.sbloccaArchivio("nuova-password-uno");
    ok(!TD.archivioBloccato() && TD.db.clienti.some((c) => c.id === "seg3"), "cambio password: la nuova password apre con tutti i dati");
    let recErr = false;
    try { await TD.creaChiaveRecupero("password-sbagliata"); } catch (e) { recErr = true; }
    ok(recErr && !TD.haChiaveRecupero(), "chiave di recupero: senza la password giusta non si crea");
    const codiceRec = await TD.creaChiaveRecupero("nuova-password-uno");
    ok(TD.haChiaveRecupero() && /^[A-Z0-9]{4}(-[A-Z0-9]{4}){5}$/.test(codiceRec), "chiave di recupero: creata in 6 gruppi leggibili");
    const bustaRec = JSON.parse(ctx.localStorage.getItem(chiaveCifrata));
    ok(bustaRec.recupero && bustaRec.recupero.sale && bustaRec.recupero.iv && bustaRec.recupero.dati && JSON.stringify(bustaRec).indexOf(codiceRec.replace(/-/g, "")) < 0 && JSON.stringify(TD.db).indexOf(codiceRec.replace(/-/g, "")) < 0, "chiave di recupero: la busta contiene solo l'involucro, mai la chiave in chiaro");
    ok(JSON.stringify(bustaRec).indexOf("Segreta") < 0, "chiave di recupero: i dati restano cifrati");
    await TD.bloccaArchivio();
    let recSbagliata = false;
    try { await TD.sbloccaConRecupero("AAAA-BBBB-CCCC-DDDD-EEEE-FFFF", "password-recupero-1"); } catch (e) { recSbagliata = true; }
    ok(recSbagliata && TD.archivioBloccato(), "chiave di recupero: una chiave sbagliata non apre");
    await TD.sbloccaConRecupero(codiceRec, "password-recupero-1");
    ok(!TD.archivioBloccato() && TD.db.clienti.some((c) => c.id === "seg3"), "chiave di recupero: apre l'archivio e imposta la nuova password");
    await TD.bloccaArchivio();
    let dopoRec = false;
    try { await TD.sbloccaArchivio("nuova-password-uno"); } catch (e) { dopoRec = true; }
    ok(dopoRec && TD.archivioBloccato(), "chiave di recupero: la password dimenticata non apre più");
    await TD.sbloccaArchivio("password-recupero-1");
    ok(!TD.archivioBloccato() && TD.db.clienti.some((c) => c.id === "seg3"), "chiave di recupero: la nuova password impostata apre");
    await TD.cambiaPasswordArchivio("password-recupero-1", "password-finale-2");
    await TD.bloccaArchivio();
    await TD.sbloccaConRecupero(codiceRec.toLowerCase(), "password-recupero-2");
    ok(!TD.archivioBloccato() && TD.db.clienti.some((c) => c.id === "seg3"), "chiave di recupero: resta valida dopo il cambio password e ignora maiuscole e trattini");
    await TD.cambiaPasswordArchivio("password-recupero-2", "lampada-fiume-ottobre");
    let tolta = false;
    try { await TD.disattivaArchivioCifrato("password-sbagliata"); } catch (e) { tolta = true; }
    ok(tolta && TD.archivioAttivo(), "archivio cifrato: la password sbagliata non toglie la protezione");
    await TD.disattivaArchivioCifrato("lampada-fiume-ottobre");
    ok(!TD.archivioAttivo() && !ctx.localStorage.getItem(chiaveCifrata) && ctx.localStorage.getItem(chiave) && !ctx.localStorage.getItem(chiave + ":minuti"), "archivio cifrato: la password giusta riporta l'archivio in chiaro e toglie i minuti");
    TD.db = primoDb;
    if (primoRaw == null) delete store[chiave]; else store[chiave] = primoRaw;
    delete store[chiaveCifrata]; delete store[chiave + ":minuti"];
    const coreSrc = leggi("assets/js/core.js");
    ok(['tutor-digitale-archivio', 'FORMATO_ARCHIVIO', 'PBKDF2-SHA-256', 'AES-GCM-256', 'TD.bloccaArchivio', 'TD.attendiSalvataggio', 'if (bloccato) return false'].every((x) => coreSrc.includes(x)), "archivio cifrato: busta, cifratura e blocco nel nucleo");
    ok(coreSrc.includes('TD.MODO === "tutor" && bustaGrezza()') && coreSrc.includes('TD.MODO !== "allievo" && bloccato'), "archivio cifrato: l'app Allievo non entra nel blocco del tutor");
    const initSrc = leggi("assets/js/init.js"), altSrc = leggi("assets/js/views-altro.js"), syncSrc = leggi("assets/js/sync.js");
    ok(initSrc.includes("Archivio protetto") && initSrc.includes("sbloccaArchivio") && initSrc.includes('visibilitychange') && initSrc.includes("recuperoForm") && initSrc.includes("sbloccaConRecupero") && initSrc.includes("haChiaveRecupero"), "archivio cifrato: schermata di blocco, recupero con chiave e controllo al ritorno sulla pagina");
    ok(altSrc.includes("attivaBlocco") && altSrc.includes("minBlo") && altSrc.includes("bloccaOra") && altSrc.includes("Togli la password"), "archivio cifrato: protezione, minuti, blocco immediato e rimozione nelle impostazioni");
    ok(altSrc.includes("cambiaPw") && altSrc.includes("chiaveRec") && altSrc.includes("cambiaPasswordArchivio") && altSrc.includes("creaChiaveRecupero") && altSrc.includes("foglioChiaveRecupero") && altSrc.includes("recPdf") && typeof TD.foglioChiaveRecupero === "function", "archivio cifrato: cambio password, chiave di recupero e foglio stampabile nelle impostazioni");
    ok(altSrc.includes("archivioBloccato") && syncSrc.includes("td:archivio-bloccato") && syncSrc.includes("archivioBloccato"), "archivio cifrato: backup e sincronizzazione si fermano con l'archivio bloccato");
    /* app Allievo: un archivio cifrato del tutor non deve chiedere la password */
    const storeA = {};
    storeA["tutor-digitale-allievo:v1:db"] = JSON.stringify({ formato: "tutor-digitale-archivio", dati: "x", kdf: {}, cifra: {} });
    const ctxA = {
      console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval: () => 0, crypto: globalThis.crypto,
      TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, Uint32Array, ArrayBuffer,
      navigator: {}, addEventListener() {}, localStorage: { getItem: (k) => storeA[k] || null, setItem: (k, v) => { storeA[k] = String(v); }, removeItem: (k) => { delete storeA[k]; } },
      document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, documentElement: { classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} } }
    };
    ctxA.window = ctxA; ctxA.self = ctxA;
    ctxA.TD = { MODO: "allievo" };
    vm.createContext(ctxA);
    ["data-lezioni.js", "data-quiz.js", "data-documenti.js", "core.js"].forEach((f) => vm.runInContext(leggi("assets/js/" + f), ctxA, { filename: f }));
    ok(ctxA.TD.archivioBloccato() === false && ctxA.TD.archivioAttivo() === false, "app Allievo: nessuna richiesta di password del tutor");
    ok(Array.isArray(ctxA.TD.db.clienti) && !ctxA.TD.db.clienti.length, "app Allievo: carica il proprio archivio vuoto, non la busta del tutor");
  }

  /* 27-bis. compatibilità con la busta vecchia (versione 1) */
  {
    const chiave = TD.CHIAVE, chiaveCifrata = chiave + ":cifrato";
    const dbPrima = TD.db, rawPrima = store[chiave], cifPrima = store[chiaveCifrata];
    const b64 = (u) => Buffer.from(u).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    TD.db = JSON.parse(JSON.stringify(dbPrima));
    const encL = new TextEncoder();
    const sale = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const base = await crypto.subtle.importKey("raw", encL.encode("vecchia-password"), "PBKDF2", false, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: sale, iterations: 100000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, encL.encode(JSON.stringify({ clienti: [{ id: "leg", nome: "Vecchio" }] }))));
    store[chiaveCifrata] = JSON.stringify({ formato: "tutor-digitale-archivio", versione: 1, aggiornato: new Date().toISOString(), kdf: { nome: "PBKDF2-SHA-256", giri: 100000, sale: b64(sale) }, cifra: { nome: "AES-GCM-256", iv: b64(iv) }, compresso: false, dati: b64(ct) });
    delete store[chiave];
    await TD.sbloccaArchivio("vecchia-password");
    ok(TD.db.clienti.length === 1 && TD.db.clienti[0].nome === "Vecchio", "archivio vecchio: la busta versione 1 si apre con la password");
    await TD.cambiaPasswordArchivio("vecchia-password", "password-vecchia-nuova");
    const b2 = JSON.parse(store[chiaveCifrata]);
    ok(b2.versione === 2 && b2.chiave && b2.kdf.sale && TD.db.clienti[0].nome === "Vecchio", "archivio vecchio: il cambio password lo converte alla chiave maestra");
    await TD.bloccaArchivio();
    let v1vecchia = false;
    try { await TD.sbloccaArchivio("vecchia-password"); } catch (e) { v1vecchia = true; }
    ok(v1vecchia && TD.archivioBloccato(), "archivio vecchio: dopo il cambio la password vecchia non apre");
    await TD.sbloccaArchivio("password-vecchia-nuova");
    ok(TD.db.clienti[0].nome === "Vecchio", "archivio vecchio: la nuova password apre i dati convertiti");
    const codLegacy = await TD.creaChiaveRecupero("password-vecchia-nuova");
    await TD.bloccaArchivio();
    await TD.sbloccaConRecupero(codLegacy, "password-vecchia-recupero");
    ok(!TD.archivioBloccato() && TD.db.clienti[0].nome === "Vecchio", "archivio vecchio: dopo il cambio si può creare e usare la chiave di recupero");
    await TD.disattivaArchivioCifrato("password-vecchia-recupero");
    TD.db = dbPrima;
    if (rawPrima == null) delete store[chiave]; else store[chiave] = rawPrima;
    if (cifPrima == null) delete store[chiaveCifrata]; else store[chiaveCifrata] = cifPrima;
    delete store[chiave + ":minuti"];
  }

  /* 27-ter. backup automatico su una cartella scelta, con più copie e promemoria (39) */
  {
    const B = TD.backupAuto;
    ok(!!B && typeof B.esegui === "function" && typeof B.scegliCartella === "function" && typeof B.avviso === "function", "backup automatico: modulo presente");
    const chiave = TD.CHIAVE, chiaveCifrata = chiave + ":cifrato", chiaveConf = chiave + ":backup-auto";
    const dbPrima = TD.db, rawPrima = store[chiave], cifPrima = store[chiaveCifrata], confPrima = store[chiaveConf];
    const bustaFinta = JSON.stringify({ formato: "tutor-digitale-archivio", versione: 2, aggiornato: new Date().toISOString(),
      kdf: { nome: "PBKDF2-SHA-256", giri: 310000, sale: "sale" }, cifra: { nome: "AES-GCM-256", iv: "iv" }, dati: "Y2l2" });
    store[chiaveCifrata] = bustaFinta; delete store[chiave]; delete store[chiaveConf];
    TD.db = { clienti: [{ id: "c1", nome: "SegretoCliente" }], profilo: {}, impostazioni: {}, attestati: [], documenti: [] };
    await B.disattiva();
    ok(B.supportato() === false && B.stato().supportato === false, "backup automatico: nei browser senza scelta cartella il modulo lo dichiara");
    let senzaSupporto = false;
    try { await B.scegliCartella(); } catch (e) { senzaSupporto = /non permette/.test(e.message); }
    ok(senzaSupporto, "backup automatico: senza File System Access API spiega di usare il backup manuale");
    function dirFinta(nome) {
      const files = new Map();
      const dir = {
        name: nome || "Backup Tutor",
        _files: files,
        _perm: "granted",
        queryPermission: async function () { return dir._perm; },
        requestPermission: async function () { dir._perm = "granted"; return "granted"; },
        getFileHandle: async function (n) {
          if (!files.has(n)) {
            const f = { name: n, testo: "", async createWritable() { return { write: async function (c) { f.testo = typeof c === "string" ? c : String(c); }, close: async function () {} }; } };
            files.set(n, f);
          }
          return files.get(n);
        },
        removeEntry: async function (n) { if (!files.has(n)) throw new Error("file mancante"); files.delete(n); },
        entries: async function* () { for (const [n] of files) yield [n, { name: n }]; }
      };
      return dir;
    }
    const dirTest = dirFinta();
    dirTest._files.set("note.txt", { name: "note.txt", testo: "da non toccare" });
    const quandoProva = new Date(2026, 11, 15, 10, 0, 0);
    ok(B.nomeFile(quandoProva) === "tutor-digitale-backup-auto_2026-12-15_100000.tdcifrato", "backup automatico: nome del file con data e ora");
    ok(B.ruota(["note.txt", "tutor-digitale-backup-auto_2026-12-15_100003.tdcifrato", "tutor-digitale-backup-auto_2026-12-15_100001.tdcifrato", "tutor-digitale-backup-auto_2026-12-15_100002.tdcifrato", "tutor-digitale-backup-auto_rotto.tdcifrato"], 2).join(",") === "tutor-digitale-backup-auto_2026-12-15_100001.tdcifrato", "backup automatico: la rotazione tiene le copie più recenti e ignora gli altri file");
    delete store[chiaveCifrata];
    let senzaProtezione = false;
    try { await B.esegui(dirTest, quandoProva); } catch (e) { senzaProtezione = /Proteggi prima/.test(e.message); }
    store[chiaveCifrata] = bustaFinta;
    ok(senzaProtezione, "backup automatico: senza archivio protetto non salva copie");
    ok(B.impostaCopie(3) === 3 && B.impostaCopie(99) === 20 && B.impostaCopie(0) === 5 && B.impostaCopie(3) === 3, "backup automatico: numero di copie validato (3, 5, 20, minimo 1)");
    ctx.showDirectoryPicker = async function () { return dirTest; };
    ok(B.supportato() === true, "backup automatico: Chrome/Edge con scelta cartella è supportato");
    const primo = await B.scegliCartella();
    const nomePrimo = B.nomeFile(new Date());
    ok(dirTest._files.has(nomePrimo) && dirTest._files.get(nomePrimo).testo === bustaFinta, "backup automatico: la prima copia è uguale alla busta cifrata dell'archivio");
    ok(primo.cartella === "Backup Tutor" && B.stato().attivo && B.stato().permesso === "granted" && B.stato().cartella === "Backup Tutor", "backup automatico: cartella scelta e stato attivo salvati");
    ok(dirTest._files.get(nomePrimo).testo.indexOf("SegretoCliente") < 0 && !!store[chiaveConf], "backup automatico: nella copia non ci sono dati in chiaro e lo stato resta nel browser");
    dirTest._files.delete(nomePrimo);
    let ultimoRis = null;
    for (let i = 1; i <= 6; i++) {
      const d = new Date(2026, 11, 15, 10, 0, i);
      ultimoRis = await B.esegui(dirTest, d);
    }
    const nostriFile = [...dirTest._files.keys()].filter(function (n) { return /^tutor-digitale-backup-auto_/.test(n); }).sort();
    const attesi = [4, 5, 6].map(function (i) { return B.nomeFile(new Date(2026, 11, 15, 10, 0, i)); });
    ok(nostriFile.length === 3 && nostriFile.join(",") === attesi.join(","), "backup automatico: sei copie con limite 3 lasciano solo le tre più recenti (" + nostriFile.length + ")");
    ok(dirTest._files.has("note.txt") && ultimoRis.tenute === 3 && ultimoRis.rimosse >= 1, "backup automatico: gli altri file della cartella restano intatti");
    ok(B.scaduto("", quandoProva) === true && B.scaduto(B.stato().ultimo, new Date(2026, 11, 16, 10, 0, 6), 7) === false && B.scaduto(B.stato().ultimo, new Date(2026, 11, 25, 10, 0, 6), 7) === true, "backup automatico: il backup è vecchio dopo sette giorni (o se manca)");
    ok(B.avviso(new Date(2026, 11, 16, 11, 0, 0)) === null, "backup automatico: con una copia recente non compare il promemoria");
    const avvVecchio = B.avviso(new Date(2026, 11, 25, 11, 0, 0));
    ok(!!avvVecchio && /non è aggiornato/.test(avvVecchio.titolo) && /Backup adesso/.test(avvVecchio.testo), "backup automatico: con il backup vecchio compare il promemoria in home");
    dirTest._perm = "prompt";
    let permNegato = false;
    try { await B.esegui(dirTest, new Date(2026, 11, 15, 11, 0, 0)); } catch (e) { permNegato = /permesso/.test(e.message); }
    const avvPausa = B.avviso(new Date(2026, 11, 16, 11, 0, 0));
    ok(permNegato && B.stato().permesso === "prompt" && !!avvPausa && /pausa/.test(avvPausa.titolo), "backup automatico: senza permesso alla cartella avvisa che il backup è in pausa");
    const ripr = await B.riprendi();
    ok(dirTest._perm === "granted" && !!ripr.nome && B.stato().permesso === "granted", "backup automatico: «Riconnetti la cartella» chiede il permesso e salva subito");
    B.programma(15);
    await new Promise(function (r) { setTimeout(r, 100); });
    ok(B.stato().errore === "" && B.stato().attivo, "backup automatico: dopo una modifica il backup parte da solo dopo il ritardo");
    await B.disattiva();
    ok(!B.stato().attivo && !store[chiaveConf].includes("\"attivo\":true"), "backup automatico: disattivandolo si ferma e dimentica la cartella");
    delete ctx.showDirectoryPicker;
    ok(TD.eBustaArchivio(JSON.parse(bustaFinta)) && !TD.eBustaArchivio({ clienti: [] }), "backup automatico: la busta cifrata si riconosce e i dati in chiaro no");
    const altSrc = leggi("assets/js/views-altro.js"), lezSrc = leggi("assets/js/views-lezioni.js"), coreSrc = leggi("assets/js/core.js");
    ok(altSrc.includes("sezioneBackupAuto") && altSrc.includes("autoScegli") && altSrc.includes("autoOra") && altSrc.includes("autoRiprendi") && altSrc.includes("autoSpegni") && altSrc.includes("autoCopie") && altSrc.includes("importaBustaArchivio"), "backup automatico: impostazioni con cartella, copie, backup adesso, riconnessione e ripristino");
    ok(lezSrc.includes("backupAuto.avviso") && coreSrc.includes("backupAuto.programma") && coreSrc.includes("avvisaBackupAuto") && coreSrc.includes("TD.importaBustaArchivio"), "backup automatico: promemoria in home, avvio dopo i salvataggi e ripristino nel nucleo");
    /* ripristino di una copia automatica in un contesto separato */
    const storeI = {};
    storeI["tutor-digitale:v1:db"] = JSON.stringify({ clienti: [{ id: "vecchio", nome: "Dati attuali" }] });
    let ricarica = false;
    const ctxI = {
      console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval: () => 0, crypto: globalThis.crypto,
      TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, Uint32Array, ArrayBuffer,
      localStorage: { getItem: (k) => storeI[k] || null, setItem: (k, v) => { storeI[k] = String(v); }, removeItem: (k) => { delete storeI[k]; } },
      location: { hash: "#/", reload: function () { ricarica = true; } },
      addEventListener() {}, removeEventListener() {},
      document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, documentElement: { classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} } }
    };
    ctxI.window = ctxI; ctxI.self = ctxI; ctxI.TD = { MODO: "tutor" };
    vm.createContext(ctxI);
    ["data-lezioni.js", "data-quiz.js", "data-documenti.js", "core.js"].forEach(function (f) { vm.runInContext(leggi("assets/js/" + f), ctxI, { filename: f }); });
    const bustaImp = { formato: "tutor-digitale-archivio", versione: 1, aggiornato: new Date().toISOString(), kdf: { nome: "PBKDF2-SHA-256", giri: 310000, sale: "s" }, cifra: { nome: "AES-GCM-256", iv: "i" }, dati: "Y2l2" };
    await ctxI.TD.importaBustaArchivio(bustaImp);
    ok(storeI["tutor-digitale:v1:db:cifrato"] === JSON.stringify(bustaImp) && !storeI["tutor-digitale:v1:db"] && ricarica && ctxI.TD.archivioBloccato() && ctxI.TD.db.clienti.length === 0, "backup automatico: una copia automatica sostituisce la busta e ricarica l'archivio bloccato");
    let copiaSbagliata = false;
    try { await ctxI.TD.importaBustaArchivio({ clienti: [] }); } catch (e) { copiaSbagliata = true; }
    ok(copiaSbagliata, "backup automatico: un file che non è una busta cifrata non viene ripristinato");
    /* all'avvio il nucleo deve rileggere subito l'archivio locale (busta o dati in chiaro) */
    function contestoAvvio(storeAvvio) {
      const c = {
        console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval: () => 0, crypto: globalThis.crypto,
        TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, Uint32Array, ArrayBuffer,
        localStorage: { getItem: (k) => storeAvvio[k] || null, setItem: (k, v) => { storeAvvio[k] = String(v); }, removeItem: (k) => { delete storeAvvio[k]; } },
        location: { hash: "#/" }, navigator: {}, addEventListener() {}, removeEventListener() {},
        document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, documentElement: { classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} } }
      };
      c.window = c; c.self = c; c.TD = { MODO: "tutor" };
      vm.createContext(c);
      ["data-lezioni.js", "data-quiz.js", "data-documenti.js", "core.js"].forEach(function (f) { vm.runInContext(leggi("assets/js/" + f), c, { filename: f }); });
      return c;
    }
    const storeBootBusta = {};
    storeBootBusta["tutor-digitale:v1:db:cifrato"] = JSON.stringify(bustaImp);
    storeBootBusta["tutor-digitale:v1:db"] = JSON.stringify({ clienti: [{ id: "in-chiaro", nome: "Non deve uscire" }] });
    const bootBusta = contestoAvvio(storeBootBusta);
    ok(bootBusta.TD.archivioBloccato() && bootBusta.TD.archivioAttivo() && bootBusta.TD.db.clienti.length === 0, "avvio: con la busta cifrata l'archivio nasce bloccato e non legge la copia in chiaro");
    const storeBootChiaro = {};
    storeBootChiaro["tutor-digitale:v1:db"] = JSON.stringify({ clienti: [{ id: "c1", nome: "Cliente caricato" }] });
    const bootChiaro = contestoAvvio(storeBootChiaro);
    ok(!bootChiaro.TD.archivioBloccato() && bootChiaro.TD.db.clienti.length === 1 && bootChiaro.TD.db.clienti[0].nome === "Cliente caricato", "avvio: i dati in chiaro vengono riletti all'apertura del programma");
    TD.db = dbPrima;
    if (rawPrima == null) delete store[chiave]; else store[chiave] = rawPrima;
    if (cifPrima == null) delete store[chiaveCifrata]; else store[chiaveCifrata] = cifPrima;
    if (confPrima == null) delete store[chiaveConf]; else store[chiaveConf] = confPrima;
  }

  /* 27-quater. «Chiedi aiuto» dall'app Allievo, agganciato al passo bloccato (41) */
  {
    const A = TD.aiuto;
    ok(!!A && typeof A.creaRichiesta === "function" && typeof A.invia === "function" && typeof A.chiedi === "function" && typeof A.richiesteTutor === "function", "aiuto: modulo presente nel programma");
    const clientiPrima = TD.db.clienti;
    TD.db.clienti = [{ id: "c1", nome: "Mario", cognome: "Rossi", casellaVoci: [] }];
    ok(A.richiesteTutor().length === 0, "aiuto: il tutor non vede richieste finché non ne arriva una");
    const storeAl = {};
    const ctxAl = {
      console, Date, Math, JSON, Promise, setTimeout, clearTimeout, setInterval: () => 0, crypto: globalThis.crypto,
      TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, Uint32Array, ArrayBuffer,
      navigator: { onLine: true },
      localStorage: { getItem: (k) => storeAl[k] || null, setItem: (k, v) => { storeAl[k] = String(v); }, removeItem: (k) => { delete storeAl[k]; } },
      location: { hash: "#/" }, addEventListener() {}, removeEventListener() {},
      document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: () => ({ querySelector: () => null, appendChild() {} }), body: { appendChild() {} }, documentElement: { classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} } }
    };
    ctxAl.window = ctxAl; ctxAl.self = ctxAl; ctxAl.TD = { MODO: "allievo" };
    vm.createContext(ctxAl);
    ["data-lezioni.js", "data-quiz.js", "data-documenti.js", "data-segni.js", "core.js", "scambio.js", "relay.js", "casella.js", "aiuto.js"].forEach(function (f) { vm.runInContext(leggi("assets/js/" + f), ctxAl, { filename: f }); });
    const AL = ctxAl.TD, ALaiuto = AL.aiuto;
    const lez = AL.LEZIONI[0];
    const chiamate = [];
    let inviato = null, fallisci = false;
    AL.relay.collega = async function (opz) {
      if (fallisci) throw new Error("rete assente");
      chiamate.push(opz);
      return { invia: async function (m, o) { inviato = { m: m, o: o }; return true; }, chiudi: function () {} };
    };
    AL.db.allievo = null; AL.db.casella = null; AL.db.casellaVoci = []; AL.db.aiuto = [];
    const r0 = ALaiuto.creaRichiesta(lez, 0, "  non capisco il primo passaggio  ", 1000);
    ok(r0.lezioneId === lez.id && r0.lezione === lez.titolo && r0.passo === 1 && r0.passiTot === lez.passi.length && r0.passoTesto === lez.passi[0] && r0.messaggio === "non capisco il primo passaggio" && r0.clienteId === "" && r0.nome === "", "aiuto: la richiesta porta lezione, passo e testo ripulito");
    const r0lunga = ALaiuto.creaRichiesta(lez, 999, "x".repeat(3000), 1000);
    ok(r0lunga.passo === lez.passi.length && r0lunga.passoTesto === lez.passi[lez.passi.length - 1] && r0lunga.messaggio.length === 1000, "aiuto: passo fuori intervallo limitato all'ultimo e messaggio tagliato a 1000 caratteri");
    ok(ALaiuto.testoRichiesta(r0).includes(lez.titolo) && ALaiuto.testoRichiesta(r0).includes("Passo 1 di " + lez.passi.length) && ALaiuto.testoRichiesta(r0).includes(lez.passi[0]), "aiuto: il testo da copiare contiene lezione, passo e testo del passo");
    ALaiuto.salvaLocale(r0);
    const e0 = await ALaiuto.invia(r0);
    ok(e0.ok === false && e0.stato === "senza-profilo" && chiamate.length === 0 && AL.db.aiuto[0].stato === "senza-profilo" && AL.db.casellaVoci.length === 0, "aiuto: senza profilo la richiesta resta salvata e non finge di arrivare al tutor");
    ok(A.richiesteTutor().length === 0, "aiuto: il tutor non vede nulla se l'allievo non ha ancora un profilo");
    ctxAl.navigator.onLine = false;
    AL.db.allievo = { nome: "Anna Bianchi", clienteId: "c1", partecipante: "" };
    AL.db.casella = { stanza: AL.relay.nuovaStanza(), chiave: AL.relay.nuovaChiave() };
    const r1 = ALaiuto.creaRichiesta(lez, 1, "non vedo il pulsante", 2000);
    ALaiuto.salvaLocale(r1);
    const e1 = await ALaiuto.invia(r1);
    const voce1 = AL.db.casellaVoci.find(function (v) { return v.id === r1.id; });
    ok(e1.ok === false && e1.offline === true && e1.stato === "da-inviare" && chiamate.length === 0 && AL.db.aiuto.find(function (x) { return x.id === r1.id; }).stato === "da-inviare", "aiuto: offline la richiesta resta in attesa di invio");
    ok(!!voce1 && voce1.tipo === "aiuto" && voce1.aiuto.clienteId === "c1" && voce1.aiuto.nome === "Anna Bianchi" && voce1.aiuto.lezioneId === lez.id && voce1.aiuto.lezione === lez.titolo && voce1.aiuto.passo === 2 && voce1.aiuto.passiTot === lez.passi.length && voce1.aiuto.passoTesto === lez.passi[1] && voce1.aiuto.messaggio === "non vedo il pulsante", "aiuto: la voce cifrata della casella contiene cliente, lezione e passo");
    ok(A.richiesteTutor().length === 0, "aiuto: il tutor non vede la richiesta finché l'allievo è offline");
    ctxAl.navigator.onLine = true;
    inviato = null; chiamate.length = 0;
    const e2 = await ALaiuto.invia(r1);
    ok(e2.ok === true && e2.stato === "inviata" && chiamate.length === 1 && chiamate[0].stanza === AL.db.casella.stanza + "-casella" && chiamate[0].chiave === AL.db.casella.chiave && chiamate[0].accettaVecchi === true, "aiuto: online usa la stanza e la chiave cifrata della casella del cliente");
    ok(!!inviato && inviato.m.t === "casella" && inviato.o.trattieni === true && inviato.m.da === "Anna Bianchi" && inviato.m.voci.some(function (v) { return v.id === r1.id && v.tipo === "aiuto"; }) && AL.db.aiuto.find(function (x) { return x.id === r1.id; }).stato === "inviata", "aiuto: la richiesta parte nella casella cifrata come messaggio conservato");
    TD.db.clienti[0].casellaVoci = TD.casellaUnisci(TD.db.clienti[0].casellaVoci || [], inviato.m.voci);
    const lista = A.richiesteTutor();
    const ricevuta = lista.find(function (x) { return x.id === r1.id; });
    ok(!!ricevuta && ricevuta.clienteId === "c1" && ricevuta.cliente === "Mario Rossi" && ricevuta.nome === "Anna Bianchi" && ricevuta.lezione === lez.titolo && ricevuta.passo === 2 && ricevuta.passiTot === lez.passi.length && ricevuta.passoTesto === lez.passi[1] && ricevuta.messaggio === "non vedo il pulsante", "aiuto: il tutor riceve cliente, nome, lezione, passo e messaggio");
    inviato = null;
    const nRip = await ALaiuto.riprova();
    const recR0 = AL.db.aiuto.find(function (x) { return x.id === r0.id; });
    const voceR0 = inviato && inviato.m.voci.find(function (v) { return v.id === r0.id; });
    ok(nRip === 1 && recR0.stato === "inviata" && !!voceR0 && voceR0.aiuto.nome === "Anna Bianchi" && voceR0.aiuto.clienteId === "c1", "aiuto: «riprova» invia le richieste in attesa, compresa quella salvata prima del kit");
    const r3 = ALaiuto.creaRichiesta(lez, 2, "serve aiuto", 3000);
    ALaiuto.salvaLocale(r3);
    fallisci = true;
    const e3 = await ALaiuto.invia(r3);
    fallisci = false;
    ok(e3.ok === false && e3.stato === "da-inviare" && /rete assente/.test(e3.messaggio) && AL.db.aiuto.find(function (x) { return x.id === r3.id; }).stato === "da-inviare", "aiuto: se la rete non risponde la richiesta resta da inviare e lo spiega");
    const sporca = TD.casellaUnisci([], [{ id: "aiuto-buono", tipo: "aiuto", titolo: "t".repeat(200), da: "x", aiuto: { lezione: "l".repeat(300), passo: "9999", passiTot: -3, passoTesto: "p".repeat(2000), messaggio: "m".repeat(2000), stato: "strana" } }], 1000)[0];
    ok(sporca && sporca.tipo === "aiuto" && sporca.titolo.length === 100 && sporca.aiuto.lezione.length === 160 && sporca.aiuto.passo === 999 && sporca.aiuto.passiTot === 0 && sporca.aiuto.passoTesto.length === 1000 && sporca.aiuto.messaggio.length === 1000 && sporca.aiuto.stato === "aperta", "aiuto: la casella ripulisce i campi di una richiesta che arriva da fuori");
    TD.db.clienti[0].casellaVoci = TD.casellaUnisci([], [{ id: r1.id, tipo: "aiuto", titolo: "Aiuto", da: "Anna", creato: 1, t: 2, aiuto: { nome: "Anna", lezione: lez.titolo, passo: 2, passiTot: lez.passi.length, passoTesto: lez.passi[1], stato: "risolta" } }], 1000);
    ok(A.richiesteTutor().length === 0, "aiuto: una richiesta segnata come risolta esce dall'elenco del tutor");
    TD.db.clienti = clientiPrima;
    const lezSrc = leggi("assets/js/views-lezioni.js"), aiutoSrc = leggi("assets/js/aiuto.js"), casSrc = leggi("assets/js/casella.js"), initSrc = leggi("assets/js/init.js");
    ok(lezSrc.includes("data-aiuto-passo") && lezSrc.includes("TD.aiuto.chiedi") && lezSrc.includes("Chiedi aiuto"), "aiuto: ogni passo della lezione ha il pulsante «Chiedi aiuto» nell'app Allievo");
    ok(aiutoSrc.includes('TD.rotta("/aiuti"') && html.includes('href="#/aiuti"'), "aiuto: il tutor ha la pagina «Richieste di aiuto» nel menu");
    ok(casSrc.includes('"aiuto"') && initSrc.includes("TD.aiuto.riprova"), "aiuto: casella cifrata e ripresa automatica all'avvio");
    const htmlAll = leggi("allievo/index.html"), swAll = leggi("allievo/sw.js");
    ok(htmlAll.includes("aiuto.js?v=" + VER) && swAll.includes("../assets/js/aiuto.js?v=" + VER), "aiuto: l'app Allievo carica e mette in cache il modulo");
  }

  /* 51. ripasso mirato dopo il quiz, per partecipante */
  {
    const R = TD.ripasso;
    ok(!!R && typeof R.perPartecipante === "function" && typeof R.lezioniDomanda === "function" && typeof R.nomePartecipante === "function", "ripasso: modulo presente nel programma");
    const chiavi = new Set();
    TD.DOMANDE.forEach((x) => { chiavi.add("mc:" + x[2]); chiavi.add("vf:" + x[2]); });
    TD.COMPLETA.forEach((x) => chiavi.add("completa:" + x[2]));
    TD.SEQUENZE.forEach((x) => chiavi.add("seq:" + x[2]));
    const coll = Object.keys(R.collegamenti);
    ok(coll.length >= 20, "ripasso: servono collegamenti espliciti domanda-lezione, trovati " + coll.length);
    ok(coll.every((k) => chiavi.has(k)), "ripasso: ogni collegamento parte da una domanda che esiste davvero");
    ok(coll.every((k) => R.collegamenti[k].length && R.collegamenti[k].every((id) => !!TD.lezione(id))), "ripasso: ogni collegamento porta a lezioni esistenti");
    const lSpegni = R.lezioniDomanda({ key: "seq:Spegnere il computer" });
    ok(lSpegni.length === 1 && lSpegni[0].id === "pc-0-1", "ripasso: la domanda «Spegnere il computer» porta alla sua lezione");
    ok(R.lezioniDomanda({ key: "vf:Che cos'è una cartella?" }).some((l) => l.id === "pc-1-1"), "ripasso: il vero/falso usa lo stesso collegamento della domanda di origine");
    ok(R.lezioniDomanda({ key: "mc:Domanda senza collegamento", testo: "Domanda senza collegamento" }).length === 0, "ripasso: una domanda senza collegamento non ne inventa uno");
    ok(R.lezioniDomanda({ lezioni: ["tv-0-1", "non-esiste", "tv-0-1"] }).map((l) => l.id).join(",") === "tv-0-1", "ripasso: collegamento esplicito sulla domanda, solo a lezioni esistenti e senza doppioni");
    const cliente = { id: "cR", nome: "Mario", cognome: "Rossi", partecipanti: [{ id: "p1", nome: "Anna Bianchi" }] };
    const q0 = { tipo: "mc", key: "mc:Che cos'è una cartella?", testo: "Che cos'è una cartella?", opzioni: [{ t: "Un contenitore di file", ok: true }, { t: "Un virus", ok: false }] };
    const q1 = { tipo: "seq", key: "seq:Spegnere il computer", testo: "Spegnere il computer", giusto: ["Salvare il lavoro", "Scegliere Arresta"], mescolato: ["Scegliere Arresta", "Salvare il lavoro"] };
    const q2 = { tipo: "mc", key: "mc:Che cos'è una cartella?", testo: "Che cos'è una cartella? (di nuovo)", opzioni: [{ t: "Un contenitore di file", ok: true }, { t: "Un virus", ok: false }] };
    const q3 = { tipo: "mc", key: "mc:Domanda senza collegamento", testo: "Domanda senza collegamento", opzioni: [{ t: "Giusta", ok: true }, { t: "Sbagliata", ok: false }] };
    const q4 = { tipo: "mc", key: "mc:Da dove è più sicuro installare un programma?", testo: "Da dove è più sicuro installare un programma?", opzioni: [{ t: "Dallo store ufficiale o dal sito del produttore", ok: true }, { t: "Da un sito qualsiasi", ok: false }] };
    const quiz = [q0, q1, q2, q3, q4];
    const esito = TD.scambio.correggi(quiz, { 0: "Un virus", 1: ["Scegliere Arresta", "Salvare il lavoro"], 2: "Un virus", 3: "Sbagliata", 4: "Dallo store ufficiale o dal sito del produttore" });
    ok(esito.giuste === 1 && esito.dettagli.filter((d) => !d.ok).length === 4, "ripasso: la correzione segna 4 errori su 5");
    const k = { id: "csR", partecipante: "p1", quiz: quiz, esito: esito };
    const r = R.perPartecipante(cliente, k);
    ok(r.nome === "Anna Bianchi" && r.errori === 4 && !r.tuttoGiusto, "ripasso: usa il nome del partecipante e conta le risposte sbagliate");
    ok(r.lezioni.map((l) => l.id).join(",") === "pc-1-1,pc-0-1", "ripasso: propone solo le lezioni delle risposte sbagliate, senza duplicati (" + r.lezioni.map((l) => l.id).join(",") + ")");
    ok(r.guide.some((g) => g.id === "g-cartella-windows") && r.guide.some((g) => g.id === "g-spegnere-windows") && r.guide.every((g) => TD.guidePer(TD.lezione("pc-1-1")).includes(g) || TD.guidePer(TD.lezione("pc-0-1")).includes(g)), "ripasso: propone le guide collegate alle lezioni");
    ok(r.senzaCollegamento.length === 1 && r.senzaCollegamento[0] === "Domanda senza collegamento", "ripasso: segnala a parte le domande sbagliate senza collegamento");
    ok(r.messaggio.indexOf("Ciao Anna,") === 0 && r.messaggio.indexOf("1 su 5") >= 0 && r.messaggio.indexOf("#/lezione/pc-1-1") >= 0 && r.messaggio.indexOf("#/lezione/pc-0-1") >= 0 && r.messaggio.indexOf("#/guida/g-cartella-windows") >= 0 && r.messaggio.indexOf("#/guida/g-spegnere-windows") >= 0, "ripasso: il messaggio pronto ha saluto, punteggio, lezioni e guide con i link");
    ok(r.messaggio.indexOf("Domanda senza collegamento") < 0, "ripasso: il messaggio non inventa una lezione per la domanda senza collegamento");
    const tuttoGiusto = TD.scambio.correggi([q0, q1, q4], { 0: "Un contenitore di file", 1: ["Salvare il lavoro", "Scegliere Arresta"], 2: "Dallo store ufficiale o dal sito del produttore" });
    const rOk = R.perPartecipante(cliente, { id: "csOk", partecipante: "p1", quiz: [q0, q1, q4], esito: tuttoGiusto });
    ok(rOk.tuttoGiusto && rOk.errori === 0 && rOk.lezioni.length === 0 && rOk.guide.length === 0 && rOk.messaggio === "", "ripasso: con tutte le risposte giuste non propone lezioni e non prepara messaggi");
    const senza = TD.scambio.correggi([q3], { 0: "Sbagliata" });
    const rSenza = R.perPartecipante(cliente, { id: "csSenza", partecipante: "p1", quiz: [q3], esito: senza });
    ok(!rSenza.tuttoGiusto && rSenza.errori === 1 && rSenza.lezioni.length === 0 && rSenza.guide.length === 0 && rSenza.messaggio === "" && rSenza.senzaCollegamento.length === 1, "ripasso: un quiz senza collegamenti non propone lezioni, guide o messaggi inventati");
    const fuori = R.perPartecipante(cliente, { id: "csFuori", partecipante: "p-non-in-elenco", quiz: [q0], esito: TD.scambio.correggi([q0], { 0: "Un virus" }) });
    ok(fuori.nome === "Mario Rossi" && fuori.messaggio.indexOf("Ciao Mario,") === 0 && fuori.lezioni[0].id === "pc-1-1", "ripasso: un partecipante fuori elenco usa il nome del cliente e non rompe il ripasso");
    const senzaNome = R.perPartecipante(cliente, { id: "csMuto" });
    ok(senzaNome.tuttoGiusto && senzaNome.errori === 0 && senzaNome.lezioni.length === 0 && senzaNome.messaggio === "" && senzaNome.nome === "Mario Rossi", "ripasso: consegna senza esito o partecipante non manda in errore");
    const allieviSrc = leggi("assets/js/views-allievi.js");
    ok(allieviSrc.includes("Ripasso mirato") && allieviSrc.includes("TD.ripasso.perPartecipante") && allieviSrc.includes('id="ripMsg"') && allieviSrc.includes('id="ripCop"') && allieviSrc.includes('id="ripComm"'), "ripasso: la correzione mostra il ripasso mirato con messaggio, copia e commento");
    ok(allieviSrc.includes("non suggerisco ripassi inventati") && allieviSrc.includes("non serve un ripasso mirato"), "ripasso: la correzione spiega i casi senza collegamenti e senza errori");
    ok(html.includes("ripasso.js?v=" + VER) && sw.includes("assets/js/ripasso.js?v=" + VER) && leggi("allievo/index.html").includes("ripasso.js?v=" + VER) && leggi("allievo/sw.js").includes("../assets/js/ripasso.js?v=" + VER), "ripasso esteso: il modulo è caricato e in cache in entrambe le app");
  }

  /* 19. sincronizzazione: unione di due archivi (13) */
  {
    const base = () => ({ clienti: [], documenti: [], attestati: [], percorsiMisura: [], schermate: [], personali: { lezioni: [], domande: [] }, profilo: { nome: "D" }, listino: [], eliminati: [], _oggetti: {} });
    const A = base(), B = base();
    A.clienti = [{ id: "c1", nome: "Anna", _m: 100 }, { id: "c2", nome: "Bruno", _m: 100 }, { id: "c4", nome: "Dario", _m: 100 }];
    B.clienti = [{ id: "c1", nome: "Anna Rossi", _m: 200 }, { id: "c2", nome: "Bruno vecchio", _m: 50 }, { id: "c3", nome: "Carla", _m: 150 }];
    B.eliminati = [{ k: "clienti", id: "c4", t: 300 }];
    A.eliminati = [{ k: "clienti", id: "c9", t: 500 }]; B.clienti.push({ id: "c9", nome: "Tolto da A", _m: 400 });
    B.profilo = { nome: "Danilo nuovo" }; B._oggetti.profilo = { m: 999 }; A._oggetti.profilo = { m: 10 }; A.profilo.chiavi = { privata: "x" };
    B.personali.domande = [[0, "pc", "Nuova?", "s", ["a", "b", "c"], ""]];
    const r = TD.unisciDati(A, B);
    const nomi = A.clienti.map((c) => c.nome).sort().join(",");
    ok(nomi === "Anna Rossi,Bruno,Carla", "sync: vince la modifica più recente, si aggiunge il nuovo, si toglie l'eliminato (" + nomi + ")");
    ok(r.aggiunti >= 2 && r.tolti === 1, "sync: conteggi dell'unione");
    ok(A.profilo.nome === "Danilo nuovo" && A.profilo.chiavi && A.profilo.chiavi.privata === "x", "sync: profilo più recente, chiave di firma conservata");
    ok(A.personali.domande.length === 1, "sync: domande proprie unite");
    const A2 = JSON.parse(JSON.stringify(A)); TD.unisciDati(A2, JSON.parse(JSON.stringify(A)));
    ok(JSON.stringify(A2.clienti) === JSON.stringify(A.clienti), "sync: unire due volte non cambia nulla");
    const db = base(); db.clienti = [{ id: "x1", nome: "Uno" }, { id: "x2", nome: "Due" }];
    TD.timbra(db, true); const m0 = db.clienti[0]._m;
    ok(m0 > 0 && db.clienti[0]._h, "sync: timbro di modifica");
    db.clienti.pop(); TD.timbra(db, false);
    ok(db.eliminati.some((e) => e.id === "x2"), "sync: un cliente tolto viene annotato tra gli eliminati");
  }

  /* 20. casella condivisa (14) */
  {
    const ora = 1000000000;
    const u = TD.casellaUnisci([{ id: "a", t: 1, creato: 1, titolo: "Wi-Fi" }, { id: "b", t: 1, creato: 2, scade: ora - 1, titolo: "Scaduta" }], [{ id: "a", t: 5, creato: 1, titolo: "Wi-Fi nuova" }, { id: "c", eliminata: true, t: ora }], ora);
    ok(u.find((v) => v.id === "a").titolo === "Wi-Fi nuova", "casella: vince la versione più recente");
    ok(u.find((v) => v.id === "b").eliminata === true && !u.find((v) => v.id === "b").titolo, "casella: le voci scadute si cancellano davvero");
    ok(TD.casellaUnisci([{ id: "d", t: 9, creato: 9, titolo: "x" }], [{ id: "d", eliminata: true, t: 10 }], ora).find((v) => v.id === "d").eliminata, "casella: la cancellazione arriva all'altro dispositivo");
  }

  /* 21. assistente vocale: trova la lezione giusta (15) */
  [["come mando una foto su whatsapp", "smartphone-1-1"], ["come si accende e si spegne il computer", "pc-0-1"], ["mi è arrivato un sms strano con un link", "g-sms-truffa|rete-1-2"], ["voglio attivare lo spid", "smartphone-2-1"], ["ingrandire i caratteri del tablet", "tablet-0-2|g-caratteri"], ["sottotitoli sulla tv", "tv-0-2|g-telecomando"]].forEach(([d, attesi]) => {
    const r = TD.assistenteCerca(d, 3).map((x) => x.id || x.link || x.titolo);
    ok(attesi.split("|").some((a) => r.some((x) => String(x).includes(a))), "assistente: «" + d + "» → " + attesi + " (trovato " + r.join(", ") + ")");
  });
  ok(TD.assistenteRisposta("xyzqwerty").risultati.length === 0, "assistente: domanda senza senso, nessun risultato inventato");

  /* 22. licenze per formatori (20) */
  {
    const chL = await S.nuoveChiavi();
    const lic = await TD.emettiLicenza({ numero: "TDL-2026-001", licenziatario: "Associazione Prova", email: "a@b.it", piano: "associazione", dal: "2026-11-14", al: "2027-11-14" }, chL);
    const fid = [chL.pubblica];
    ok((await TD.verificaLicenza(lic, "2026-12-01", fid)).stato === "valida", "licenza: firma valida dell'autore");
    ok((await TD.verificaLicenza(lic, "2028-01-01", fid)).stato === "scaduta", "licenza: scadenza");
    ok((await TD.verificaLicenza(lic, "2026-12-01", ["altra-chiave"])).stato === "sconosciuta", "licenza: firmata da chi non è l'autore → non riconosciuta");
    const falsa = JSON.parse(JSON.stringify(lic)); falsa.al = "2099-12-31";
    ok((await TD.verificaLicenza(falsa, "2026-12-01", fid)).stato === "alterata", "licenza: una data cambiata a mano viene scoperta");
  }
  /* 23. sicurezza dei dati che arrivano da fuori */
  {
    const p = TD.jsonSicuro('{"__proto__":{"inquinato":1},"constructor":{"x":1},"a":{"id":"x\\"><img src=x onerror=alert(1)>","lezione":"pc-0-1"},"b":[{"__proto__":{"y":1},"id":"ok_1"}]}');
    ok(({}).inquinato === undefined && !Object.prototype.hasOwnProperty.call(p, "__proto__") && !Object.prototype.hasOwnProperty.call(p, "constructor"), "sicurezza: niente inquinamento dei prototipi da JSON esterno");
    ok(TD.idOk(p.a.id) && !/[<>"]/.test(p.a.id) && p.a.lezione === "pc-0-1" && p.b[0].id === "ok_1", "sicurezza: identificativi ripuliti");
    ok(!TD.idOk("__proto__") && !TD.idOk("a b") && TD.idOk("my-abc_1"), "sicurezza: controllo degli identificativi");
    ok(TD.urlDati("javascript:alert(1)") === "" && TD.urlDati("data:text/html;base64,PHNjcmlwdD4=") === "" && TD.urlDati("data:image/svg+xml;base64,PHN2Zz4=") === "", "sicurezza: niente javascript:, HTML o SVG negli allegati");
    ok(TD.urlDati("data:image/png;base64,iVBORw0KGgo=", true) !== "" && TD.urlDati("data:application/pdf;base64,JVBERi0=", true) === "" && TD.urlDati("data:application/pdf;base64,JVBERi0=") !== "", "sicurezza: immagini e PDF ammessi dove servono");
    ok(TD.csv("=SOMMA(A1)") === "\"'=SOMMA(A1)\"" && TD.csv("+39 333") === "\"'+39 333\"" && TD.csv('Rossi "Mario"') === '"Rossi ""Mario"""', "sicurezza: niente formule eseguite nei CSV");
    ok(TD.lezioneSicura({ id: "my-x", dev: "pc", liv: 1, titolo: "T", obiettivi: ["o"], passi: ["a", "b"], immagini: [{ src: "javascript:alert(1)" }, { src: "data:image/png;base64,AAAA" }] }).immagini.length === 1, "sicurezza: immagini delle lezioni solo come data:image");
    ok(TD.lezioneSicura({ id: "pc-0-1", dev: "pc", liv: 1, titolo: "T", obiettivi: ["o"], passi: ["a", "b"] }) === null && TD.lezioneSicura({ id: "my-x", dev: "<b>", liv: 1, titolo: "T", obiettivi: ["o"], passi: ["a", "b"] }) === null, "sicurezza: lezioni con id o percorso non validi rifiutate");
    const cas = TD.casellaUnisci([], [{ id: "a1", tipo: "file", titolo: "x", file: { nome: "../../evil.exe", dati: "javascript:alert(1)" } }, { id: "a2", tipo: "file", titolo: "y", file: { nome: "a/b.pdf", dati: "data:application/pdf;base64,JVBERi0=" } }, { id: "__proto__", tipo: "nota", titolo: "z" }], 1);
    ok(cas.length === 1 && cas[0].id === "a2" && cas[0].file.nome === "a_b.pdf", "sicurezza: casella scarta file pericolosi e id strani");
    // pacchetto «a bomba»: 60 MB di zeri compressi non devono essere scompattati
    const bomba = await new Response(new Blob([new Uint8Array(60 * 1024 * 1024)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
    let fermato = false; try { await S.decomprimi("TD1." + Buffer.from(bomba).toString("base64url")); } catch (e) { fermato = /grande/.test(e.message); }
    ok(fermato, "sicurezza: un pacchetto compresso enorme viene fermato");
    ok(TD.aula && typeof TD.aula.classifica === "function", "sicurezza: modulo aula presente");
  }
  /* 25. promemoria: le proposte restano elencate, numerate e con la stima */
  {
    const idee = leggi("MIGLIORIE.md");
    const voci = [...idee.matchAll(/^(\d+)\.\s+/gm)].map((m) => Number(m[1]));
    ok(voci.length >= 52 && new Set(voci).size === voci.length, "promemoria: proposte numerate tutte presenti e senza doppioni (" + voci.length + ")");
    ok([47, 48, 49, 50, 51, 52].every((n) => voci.includes(n)), "promemoria: le sei proposte nuove (47–52) sono in MIGLIORIE.md");
    ok(/^47\.\s+✅/m.test(idee), "promemoria: il broker nella stanza è segnato come fatto in 1.12.4");
    ok(Array.from({ length: 12 }, (_, i) => 35 + i).every((n) => voci.includes(n)), "promemoria: le dodici proposte dopo la 1.11.1 sono tutte in MIGLIORIE.md");
    ok([35, 36, 37].every((n) => new RegExp("^" + n + "\\.\\s+✅", "m").test(idee)), "promemoria: le proposte realizzate nella 1.12.0 sono segnate con ✅");
    const righe = idee.split(/\r?\n/).filter((r) => /^\d+\.\s+/.test(r));
    ok(righe.filter((r) => !/^\d+\.\s+✅/.test(r)).every((r) => /★/.test(r)), "promemoria: ogni proposta aperta ha la stima ★/⏱");
    ok(fs.existsSync(path.join(R, "scripts/idee.cjs")) && leggi("scripts/idee.cjs").includes("--controlla"), "promemoria: lo script delle idee sa controllare l'elenco");
  }

  /* 24. chiave pubblica dell'autore: stessa nel programma e nel registro, impronta corretta */
  {
    const reg = JSON.parse(leggi("verifica/chiavi.json")).chiavi;
    ok(reg.length >= 1 && reg.every((k) => TD.CHIAVI_AUTORE.includes(k.chiave) || !k.editore), "chiavi: ogni chiave editore del registro è anche nel programma");
    for (const k of reg) ok(await S.impronta(k.chiave) === k.impronta, "chiavi: impronta di " + k.nome + " corretta");
    for (const k of TD.CHIAVI_AUTORE) { let buona = true; try { await crypto.subtle.importKey("raw", S.deb64u(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]); } catch (e) { buona = false; } ok(buona, "chiavi: chiave dell'autore valida (P-256)"); }
  }
  /* 52. follow-up 1.22.1: avvisi home, versione pronta, firme, aiuto, ripasso, presenze, edizione, conferme, lettura a passi */
  {
    /* 64. avvisi in home tutor */
    const fakeDb = { clienti: [
      { id: "cA", nome: "Anna", registro: [], casellaVoci: [
        { id: "v1", tipo: "aiuto", aiuto: { stato: "aperta" } },
        { id: "v2", tipo: "aiuto", aiuto: { stato: "presa-in-carico" } },
        { id: "v3", tipo: "aiuto", aiuto: { stato: "risolta" } },
        { id: "v4", tipo: "conferma", conferma: { gestita: false, data: "2026-12-20", stato: "confermato" } },
        { id: "v5", tipo: "conferma", conferma: { gestita: true, data: "2026-12-18", stato: "confermato" } }
      ], consegne: [{ id: "k1", esito: { perc: 50 }, stato: "corretta" }, { id: "k2", esito: { perc: 80 }, stato: "rimandata" }] }
    ] };
    const av = TD.avvisiHome(fakeDb, { backupAvviso: { titolo: "Backup vecchio", testo: "Fai un backup adesso." } });
    ok(av.length === 4 && av.some((x) => x.link === "#/aiuti" && /1 richiesta di aiuto/.test(x.testo)), "avvisi home: una richiesta di aiuto aperta da leggere (senza contare prese in carico e risolte)");
    ok(av.some((x) => x.link === "#/agenda" && /1 conferma di presenza/.test(x.testo)), "avvisi home: una conferma di presenza da mettere in agenda");
    ok(av.some((x) => x.link === "#/allievi" && /1 correzione pronta/.test(x.testo)), "avvisi home: una correzione pronta da rimandare");
    ok(av.some((x) => x.link === "#/impostazioni" && /Backup vecchio/.test(x.testo)), "avvisi home: il backup in ritardo è tra gli avvisi");
    ok(TD.avvisiHome({ clienti: [], esportato: "2026-12-01" }, { serveCopia: true }).some((x) => /copia di sicurezza/.test(x.testo)), "avvisi home: senza backup configurato ricorda la copia di sicurezza");
    ok(TD.avvisiHome({ clienti: [] }, {}).length === 0, "avvisi home: senza cose da fare l'elenco è vuoto");
    ok(leggi("assets/js/views-lezioni.js").includes("TD.avvisiHome") && leggi("assets/js/views-lezioni.js").includes("backupAuto.avviso") && html.includes("avvisi.js?v=" + VER) && sw.includes("assets/js/avvisi.js?v=" + VER), "avvisi home: la home del tutor mostra la scheda Avvisi (e il modulo è in cache)");

    /* 50. avviso nuova versione con Aggiorna */
    const initSrc = leggi("assets/js/init.js"), swSrc = leggi("sw.js"), swASrc = leggi("allievo/sw.js");
    ok(initSrc.includes("avvisoVersione") && initSrc.includes("avvisoAggiorna") && initSrc.includes("controllerchange") && initSrc.includes("tipo: \"aggiorna\""), "versione: banner con Aggiorna e ricarica dopo il cambio di controller");
    ok(swSrc.includes("addEventListener(\"message\"") && swSrc.includes("tipo === \"aggiorna\"") && swSrc.includes("self.skipWaiting()") && swASrc.includes("tipo === \"aggiorna\""), "versione: i service worker attendono il messaggio aggiorna prima di attivarsi");
    ok(!/install[\s\S]{0,300}skipWaiting\(\)\)\)/.test(swSrc.split("message")[0]), "versione: l'installazione non attiva subito la nuova versione");

    /* 40. foglio firme digitale */
    const FR = TD.firme;
    ok(!!FR && typeof FR.salvaFirma === "function" && typeof FR.firmeDi === "function" && typeof FR.immaginiPerPdf === "function", "firme: modulo presente");
    ok(FR.dataUrlOk("data:image/png;base64,iVBORw0KGgo=") && !FR.dataUrlOk("data:text/html;base64,PHNjcmlwdD4=") && !FR.dataUrlOk("javascript:alert(1)") && !FR.dataUrlOk("data:image/png;base64,iVBORw0KGgo=" + "A".repeat(500001)), "firme: accetta solo immagini png/jpeg entro il limite");
    const cFr = { id: "cF", tipo: "ente", ragione: "Associazione", referente: "Lucia Bianchi", partecipanti: [{ id: "p1", nome: "Anna Bianchi" }, { id: "p2", nome: "Marco Neri" }] };
    const rFr = { id: "rF", data: "2026-12-10", stato: "svolta" };
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const f1 = FR.salvaFirma(cFr, rFr, { pid: "p1", nome: "Anna Bianchi" }, png, Date.parse("2026-12-10T10:00:00Z"));
    ok(f1.ok && f1.tipo === "partecipante" && f1.id === "p1" && rFr.firme.p1.dati === png && rFr.firme.p1.nome === "Anna Bianchi", "firme: la firma del partecipante entra in r.firme[pid]");
    const f2 = FR.salvaFirma(cFr, rFr, { pid: "", nome: "Neri Marco" }, png);
    ok(f2.ok && f2.tipo === "partecipante" && f2.id === "p2" && rFr.firme.p2 && !(rFr.firmeLibere || []).length, "firme: il nome scritto in ordine diverso trova il partecipante in elenco");
    const f3 = FR.salvaFirma(cFr, rFr, { pid: "__referente__" }, png);
    ok(f3.ok && f3.tipo === "referente" && rFr.firmaReferente.nome === "Lucia Bianchi", "firme: il referente dell'ente firma in r.firmaReferente");
    const f4 = FR.salvaFirma(cFr, rFr, { pid: "", nome: "Ospite Prova" }, png, 1700000000000);
    ok(f4.ok && f4.tipo === "libera" && Array.isArray(rFr.firmeLibere) && rFr.firmeLibere.length === 1, "firme: chi non è in elenco va in r.firmeLibere");
    FR.salvaFirma(cFr, rFr, { pid: "", nome: "ospite prova" }, png, 1700000000001);
    ok(rFr.firmeLibere.length === 1 && rFr.firmeLibere[0].quando === 1700000000001, "firme: la stessa persona libera aggiorna la firma senza duplicarla");
    ok(FR.salvaFirma({ tipo: "persona" }, { id: "r" }, { pid: "__referente__" }, png).ok === false && FR.salvaFirma(cFr, rFr, { pid: "p1" }, "boh").ok === false, "firme: referente solo per gli enti e firma vuota rifiutata");
    const riep = FR.firmeDi(cFr, rFr);
    ok(riep.length === 4 && riep[0].chiave === "p1" && riep[1].chiave === "p2" && riep[2].chiave === "referente" && riep[3].chiave.indexOf("libera:") === 0, "firme: il PDF riceve partecipanti, referente e firme libere");
    ok(FR.dataFirma(1700000000000).length > 0 && FR.dataFirma(0) === "", "firme: data della firma leggibile");
    ok(FR.tutorCard(cFr, [{ id: "rF", data: "2026-12-10", stato: "svolta" }]).includes('id="frApri"') && FR.tutorCard(cFr, []).includes("Nessun incontro svolto"), "firme: il registro presenze offre l'apertura della raccolta firme");
    const lavoro = leggi("assets/js/views-lavoro.js");
    ok(lavoro.includes("firmeCardWrap") && lavoro.includes("immaginiPerPdf") && lavoro.includes("d.firme(") && lavoro.includes("Firme digitali"), "firme: il PDF presenze inserisce le firme digitali con d.firme");
    const firmeSrc = leggi("assets/js/firme.js");
    ok(firmeSrc.includes('TD.rotta("/firma"') && html.includes("firme.js?v=" + VER) && htmlA.includes("firme.js?v=" + VER) && sw.includes("assets/js/firme.js?v=" + VER) && swA.includes("../assets/js/firme.js?v=" + VER), "firme: rotta /firma nell'app Allievo e modulo in cache in entrambe le app");
    const apriSrc = firmeSrc.slice(firmeSrc.indexOf("async function apriSessione"), firmeSrc.indexOf("TD.firme = {"));
    ok(apriSrc.length > 0 && !/if \(ricarica\)/.test(apriSrc) && apriSrc.includes("if (!stato.canale) return;") && apriSrc.includes('stato.canale.invia({ t: "firma", tipo: "ricevuta"') && !/(?:^|[^.A-Za-z_])canale\.invia/.test(apriSrc), "firme: il tutor usa il canale solo quando è pronto e aggiorna l'elenco senza errori prima della ricevuta");
    ok(firmeSrc.includes("tentativi = setInterval") && firmeSrc.includes("mandaCiao") && firmeSrc.includes("clearInterval(tentativi)") && !firmeSrc.includes('Referente dell\\\'ente') && !firmeSrc.includes("const ref =") && (firmeSrc.match(/partecipanti\.push\(\{ id: "__referente__"/g) || []).length === 1, "firme: l'app Allievo ripete ciao finché arriva l'elenco e il referente compare una sola volta");

    /* 65. presa in carico e risposta alle richieste di aiuto */
    const aiutoSrc = leggi("assets/js/aiuto.js"), casSrc = leggi("assets/js/casella.js");
    const A = TD.aiuto;
    ok(typeof A.prendiInCarico === "function" && typeof A.rispondi === "function" && typeof A.pubblicaCasella === "function", "aiuto: funzioni di presa in carico, risposta e pubblicazione nella casella");
    const clientiPrima = TD.db.clienti;
    const cAiuto = { id: "cAiuto", nome: "Anna", casellaVoci: [] };
    TD.db.clienti = [cAiuto];
    const vAiuto = A.voceDaRichiesta({ id: "aiuto-prova-1", clienteId: "cAiuto", lezione: "Lezione", passo: 2, passiTot: 4, passoTesto: "Tocca qui", messaggio: "Non trovo il pulsante", nome: "Anna", creato: 1000 });
    cAiuto.casellaVoci = TD.casellaUnisci([], [vAiuto], 1000000000);
    ok(A.richiesteTutor().length === 1 && A.richiesteTutor()[0].stato === "aperta", "aiuto: la richiesta nuova è «aperta» nell'elenco del tutor");
    const presa = A.prendiInCarico("cAiuto", vAiuto.id);
    ok(presa && presa.aiuto.stato === "presa-in-carico" && A.richiesteTutor().length === 1 && A.richiesteTutor()[0].stato === "presa-in-carico", "aiuto: la presa in carico resta visibile e segna lo stato");
    const risp = A.rispondi("cAiuto", vAiuto.id, "Tocca il pulsante blu in alto", "Tutor Prova");
    ok(risp && risp.aiuto.stato === "risolta" && risp.aiuto.risposta.testo === "Tocca il pulsante blu in alto" && risp.aiuto.risposta.da === "Tutor Prova", "aiuto: la risposta breve viene salvata con autore e data");
    ok(A.richiesteTutor().length === 0 && A.rispondi("cAiuto", vAiuto.id, "   ", "T") === null, "aiuto: risolta esce dall'elenco e una risposta vuota non è valida");
    const voceLetta = TD.casellaUnisci([], [{ id: "a-letto", tipo: "aiuto", titolo: "Aiuto", da: "Anna", aiuto: { lezione: "L", passo: 1, passiTot: 2, passoTesto: "p", stato: "presa-in-carico", risposta: { testo: "Ecco fatto", da: "Tutor", quando: 1700000000000 } } }], 100)[0];
    ok(voceLetta.aiuto.stato === "presa-in-carico" && voceLetta.aiuto.risposta && voceLetta.aiuto.risposta.testo === "Ecco fatto", "aiuto: la casella cifrata conserva presa in carico e risposta");
    ok(casSrc.includes("Risposta del tutor") && casSrc.includes("Presa in carico") && aiutoSrc.includes("data-prendi") && aiutoSrc.includes("data-rispondi-form") && aiutoSrc.includes("Invia la risposta"), "aiuto: il tutor prende in carico e risponde, l'allievo legge la risposta nella casella");
    TD.db.clienti = clientiPrima;

    /* 66. ripasso per tutti i quiz e nell'app Allievo */
    const R = TD.ripasso;
    const sbag = [{ key: "mc:Che cos'è una cartella?", testo: "Che cos'è una cartella?" }, { key: "mc:Domanda senza collegamento", testo: "Domanda senza collegamento" }];
    const rS = R.perSbagliate(sbag, { nome: "Anna", giuste: 3, totale: 5 });
    ok(rS.nome === "Anna" && rS.errori === 2 && rS.lezioni.some((l) => l.id === "pc-1-1") && rS.senzaCollegamento.length === 1, "ripasso esteso: perSbagliate collega le lezioni alle domande sbagliate senza inventare");
    ok(R.lezioniDaSbagliate(sbag).length === rS.lezioni.length && R.normalizzaSbagliate(sbag).length === 2 && R.normalizzaSbagliate([null, {}, { key: "" }]).length === 0 && R.normalizzaSbagliate(["Testo"]).length === 1, "ripasso esteso: normalizza le sbagliate e ne ricava le lezioni");
    const qA = { tipo: "mc", key: "mc:Che cos'è una cartella?", testo: "Che cos'è una cartella?", opzioni: [{ t: "Contenitore", ok: true }, { t: "Virus", ok: false }] };
    const esA = TD.scambio.correggi([qA], { 0: "Virus" });
    const rQ = R.perQuiz([qA], esA, "Anna");
    ok(rQ.nome === "Anna" && rQ.errori === 1 && rQ.lezioni[0].id === "pc-1-1" && R.bloccoHtml(rQ, { messaggio: false }).includes("Ripasso mirato") && !R.bloccoHtml(rQ, { messaggio: false }).includes("<textarea"), "ripasso esteso: perQuiz e bloccoHtml per l'app Allievo");
    ok(R.bloccoHtml(R.perQuiz([qA], TD.scambio.correggi([qA], { 0: "Contenitore" }), "Anna"), {}) === "", "ripasso esteso: con tutte giuste il blocco non compare");
    ok(R.sbagliateDaCorrezione([qA], esA).length === 1 && R.sbagliateDaCorrezione([qA], esA)[0].key === "mc:Che cos'è una cartella?", "ripasso esteso: le sbagliate si salvano dalla correzione con la chiave della domanda");
    const quizSrc = leggi("assets/js/views-quiz.js"), allSrc = leggi("assets/js/app-allievo.js"), cliSrc = leggi("assets/js/views-clienti.js"), allieviSrc = leggi("assets/js/views-allievi.js");
    ok(quizSrc.includes("TD.ripasso") && quizSrc.includes("bloccoHtml") && quizSrc.includes("sbagliate"), "ripasso esteso: il risultato del quiz mostra il ripasso e salva le sbagliate");
    ok(allSrc.includes("TD.ripasso.bloccoHtml") && allSrc.includes("TD.conferme.cardHtml") && allSrc.includes("appuntamenti"), "ripasso esteso: la correzione nell'app Allievo mostra il ripasso e il kit porta gli appuntamenti");
    ok(cliSrc.includes("ripassoRiga") && cliSrc.includes("lezioniDaSbagliate"), "ripasso esteso: la scheda cliente propone il ripasso accanto ai risultati");
    ok(allieviSrc.includes("k.sbagliate") && allieviSrc.includes("sbagliateDaCorrezione"), "ripasso esteso: la consegna dell'allievo salva le sbagliate");

    /* 48. presenze automatiche dal quiz di gruppo */
    const au = TD.aula;
    ok(typeof au.presenzeQuiz === "function", "aula: funzione presenzeQuiz presente");
    const oggi = TD.oggi();
    const cAu = { id: "cAu", luogo: "Sede", partecipanti: [{ id: "pa", nome: "Anna" }, { id: "pb", nome: "Bruno" }, { id: "pc", nome: "Carla" }], registro: [] };
    const esNo = au.presenzeQuiz(cAu, { g1: {} }, { g1: "px" }, oggi);
    ok(esNo.ok === false && cAu.registro.length === 0, "aula: senza telefoni abbinati a partecipanti non inventa presenze");
    const es1 = au.presenzeQuiz(cAu, { g1: {}, g2: {}, g3: {} }, { g1: "pa", g2: "pb", g3: "p-out" }, oggi);
    ok(es1.ok && es1.creato && es1.aggiunti === 2 && cAu.registro.length === 1 && cAu.registro[0].stato === "svolta" && cAu.registro[0].presenti.join(",") === "pa,pb", "aula: crea la lezione di oggi con soli i partecipanti abbinati (Carla resta assente)");
    const es2 = au.presenzeQuiz(cAu, { g1: {}, g2: {} }, { g1: "pa", g2: "pc" }, oggi);
    ok(es2.ok && !es2.creato && es2.aggiunti === 1 && cAu.registro.length === 1 && cAu.registro[0].presenti.sort().join(",") === "pa,pb,pc", "aula: aggiorna la lezione di oggi senza duplicarla");
    cAu.registro = [{ id: "rP", data: "2026-12-30", ora: "10:00", stato: "pianificata" }];
    const es3 = au.presenzeQuiz(cAu, { g1: {} }, { g1: "pa" }, "2026-12-30");
    ok(es3.ok && es3.creato === false && cAu.registro[0].stato === "svolta" && cAu.registro[0].presenti.join(",") === "pa", "aula: la lezione pianificata di oggi diventa svolta e prende i presenti");
    ok(au.domandePubbliche(TD.generaQuiz({ liv: 0, dev: "pc", n: 1 })).every((q) => typeof q.key === "string" && q.key.length > 0), "aula: le domande pubbliche portano la chiave per il ripasso");
    const aulaSrc = leggi("assets/js/aula.js");
    ok(aulaSrc.includes("aPresenze") && aulaSrc.includes("presenzeQuiz") && aulaSrc.includes("sbagliate") && aulaSrc.includes("Segna presenti nella lezione di oggi"), "aula: pulsante presenze e sbagliate per giocatore");

    /* 56. nuova edizione del corso */
    const cOrig = { id: "cO", tipo: "ente", ragione: "Comune", referente: "Lucia", luogo: "Sala", dispositivi: ["pc"], livelli: { pc: 1 }, percorsoMisura: { obiettivi: ["a"], livello: 2 },
      partecipanti: [{ id: "p1", nome: "Anna" }, { id: "p2", nome: "Bruno" }], registro: [{ id: "r1", data: "2026-01-10" }], quiz: [{ id: "q1" }], compiti: [{ id: "k1" }], consegne: [{ id: "cs1" }], completate: ["pc-0-1"], attestati: [{ id: "a1" }], casella: { stanza: "x" }, casellaVoci: [{ id: "v1" }] };
    const ed = TD.nuovaEdizione(cOrig, 1700000000000);
    ok(ed && ed.id !== cOrig.id && ed.ragione === "Comune" && ed.referente === "Lucia" && ed.luogo === "Sala" && ed.dispositivi.join() === "pc" && ed.livelli.pc === 1, "nuova edizione: copia anagrafica, dispositivi e livelli");
    ok(ed.partecipanti.length === 2 && ed.partecipanti.every((p, i) => p.nome === cOrig.partecipanti[i].nome && p.id !== cOrig.partecipanti[i].id), "nuova edizione: copia i partecipanti con codici nuovi");
    ok(ed.percorsoMisura.livello === 2 && ed.percorsoMisura.obiettivi !== cOrig.percorsoMisura.obiettivi && ed.percorsoMisura.obiettivi[0] === "a", "nuova edizione: copia il percorso di misura senza condividerlo");
    ok(ed.registro.length === 0 && ed.quiz.length === 0 && ed.compiti.length === 0 && ed.consegne.length === 0 && ed.attestati.length === 0 && ed.completate.length === 0 && !ed.casella && !ed.casellaVoci, "nuova edizione: esclude registro, quiz, compiti, consegne, casella e attestati");
    ok(ed.edizione.di === "cO" && ed.edizione.numero === 2 && ed.stato === "attivo", "nuova edizione: ricorda da quale scheda deriva");
    const primaClienti = TD.db.clienti;
    TD.db.clienti = [cOrig];
    const creata = TD.creaNuovaEdizione("cO", 1700000000001);
    ok(creata && TD.db.clienti.length === 2 && TD.db.clienti[1].id === creata.id && TD.creaNuovaEdizione("non-esiste") === null, "nuova edizione: la scheda nuova viene salvata accanto alla vecchia");
    TD.db.clienti = primaClienti;
    ok(cliSrc.includes('id="nuovaEdizione"') && cliSrc.includes("TD.creaNuovaEdizione") && html.includes("corsi.js?v=" + VER) && sw.includes("assets/js/corsi.js?v=" + VER), "nuova edizione: pulsante nella scheda cliente e modulo in cache");

    /* 46. conferma presenza prossima lezione dall'app Allievo */
    const CO = TD.conferme;
    ok(!!CO && typeof CO.creaConferma === "function" && typeof CO.applicaConferma === "function" && typeof CO.riprova === "function", "conferme: modulo presente");
    const domani = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const appA = { id: "rApp", data: domani, ora: "17:00", durata: 60, luogo: "Sala", argomenti: ["pc-0-1"] };
    const appVecchio = { id: "rVecchio", data: "2020-01-01", ora: "10:00" };
    const dApp = { appuntamenti: [appVecchio, appA], allievo: { clienteId: "cConf", nome: "Anna Bianchi", ente: "Comune" }, casellaVoci: [] };
    const pross = CO.prossima(dApp);
    ok(pross && pross.id === "rApp" && pross.data === domani, "conferme: sceglie la prossima lezione futura ordinata per data e ora");
    const allievoPrima = TD.db.allievo;
    TD.db.allievo = { clienteId: "cConf", nome: "Anna Bianchi", ente: "Comune" };
    const recC = CO.creaConferma(appA, "confermato", "Arrivo alle 17:10", 1700000000000);
    ok(recC.risposta === "confermato" && recC.stato === "da-inviare" && recC.clienteId === "cConf" && recC.appuntamentoId === "rApp" && recC.data === domani, "conferme: crea la risposta con i dati della lezione");
    const recR = CO.creaConferma(appA, "rinvio", "Sono influenzata", 1700000000001);
    TD.db.allievo = allievoPrima;
    ok(recR.risposta === "rinvio" && CO.testoConferma(recR).indexOf("Vorrei rinviare") > 0 && CO.testoConferma(recR).indexOf("Sono influenzata") > 0 && CO.testoConferma(recC).indexOf("Confermo la presenza") > 0, "conferme: testi pronti per conferma e richiesta di rinvio");
    const vConf = TD.casellaUnisci([], [CO.voceDaConferma(recC)], 100)[0];
    ok(vConf.tipo === "conferma" && vConf.conferma.stato === "confermato" && vConf.conferma.gestita === false && vConf.conferma.data === domani, "conferme: la voce per la casella è pulita e accettata");
    const vConfR = TD.casellaUnisci([], [CO.voceDaConferma(recR)], 100)[0];
    ok(vConfR.tipo === "conferma" && vConfR.conferma.stato === "rinvio" && vConfR.titolo.indexOf("rinviare") > 0, "conferme: la richiesta di rinvio arriva come conferma di tipo rinvio");
    const clientiConf = TD.db.clienti;
    const cConf = { id: "cConf", nome: "Anna", cognome: "Bianchi", registro: [Object.assign({}, appA, { stato: "pianificata" })], casellaVoci: [] };
    TD.db.clienti = [cConf];
    const voceConf = CO.voceDaConferma(recC);
    cConf.casellaVoci = TD.casellaUnisci([], [voceConf], 100);
    ok(CO.confermeTutor().length === 1 && CO.confermeTutor()[0].clienteId === "cConf" && CO.confermeTutor()[0].stato === "confermato", "conferme: il tutor vede la conferma in attesa");
    const esConf = CO.applicaConferma("cConf", voceConf.id, 1700000000100);
    ok(esConf.ok && cConf.registro[0].confermaAllievo === "confermato" && esConf.voce.conferma.gestita === true && CO.confermeTutor().length === 0, "conferme: la conferma si riporta sull'appuntamento pianificato e sparisce dalle in attesa");
    const voceRinvio = CO.voceDaConferma(CO.creaConferma(appA, "rinvio", "Non posso", 1700000000200));
    cConf.casellaVoci = TD.casellaUnisci(cConf.casellaVoci, [voceRinvio], 100);
    const esRinvio = CO.applicaConferma("cConf", voceRinvio.id, 1700000000300);
    ok(esRinvio.ok && cConf.registro[0].rinvioRichiesto === true && cConf.registro[0].notaRinvio === "Non posso" && esRinvio.voce.conferma.esito.indexOf("rinvio") > 0, "conferme: la richiesta di rinvio si segna in agenda con il motivo");
    const voceSenza = CO.voceDaConferma(CO.creaConferma({ id: "rAltro", data: "2019-01-01" }, "confermato", "", 1700000000400));
    cConf.casellaVoci = TD.casellaUnisci(cConf.casellaVoci, [voceSenza], 100);
    const esSenza = CO.applicaConferma("cConf", voceSenza.id, 1700000000500);
    ok(esSenza.ok === false && esSenza.voce.conferma.gestita === true && esSenza.voce.conferma.esito.indexOf("non trovato") > 0, "conferme: se l'appuntamento non c'è la voce lo dice senza inventare");
    TD.db.clienti = clientiConf;
    const altroSrc = leggi("assets/js/views-altro.js");
    ok(HTML_CONFERME_OK(), "conferme: aggancio completo fra app Allievo, casella, aiuto, agenda e avvio");
    function HTML_CONFERME_OK() {
      const initC = initSrc, aiutoC = aiutoSrc, casC = casSrc;
      return altroSrc.includes("confermeTutor") && altroSrc.includes("applicaConferma") && altroSrc.includes("Metti in agenda") &&
        altroSrc.indexOf("Agenda ascolta le caselle") > altroSrc.indexOf('TD.rotta("/agenda"') && altroSrc.includes('stanza: cs.stanza + "-casella"') && altroSrc.includes("TD.conferme.applicaTutte(c)") &&
        allSrc.includes("#/correzione/") && allSrc.includes("cardHtml") &&
        casC.includes("applicaTutte") && aiutoC.includes("applicaTutte") && initC.includes("TD.conferme.riprova") &&
        html.includes("conferme.js?v=" + VER) && htmlA.includes("conferme.js?v=" + VER) && sw.includes("assets/js/conferme.js?v=" + VER) && swA.includes("../assets/js/conferme.js?v=" + VER);
    }

    /* 22. lettura ad alta voce passo per passo */
    const gg = TD.GUIDE[0];
    const gHtml = TD.guidaHtml(gg, false);
    ok(gHtml.includes('data-passo="1"') && gHtml.includes('data-leggi-passo="1"') && gHtml.includes('data-leggi-passo="' + gg.passi.length + '"'), "lettura a passi: ogni passo ha data-passo e il pulsante Leggi questo passo");
    const gSolo = TD.guidaHtml(gg, false, { passo: 2 });
    ok(gSolo.includes('data-passo="2"') && !gSolo.includes("data-leggi-passo"), "lettura a passi: nel singolo passo non compaiono i pulsanti dell'elenco");
    const guideSrc = leggi("assets/js/guide.js");
    ok(guideSrc.includes("passo-attivo") && guideSrc.includes("segnaPasso") && guideSrc.includes('id="gFerma"') && guideSrc.includes("leggiPasso") && guideSrc.includes("data-leggi-passo") && guideSrc.includes("Leggi un passo alla volta"), "lettura a passi: evidenzia il passo attivo, legge un passo alla volta e ha Ferma");
    ok(guideSrc.includes("TD.zitto") && guideSrc.includes("leggiPasso(attivo < g.passi.length ? attivo + 1 : 1)"), "lettura a passi: il pulsante principale avanza di un passo e si ferma a fine passo");
  }
  ok(JSON.parse(leggi("desktop/package.json")).version === VER, "desktop/package.json deve avere la versione " + VER);
})().then(fine, (e) => { ok(false, "scambio: " + e.stack); fine(); });

function fine() {
console.log((errori ? "✗ " : "✓ ") + (prove - errori) + "/" + prove + " verifiche superate");
process.exit(errori ? 1 : 0);
}
