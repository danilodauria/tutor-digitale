/* ==========================================================================
   Tutor Digitale · nuova edizione di un corso (56)
   Crea una scheda nuova per la stessa persona o lo stesso ente: copia
   anagrafica, partecipanti (con nuovi codici) e percorso di misura, mentre
   registro, quiz, compiti, consegne, casella e attestati restano nella
   scheda dell'edizione precedente.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";
  const ANAGRAFICA = ["tipo", "nome", "cognome", "nascita", "cf", "tutore", "ragione", "referente", "piva", "pec",
    "indirizzo", "citta", "cap", "provincia", "sdi", "rustdesk", "telefono", "email", "luogo", "forma", "sistemi", "obiettivi", "accessibilita", "note"];

  /* funzione pura: restituisce la scheda della nuova edizione senza salvarla */
  function nuovaEdizione(c, adesso) {
    if (!c || typeof c !== "object") return null;
    const n = {};
    ANAGRAFICA.forEach(function (k) { if (c[k] != null && typeof c[k] !== "object" && typeof c[k] !== "function") n[k] = c[k]; });
    n.id = TD.uid("c");
    n.dispositivi = Array.isArray(c.dispositivi) ? c.dispositivi.slice() : [];
    n.livelli = c.livelli && typeof c.livelli === "object" ? Object.assign({}, c.livelli) : {};
    n.partecipanti = (Array.isArray(c.partecipanti) ? c.partecipanti : []).map(function (p) {
      const q = { id: TD.uid("p"), nome: String((p && p.nome) || "").slice(0, 80) };
      if (p && p.telefono) q.telefono = String(p.telefono).slice(0, 40);
      if (p && p.email) q.email = String(p.email).slice(0, 120);
      return q;
    });
    if (c.percorsoMisura && typeof c.percorsoMisura === "object") { try { n.percorsoMisura = JSON.parse(JSON.stringify(c.percorsoMisura)); } catch (e) {} }
    else if (c.percorsoMisura != null) n.percorsoMisura = c.percorsoMisura;
    n.stato = "attivo";
    n.edizione = { di: c.id, numero: (Number(c.edizione && c.edizione.numero) || 1) + 1, creata: Number(adesso) || Date.now() };
    n.registro = [];
    n.quiz = [];
    n.compiti = [];
    n.consegne = [];
    n.completate = [];
    n.attestati = [];
    return n;
  }

  function creaNuovaEdizione(idOCliente, adesso) {
    const c = typeof idOCliente === "string" ? TD.cliente(idOCliente) : idOCliente;
    if (!c) return null;
    const n = nuovaEdizione(c, adesso);
    if (!n) return null;
    TD.db.clienti.push(n);
    TD.salva();
    return n;
  }

  TD.nuovaEdizione = nuovaEdizione;
  TD.creaNuovaEdizione = creaNuovaEdizione;
})();
