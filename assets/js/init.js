/* ==========================================================================
   Tutor Digitale · avvio
   Codice: © 2026 Danilo D'Auria · licenza MIT (vedi LICENSE)
   ========================================================================== */

(function () {
  "use strict";

  /* il programma non si lascia incorniciare da altri siti (difesa dal «clickjacking») */
  if (window.top !== window.self) {
    try { window.top.location.replace(window.self.location.href); } catch (e) { document.documentElement.innerHTML = ""; return; }
  }

  TD.logoImg = new Image();
  TD.logoImg.src = (TD.MODO === "allievo" ? "../" : "") + "assets/img/icon-512.png";

  /* ------------------------------------------------------------ archivio bloccato (38)
     Finché non si scrive la password nessun dato dei clienti è nella pagina. */
  TD.nascondiBloccoArchivio = function () {
    const box = document.getElementById("bloccoArchivio");
    if (box) box.remove();
    document.body.classList.remove("archivio-bloccato");
  };
  TD.mostraBloccoArchivio = function () {
    if (TD.MODO === "allievo") return;
    document.body.classList.add("archivio-bloccato");
    let box = document.getElementById("bloccoArchivio");
    if (!box) {
      box = document.createElement("div");
      box.id = "bloccoArchivio";
      box.className = "blocco-archivio";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-labelledby", "bloccoTitolo");
      const haRec = TD.haChiaveRecupero();
      box.innerHTML = '<form class="modal-box form" id="bloccoForm">' +
        '<h1 id="bloccoTitolo">' + TD.icona("lock") + " Archivio protetto</h1>" +
        '<p>I dati dei clienti sono cifrati su questo dispositivo. Scrivi la password per aprirli.</p>' +
        '<label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" required autofocus></label>' +
        '<label class="check"><input type="checkbox" name="vedi"> Mostra la password</label>' +
        '<p class="muted text-small" data-err role="alert"></p>' +
        '<div class="actions"><button class="btn btn-primary btn-lg" type="submit">' + TD.icona("lock") + " Sblocca</button>" +
        (haRec ? '<button class="btn btn-ghost" type="button" id="apriRecupero">Ho perso la password</button>' : "") + "</div>" +
        '<p class="muted text-small">' + (haRec ? "Se hai dimenticato la password, usa la chiave di recupero che hai stampato." : "Se hai dimenticato la password, l'archivio non si può aprire. Tieni un backup cifrato aggiornato e la sua password in un posto sicuro.") + "</p></form>" +
        '<form class="modal-box form" id="recuperoForm" hidden>' +
        '<h1>' + TD.icona("lock") + " Chiave di recupero</h1>" +
        "<p>Scrivi la chiave di recupero che hai stampato e scegli una nuova password per l'archivio.</p>" +
        '<label class="field"><span>Chiave di recupero</span><input type="text" name="rec" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" required></label>' +
        '<label class="field"><span>Nuova password</span><input type="password" name="p1" autocomplete="new-password" minlength="8" required></label>' +
        '<label class="field"><span>Ripeti la nuova password</span><input type="password" name="p2" autocomplete="new-password" required></label>' +
        '<p class="muted text-small" data-err role="alert"></p>' +
        '<div class="actions"><button class="btn btn-primary btn-lg" type="submit">' + TD.icona("lock") + " Apri l'archivio</button>" +
        '<button class="btn btn-ghost" type="button" data-indietro>Torna alla password</button></div></form>';
      document.body.appendChild(box);
      const f = box.querySelector("#bloccoForm");
      f.vedi.onchange = function () { f.pw.type = f.vedi.checked ? "text" : "password"; };
      f.onsubmit = async function (e) {
        e.preventDefault();
        const err = f.querySelector("[data-err]"), bottone = f.querySelector('button[type="submit"]');
        if (!f.pw.value) { err.textContent = "Scrivi la password."; return; }
        bottone.disabled = true;
        try {
          await TD.sbloccaArchivio(f.pw.value);
          TD.nascondiBloccoArchivio();
          TD.applicaAspetto(); TD.aggiornaChip(); TD.render();
          TD.toast("Archivio sbloccato.");
        } catch (x) {
          err.textContent = x.message || "Password sbagliata.";
          f.pw.value = ""; f.pw.focus();
        } finally { bottone.disabled = false; }
      };
      const rf = box.querySelector("#recuperoForm");
      const apriRec = box.querySelector("#apriRecupero");
      if (apriRec) apriRec.onclick = function () { f.hidden = true; rf.hidden = false; rf.rec.focus(); };
      rf.querySelector("[data-indietro]").onclick = function () { rf.hidden = true; f.hidden = false; f.pw.focus(); };
      rf.onsubmit = async function (e) {
        e.preventDefault();
        const err = rf.querySelector("[data-err]"), bottone = rf.querySelector('button[type="submit"]');
        if (rf.p1.value.length < 8) { err.textContent = "La nuova password deve avere almeno 8 caratteri."; return; }
        if (rf.p1.value !== rf.p2.value) { err.textContent = "Le due password non coincidono."; return; }
        bottone.disabled = true;
        try {
          await TD.sbloccaConRecupero(rf.rec.value, rf.p1.value);
          TD.nascondiBloccoArchivio();
          TD.applicaAspetto(); TD.aggiornaChip(); TD.render();
          TD.toast("Archivio aperto con la chiave di recupero. Nuova password salvata.");
        } catch (x) {
          err.textContent = x.message || "Chiave di recupero sbagliata.";
          rf.rec.focus();
        } finally { bottone.disabled = false; }
      };
      f.pw.focus();
    }
  };

  TD.applicaAspetto = function () {
    const imp = TD.db.impostazioni || {};
    let t = imp.tema;
    if (t !== "dark" && t !== "light") t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.setAttribute("data-font", imp.caratteri || "normale");
    if (TD.applicaAccessibilita) TD.applicaAccessibilita();
    try { localStorage.setItem(TD.MODO === "allievo" ? "tutor-digitale-allievo:v1:theme" : "tutor-digitale:v1:theme", t); } catch (e) {}
  };

  function menu() {
    const btn = document.getElementById("menuBtn"), nav = document.getElementById("mainNav");
    if (!btn || !nav) return;
    btn.addEventListener("click", function () {
      const open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); } });
    /* «Altro»: menu a tendina scorrevole, con frecce, Inizio/Fine ed Esc come nei programmi */
    const more = nav.querySelector(".nav-more");
    const moreMenu = more && more.querySelector(".nav-more-menu");
    const moreSummary = more && more.querySelector("summary");
    const moreLinks = moreMenu ? Array.from(moreMenu.querySelectorAll("a")) : [];
    function chiudiAltro(torna) {
      if (!more || !more.open) return;
      more.open = false;
      if (torna && moreSummary) moreSummary.focus();
    }
    function evidenzia(el) {
      if (!el) return;
      el.focus();
      try { el.scrollIntoView({ block: "nearest" }); } catch (e) {}
    }
    if (more && moreSummary && moreMenu && moreLinks.length) {
      more.addEventListener("toggle", function () { if (more.open) moreMenu.scrollTop = 0; });
      moreSummary.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        more.open = true;
        moreMenu.scrollTop = 0;
        evidenzia(e.key === "ArrowDown" ? moreLinks[0] : moreLinks[moreLinks.length - 1]);
      });
      moreMenu.addEventListener("keydown", function (e) {
        const i = moreLinks.indexOf(document.activeElement);
        if (i < 0) return;
        const n = moreLinks.length;
        if (e.key === "ArrowDown") { e.preventDefault(); evidenzia(moreLinks[(i + 1) % n]); }
        else if (e.key === "ArrowUp") { e.preventDefault(); evidenzia(moreLinks[(i - 1 + n) % n]); }
        else if (e.key === "Home") { e.preventDefault(); evidenzia(moreLinks[0]); }
        else if (e.key === "End") { e.preventDefault(); evidenzia(moreLinks[n - 1]); }
      });
      more.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && more.open) { e.preventDefault(); e.stopPropagation(); chiudiAltro(true); }
      });
      more.addEventListener("focusout", function (e) { if (!more.contains(e.relatedTarget)) chiudiAltro(false); });
      document.addEventListener("pointerdown", function (e) { if (more.open && !more.contains(e.target)) chiudiAltro(false); });
      moreMenu.addEventListener("click", function (e) {
        if (!e.target.closest("a")) return;
        chiudiAltro(false);
        nav.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !nav.classList.contains("open")) return;
      if (more && more.open) return;
      nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); btn.focus();
    });
    document.addEventListener("pointerdown", function (e) {
      if (!nav.classList.contains("open") || nav.contains(e.target) || btn.contains(e.target)) return;
      nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false");
    });
    const th = document.getElementById("themeBtn"), fb = document.getElementById("fontBtn");
    if (th) th.addEventListener("click", function () {
      const ora = document.documentElement.getAttribute("data-theme");
      TD.db.impostazioni.tema = ora === "dark" ? "light" : "dark"; TD.salva(); TD.applicaAspetto();
    });
    if (fb) fb.addEventListener("click", function () {
      const giro = { normale: "grande", grande: "enorme", enorme: "normale" };
      TD.db.impostazioni.caratteri = giro[TD.db.impostazioni.caratteri || "normale"]; TD.salva(); TD.applicaAspetto();
      TD.toast({ normale: "Caratteri normali", grande: "Caratteri grandi", enorme: "Caratteri molto grandi" }[TD.db.impostazioni.caratteri]);
    });
    const tp = document.getElementById("timerPill");
    if (tp) tp.addEventListener("click", function () { TD.vai("#/strumenti"); });
    document.querySelectorAll("[data-versione]").forEach(function (el) { el.textContent = TD.VERSIONE; });
  }

  TD.applicaAspetto();
  menu();
  TD.aggiornaChip();
  window.addEventListener("hashchange", TD.render);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) TD.controllaBlocco(); });
  if (TD.archivioBloccato()) TD.mostraBloccoArchivio();
  else TD.render();
  if (TD.aiuto && typeof TD.aiuto.riprova === "function") { try { TD.aiuto.riprova(); } catch (e) {} }
  if (TD.conferme && typeof TD.conferme.riprova === "function") { try { TD.conferme.riprova(); } catch (e) {} }

  /* avviso «nuova versione pronta»: la nuova versione resta in attesa finché
     non si tocca Aggiorna; poi il service worker attiva e la pagina si ricarica */
  function mostraAvvisoVersione(reg, nw) {
    if (document.getElementById("avvisoVersione")) return;
    const box = document.createElement("div");
    box.id = "avvisoVersione";
    box.className = "note-box";
    box.setAttribute("role", "status");
    box.innerHTML = TD.icona("download") + '<div><strong>È pronta una nuova versione di Tutor Digitale</strong><br><span>Aggiorna per usare le ultime novità: i tuoi dati restano sul dispositivo.</span></div><div class="actions"><button class="btn btn-sm btn-primary" type="button" id="avvisoAggiorna">' + TD.icona("check") + 'Aggiorna</button><button class="btn btn-sm btn-ghost" type="button" id="avvisoChiudi">Dopo</button></div>';
    document.body.appendChild(box);
    const aggiorna = document.getElementById("avvisoAggiorna"), chiudi = document.getElementById("avvisoChiudi");
    if (chiudi) chiudi.onclick = function () { box.remove(); };
    if (aggiorna) aggiorna.onclick = function () {
      aggiorna.disabled = true;
      const tema = nw || reg.waiting;
      if (tema && typeof tema.postMessage === "function") { try { tema.postMessage({ tipo: "aggiorna" }); } catch (e) {} }
      const testo = box.querySelector("span"); if (testo) testo.textContent = "Aggiornamento in corso: fra un attimo la pagina si ricarica.";
    };
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () {
      const avevaController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (avevaController) location.reload();
      });
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) mostraAvvisoVersione(reg, reg.waiting);
        reg.addEventListener("updatefound", function () {
          const nw = reg.installing;
          if (nw) nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL === nw.scriptURL) mostraAvvisoVersione(reg, nw);
          });
        });
      }).catch(function () {});
    });
  }
})();
