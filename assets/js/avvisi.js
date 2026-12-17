/* ==========================================================================
   Tutor Digitale · avvisi in home del tutor (64)
   Raccoglie in un unico elenco le cose da fare: richieste di aiuto da
   leggere, correzioni pronte da rimandare, conferme di presenza da mettere
   in agenda e backup in ritardo o mai fatto.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";

  /* funzione pura: restituisce [{ icona, testo, link }] */
  function avvisiHome(db, opz) {
    opz = opz || {};
    db = db || {};
    const out = [];
    const clienti = Array.isArray(db.clienti) ? db.clienti : [];

    let aiuti = 0;
    clienti.forEach(function (c) {
      (c && Array.isArray(c.casellaVoci) ? c.casellaVoci : []).forEach(function (v) {
        if (v && v.tipo === "aiuto" && !v.eliminata && v.aiuto && v.aiuto.stato !== "risolta" && v.aiuto.stato !== "presa-in-carico") aiuti++;
      });
    });
    if (aiuti) out.push({ icona: "alert", testo: aiuti === 1 ? "1 richiesta di aiuto da leggere" : aiuti + " richieste di aiuto da leggere", link: "#/aiuti" });

    let conf = 0;
    clienti.forEach(function (c) {
      (c && Array.isArray(c.casellaVoci) ? c.casellaVoci : []).forEach(function (v) {
        if (v && v.tipo === "conferma" && !v.eliminata && v.conferma && !v.conferma.gestita) conf++;
      });
    });
    if (conf) out.push({ icona: "calendar", testo: conf === 1 ? "1 conferma di presenza da mettere in agenda" : conf + " conferme di presenza da mettere in agenda", link: "#/agenda" });

    let corr = 0;
    clienti.forEach(function (c) {
      (c && Array.isArray(c.consegne) ? c.consegne : []).forEach(function (k) {
        if (k && k.esito && k.stato === "corretta" && !k.registratoEsito) corr++;
      });
    });
    if (corr) out.push({ icona: "check", testo: corr === 1 ? "1 correzione pronta da rimandare all'allievo" : corr + " correzioni pronte da rimandare agli allievi", link: "#/allievi" });

    if (opz.backupAvviso) {
      out.push({ icona: "lock", testo: opz.backupAvviso.titolo + ": " + opz.backupAvviso.testo, link: "#/impostazioni" });
    } else if (opz.serveCopia) {
      out.push({ icona: "lock", testo: db.esportato ? "L'ultima copia di sicurezza è del " + TD.dataIt(db.esportato) : "Non hai ancora salvato una copia di sicurezza", link: "#/impostazioni" });
    }
    return out;
  }

  TD.avvisiHome = avvisiHome;
})();
