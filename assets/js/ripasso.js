/* ==========================================================================
   Tutor Digitale · ripasso mirato dopo il quiz, per partecipante (miglioria 51)
   Dalle risposte sbagliate propone le lezioni e le guide collegate e prepara
   un messaggio pronto per l'allievo. I collegamenti domanda → lezione sono
   solo quelli scritti qui sotto, oppure quelli indicati sulla domanda stessa:
   se un collegamento non c'è, non viene inventato.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";

  /* Collegamenti espliciti domanda → lezione.
     Chiave = quella di generaQuiz («tipo:testo»); valore = id delle lezioni.
     Solo domande che corrispondono direttamente a una lezione del programma. */
  const COLLEGAMENTI = {
    "mc:Qual è il modo corretto per spegnere il computer?": ["pc-0-1"],
    "mc:Con il doppio clic su un'icona…": ["pc-0-2"],
    "mc:A che cosa serve il clic destro del mouse?": ["pc-0-2"],
    "mc:Che cos'è una cartella?": ["pc-1-1"],
    "mc:Quale combinazione salva un documento su Windows e Linux?": ["pc-1-2"],
    "mc:Da dove è più sicuro installare un programma?": ["pc-2-1"],
    "mc:Perché è importante installare gli aggiornamenti?": ["pc-2-1"],
    "mc:In un foglio di calcolo, che cosa indica «B3»?": ["pc-2-2"],
    "mc:Quale formula somma le celle da B2 a B6?": ["pc-2-2"],
    "mc:Che cosa dice la regola del backup 3-2-1?": ["pc-3-1"],
    "mc:Il computer è lento all'avvio: la prima cosa da controllare è…": ["pc-3-1"],
    "mc:Un messaggio d'errore conviene…": ["pc-3-2"],
    "completa:Per aprire un'icona si fa il ___ clic.": ["pc-0-2"],
    "completa:Per chiudere una chiamata si tocca il pulsante ___.": ["smartphone-0-1"],
    "completa:Per tornare indietro nei menu si preme il tasto ___.": ["tv-0-1"],
    "completa:La combinazione Ctrl + ___ salva il documento.": ["pc-1-2"],
    "completa:Una password robusta è soprattutto ___.": ["rete-1-1"],
    "completa:Le app si installano solo dallo store ___.": ["tablet-1-1"],
    "completa:In un foglio di calcolo le colonne sono indicate da ___.": ["pc-2-2"],
    "completa:Per accedere ai servizi pubblici online si usa lo SPID o la ___.": ["smartphone-2-1"],
    "seq:Spegnere il computer": ["pc-0-1"],
    "seq:Salvare un nuovo contatto": ["smartphone-0-2"],
    "seq:Attivare i sottotitoli": ["tv-0-2"],
    "seq:Inviare una foto su WhatsApp": ["smartphone-1-1"],
    "seq:Salvare una lettera": ["pc-1-2"],
    "seq:Inviare un'email": ["rete-0-2"],
    "seq:Installare un'app": ["tablet-1-1"],
    "seq:Collegare la TV al Wi-Fi": ["tv-1-1"],
    "seq:Accedere all'app IO": ["smartphone-2-1"],
    "seq:Fare la somma in un foglio": ["pc-2-2"],
    "seq:Mettere in sicurezza il router": ["rete-3-1"],
    "seq:Recuperare un file dal backup": ["pc-3-1"],
    "seq:Reagire al furto del telefono": ["smartphone-3-1"],
    "seq:Collegare e provare una stampante USB": ["accessori-0-1"],
    "seq:Mettere al sicuro un disco esterno": ["accessori-1-1"],
    "seq:Scansionare una bolletta": ["accessori-2-3"]
  };

  const BASE_ALLIEVO = "https://danilodauria.github.io/tutor-digitale/allievo/";

  function testo(x, max) { return String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, max || 500); }

  function lezioniDomanda(q) {
    if (!q || typeof q !== "object") return [];
    let ids = [];
    if (Array.isArray(q.lezioni)) ids = q.lezioni;
    else if (typeof q.lezioni === "string") ids = [q.lezioni];
    else if (typeof q.lezione === "string") ids = [q.lezione];
    else if (typeof q.lezioneId === "string") ids = [q.lezioneId];
    if (!ids.length) {
      const chiave = q.key || ((q.tipo ? q.tipo + ":" : "") + (q.testo || ""));
      ids = COLLEGAMENTI[chiave] || (chiave.indexOf("vf:") === 0 ? COLLEGAMENTI["mc:" + chiave.slice(3)] : null) || [];
    }
    const out = [];
    ids.forEach(function (id) {
      const l = TD.lezione ? TD.lezione(id) : null;
      if (l && !out.some(function (x) { return x.id === l.id; })) out.push(l);
    });
    return out;
  }

  function nomePartecipante(c, k) {
    const p = k && k.partecipante ? (c.partecipanti || []).find(function (x) { return x.id === k.partecipante; }) : null;
    if (p && p.nome) return p.nome;
    if (k && k.nome) return k.nome;
    return TD.nomeCliente(c);
  }

  function linkLezione(id) { return (TD.URL_ALLIEVO || BASE_ALLIEVO) + "#/lezione/" + encodeURIComponent(id); }
  function linkGuida(id) { return (TD.URL_ALLIEVO || BASE_ALLIEVO) + "#/guida/" + encodeURIComponent(id); }

  /* Analizza la correzione di una consegna (o di un quiz) per una persona:
     restituisce errori, lezioni e guide collegate (senza duplicati) e il
     messaggio pronto. Se non ci sono collegamenti, non propone nulla. */
  function perPartecipante(c, k) {
    const esito = k && k.esito ? k.esito : null;
    const dettagli = esito && Array.isArray(esito.dettagli) ? esito.dettagli : [];
    const errori = dettagli.filter(function (d) { return d && !d.ok; });
    const nome = nomePartecipante(c || {}, k || {});
    const lezioni = [], guide = [], senzaCollegamento = [];
    errori.forEach(function (d) {
      const n = Number(d.n) || 0;
      const q = k && Array.isArray(k.quiz) ? k.quiz[n - 1] : null;
      const sue = lezioniDomanda(q);
      if (!sue.length) { senzaCollegamento.push(testo(d.testo, 240)); return; }
      sue.forEach(function (l) {
        if (!lezioni.some(function (x) { return x.id === l.id; })) lezioni.push(l);
      });
    });
    lezioni.forEach(function (l) {
      (TD.guidePer ? TD.guidePer(l) : []).forEach(function (g) {
        if (!guide.some(function (x) { return x.id === g.id; })) guide.push(g);
      });
    });
    const giuste = Number(esito && esito.giuste) || 0;
    const tot = Number(esito && esito.totale) || dettagli.length;
    let messaggio = "";
    if (errori.length && (lezioni.length || guide.length)) {
      const parti = ["Ciao " + (nome.split(" ")[0] || nome) + ","];
      parti.push("");
      parti.push("Dal quiz di oggi (" + giuste + " su " + tot + ") possiamo ripassare questi argomenti:");
      lezioni.forEach(function (l) { parti.push("- Lezione: " + l.titolo + " — " + linkLezione(l.id)); });
      if (guide.length) {
        parti.push("");
        parti.push("Guide illustrate:");
        guide.forEach(function (g) { parti.push("- " + g.titolo + " — " + linkGuida(g.id)); });
      }
      if (senzaCollegamento.length) {
        parti.push("");
        parti.push("Le altre risposte da rivedere le guardiamo insieme al prossimo incontro.");
      }
      parti.push("");
      parti.push("Se vuoi, riguarda questi passaggi prima del prossimo incontro. A presto!");
      messaggio = parti.join("\n");
    }
    return {
      nome: nome,
      tuttoGiusto: errori.length === 0,
      errori: errori.length,
      lezioni: lezioni,
      guide: guide,
      senzaCollegamento: senzaCollegamento,
      messaggio: messaggio
    };
  }

  TD.ripasso = {
    collegamenti: COLLEGAMENTI,
    lezioniDomanda: lezioniDomanda,
    nomePartecipante: nomePartecipante,
    linkLezione: linkLezione,
    linkGuida: linkGuida,
    perPartecipante: perPartecipante
  };
})();
