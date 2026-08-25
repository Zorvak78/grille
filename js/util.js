/* Outils communs — dates, formats, identifiants. */
'use strict';

var U = (function () {

  var JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  var JOURS_COURT = ['LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM', 'DIM'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin',
              'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  // Bornes de la grille : 5h -> 24h, pas de 15 minutes.
  var DEBUT_GRILLE = 5 * 60;
  var FIN_GRILLE = 24 * 60;
  var PAS = 15;
  var NB_PAS = (FIN_GRILLE - DEBUT_GRILLE) / PAS; // 76

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  /* ---- heures ---- */

  function fmtHeure(min) {
    var m = ((min % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }

  function fmtDuree(min) {
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 0) return m + ' min';
    if (m === 0) return h + ' h';
    return h + ' h ' + pad2(m);
  }

  function fmtChrono(sec) {
    sec = Math.max(0, Math.round(sec));
    return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
  }

  /* ---- dates ---- */

  function auJour(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function ajouterJours(d, n) {
    var r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    r.setDate(r.getDate() + n);
    return r;
  }

  // Lundi de la semaine contenant d.
  function lundiDe(d) {
    var j = d.getDay();            // 0 = dimanche
    var decal = (j === 0) ? -6 : 1 - j;
    return ajouterJours(d, decal);
  }

  function iso(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function depuisIso(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function memeJour(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function fmtDate(d) { return d.getDate() + ' ' + MOIS[d.getMonth()]; }

  function fmtDateLongue(d) {
    return JOURS[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  }

  // « 12 – 18 janvier 2026 » ou « 29 déc. – 4 janvier 2026 »
  function libelleSemaine(lundi) {
    var dim = ajouterJours(lundi, 6);
    if (lundi.getMonth() === dim.getMonth()) {
      return lundi.getDate() + ' – ' + dim.getDate() + ' ' + MOIS[dim.getMonth()] + ' ' + dim.getFullYear();
    }
    return lundi.getDate() + ' ' + MOIS[lundi.getMonth()] + ' – ' + dim.getDate() + ' ' + MOIS[dim.getMonth()] + ' ' + dim.getFullYear();
  }

  function cleMois(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }

  function libelleMois(cle) {
    var p = cle.split('-');
    return MOIS[+p[1] - 1] + ' ' + p[0];
  }

  /* ---- divers ---- */

  function el(balise, classe, texte) {
    var n = document.createElement(balise);
    if (classe) n.className = classe;
    if (texte != null) n.textContent = texte;
    return n;
  }

  function vider(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  function contraste(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#16263D' : '#F4F7F9';
  }

  function assombrir(hex, f) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = Math.round(parseInt(h.slice(0, 2), 16) * f),
        g = Math.round(parseInt(h.slice(2, 4), 16) * f),
        b = Math.round(parseInt(h.slice(4, 6), 16) * f);
    return '#' + pad2h(r) + pad2h(g) + pad2h(b);
  }
  function pad2h(n) { var s = Math.max(0, Math.min(255, n)).toString(16); return s.length < 2 ? '0' + s : s; }

  function reduitMouvement() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  return {
    JOURS: JOURS, JOURS_COURT: JOURS_COURT, MOIS: MOIS,
    DEBUT_GRILLE: DEBUT_GRILLE, FIN_GRILLE: FIN_GRILLE, PAS: PAS, NB_PAS: NB_PAS,
    pad2: pad2, uid: uid,
    fmtHeure: fmtHeure, fmtDuree: fmtDuree, fmtChrono: fmtChrono,
    auJour: auJour, ajouterJours: ajouterJours, lundiDe: lundiDe, iso: iso, depuisIso: depuisIso,
    memeJour: memeJour, fmtDate: fmtDate, fmtDateLongue: fmtDateLongue,
    libelleSemaine: libelleSemaine, cleMois: cleMois, libelleMois: libelleMois,
    el: el, vider: vider, contraste: contraste, assombrir: assombrir,
    reduitMouvement: reduitMouvement
  };
})();
