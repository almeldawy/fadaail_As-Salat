(function () {
  var racine = document.documentElement;
  function lire(cle) { try { return localStorage.getItem(cle); } catch (e) { return null; } }
  function ecrire(cle, val) { try { localStorage.setItem(cle, val); } catch (e) {} }

  // Thème
  var theme = lire("fs-theme");
  if (theme) racine.setAttribute("data-theme", theme);
  var bTheme = document.getElementById("theme");
  if (bTheme) bTheme.addEventListener("click", function () {
    var sombreSys = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var actuel = racine.getAttribute("data-theme") || (sombreSys ? "sombre" : "clair");
    var nouveau = actuel === "sombre" ? "clair" : "sombre";
    racine.setAttribute("data-theme", nouveau);
    ecrire("fs-theme", nouveau);
  });

  // Taille du texte
  var taille = parseInt(lire("fs-taille"), 10) || 19;
  function appliquer() { racine.style.setProperty("--taille", taille + "px"); ecrire("fs-taille", taille); }
  appliquer();
  var bPlus = document.getElementById("plus"), bMoins = document.getElementById("moins");
  if (bPlus) bPlus.addEventListener("click", function () { if (taille < 26) { taille++; appliquer(); } });
  if (bMoins) bMoins.addEventListener("click", function () { if (taille > 15) { taille--; appliquer(); } });

  // Progression et retour en haut
  var barre = document.getElementById("progression"), haut = document.getElementById("haut");
  function defiler() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? (window.scrollY / h) * 100 : 0;
    if (barre) barre.style.width = p + "%";
    if (haut) haut.classList.toggle("visible", window.scrollY > 600);
  }
  window.addEventListener("scroll", defiler, { passive: true });
  defiler();
  if (haut) haut.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
})();

