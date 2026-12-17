/* ==========================================================================
   Tutor Digitale · foglio firme digitale (40)
   Il tutor apre la raccolta firme dal registro presenze: compare un QR (sessione
   cifrata usa e getta). L'allievo lo inquadra, firma col dito e la firma entra
   nell'incontro del registro, poi nel PDF delle presenze.
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";
  const E = TD.esc, I = TD.icona;
  const MAX_DATI = 500000;
  const STANZA = /^[A-Za-z0-9-]{4,40}$/;
  const CHIAVE = /^[A-Za-z0-9_-]{43}$/;

  function dataUrlOk(d) {
    return typeof d === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d) && d.length <= MAX_DATI;
  }
  function normalizzaNome(n) {
    return String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function trovaPartecipante(c, chi) {
    const parti = (c && Array.isArray(c.partecipanti)) ? c.partecipanti : [];
    if (chi && chi.pid) {
      const perId = parti.find(function (p) { return p.id === chi.pid; });
      if (perId) return perId;
    }
    const n = normalizzaNome(chi && chi.nome);
    if (!n) return null;
    let p = parti.find(function (x) { return normalizzaNome(x.nome) === n; });
    if (p) return p;
    const set = n.split(" ").sort().join(" ");
    return parti.find(function (x) { return normalizzaNome(x.nome).split(" ").sort().join(" ") === set; }) || null;
  }
  function dataFirma(q) {
    const d = new Date(Number(q) || 0);
    if (!Number.isFinite(d.getTime()) || d.getTime() <= 0) return "";
    return TD.dataIt(d.toISOString().slice(0, 10));
  }
  function firmeDi(c, r) {
    const out = [];
    const fr = r && r.firme && typeof r.firme === "object" ? r.firme : {};
    ((c && c.partecipanti) || []).forEach(function (p) {
      const f = fr[p.id];
      if (f && f.dati) out.push({ chiave: p.id, etichetta: "Firma di " + (f.nome || p.nome), nome: "", dati: f.dati, quando: f.quando });
    });
    if (r && r.firmaReferente && r.firmaReferente.dati) {
      out.push({ chiave: "referente", etichetta: "Visto del referente", nome: r.firmaReferente.nome || c.referente || "", dati: r.firmaReferente.dati, quando: r.firmaReferente.quando });
    }
    (Array.isArray(r && r.firmeLibere) ? r.firmeLibere : []).forEach(function (f, i) {
      if (f && f.dati) out.push({ chiave: "libera:" + (f.id || i), etichetta: "Firma di " + (f.nome || "Presente"), nome: "", dati: f.dati, quando: f.quando });
    });
    return out;
  }
  function salvaFirma(c, r, chi, dati, quando) {
    if (!c || !r) return { ok: false, motivo: "incontro" };
    if (!dataUrlOk(dati)) return { ok: false, motivo: "firma" };
    const q = Number(quando) || Date.now();
    chi = chi || {};
    if (chi.pid === "__referente__") {
      if (c.tipo !== "ente") return { ok: false, motivo: "referente" };
      r.firmaReferente = { nome: String(chi.nome || c.referente || "Referente").slice(0, 80), dati: dati, quando: q };
      return { ok: true, tipo: "referente", id: "referente", nome: r.firmaReferente.nome };
    }
    const p = trovaPartecipante(c, chi);
    if (p) {
      r.firme = r.firme && typeof r.firme === "object" ? r.firme : {};
      r.firme[p.id] = { nome: p.nome, dati: dati, quando: q };
      return { ok: true, tipo: "partecipante", id: p.id, nome: p.nome };
    }
    const nome = String(chi.nome || "Presente").trim().slice(0, 80) || "Presente";
    r.firmeLibere = Array.isArray(r.firmeLibere) ? r.firmeLibere : [];
    const nk = normalizzaNome(nome);
    const i = r.firmeLibere.findIndex(function (f) { return f && normalizzaNome(f.nome) === nk; });
    const rec = { id: "l" + (r.firmeLibere.length + 1), nome: nome, dati: dati, quando: q };
    if (i >= 0) r.firmeLibere[i] = Object.assign({}, r.firmeLibere[i], rec, { id: r.firmeLibere[i].id || rec.id });
    else r.firmeLibere.push(rec);
    return { ok: true, tipo: "libera", id: rec.id, nome: nome };
  }
  async function immaginiPerPdf(c, ym, conPianificati) {
    const out = {};
    if (!TD.incontriDelMese) return out;
    const inc = TD.incontriDelMese(c, ym, conPianificati);
    for (const r of inc) {
      const lista = firmeDi(c, r);
      if (!lista.length) continue;
      out[r.id] = {};
      for (const f of lista) {
        try { out[r.id][f.chiave] = await TD.immagine(f.dati); } catch (e) {}
      }
    }
    return out;
  }

  /* ------------------------------------------------------------ tutor: raccolta firme */
  let SESSIONE = null;
  function chiudiSessione() {
    if (SESSIONE) { SESSIONE.vivo = false; try { if (SESSIONE.canale) SESSIONE.canale.chiudi(); } catch (e) {} SESSIONE = null; }
  }
  function incontriFirmabili(c, inc) {
    const out = [];
    (inc || []).forEach(function (r) { if (r && r.stato !== "pianificata") out.push(r); });
    return out.reverse();
  }
  function tutorCard(c, inc) {
    const lista = incontriFirmabili(c, inc);
    return '<section class="card" id="firmeCard"><h2>' + I("pen") + "Firme digitali dal telefono</h2>" +
      '<p class="muted text-small">Apri la raccolta firme, fai inquadrare il QR all\'allievo e lui firma col dito. La firma entra nell\'incontro e nel PDF delle presenze, senza carta.</p>' +
      (lista.length ? '<div class="grid-2"><label class="field"><span>Incontro</span><select id="frInc">' + lista.map(function (r) {
        return '<option value="' + E(r.id) + '">' + E(TD.dataLunga(r.data)) + (r.ora ? " · ore " + E(r.ora) : "") + "</option>";
      }).join("") + '</select></label><div class="field"><span>&nbsp;</span><button class="btn btn-primary" type="button" id="frApri">' + I("qr") + "Apri la raccolta firme</button></div></div>" +
        '<div id="frBox"></div>' : '<p class="muted">Nessun incontro svolto in questo mese: prima segna le presenze di una lezione.</p>') + "</section>";
  }
  function collegaTutor(c, inc, ricarica) {
    const apri = document.getElementById("frApri");
    if (!apri) return;
    apri.onclick = function () {
      const sel = document.getElementById("frInc");
      const r = ((c.registro) || []).find(function (x) { return x.id === (sel && sel.value); });
      if (!r) { TD.toast("Scegli un incontro."); return; }
      apriSessione(c, r);
    };
  }
  function elencoFirmeTutor(c, r) {
    const lista = firmeDi(c, r);
    if (!lista.length) return '<p class="muted text-small" id="frElenco">Nessuna firma raccolta per questo incontro.</p>';
    return '<ul class="reg-list" id="frElenco">' + lista.map(function (f) {
      return '<li><span>' + I("check") + " <strong>" + E(f.etichetta) + "</strong>" + (f.nome ? " · " + E(f.nome) : "") + "</span><span class=\"pill ok\">" + I("check") + "Firmato" + (dataFirma(f.quando) ? " il " + E(dataFirma(f.quando)) : "") + "</span></li>";
    }).join("") + "</ul>";
  }
  async function apriSessione(c, r) {
    chiudiSessione();
    const box = document.getElementById("frBox"); if (!box) return;
    const s = TD.relay.nuovaStanza(), k = TD.relay.nuovaChiave();
    const base = (TD.URL_ALLIEVO || "https://danilodauria.github.io/tutor-digitale/allievo/");
    const link = base + "#/firma?s=" + encodeURIComponent(s) + "&k=" + encodeURIComponent(k) + "&b=" + encodeURIComponent(r.id);
    box.innerHTML = '<div class="note-box">' + I("info") + "<div><strong>Raccolta aperta per " + E(TD.dataLunga(r.data)) + (r.ora ? " · ore " + E(r.ora) : "") + ".</strong><br>L'allievo inquadra il QR con la fotocamera (o apre il link) e firma col dito. Chiudi la raccolta appena hanno firmato tutti.</div></div>" +
      (TD.qr && TD.qr.adatto && TD.qr.adatto(link) ? '<div class="qr-box">' + TD.qr.svg(link, { etichetta: "QR raccolta firme" }) + "<p>Fai inquadrare questo QR all'allievo.</p></div>" : "") +
      '<label class="field"><span>Link della raccolta (se il QR non si legge)</span><textarea readonly rows="3" class="code">' + E(link) + "</textarea></label>" +
      '<p class="muted text-small" id="frStato">' + (navigator.onLine === false ? "Sei offline: la raccolta firme ha bisogno di Internet." : "In attesa che l'allievo apra il link…") + "</p>" +
      elencoFirmeTutor(c, r) +
      '<div class="actions"><button class="btn btn-ghost" type="button" id="frChiudi">' + I("x") + "Chiudi la raccolta</button></div>";
    const stato = SESSIONE = { vivo: true, canale: null, c: c, r: r };
    const bChiudi = document.getElementById("frChiudi");
    if (bChiudi) bChiudi.onclick = function () { chiudiSessione(); box.innerHTML = ""; TD.toast("Raccolta firme chiusa."); };
    if (navigator.onLine === false) return;
    function scriviStato(t) { const el = document.getElementById("frStato"); if (el && SESSIONE === stato) el.textContent = t; }
    function aggiornaElenco() { const el = document.getElementById("frElenco"); if (!el) return; el.outerHTML = elencoFirmeTutor(c, r); }
    try {
      const canale = await TD.relay.collega({ stanza: s, chiave: k,
        suMessaggio: function (m) {
          if (!stato.vivo || !m || m.t !== "firma") return;
          if (m.tipo === "ciao") {
            /* l'allievo ripete «ciao» finché non riceve l'elenco: se il canale
               del tutor non è ancora pronto, al prossimo tentativo risponde */
            if (!stato.canale) return;
            const parti = (c.partecipanti || []).map(function (p) { return { id: p.id, nome: p.nome, firmato: !!(r.firme && r.firme[p.id]) }; });
            try { stato.canale.invia({ t: "firma", tipo: "sessione", cliente: TD.nomeCliente(c), data: r.data, ora: r.ora || "", referente: c.tipo === "ente" ? (c.referente || "Referente") : "", partecipanti: parti }); } catch (e) {}
            scriviStato("L'allievo è collegato: sceglie il nome e firma.");
          } else if (m.tipo === "firma") {
            const es = salvaFirma(c, r, { pid: m.pid, nome: m.nome }, m.dati, m.quando);
            if (es.ok) {
              TD.salva(); aggiornaElenco();
              scriviStato("Firma ricevuta da " + es.nome + ". Può firmare un altro partecipante.");
              if (stato.canale) { try { stato.canale.invia({ t: "firma", tipo: "ricevuta", ok: true, nome: es.nome, tipoFirma: es.tipo }); } catch (e) {} }
            } else {
              if (stato.canale) { try { stato.canale.invia({ t: "firma", tipo: "ricevuta", ok: false, motivo: es.motivo || "firma" }); } catch (e) {} }
            }
          }
        },
        suStato: function (st) { if (st === "collegato") scriviStato("In attesa che l'allievo apra il link…"); else if (st === "riconnessione") scriviStato("Riconnessione in corso…"); }
      });
      if (!stato.vivo) { try { canale.chiudi(); } catch (e) {} return; }
      stato.canale = canale;
    } catch (e) { scriviStato("Non riesco a collegarmi: controlla Internet e riprova."); }
  }

  TD.firme = {
    dataUrlOk: dataUrlOk,
    normalizzaNome: normalizzaNome,
    trovaPartecipante: trovaPartecipante,
    dataFirma: dataFirma,
    firmeDi: firmeDi,
    salvaFirma: salvaFirma,
    immaginiPerPdf: immaginiPerPdf,
    tutorCard: tutorCard,
    collegaTutor: collegaTutor,
    apriSessione: apriSessione,
    chiudiSessione: chiudiSessione
  };

  /* ------------------------------------------------------------ app Allievo: firma col dito */
  if (TD.MODO === "allievo") {
    TD.rotta("/firma", function (app, p, q) {
      const s = String(q.s || ""), k = String(q.k || ""), b = String(q.b || "");
      if (!STANZA.test(s) || !CHIAVE.test(k)) {
        app.innerHTML = TD.intest("Firma presenze", "Il link della firma non è valido o è scaduto.") + '<div class="wrap"><div class="card empty"><p>Chiedi al tutor di riaprire la raccolta firme e inquadra il QR nuovo.</p><a class="btn" href="#/">Torna alla home</a></div></div>';
        return;
      }
      app.innerHTML = TD.intest("Firma presenze", "Firma col dito nello spazio qui sotto: la firma va al tutor e finisce nel registro presenze.") +
        '<div class="wrap"><section class="card" id="frCard"><h2>' + I("pen") + "Firma la tua presenza</h2>" +
        '<p class="muted text-small" id="frStato">' + (navigator.onLine === false ? "Sei offline: per firmare serve Internet." : "Collegamento con il tutor…") + "</p>" +
        '<div id="frScelta" hidden><label class="field"><span>Chi firma?</span><select id="frChi"></select></label></div>' +
        '<div class="field"><span>Firma col dito o con il pennarello</span><canvas id="frCv" width="600" height="220" style="width:100%;height:auto;touch-action:none;border:2px dashed #9ca3af;border-radius:12px;background:#fff"></canvas></div>' +
        '<div class="actions"><button class="btn btn-primary" type="button" id="frInvia" disabled>' + I("check") + "Invia la firma</button>" +
        '<button class="btn" type="button" id="frPulisci">' + I("x") + "Cancella e rifai</button></div>" +
        '<p class="muted text-small">La firma è solo per il foglio presenze del tutor. Se non vuoi firmare digitalmente, puoi firmare a mano sul foglio stampato.</p></section></div>';
      const cv = document.getElementById("frCv"), stato = document.getElementById("frStato");
      const ctx = cv.getContext && cv.getContext("2d");
      let firmato = false, disegnando = false, ultimo = null, canale = null, vivo = true, partecipanti = [], inviata = false, tentativi = null;
      const invia = document.getElementById("frInvia"), scelta = document.getElementById("frScelta"), chi = document.getElementById("frChi");
      function aggiornaBottone() { invia.disabled = !(firmato && partecipanti.length && !inviata); }
      function punto(e) {
        const r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) * cv.width / Math.max(1, r.width), y: (e.clientY - r.top) * cv.height / Math.max(1, r.height) };
      }
      function inizia(e) {
        if (!ctx) return;
        disegnando = true; ultimo = punto(e);
        ctx.strokeStyle = "#111827"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(ultimo.x, ultimo.y); ctx.lineTo(ultimo.x + 0.1, ultimo.y + 0.1); ctx.stroke();
        firmato = true; scelta.hidden = false; aggiornaBottone();
        if (e.preventDefault) e.preventDefault();
      }
      function muovi(e) {
        if (!disegnando || !ctx) return;
        const pt = punto(e);
        ctx.beginPath(); ctx.moveTo(ultimo.x, ultimo.y); ctx.lineTo(pt.x, pt.y); ctx.stroke();
        ultimo = pt;
        if (e.preventDefault) e.preventDefault();
      }
      function fine() { disegnando = false; }
      cv.addEventListener("pointerdown", inizia);
      cv.addEventListener("pointermove", muovi);
      cv.addEventListener("pointerup", fine);
      cv.addEventListener("pointercancel", fine);
      cv.addEventListener("pointerleave", fine);
      document.getElementById("frPulisci").onclick = function () {
        if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
        firmato = false; inviata = false; aggiornaBottone();
      };
      function riempiScelta() {
        const già = {};
        (partecipanti || []).forEach(function (x) { if (x.firmato) già[x.id] = true; });
        const voci = (partecipanti || []).map(function (x) {
          return { v: x.id, t: x.nome + (già[x.id] ? " (già firmato)" : "") };
        });
        scelta.hidden = false;
        chi.innerHTML = voci.length
          ? voci.map(function (x) { return '<option value="' + E(x.v) + '">' + E(x.t) + "</option>"; }).join("") + '<option value="__altro__">Altra persona (scrivi il nome)</option>'
          : '<option value="__altro__">Scrivi il tuo nome</option>';
      }
      function nomeScelto() {
        const v = chi.value;
        if (v === "__altro__") {
          const n = (typeof prompt === "function" ? prompt("Scrivi nome e cognome di chi firma") : "") || "";
          return { pid: "", nome: String(n).trim().slice(0, 80) };
        }
        if (v === "__referente__") {
          const p = partecipanti.find(function (x) { return x.id === "__referente__"; });
          return { pid: "__referente__", nome: p ? p.nome : "" };
        }
        const p = partecipanti.find(function (x) { return x.id === v; });
        return { pid: v, nome: p ? p.nome : "" };
      }
      if (navigator.onLine === false) return;
      TD.relay.collega({ stanza: s, chiave: k,
        suMessaggio: function (m) {
          if (!vivo || !m || m.t !== "firma") return;
          if (m.tipo === "sessione") {
            partecipanti = (Array.isArray(m.partecipanti) ? m.partecipanti : []).filter(function (x) { return x && x.id && x.nome; });
            if (m.referente) partecipanti.push({ id: "__referente__", nome: m.referente });
            if (tentativi) { clearInterval(tentativi); tentativi = null; }
            stato.textContent = "Lezione del " + TD.dataLunga(m.data) + (m.ora ? " alle " + m.ora : "") + (m.cliente ? " · " + m.cliente : "") + ". Firma nello spazio qui sotto.";
            riempiScelta(); aggiornaBottone();
          } else if (m.tipo === "ricevuta") {
            invia.disabled = false;
            if (m.ok) {
              inviata = true;
              stato.textContent = "Firma ricevuta dal tutor: grazie, " + (m.nome || "") + "!";
              if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
              firmato = false;
              const opz = chi.querySelector('option[value="' + String(chi.value).replace(/"/g, "") + '"]');
              if (opz) opz.textContent = opz.textContent.replace(" (già firmato)", "") + " (già firmato)";
              aggiornaBottone();
              if (TD.toast) TD.toast("Firma inviata al tutor.");
            } else {
              stato.textContent = "La firma non è valida o troppo pesante: cancella e firma di nuovo.";
              aggiornaBottone();
            }
          }
        },
        suStato: function (st) {
          if (!vivo) return;
          if (st === "collegato") {
            if (!partecipanti.length && !inviata) stato.textContent = "Collegato: in attesa che il tutor apra la raccolta…";
            mandaCiao();
          }
        }
      }).then(function (ch) {
        if (!vivo) { try { ch.chiudi(); } catch (e) {} return; }
        canale = ch;
        mandaCiao();
        /* se il tutor non era ancora in ascolto, ripete finché arriva l'elenco */
        tentativi = setInterval(function () { if (vivo && !partecipanti.length && !inviata) mandaCiao(); }, 2500);
      }).catch(function () { stato.textContent = "Non riesco a collegarmi al tutor: controlla Internet e riapri il link."; });
      function mandaCiao() { if (canale) { try { canale.invia({ t: "firma", tipo: "ciao" }); } catch (e) {} } }
      invia.onclick = function () {
        if (!ctx || !firmato || !canale) return;
        let dati = "";
        try { dati = cv.toDataURL("image/png"); } catch (e) { dati = ""; }
        if (!dataUrlOk(dati)) {
          const pic = document.createElement("canvas"); pic.width = 320; pic.height = 118;
          try { pic.getContext("2d").drawImage(cv, 0, 0, pic.width, pic.height); dati = pic.toDataURL("image/png"); } catch (e) {}
        }
        if (!dataUrlOk(dati)) { stato.textContent = "Firma non valida: cancella e firma di nuovo."; return; }
        const sc = nomeScelto();
        if (!sc.pid && !sc.nome) { stato.textContent = "Scegli chi firma (o scrivi il nome)."; return; }
        invia.disabled = true;
        try {
          canale.invia({ t: "firma", tipo: "firma", pid: sc.pid, nome: sc.nome, dati: dati, quando: Date.now() });
          stato.textContent = "Invio della firma al tutor…";
        } catch (e) { invia.disabled = false; stato.textContent = "Invio non riuscito: controlla Internet e riprova."; }
      };
      app._cleanup = function () { vivo = false; if (tentativi) { clearInterval(tentativi); tentativi = null; } try { if (canale) canale.chiudi(); } catch (e) {} };
    });
  }
})();
