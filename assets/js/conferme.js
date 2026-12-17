/* ==========================================================================
   Tutor Digitale · conferma di presenza della prossima lezione (46)
   L'allievo conferma o chiede di rinviare la prossima lezione dall'app
   Allievo. La risposta viaggia cifrata nella casella condivisa del cliente
   (come «Chiedi aiuto»), resta in attesa se offline e arriva all'agenda del
   tutor senza account né server.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";
  const E = TD.esc, I = TD.icona;
  const MASSIMO = 500;

  function testo(v, max) { return String(v == null ? "" : v).trim().slice(0, max || MASSIMO); }
  function oggi() { return TD.oggi(); }
  function appSicuro(a) {
    if (!a || typeof a !== "object") return null;
    const data = /^\d{4}-\d{2}-\d{2}$/.test(String(a.data || "")) ? a.data : "";
    if (!data) return null;
    return { id: testo(a.id, 80), data: data, ora: testo(a.ora, 5), durata: Number(a.durata) || 60, luogo: testo(a.luogo, 120),
      argomenti: (Array.isArray(a.argomenti) ? a.argomenti : []).map(function (x) { return testo(x, 120); }).filter(Boolean).slice(0, 8) };
  }
  function prossima(d) {
    const lista = (Array.isArray(d && d.appuntamenti) ? d.appuntamenti : []).map(appSicuro).filter(Boolean)
      .filter(function (a) { return a.data >= oggi(); })
      .sort(function (a, b) { return (a.data + a.ora).localeCompare(b.data + b.ora); });
    return lista[0] || null;
  }
  function dataOra(a) {
    return TD.dataLunga(a.data) + (a.ora ? " alle " + a.ora : "");
  }
  function creaConferma(app, stato, messaggio, adesso) {
    const d = TD.db || {}, all = d.allievo || {};
    const a = appSicuro(app) || { id: "", data: "", ora: "" };
    const clienteId = testo(all.clienteId, 80);
    const s = stato === "rinvio" ? "rinvio" : "confermato";
    return {
      id: "conf-" + (clienteId || "x") + "-" + (a.id || a.data || "lezione"),
      clienteId: clienteId, nome: testo(all.nome, 80),
      appuntamentoId: a.id, data: a.data, ora: a.ora,
      risposta: s, stato: "da-inviare", messaggio: testo(messaggio, MASSIMO), creato: adesso || Date.now()
    };
  }
  function voceDaConferma(r) {
    const rinvio = (r.risposta || r.stato) === "rinvio";
    return {
      id: r.id, tipo: "conferma",
      titolo: rinvio ? "Chiede di rinviare la lezione del " + TD.dataIt(r.data) : "Conferma la lezione del " + TD.dataIt(r.data),
      da: r.nome || "Allievo", creato: r.creato || Date.now(), t: r.creato || Date.now(), scade: 0,
      conferma: {
        clienteId: r.clienteId || "", nome: r.nome || "", appuntamentoId: r.appuntamentoId || "",
        data: r.data || "", ora: r.ora || "", stato: rinvio ? "rinvio" : "confermato",
        messaggio: testo(r.messaggio, MASSIMO), gestita: false, esito: "", quando: 0
      }
    };
  }
  function testoConferma(r) {
    const testa = "Ciao, sono " + (r.nome || "un allievo") + ". ";
    const lez = "la lezione del " + (TD.dataLunga(r.data) || r.data) + (r.ora ? " alle " + r.ora : "");
    return testa + ((r.risposta || r.stato) === "rinvio" ? "Vorrei rinviare " + lez + "." + (r.messaggio ? "\nMotivo: " + r.messaggio : "") : "Confermo la presenza a " + lez + "." + (r.messaggio ? "\nNota: " + r.messaggio : ""));
  }
  function haCasella() {
    const d = TD.db || {};
    return !!(d.allievo && d.casella && TD.idOk(d.casella.stanza) && /^[A-Za-z0-9_-]{43}$/.test(String(d.casella.chiave || "")));
  }
  function segnaStato(id, stato) {
    const d = TD.db;
    if (!d || !Array.isArray(d.conferme)) return;
    const r = d.conferme.find(function (x) { return x && x.id === id; });
    if (r && r.stato !== stato) { r.stato = stato; TD.salva(); }
  }
  function salvaLocale(r) {
    const d = TD.db;
    d.conferme = Array.isArray(d.conferme) ? d.conferme : [];
    const i = d.conferme.findIndex(function (x) { return x && x.id === r.id; });
    const vecchio = i >= 0 ? d.conferme[i] : null;
    const invariata = vecchio && vecchio.stato === "inviata" && vecchio.risposta === r.risposta && vecchio.messaggio === r.messaggio && vecchio.data === r.data;
    const rec = Object.assign({}, r, { stato: invariata ? "inviata" : "da-inviare" });
    if (i >= 0) d.conferme[i] = rec; else d.conferme.push(rec);
    if (d.allievo && d.casella) {
      const voce = voceDaConferma(r);
      d.casellaVoci = TD.casellaUnisci(d.casellaVoci || [], [voce]);
    }
    TD.salva();
    return rec;
  }
  async function invia(r) {
    if (TD.MODO !== "allievo") return { ok: false, stato: "non-allievo" };
    const d = TD.db || {};
    if (!d.allievo) { segnaStato(r.id, "senza-profilo"); return { ok: false, stato: "senza-profilo" }; }
    if (!r.nome) r.nome = d.allievo.nome || "";
    if (!r.clienteId) r.clienteId = d.allievo.clienteId || "";
    if (!haCasella()) { segnaStato(r.id, "senza-casella"); return { ok: false, stato: "senza-casella" }; }
    segnaStato(r.id, "da-inviare");
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, stato: "da-inviare", offline: true };
    let canale = null;
    try {
      canale = await TD.relay.collega({ stanza: d.casella.stanza + "-casella", chiave: d.casella.chiave, accettaVecchi: true, suMessaggio: function () {}, suStato: function () {} });
      if (!canale || typeof canale.invia !== "function") throw new Error("Canale non disponibile.");
      let voci = TD.casellaUnisci(d.casellaVoci || [], []);
      if (!voci.some(function (v) { return v.id === r.id; })) voci = TD.casellaUnisci(voci, [voceDaConferma(r)]);
      const inviato = await canale.invia({ t: "casella", voci: voci, da: (d.allievo && d.allievo.nome) || "Allievo", nuova: true }, { trattieni: true });
      if (!inviato) throw new Error("Invio non riuscito.");
      segnaStato(r.id, "inviata");
      return { ok: true, stato: "inviata" };
    } catch (e) {
      segnaStato(r.id, "da-inviare");
      return { ok: false, stato: "da-inviare", messaggio: e && e.message ? e.message : "Non riesco a inviare ora." };
    } finally {
      try { if (canale && typeof canale.chiudi === "function") canale.chiudi(); } catch (e) {}
    }
  }
  let inCorso = false;
  async function riprova() {
    if (inCorso || TD.MODO !== "allievo") return 0;
    const d = TD.db || {};
    if (!Array.isArray(d.conferme) || !d.conferme.length || !haCasella()) return 0;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;
    inCorso = true;
    let inviate = 0;
    try {
      for (const r of d.conferme.slice()) {
        if (!r || r.stato === "inviata") continue;
        const esito = await invia(r);
        if (esito && esito.ok) inviate++;
        if (esito && esito.offline) break;
      }
    } finally { inCorso = false; }
    return inviate;
  }

  /* ------------------------------------------------------------ tutor */
  function confermeTutor() {
    const out = [];
    if (TD.MODO === "allievo" || !TD.db || !Array.isArray(TD.db.clienti)) return out;
    TD.db.clienti.forEach(function (c) {
      (c.casellaVoci || []).forEach(function (v) {
        if (!v || v.tipo !== "conferma" || v.eliminata || !v.conferma || v.conferma.gestita) return;
        out.push({
          id: v.id, clienteId: c.id, cliente: TD.nomeCliente(c), nome: v.conferma.nome || v.da || TD.nomeCliente(c),
          appuntamentoId: v.conferma.appuntamentoId || "", data: v.conferma.data || "", ora: v.conferma.ora || "",
          stato: v.conferma.stato === "rinvio" ? "rinvio" : "confermato", messaggio: v.conferma.messaggio || "", creato: v.creato || 0
        });
      });
    });
    return out.sort(function (a, b) { return (b.creato || 0) - (a.creato || 0); });
  }
  /* applica una conferma all'agenda: trova l'incontro pianificato (per id o, se
     il tutor lo ha spostato, per data) e vi scrive l'esito; la voce resta nella
     casella come «gestita». Se l'incontro non c'è più, lo dice senza inventare. */
  function applicaConferma(clienteId, voceId, adesso) {
    const c = TD.cliente(clienteId);
    if (!c || !Array.isArray(c.casellaVoci)) return { ok: false, motivo: "cliente" };
    const v = c.casellaVoci.find(function (x) { return x && x.id === voceId && x.tipo === "conferma" && x.conferma; });
    if (!v || v.conferma.gestita) return { ok: false, motivo: "gestita" };
    const reg = c.registro || [];
    let r = reg.find(function (x) { return x && x.id === v.conferma.appuntamentoId && x.stato === "pianificata"; }) ||
      reg.find(function (x) { return x && x.data === v.conferma.data && x.stato === "pianificata"; });
    const quando = adesso || Date.now();
    if (!r) {
      v.conferma.gestita = true; v.conferma.quando = quando;
      v.conferma.esito = "Appuntamento non trovato in agenda (forse è stato spostato o chiuso).";
      v.t = quando; c.casellaVoci = TD.casellaUnisci(c.casellaVoci, [v]); TD.salva();
      return { ok: false, motivo: "appuntamento", voce: v };
    }
    if (v.conferma.stato === "rinvio") {
      r.rinvioRichiesto = true;
      r.notaRinvio = v.conferma.messaggio || "";
      r.richiestaRinvio = { il: quando, messaggio: r.notaRinvio };
      v.conferma.esito = "Richiesta di rinvio in agenda per il " + TD.dataIt(r.data) + ".";
    } else {
      r.confermaAllievo = "confermato";
      r.confermatoIl = quando;
      if (r.rinvioRichiesto) { r.rinvioRichiesto = false; r.notaRinvio = ""; }
      v.conferma.esito = "Presenza confermata per il " + TD.dataIt(r.data) + ".";
    }
    v.conferma.gestita = true; v.conferma.quando = quando; v.t = quando;
    c.casellaVoci = TD.casellaUnisci(c.casellaVoci, [v]);
    TD.salva();
    return { ok: true, incontroId: r.id, stato: v.conferma.stato, voce: v };
  }
  function applicaTutte(c, adesso) {
    if (!c || !Array.isArray(c.casellaVoci)) return 0;
    let n = 0;
    c.casellaVoci.slice().forEach(function (v) {
      if (v && v.tipo === "conferma" && v.conferma && !v.conferma.gestita) {
        const es = applicaConferma(c.id, v.id, adesso);
        if (es && es.ok) n++;
      }
    });
    return n;
  }

  /* ------------------------------------------------------------ app Allievo: home */
  function statoLocale(d, appId) {
    const lista = Array.isArray(d && d.conferme) ? d.conferme : [];
    return lista.slice().reverse().find(function (x) { return x && x.appuntamentoId === appId; }) || null;
  }
  function cardHtml(d) {
    const app = prossima(d);
    if (!app) return "";
    const rec = statoLocale(d, app.id);
    const stato = rec ? (rec.stato === "inviata" ? '<span class="pill ok">' + I("check") + (rec.risposta === "rinvio" ? "Richiesta inviata" : "Confermata") + "</span>" :
      rec.stato === "da-inviare" ? '<span class="pill warn">' + I("clock") + "Da inviare</span>" :
      '<span class="pill warn">' + I("alert") + "Salvata, non ancora inviata</span>") : "";
    const risposta = rec ? '<p class="muted text-small" id="confEsito">' + (rec.stato === "inviata" ? (rec.risposta === "rinvio" ? "Hai chiesto di rinviare: il tutor lo vede nell'agenda." : "Hai confermato la presenza al tutor.") : "La risposta non è ancora partita: riprova quando c'è Internet oppure copia il messaggio e mandalo tu.") + "</p>" : '<p class="muted text-small" id="confEsito"></p>';
    return '<section class="card" id="confCard"><h2>' + I("calendar") + "Prossima lezione</h2>" +
      '<p><strong>' + E(dataOra(app)) + "</strong>" + (app.luogo ? " · " + E(app.luogo) : "") + (app.argomenti.length ? "<br><span class=\"muted text-small\">" + E(app.argomenti.join(" · ")) + "</span>" : "") + " " + stato + "</p>" +
      '<label class="field"><span>Messaggio per il tutor (facoltativo)</span><textarea id="confMsg" rows="2" maxlength="500" placeholder="Es. arrivo dieci minuti dopo"></textarea></label>' +
      '<div class="actions"><button class="btn btn-primary" type="button" id="confSi">' + I("check") + "Confermo la presenza</button>" +
      '<button class="btn" type="button" id="confRinvia">' + I("clock") + "Chiedo di rinviare</button>" +
      (rec ? '<button class="btn btn-ghost" type="button" id="confCopia">' + I("copy") + "Copia il messaggio</button>" : "") + "</div>" + risposta + "</section>";
  }
  function collegaCard() {
    const si = document.getElementById("confSi"), rinvio = document.getElementById("confRinvia");
    if (!si && !rinvio) return;
    const d = TD.db || {};
    const app = prossima(d);
    if (!app) return;
    async function manda(stato) {
      const msg = (document.getElementById("confMsg") || {}).value || "";
      const r = creaConferma(app, stato, msg, Date.now());
      salvaLocale(r);
      const esito = await invia(r);
      if (esito && esito.ok) { TD.toast(stato === "rinvio" ? "Richiesta di rinvio inviata al tutor." : "Presenza confermata al tutor."); TD.render(); return; }
      const el = document.getElementById("confEsito");
      if (el) el.textContent = esito && esito.offline ? "Sei offline: la risposta è salvata e partirà appena torna Internet." :
        "Risposta salvata, ma non è partita ora: riproverà appena torna Internet; puoi anche copiarla e mandarla tu.";
    }
    if (si) si.onclick = function () { manda("confermato"); };
    if (rinvio) rinvio.onclick = function () { manda("rinvio"); };
    const copia = document.getElementById("confCopia");
    if (copia) copia.onclick = function () {
      const rec = statoLocale(TD.db, app.id);
      if (!rec) return;
      const t = testoConferma(rec);
      if (TD.scambio && TD.scambio.copia) TD.scambio.copia(t).then(function (ok) { TD.toast(ok ? "Messaggio copiato." : "Copia non riuscita."); });
    };
  }

  if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("online", function () { riprova(); });

  TD.conferme = {
    prossima: prossima,
    creaConferma: creaConferma,
    voceDaConferma: voceDaConferma,
    testoConferma: testoConferma,
    salvaLocale: salvaLocale,
    invia: invia,
    riprova: riprova,
    confermeTutor: confermeTutor,
    applicaConferma: applicaConferma,
    applicaTutte: applicaTutte,
    statoLocale: statoLocale,
    cardHtml: cardHtml,
    collegaCard: collegaCard
  };
})();