// ---------- Sommaire latéral, marque-pages et progression ----------
(function () {
  function lire(c) { try { return localStorage.getItem(c); } catch (e) { return null; } }
  function ecrire(c, v) { try { localStorage.setItem(c, v); } catch (e) {} }
  function effacer(c) { try { localStorage.removeItem(c); } catch (e) {} }

  var lat = document.getElementById("lateral"), voile = document.getElementById("voile");
  var ouvrir = document.getElementById("ouvrir-lat"), fermer = document.getElementById("fermer-lat");
  function ouvre() { lat.classList.add("ouvert"); voile.hidden = false; ouvrir.setAttribute("aria-expanded", "true"); }
  function ferme() { lat.classList.remove("ouvert"); voile.hidden = true; ouvrir.setAttribute("aria-expanded", "false"); }
  if (ouvrir) ouvrir.addEventListener("click", ouvre);
  if (fermer) fermer.addEventListener("click", ferme);
  if (voile) voile.addEventListener("click", ferme);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") ferme(); });
  lat.querySelectorAll(".sous a").forEach(function (a) { a.addEventListener("click", ferme); });

  var HORS = ["index.html", "introduction.html"]; // pages hors chapitres
  var main = document.querySelector("main.page");
  var page = main ? main.getAttribute("data-page") : "index.html";
  var chapitres = Array.prototype.map.call(lat.querySelectorAll(".lat-liste > li"), function (li) { return li.getAttribute("data-page"); })
                    .filter(function (p) { return HORS.indexOf(p) < 0; });

  function lus() { try { return JSON.parse(lire("fs-lus") || "{}"); } catch (e) { return {}; } }
  function majProgression() {
    var l = lus(), n = 0;
    lat.querySelectorAll(".lat-liste > li").forEach(function (li) {
      var p = li.getAttribute("data-page");
      var ok = !!l[p]; li.classList.toggle("est-lu", ok); if (ok && HORS.indexOf(p) < 0) n++;
    });
    var barre = document.getElementById("lat-prog-barre"), txt = document.getElementById("lat-prog-texte");
    if (barre) barre.style.width = (chapitres.length ? n / chapitres.length * 100 : 0) + "%";
    if (txt) txt.textContent = n === 0 ? "Aucun chapitre lu" : n + " chapitre" + (n > 1 ? "s" : "") + " lu" + (n > 1 ? "s" : "") + " sur " + chapitres.length;
  }
  majProgression();

  // Marque-page : position dans la page courante, et dernière page lue
  var cle = "fs-pos-" + page;
  if (page !== "index.html" && !location.hash) {
    var pos = parseInt(lire(cle), 10);
    if (pos > 0) window.addEventListener("load", function () { window.scrollTo(0, pos); });
  }
  var minuterie;
  window.addEventListener("scroll", function () {
    clearTimeout(minuterie);
    minuterie = setTimeout(function () {
      if (page === "index.html") return;
      ecrire(cle, String(Math.round(window.scrollY)));
      ecrire("fs-derniere", page);
      var h = document.documentElement.scrollHeight - window.innerHeight;
      if (h <= 0 || window.scrollY / h > 0.9) {
        var l = lus(); if (!l[page]) { l[page] = 1; ecrire("fs-lus", JSON.stringify(l)); majProgression(); }
      }
    }, 250);
  }, { passive: true });

  // Couverture : bouton « Reprendre la lecture »
  var rep = document.getElementById("reprendre"), derniere = lire("fs-derniere");
  if (rep && derniere && lat.querySelector('li[data-page="' + derniere + '"]')) {
    rep.href = derniere;
    var lien = lat.querySelector('li[data-page="' + derniere + '"] .lat-titre');
    if (lien) rep.title = "Reprendre : " + lien.textContent;
    rep.hidden = false;
  }

  // Réinitialiser
  var reinit = document.getElementById("reinit");
  if (reinit) reinit.addEventListener("click", function () {
    if (!confirm("Réinitialiser la progression et les marque-pages de lecture ?")) return;
    effacer("fs-lus"); effacer("fs-derniere");
    HORS.concat(chapitres).forEach(function (p) { effacer("fs-pos-" + p); });
    majProgression(); if (rep) rep.hidden = true;
  });

  // Sous-titre visible surligné dans le sommaire
  var liens = lat.querySelectorAll(".sous a");
  if (liens.length && "IntersectionObserver" in window) {
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) liens.forEach(function (a) { a.classList.toggle("visible-ici", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    liens.forEach(function (a) { var t = document.querySelector(a.getAttribute("href")); if (t) obs.observe(t); });
  }
})();

// ---------- Web app (PWA) : hors connexion et installation ----------
(function () {
  var etatEl = document.getElementById("pwa-etat");
  var boutons = Array.prototype.slice.call(document.querySelectorAll(".pwa-installer"));
  var installes = Array.prototype.slice.call(document.querySelectorAll(".pwa-installe"));
  var web = location.protocol === "http:" || location.protocol === "https:";

  // 1. Enregistrement du service worker (seulement en http/https) et état du téléchargement
  function afficherEtat(texte, fini) {
    if (!etatEl) return;
    etatEl.textContent = texte; etatEl.hidden = false;
    etatEl.classList.toggle("pwa-etat-ok", !!fini);
  }
  if (web && "serviceWorker" in navigator) {
    if (etatEl && !navigator.serviceWorker.controller) afficherEtat("Téléchargement pour la lecture hors connexion… 0 %");
    navigator.serviceWorker.addEventListener("message", function (e) {
      var d = e.data || {};
      if (d.type === "pwa-progression") {
        var p = Math.floor(d.fait / d.total * 100);
        if (d.fait < d.total) afficherEtat("Téléchargement pour la lecture hors connexion… " + p + " %");
      } else if (d.type === "pwa-etat") {
        if (d.presents >= d.total) afficherEtat("✓ Site entier disponible hors connexion", true);
        else afficherEtat("Téléchargement pour la lecture hors connexion… " + Math.floor(d.presents / d.total * 100) + " %");
      }
    });
    // Demande un stockage persistant, pour que le navigateur n'efface pas le cache de lui-même
    if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist().catch(function () {}); } catch (e) {} }
    navigator.serviceWorker.register("sw.js").then(function () {
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      if (reg.active) reg.active.postMessage({ type: "pwa-etat" });
    }).catch(function () {
      if (etatEl) etatEl.hidden = true;
    });
  }

  // 2. Bouton « Installer l'application »
  function modeApplication() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  }
  var ua = navigator.userAgent || "";
  var estIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var gereInstallation = "onbeforeinstallprompt" in window;   // Chrome, Edge, Samsung Internet…
  var invite = null;

  function montrer(v) { boutons.forEach(function (b) { b.hidden = !v; }); }
  function marquerInstallee() {
    montrer(false);
    installes.forEach(function (p) { p.hidden = false; });
  }
  function masquerTout() { montrer(false); installes.forEach(function (p) { p.hidden = true; }); }

  if (modeApplication()) masquerTout();
  else if (estIOS || !gereInstallation) montrer(true);   // iPhone/iPad, Firefox… : bouton visible, aide au clic

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();                  // pas de bandeau automatique : seulement au clic
    invite = e;
    if (!modeApplication()) montrer(true);
  });
  window.addEventListener("appinstalled", function () { invite = null; marquerInstallee(); fermerAide(); });
  if (window.matchMedia) {
    var mq = window.matchMedia("(display-mode: standalone)");
    var surChange = function () { if (mq.matches) masquerTout(); };
    if (mq.addEventListener) mq.addEventListener("change", surChange); else if (mq.addListener) mq.addListener(surChange);
  }

  boutons.forEach(function (b) {
    b.addEventListener("click", function () {
      if (invite) {
        var ev = invite; invite = null;
        ev.prompt();
        ev.userChoice.then(function (choix) {
          if (choix && choix.outcome === "accepted") marquerInstallee();
          // en cas de refus : le bouton reste, rien ne s'ouvre de lui-même
        }).catch(function () {});
      } else if (estIOS) {
        ouvrirAide("ios");
      } else {
        ouvrirAide("autre");
      }
    });
  });

  // 3. Petite fenêtre d'aide (iPhone / iPad, autres navigateurs)
  var SVG_PARTAGER = '<svg class="pwa-sym" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var SVG_AJOUTER = '<svg class="pwa-sym" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var fond = null, dernierFocus = null;
  function fermerAide() {
    if (!fond) return;
    fond.remove(); fond = null;
    document.removeEventListener("keydown", surTouche);
    if (dernierFocus && dernierFocus.focus) dernierFocus.focus();
  }
  function surTouche(e) { if (e.key === "Escape") fermerAide(); }
  function ouvrirAide(cas) {
    fermerAide();
    dernierFocus = document.activeElement;
    var contenu = cas === "ios"
      ? '<h2 id="pwa-aide-titre">Installer sur iPhone ou iPad</h2>' +
        '<ol class="pwa-etapes">' +
        '<li><span class="pwa-num">1</span><span>Touchez l’icône <strong>Partager</strong> ' + SVG_PARTAGER + ' (carré avec une flèche vers le haut), en bas ou en haut de Safari.</span></li>' +
        '<li><span class="pwa-num">2</span><span>Choisissez <strong>« Sur l’écran d’accueil »</strong> ' + SVG_AJOUTER + ' (faites défiler la liste si besoin).</span></li>' +
        '<li><span class="pwa-num">3</span><span>Touchez <strong>« Ajouter »</strong> en haut à droite.</span></li>' +
        '</ol><p class="pwa-note">L’application apparaîtra sur votre écran d’accueil et s’ouvrira en plein écran, même sans connexion.</p>'
      : '<h2 id="pwa-aide-titre">Installer l’application</h2>' +
        '<ol class="pwa-etapes">' +
        '<li><span class="pwa-num">1</span><span>Ouvrez le <strong>menu du navigateur</strong> (<strong>⋮</strong> ou <strong>☰</strong>, en haut ou en bas de l’écran).</span></li>' +
        '<li><span class="pwa-num">2</span><span>Choisissez <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong> ' + SVG_AJOUTER + '.</span></li>' +
        '<li><span class="pwa-num">3</span><span>Confirmez avec <strong>« Installer »</strong> ou <strong>« Ajouter »</strong>.</span></li>' +
        '</ol><p class="pwa-note">Si votre navigateur ne propose pas cette option (par exemple Firefox sur ordinateur), ouvrez ce site avec Chrome, Edge ou Safari.</p>';
    fond = document.createElement("div");
    fond.className = "pwa-fond";
    fond.innerHTML = '<div class="pwa-aide" role="dialog" aria-modal="true" aria-labelledby="pwa-aide-titre">' +
      '<button type="button" class="pwa-fermer" aria-label="Fermer">✕</button>' + contenu +
      '<button type="button" class="pwa-ok">J’ai compris</button></div>';
    document.body.appendChild(fond);
    fond.addEventListener("click", function (e) { if (e.target === fond) fermerAide(); });
    fond.querySelector(".pwa-fermer").addEventListener("click", fermerAide);
    fond.querySelector(".pwa-ok").addEventListener("click", fermerAide);
    document.addEventListener("keydown", surTouche);
    fond.querySelector(".pwa-ok").focus();
  }
})();
