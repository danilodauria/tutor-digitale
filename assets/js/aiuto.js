/* ==========================================================================
   Tutor Digitale · «Chiedi aiuto» dall'app Allievo (41)
   La richiesta parte dal passo bloccato della lezione, porta con sé cliente,
   lezione e passo, e viaggia nella casella condivisa cifrata del cliente.
   Offline resta in attesa e riparte quando torna Internet; senza profilo o
   senza casella non inventa un destinatario: resta salvata e si può copiare.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";
  const E = TD.esc, I = TD.icona;
  const MAX_TESTO = 1000;

  function testo(v, max) { return String(v == null ? "" : v).trim().slice(0, max || MAX_TESTO); }
  function intero(v, max) { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(max || 999, n) : 0; }

  function creaRichiesta(lezione, indice, messaggio, adesso) {
    const d = TD.db || {};
    const all = d.allievo || null;
    const passi = lezione && Array.isArray(lezione.passi) ? lezione.passi : [];
    const i = Math.max(0, Math.min(passi.length ? passi.length - 1 : 0, Math.floor(Number(indice) || 0)));
    return {
      id: TD.uid("aiuto"),
      clienteId: all ? testo(all.clienteId, 80) : "",
      nome: all ? testo(all.nome, 80) : "",
      lezioneId: testo(lezione && lezione.id, 80),
      lezione: testo(lezione && lezione.titolo, 160),
      passo: i + 1,
      passiTot: passi.length,
      passoTesto: testo(passi[i], MAX_TESTO),
      messaggio: testo(messaggio, MAX_TESTO),
      creato: adesso || Date.now()
    };
  }
  function voceDaRichiesta(r) {
    return {
      id: r.id, tipo: "aiuto", titolo: "Aiuto: " + (r.lezione || "lezione"), da: r.nome || "Allievo",
      creato: r.creato || Date.now(), t: Date.now(), scade: 0,
      aiuto: {
        clienteId: r.clienteId || "", nome: r.nome || "", lezioneId: r.lezioneId || "", lezione: r.lezione || "",
        passo: intero(r.passo), passiTot: intero(r.passiTot), passoTesto: testo(r.passoTesto, MAX_TESTO),
        messaggio: testo(r.messaggio, MAX_TESTO), stato: "aperta"
      }
    };
  }
  function testoRichiesta(r) {
    return "Ciao, sono " + (r.nome || "un allievo") + ". Ho bisogno di aiuto su Tutor Digitale.\n" +
      "Lezione: " + (r.lezione || "") + "\n" +
      "Passo " + (r.passo || 1) + " di " + (r.passiTot || 1) + ": " + (r.passoTesto || "") +
      (r.messaggio ? "\n\nCosa non capisco: " + r.messaggio : "");
  }
  function haCasella() {
    const d = TD.db || {};
    return !!(d.allievo && d.casella && TD.idOk(d.casella.stanza) && /^[A-Za-z0-9_-]{43}$/.test(String(d.casella.chiave || "")));
  }
  function salvaLocale(r) {
    const d = TD.db;
    d.aiuto = Array.isArray(d.aiuto) ? d.aiuto : [];
    const i = d.aiuto.findIndex(function (x) { return x && x.id === r.id; });
    const rec = Object.assign({}, r, { stato: i >= 0 ? (d.aiuto[i].stato || "da-inviare") : "da-inviare" });
    if (i >= 0) d.aiuto[i] = rec; else d.aiuto.push(rec);
    if (d.allievo && d.casella) {
      const voce = voceDaRichiesta(r);
      d.casellaVoci = TD.casellaUnisci(d.casellaVoci || [], [voce]);
    }
    TD.salva();
    return rec;
  }
  function segnaStato(id, stato) {
    const d = TD.db;
    if (!d || !Array.isArray(d.aiuto)) return;
    const r = d.aiuto.find(function (x) { return x && x.id === id; });
    if (r && r.stato !== stato) { r.stato = stato; TD.salva(); }
  }
  async function invia(r) {
    if (TD.MODO !== "allievo") return { ok: false, stato: "non-allievo" };
    const d = TD.db || {};
    if (!d.allievo) { segnaStato(r.id, "senza-profilo"); return { ok: false, stato: "senza-profilo" }; }
    if (!r.nome) r.nome = d.allievo.nome || "";
    if (!r.clienteId) r.clienteId = d.allievo.clienteId || "";
    if (!haCasella()) { segnaStato(r.id, "senza-casella"); return { ok: false, stato: "senza-casella" }; }
    if (Array.isArray(d.aiuto)) { const rec = d.aiuto.find(function (x) { return x && x.id === r.id; }); if (rec) { rec.nome = r.nome; rec.clienteId = r.clienteId; } }
    segnaStato(r.id, "da-inviare");
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, stato: "da-inviare", offline: true };
    let canale = null;
    try {
      canale = await TD.relay.collega({
        stanza: d.casella.stanza + "-casella", chiave: d.casella.chiave, accettaVecchi: true,
        suMessaggio: function () {}, suStato: function () {}
      });
      if (!canale || typeof canale.invia !== "function") throw new Error("Canale non disponibile.");
      let voci = TD.casellaUnisci(d.casellaVoci || [], []);
      if (!voci.some(function (v) { return v.id === r.id; })) voci = TD.casellaUnisci(voci, [voceDaRichiesta(r)]);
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
    if (!Array.isArray(d.aiuto) || !d.aiuto.length || !haCasella()) return 0;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;
    inCorso = true;
    let inviate = 0;
    try {
      for (const r of d.aiuto.slice()) {
        if (!r || r.stato === "inviata") continue;
        const esito = await invia(r);
        if (esito && esito.ok) inviate++;
        if (esito && esito.offline) break;
      }
    } finally { inCorso = false; }
    return inviate;
  }
  function richiesteTutor() {
    const out = [];
    if (TD.MODO === "allievo" || !TD.db || !Array.isArray(TD.db.clienti)) return out;
    TD.db.clienti.forEach(function (c) {
      (c.casellaVoci || []).forEach(function (v) {
        if (!v || v.tipo !== "aiuto" || v.eliminata || !v.aiuto) return;
        if (v.aiuto.stato === "risolta") return;
        out.push({
          id: v.id, clienteId: c.id, cliente: TD.nomeCliente(c), nome: v.aiuto.nome || v.da || TD.nomeCliente(c),
          lezioneId: v.aiuto.lezioneId || "", lezione: v.aiuto.lezione || "", passo: v.aiuto.passo || 0,
          passiTot: v.aiuto.passiTot || 0, passoTesto: v.aiuto.passoTesto || "", messaggio: v.aiuto.messaggio || "",
          stato: v.aiuto.stato === "presa-in-carico" ? "presa-in-carico" : "aperta", risposta: v.aiuto.risposta || null,
          creato: v.creato || 0
        });
      });
    });
    return out.sort(function (a, b) { return (b.creato || 0) - (a.creato || 0); });
  }

  /* presa in carico e risposta breve: la voce aggiornata resta nella casella
     cifrata del cliente, così l'allievo la legge nella sua app */
  function aggiornaRichiesta(clienteId, id, cambia) {
    const c = TD.cliente(clienteId);
    if (!c || !Array.isArray(c.casellaVoci)) return null;
    const v = c.casellaVoci.find(function (x) { return x && x.id === id && x.tipo === "aiuto" && x.aiuto; });
    if (!v) return null;
    cambia(v.aiuto);
    v.t = Date.now();
    c.casellaVoci = TD.casellaUnisci(c.casellaVoci, [v]);
    TD.salva();
    return v;
  }
  function prendiInCarico(clienteId, id) {
    return aggiornaRichiesta(clienteId, id, function (a) { if (a.stato !== "risolta") a.stato = "presa-in-carico"; });
  }
  function rispondi(clienteId, id, testoRisposta, da) {
    const t = testo(testoRisposta, MAX_TESTO);
    if (!t) return null;
    return aggiornaRichiesta(clienteId, id, function (a) {
      a.stato = "risolta";
      a.risposta = { testo: t, da: testo(da || (TD.db.profilo && TD.db.profilo.nome) || "Tutor", 60), quando: Date.now() };
    });
  }
  async function pubblicaCasella(c) {
    if (!c || !c.casella) return { ok: false, messaggio: "casella" };
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, offline: true };
    let canale = null;
    try {
      canale = await TD.relay.collega({ stanza: c.casella.stanza + "-casella", chiave: c.casella.chiave, accettaVecchi: true, suMessaggio: function () {}, suStato: function () {} });
      if (!canale || typeof canale.invia !== "function") throw new Error("Canale non disponibile.");
      const inviato = await canale.invia({ t: "casella", voci: c.casellaVoci || [], da: (TD.db.profilo && TD.db.profilo.nome) || "Tutor", nuova: true }, { trattieni: true });
      return { ok: !!inviato };
    } catch (e) { return { ok: false, messaggio: e && e.message ? e.message : "Invio non riuscito." }; }
    finally { try { if (canale && typeof canale.chiudi === "function") canale.chiudi(); } catch (e) {} }
  }

  /* ------------------------------------------------------------ dialogo nell'app Allievo */
  function chiedi(lezione, indice) {
    if (!lezione) return;
    const passi = Array.isArray(lezione.passi) ? lezione.passi : [];
    const i = Math.max(0, Math.min(passi.length ? passi.length - 1 : 0, Math.floor(Number(indice) || 0)));
    const profilo = !!(TD.db && TD.db.allievo);
    const casellaOk = haCasella();
    const box = document.createElement("div");
    box.className = "modal";
    box.id = "aiutoModal";
    box.innerHTML = '<form class="modal-box form" role="dialog" aria-modal="true"><h2>' + I("alert") + " Chiedi aiuto</h2>" +
      '<p><strong>' + E(lezione.titolo) + "</strong></p>" +
      '<p class="muted text-small">Passo ' + (i + 1) + " di " + passi.length + "</p>" +
      '<p class="read">' + E(passi[i] || "") + "</p>" +
      '<label class="field"><span>Cosa non capisce? (facoltativo)</span><textarea name="messaggio" rows="3" maxlength="1000" placeholder="Es. Non trovo il pulsante giusto…"></textarea></label>' +
      '<p class="muted text-small" data-avviso>' + (casellaOk
        ? "La richiesta arriva al tutor con il tuo nome, la lezione e questo passo."
        : (profilo ? "Manca la casella condivisa: la richiesta resta salvata e puoi copiarla per mandarla tu. Chiedi al tutor un kit aggiornato." : "Per inviare la richiesta al tutor, attiva prima l'app con il link o il file del kit. Puoi copiare il messaggio e mandarlo tu.")) + "</p>" +
      '<div class="actions"><button class="btn btn-primary" type="submit">' + I("upload") + (casellaOk ? "Invia al tutor" : "Salva la richiesta") + "</button>" +
        '<button class="btn" type="button" data-copia>' + I("copy") + "Copia il messaggio</button>" +
        '<button class="btn btn-ghost" type="button" data-chiudi>Chiudi</button></div>' +
      '<p class="muted text-small" data-esito role="status"></p></form>';
    document.body.appendChild(box);
    const f = box.querySelector("form");
    function corrente() { return creaRichiesta(lezione, i, f.messaggio.value, Date.now()); }
    function chiudi() { box.remove(); }
    box.querySelector("[data-chiudi]").onclick = chiudi;
    box.addEventListener("click", function (e) { if (e.target === box) chiudi(); });
    box.querySelector("[data-copia]").onclick = function () {
      const testo = testoRichiesta(corrente());
      if (TD.scambio && TD.scambio.copia) TD.scambio.copia(testo).then(function (ok) { TD.toast(ok ? "Messaggio copiato." : "Copia non riuscita: selezionalo a mano."); });
      else if (typeof navigator !== "undefined" && navigator.clipboard) navigator.clipboard.writeText(testo).then(function () { TD.toast("Messaggio copiato."); }).catch(function () {});
      else TD.toast("Copia non disponibile.");
    };
    f.onsubmit = async function (e) {
      e.preventDefault();
      const bottone = f.querySelector('button[type="submit"]');
      if (bottone.disabled) return;
      bottone.disabled = true;
      const r = corrente();
      salvaLocale(r);
      const esito = await invia(r);
      const esitoEl = f.querySelector("[data-esito]");
      if (esito.ok) {
        chiudi();
        TD.toast("Richiesta di aiuto inviata al tutor.");
        return;
      }
      if (esito.stato === "senza-profilo" || esito.stato === "senza-casella") {
        esitoEl.textContent = esito.stato === "senza-profilo"
          ? "Richiesta salvata in questa app: non è ancora stato possibile mandarla al tutor. Copia il messaggio e mandalo tu, oppure attiva l'app con il kit."
          : "Richiesta salvata in questa app, ma manca la casella condivisa per raggiungere il tutor. Copia il messaggio e mandalo tu.";
      } else if (esito.offline) {
        esitoEl.textContent = "Sei offline: la richiesta è salvata e partirà appena torna Internet. Puoi anche copiarla e mandarla tu.";
      } else {
        esitoEl.textContent = "Richiesta salvata, ma non è partita ora" + (esito.messaggio ? " (" + esito.messaggio + ")" : "") + ". Riproverà appena torna Internet; puoi anche copiarla e mandarla tu.";
      }
    };
    const ta = box.querySelector("textarea"); if (ta) ta.focus();
  }

  /* ------------------------------------------------------------ vista del tutor */
  function quando(t) {
    const d = new Date(t || 0);
    if (!Number.isFinite(d.getTime())) return "";
    return d.toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function elencoTutor() {
    const lista = richiesteTutor();
    if (!lista.length) {
      return '<div class="card empty"><p>Nessuna richiesta di aiuto.</p><p class="muted text-small">Le richieste arrivano quando l\'allievo ha attivato l\'app con il kit del tutor e tocca «Chiedi aiuto» su un passo. Se l\'allievo non ha ancora un profilo o è offline, la richiesta non arriva qui: resta nella sua app.</p></div>';
    }
    return '<section class="card"><h2>' + I("alert") + "Richieste (" + lista.length + ")</h2>" + lista.map(function (r) {
      const stato = r.stato === "presa-in-carico" ? '<span class="pill">' + I("clock") + "Presa in carico</span>" : '<span class="pill warn">' + I("alert") + "Da leggere</span>";
      return '<article class="casella-voce"><div><strong>' + E(r.nome || r.cliente) + " · " + E(r.lezione) + "</strong> " + stato +
        '<small>Cliente: ' + E(r.cliente) + " · Passo " + E(r.passo) + " di " + E(r.passiTot) + " · " + E(quando(r.creato)) + "</small>" +
        '<p class="read"><strong>Passo:</strong> ' + E(r.passoTesto) + "</p>" +
        (r.messaggio ? '<p class="read">' + E(r.messaggio) + "</p>" : "") +
        (r.risposta ? '<p class="read"><strong>Risposta inviata:</strong> ' + E(r.risposta.testo) + "</p>" : "") +
        '<div class="actions"><a class="btn btn-sm btn-primary" href="#/casella/' + E(r.clienteId) + '">' + I("lock") + "Apri la casella</a>" +
        '<a class="btn btn-sm" href="#/remoto">' + I("screen") + "Assistenza a distanza</a>" +
        (r.stato !== "presa-in-carico" ? '<button class="btn btn-sm" type="button" data-prendi="' + E(r.id) + '" data-cliente="' + E(r.clienteId) + '">' + I("hand") + "Prendi in carico</button>" : "") + "</div>" +
        (!r.risposta ? '<form class="form" data-rispondi-form="' + E(r.id) + '" data-cliente="' + E(r.clienteId) + '"><label class="field"><span>Risposta breve per ' + E(r.nome || r.cliente) + '</span><textarea rows="2" maxlength="1000" placeholder="Es. Prova a toccare il pulsante in alto a destra…"></textarea></label><div class="actions"><button class="btn btn-sm btn-primary" type="submit">' + I("upload") + "Invia la risposta</button></div></form>" : "") +
        "</div></article>";
    }).join("") + "</section>";
  }
  /* collega i pulsanti dell'elenco del tutor: prendi in carico e rispondi */
  function collegaElenco(aggiorna) {
    const cont = document.getElementById("aiutiElenco"); if (!cont) return;
    cont.querySelectorAll("[data-prendi]").forEach(function (b) {
      b.onclick = function () {
        const v = prendiInCarico(b.dataset.cliente, b.dataset.prendi);
        if (v) { TD.toast("Richiesta presa in carico."); if (aggiorna) aggiorna(); }
      };
    });
    cont.querySelectorAll("[data-rispondi-form]").forEach(function (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        const ta = f.querySelector("textarea"), t = ta ? ta.value.trim() : "";
        if (!t) { TD.toast("Scrivi una risposta breve per l'allievo."); return; }
        const cid = f.dataset.cliente, id = f.dataset.rispondiForm;
        const v = rispondi(cid, id, t, (TD.db.profilo && TD.db.profilo.nome) || "Tutor");
        if (!v) { TD.toast("Richiesta non trovata."); return; }
        const bottone = f.querySelector('button[type="submit"]'); if (bottone) bottone.disabled = true;
        const es = await pubblicaCasella(TD.cliente(cid));
        TD.toast(es.ok ? "Risposta inviata: l'allievo la trova nella sua casella." : (es.offline ? "Risposta salvata, ma sei offline: partirà quando torna Internet." : "Risposta salvata, ma non è partita ora: riprova quando c'è Internet."));
        if (aggiorna) aggiorna();
      };
    });
  }
  if (TD.MODO !== "allievo") {
    TD.rotta("/aiuti", function (app) {
      const caselle = (TD.db.clienti || []).filter(function (c) { return c.casella && TD.idOk(c.casella.stanza) && /^[A-Za-z0-9_-]{43}$/.test(String(c.casella.chiave || "")); });
      app.innerHTML = TD.intest("Richieste di aiuto", "Le richieste che arrivano dall'app Allievo, con cliente, lezione e passo. Si aggiornano mentre questa pagina è aperta.") +
        '<div class="wrap"><p id="aiutiStato" class="muted text-small">' + (navigator.onLine === false ? "Sei offline: vedi le richieste già ricevute." : caselle.length ? "Collegamento alle caselle dei clienti…" : "Nessun cliente ha ancora una casella condivisa: crea un kit per un allievo.") + "</p>" +
        '<div id="aiutiElenco">' + elencoTutor() + "</div>" +
        '<p class="muted text-small">Le richieste sono salvate solo sul tuo dispositivo, dentro la casella cifrata del cliente. Puoi prendere in carico la richiesta e mandare una risposta breve: arriva nella casella dell\'allievo come messaggio cifrato. Per parlare a voce usa l\'assistenza a distanza.</p></div>';
      const canali = [];
      let vivo = true;
      function aggiorna() { const el = document.getElementById("aiutiElenco"); if (el && vivo) { el.innerHTML = elencoTutor(); collegaElenco(aggiorna); } }
      collegaElenco(aggiorna);
      function chiudiCanali() { vivo = false; canali.forEach(function (c) { try { c.chiudi(); } catch (e) {} }); canali.length = 0; }
      app._cleanup = chiudiCanali;
      if (navigator.onLine === false) return;
      let stati = 0;
      caselle.forEach(function (c) {
        TD.relay.collega({ stanza: c.casella.stanza + "-casella", chiave: c.casella.chiave, accettaVecchi: true,
          suMessaggio: function (m) {
            if (!m || m.t !== "casella") return;
            c.casellaVoci = TD.casellaUnisci(c.casellaVoci || [], m.voci || []);
            if (TD.conferme && TD.conferme.applicaTutte) { try { TD.conferme.applicaTutte(c); } catch (e) {} }
            TD.salva(); aggiorna();
          },
          suStato: function (st) {
            if (st === "collegato") { stati++; const s = document.getElementById("aiutiStato"); if (s && vivo) s.textContent = "Collegato a " + stati + " caselle su " + caselle.length + "."; }
          }
        }).then(function (canale) { if (!vivo) { try { canale.chiudi(); } catch (e) {} } else canali.push(canale); }).catch(function () {});
      });
    });
  }

  if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("online", function () { riprova(); });

  TD.aiuto = {
    creaRichiesta: creaRichiesta,
    voceDaRichiesta: voceDaRichiesta,
    testoRichiesta: testoRichiesta,
    salvaLocale: salvaLocale,
    invia: invia,
    riprova: riprova,
    richiesteTutor: richiesteTutor,
    prendiInCarico: prendiInCarico,
    rispondi: rispondi,
    pubblicaCasella: pubblicaCasella,
    chiedi: chiedi
  };
})();
