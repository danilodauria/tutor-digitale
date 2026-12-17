/* ==========================================================================
   Tutor Digitale · ripasso mirato dopo il quiz (miglioria 51, estesa in 1.22.0)
   Dalle risposte sbagliate propone le lezioni e le guide collegate e prepara
   un messaggio pronto per l'allievo. I collegamenti domanda → lezione sono
   solo quelli scritti qui sotto, oppure quelli indicati sulla domanda stessa:
   se un collegamento non c'è, non viene inventato.
   Funziona sia nel programma del tutor sia nell'app Allievo.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";
  const E = TD.esc;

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

  /* elenco compatto delle domande sbagliate, da salvare accanto al risultato del quiz */
  function sbagliateDaCorrezione(quiz, esito) {
    const det = esito && Array.isArray(esito.dettagli) ? esito.dettagli : [];
    const out = [];
    (quiz || []).forEach(function (q, i) {
      if (det[i] && !det[i].ok && q) out.push(sbagliateDaDomanda(q, det[i].testo));
    });
    return out;
  }
  function sbagliateDaDomanda(q, testoAlt) {
    if (!q || typeof q !== "object") return null;
    const o = { key: q.key ? String(q.key).slice(0, 200) : "", testo: testo(q.testo || testoAlt || "", 300), tipo: q.tipo ? String(q.tipo).slice(0, 20) : "" };
    if (Array.isArray(q.lezioni)) o.lezioni = q.lezioni.filter(function (x) { return typeof x === "string"; }).slice(0, 5);
    else if (typeof q.lezione === "string") o.lezione = q.lezione.slice(0, 80);
    return o.key || o.testo ? o : null;
  }
  function normalizzaSbagliate(lista) {
    const out = [];
    (Array.isArray(lista) ? lista : []).slice(0, 60).forEach(function (x) {
      if (!x) return;
      const s = typeof x === "string" ? { testo: x } : x;
      const o = sbagliateDaDomanda(s);
      if (o) out.push(o);
    });
    return out;
  }

  /* cuore comune: date le domande sbagliate, calcola lezioni, guide e messaggio */
  function componi(nome, giuste, tot, voci) {
    const lezioni = [], guide = [], senzaCollegamento = [];
    voci.forEach(function (v) {
      const sue = lezioniDomanda(v.q);
      if (!sue.length) { const t = testo(v.testo, 240); if (t) senzaCollegamento.push(t); return; }
      sue.forEach(function (l) {
        if (!lezioni.some(function (x) { return x.id === l.id; })) lezioni.push(l);
      });
    });
    lezioni.forEach(function (l) {
      (TD.guidePer ? TD.guidePer(l) : []).forEach(function (g) {
        if (!guide.some(function (x) { return x.id === g.id; })) guide.push(g);
      });
    });
    const g = Number(giuste) || 0, t = Number(tot) || 0;
    let messaggio = "";
    if (voci.length && (lezioni.length || guide.length)) {
      const parti = ["Ciao " + ((nome || "").split(" ")[0] || nome) + ","];
      parti.push("");
      parti.push("Dal quiz di oggi (" + g + " su " + t + ") possiamo ripassare questi argomenti:");
      lezioni.forEach(function (l) { parti.push("- Lezione: " + l.titolo + " — " + linkLezione(l.id)); });
      if (guide.length) {
        parti.push("");
        parti.push("Guide illustrate:");
        guide.forEach(function (gd) { parti.push("- " + gd.titolo + " — " + linkGuida(gd.id)); });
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
      tuttoGiusto: voci.length === 0,
      errori: voci.length,
      lezioni: lezioni,
      guide: guide,
      senzaCollegamento: senzaCollegamento,
      messaggio: messaggio
    };
  }

  /* Analizza la correzione di una consegna (o di un quiz) per una persona:
     restituisce errori, lezioni e guide collegate (senza duplicati) e il
     messaggio pronto. Se non ci sono collegamenti, non propone nulla. */
  function perPartecipante(c, k) {
    k = k || {};
    const esito = k.esito ? k.esito : null;
    const dettagli = esito && Array.isArray(esito.dettagli) ? esito.dettagli : [];
    const voci = [];
    dettagli.forEach(function (d, i) {
      if (!d || d.ok) return;
      const n = Number(d.n) || (i + 1);
      const q = k && Array.isArray(k.quiz) ? k.quiz[n - 1] : null;
      voci.push({ q: q, testo: d.testo });
    });
    const nome = nomePartecipante(c || {}, k);
    return componi(nome, esito && esito.giuste, esito && esito.totale, voci);
  }

  /* Ripasso a partire da un elenco di domande sbagliate salvate con il quiz
     (quiz in aula, dal telefono, scheda cliente o Allenamento dell'app Allievo). */
  function perSbagliate(sbagliate, opz) {
    opz = opz || {};
    const lista = normalizzaSbagliate(sbagliate);
    const voci = lista.map(function (q) { return { q: q, testo: q.testo }; });
    return componi(opz.nome || "", opz.giuste, opz.totale, voci);
  }

  /* Ripasso dalla correzione ricevuta nell'app Allievo (quiz della consegna). */
  function perQuiz(quiz, esito, nome) {
    const dettagli = esito && Array.isArray(esito.dettagli) ? esito.dettagli : [];
    const voci = [];
    (quiz || []).forEach(function (q, i) {
      const d = dettagli[i];
      if (d && !d.ok) voci.push({ q: q, testo: d.testo || (q && q.testo) || "" });
    });
    return componi(nome || "", esito && esito.giuste, esito && esito.totale, voci);
  }

  /* lezioni collegate a un elenco di domande sbagliate (per la scheda cliente) */
  function lezioniDaSbagliate(lista) {
    const r = perSbagliate(lista, {});
    return r.lezioni;
  }

  /* blocco pronto da mostrare al tutor o nell'app Allievo */
  function bloccoHtml(r, opz) {
    opz = opz || {};
    if (!r) return "";
    const testa = '<h2>' + TD.icona("book") + "Ripasso mirato" + (r.nome ? " per " + E(r.nome) : "") + "</h2>";
    if (r.tuttoGiusto) {
      if (!opz.sempre) return "";
      return '<section class="ripasso">' + testa + '<p class="muted">Tutte le risposte sono giuste: non serve un ripasso mirato.</p></section>';
    }
    if (!r.lezioni.length && !r.guide.length) {
      return '<section class="ripasso">' + testa + '<p class="muted">Le risposte sbagliate non hanno un collegamento diretto a una lezione o a una guida: non suggerisco ripassi inventati. Puoi rivederle insieme al prossimo incontro.</p>' +
        (r.senzaCollegamento.length ? '<p class="muted text-small">Da rivedere: ' + r.senzaCollegamento.map(function (t) { return "«" + E(t) + "»"; }).join(", ") + "</p>" : "") + "</section>";
    }
    let corpo = '<p class="muted">Dalle risposte sbagliate, ecco le lezioni e le guide collegate. Solo i collegamenti diretti: niente ripassi inventati.</p>';
    if (r.lezioni.length) {
      corpo += '<h3>Lezioni da ripassare</h3><ul class="ripasso-lista">' + r.lezioni.map(function (l) {
        return '<li><a href="#/lezione/' + E(l.id) + '">' + TD.icona("book") + E(l.titolo) + "</a></li>";
      }).join("") + "</ul>";
    }
    if (r.guide.length) {
      corpo += '<h3>Guide collegate</h3><ul class="ripasso-lista">' + r.guide.map(function (g) {
        return '<li><a href="#/guida/' + E(g.id) + '">' + TD.icona("screen") + E(g.titolo) + '</a> <span class="pill">' + E(g.dispositivo) + "</span></li>";
      }).join("") + "</ul>";
    }
    if (r.senzaCollegamento.length) {
      corpo += '<p class="muted text-small">Senza collegamento a una lezione: ' + r.senzaCollegamento.map(function (t) { return "«" + E(t) + "»"; }).join(", ") + "</p>";
    }
    if (opz.messaggio && r.messaggio) {
      corpo += '<label class="field"><span>Messaggio pronto per l\'allievo</span><textarea readonly rows="6">' + E(r.messaggio) + "</textarea></label>";
    }
    return '<section class="ripasso">' + testa + corpo + "</section>";
  }

  TD.ripasso = {
    collegamenti: COLLEGAMENTI,
    lezioniDomanda: lezioniDomanda,
    nomePartecipante: nomePartecipante,
    linkLezione: linkLezione,
    linkGuida: linkGuida,
    perPartecipante: perPartecipante,
    perSbagliate: perSbagliate,
    perQuiz: perQuiz,
    lezioniDaSbagliate: lezioniDaSbagliate,
    sbagliateDaCorrezione: sbagliateDaCorrezione,
    sbagliateDaDomanda: sbagliateDaDomanda,
    normalizzaSbagliate: normalizzaSbagliate,
    bloccoHtml: bloccoHtml
  };
})();
