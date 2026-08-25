/* Écran Semaine : rendu de la grille, construction au glisser, panneau d'édition. */
'use strict';

/* ============================================================
   Rendu de grille, réutilisé tel quel par l'écran Bilan.
   ============================================================ */

var Grille = (function () {

  // Répartit les blocs qui se chevauchent en colonnes internes.
  function disposer(blocs) {
    var tries = blocs.slice().sort(function (a, b) {
      return (a.heureDebut - b.heureDebut) || (b.duree - a.duree);
    });
    var groupes = [], courant = [], finMax = -1;
    tries.forEach(function (b) {
      if (courant.length && b.heureDebut >= finMax) { groupes.push(courant); courant = []; finMax = -1; }
      courant.push(b);
      finMax = Math.max(finMax, b.heureDebut + b.duree);
    });
    if (courant.length) groupes.push(courant);

    var pos = {};
    groupes.forEach(function (g) {
      var colonnes = [];
      g.forEach(function (b) {
        var i = 0;
        while (i < colonnes.length) {
          var dernier = colonnes[i][colonnes[i].length - 1];
          if (dernier.heureDebut + dernier.duree <= b.heureDebut) break;
          i++;
        }
        if (!colonnes[i]) colonnes[i] = [];
        colonnes[i].push(b);
        pos[b.id] = { col: i };
      });
      g.forEach(function (b) { pos[b.id].n = colonnes.length; });
    });
    return pos;
  }

  function pasH(hote) {
    var v = parseFloat(getComputedStyle(hote).getPropertyValue('--pas-h'));
    return isNaN(v) ? 13 : v;
  }

  function hauteur(min, ph) { return Math.max(4, (min / U.PAS) * ph); }
  function dessus(minute, ph) { return ((minute - U.DEBUT_GRILLE) / U.PAS) * ph; }

  function elementBloc(b, semaineId, ph, maintenant, minuteurActif) {
    var d = S.domaine(b.domaineId);
    var st = S.statut(b, semaineId, maintenant);
    var n = U.el('div', 'bloc');
    var h = hauteur(b.duree, ph);
    n.dataset.id = b.id;
    n.dataset.statut = st;
    n.style.setProperty('--c', d.couleur);
    n.style.setProperty('--ct', U.contraste(d.couleur));
    n.style.setProperty('--cf', U.assombrir(d.couleur, .62));
    n.style.top = dessus(b.heureDebut, ph) + 'px';
    n.style.height = h + 'px';

    n.appendChild(U.el('div', 'bloc-remplissage'));

    var t = U.el('div', 'bloc-texte');
    if (h >= 30) t.appendChild(U.el('span', 'bloc-heure', U.fmtHeure(b.heureDebut)));
    t.appendChild(U.el('span', 'bloc-titre', b.titre || d.nom));
    n.appendChild(t);

    if (!b.premierGeste || !b.premierGeste.trim()) n.appendChild(U.el('div', 'alerte'));
    n.appendChild(U.el('div', 'poignee'));

    if (minuteurActif && minuteurActif.blocId === b.id) n.classList.add('encours');
    return n;
  }

  /*  hote        : conteneur .grille-enveloppe
      semaineId   : 'AAAA-MM-JJ'
      opts        : { interactif, selectionId }                              */
  function rendre(hote, semaineId, opts) {
    opts = opts || {};
    var maintenant = new Date();
    var lundi = U.depuisIso(semaineId);
    var ph = pasH(hote);
    var hauteurTotale = U.NB_PAS * ph;
    var m = S.minuteur();

    var scroll = hote.scrollTop;
    U.vider(hote);

    var g = U.el('div', 'grille' + (opts.interactif ? ' interactive' : ''));

    /* --- en-tête des jours --- */
    var tete = U.el('div', 'grille-tete');
    tete.appendChild(U.el('div', 'coin'));
    for (var j = 0; j < 7; j++) {
      var dj = U.ajouterJours(lundi, j);
      var ct = U.el('div', 'jour-tete');
      if (U.memeJour(dj, maintenant)) ct.classList.add('auj');
      ct.appendChild(U.el('span', 'jour-nom', U.JOURS_COURT[j]));
      ct.appendChild(U.el('span', 'jour-date', U.pad2(dj.getDate()) + '.' + U.pad2(dj.getMonth() + 1)));
      tete.appendChild(ct);
    }
    g.appendChild(tete);

    /* --- corps --- */
    var corps = U.el('div', 'grille-corps');
    var gout = U.el('div', 'gouttiere');
    gout.style.height = hauteurTotale + 'px';
    for (var hh = U.DEBUT_GRILLE / 60; hh <= U.FIN_GRILLE / 60; hh++) {
      var e = U.el('div', 'heure-etiquette', U.pad2(hh % 24));
      e.style.top = dessus(hh * 60, ph) + 'px';
      gout.appendChild(e);
    }
    corps.appendChild(gout);

    var colonnes = U.el('div', 'colonnes');
    colonnes.style.height = hauteurTotale + 'px';
    var parJour = [[], [], [], [], [], [], []];
    S.blocs(semaineId).forEach(function (b) {
      if (b.jour >= 0 && b.jour < 7) parJour[b.jour].push(b);
    });

    for (var k = 0; k < 7; k++) {
      var col = U.el('div', 'colonne');
      col.dataset.jour = k;
      if (k >= 5) col.classList.add('weekend');
      var dk = U.ajouterJours(lundi, k);
      if (U.memeJour(dk, maintenant)) col.classList.add('auj');

      var pos = disposer(parJour[k]);
      parJour[k].forEach(function (b) {
        var p = pos[b.id] || { col: 0, n: 1 };
        var n = elementBloc(b, semaineId, ph, maintenant, m);
        var largeur = 100 / p.n;
        n.style.left = 'calc(' + (p.col * largeur) + '% + 1px)';
        n.style.width = 'calc(' + largeur + '% - 2px)';
        if (opts.selectionId === b.id) n.classList.add('selection');
        col.appendChild(n);
      });
      colonnes.appendChild(col);
    }

    /* --- ligne du temps présent --- */
    var mLundi = U.auJour(lundi).getTime();
    var mAuj = U.auJour(maintenant).getTime();
    var ecart = Math.round((mAuj - mLundi) / 86400000);
    if (ecart >= 0 && ecart <= 6) {
      var minuteNow = maintenant.getHours() * 60 + maintenant.getMinutes();
      if (minuteNow >= U.DEBUT_GRILLE && minuteNow <= U.FIN_GRILLE) {
        var ln = U.el('div', 'ligne-maintenant');
        ln.style.top = dessus(minuteNow, ph) + 'px';
        colonnes.appendChild(ln);
      }
    }

    corps.appendChild(colonnes);
    g.appendChild(corps);
    hote.appendChild(g);
    hote.scrollTop = scroll;

    return { colonnes: colonnes, pasH: ph, hauteurTotale: hauteurTotale };
  }

  function minuteDepuisY(y, ph) {
    var min = U.DEBUT_GRILLE + Math.round(y / ph) * U.PAS;
    return Math.max(U.DEBUT_GRILLE, Math.min(U.FIN_GRILLE, min));
  }

  return {
    rendre: rendre, disposer: disposer, pasH: pasH,
    hauteur: hauteur, dessus: dessus, minuteDepuisY: minuteDepuisY
  };
})();


/* ============================================================
   Écran Semaine
   ============================================================ */

var Semaine = (function () {

  var semaineId = null;
  var selectionId = null;
  var hote, rendu = null;
  var drag = null;
  var dernierDomaine = null;

  /* ---------------------------------------------------- init */

  function init() {
    hote = document.getElementById('grille-enveloppe');

    document.getElementById('sem-prec').onclick = function () { aller(-7); };
    document.getElementById('sem-suiv').onclick = function () { aller(7); };
    document.getElementById('sem-auj').onclick = function () {
      semaineId = S.idSemaine(new Date());
      selectionId = null;
      dessiner(true);
    };
    document.getElementById('btn-dupliquer').onclick = dupliquer;

    initPanneau();

    hote.addEventListener('pointerdown', surPointerDown);
    document.addEventListener('keydown', surTouche);

    semaineId = S.idSemaine(new Date());
  }

  function aller(n) {
    semaineId = U.iso(U.ajouterJours(U.depuisIso(semaineId), n));
    selectionId = null;
    fermerPanneau();
    dessiner(true);
  }

  function idCourant() { return semaineId; }

  /* ---------------------------------------------------- rendu */

  function dessiner(recentrer) {
    document.getElementById('sem-libelle').textContent = U.libelleSemaine(U.depuisIso(semaineId));
    rendu = Grille.rendre(hote, semaineId, { interactif: true, selectionId: selectionId });
    compteurs();
    bandeauObjectifs();
    if (recentrer) centrer();
  }

  function centrer() {
    var maintenant = new Date();
    var cible = 7 * 60;
    var lundi = U.depuisIso(semaineId);
    if (U.auJour(maintenant) >= lundi && U.auJour(maintenant) <= U.ajouterJours(lundi, 6)) {
      cible = Math.max(U.DEBUT_GRILLE, maintenant.getHours() * 60 - 60);
    }
    hote.scrollTop = Grille.dessus(cible, rendu.pasH);
  }

  function compteurs() {
    var zone = document.getElementById('compteurs');
    U.vider(zone);
    var st = S.statsSemaine(semaineId);
    var liste = S.domaines().filter(function (d) { return st.minutesPlan[d.id]; })
      .sort(function (a, b) { return st.minutesPlan[b.id] - st.minutesPlan[a.id]; });

    if (!liste.length) {
      zone.appendChild(U.el('div', 'regle vide'));
      zone.appendChild(U.el('p', 'aide', 'Aucun bloc planifié cette semaine.'));
      return;
    }

    // La règle : une semaine entière ramenée à une seule barre. Le déséquilibre se voit d'un coup.
    var regle = U.el('div', 'regle');
    liste.forEach(function (d) {
      var seg = U.el('div', 'regle-seg');
      seg.style.setProperty('--co', d.couleur);
      seg.style.width = (100 * st.minutesPlan[d.id] / st.minutesPlanTotal) + '%';
      seg.title = d.nom + ' · ' + U.fmtDuree(st.minutesPlan[d.id]);
      regle.appendChild(seg);
    });
    zone.appendChild(regle);

    var puces = U.el('div', 'puces');
    liste.forEach(function (d) {
      var c = U.el('span', 'puce');
      c.style.setProperty('--co', d.couleur);
      c.appendChild(U.el('span', 'marqueur'));
      c.appendChild(U.el('span', 'nom', d.nom));
      c.appendChild(U.el('b', null, U.fmtDuree(st.minutesPlan[d.id])));
      puces.appendChild(c);
    });
    var t = U.el('span', 'puce total');
    t.appendChild(U.el('span', 'nom', 'Total · ' + st.planifies + ' blocs'));
    t.appendChild(U.el('b', null, U.fmtDuree(st.minutesPlanTotal)));
    puces.appendChild(t);
    zone.appendChild(puces);
  }

  function bandeauObjectifs() {
    var zone = document.getElementById('bandeau-objectifs');
    U.vider(zone);
    var mois = U.cleMois(U.depuisIso(semaineId));
    var objs = S.objectifs(mois);
    for (var i = 0; i < 3; i++) {
      var o = objs[i];
      var c = U.el('div', 'objectif-carte' + (o ? '' : ' vide'));
      if (o) c.style.setProperty('--co', S.domaine(o.domaineId).couleur);
      c.appendChild(U.el('div', 'rang', 'OBJECTIF ' + (i + 1) + ' · ' + U.libelleMois(mois).toUpperCase()));
      c.appendChild(U.el('div', 'libelle', o ? o.libelle : 'À définir dans le Bilan'));
      zone.appendChild(c);
    }
  }

  /* ---------------------------------------------------- duplication */

  function dupliquer() {
    var precId = U.iso(U.ajouterJours(U.depuisIso(semaineId), -7));
    var prec = S.semaine(precId);
    if (!prec || !prec.blocs.length) {
      alert('La semaine précédente (' + U.libelleSemaine(U.depuisIso(precId)) + ') ne contient aucun bloc.');
      return;
    }
    var actuels = S.blocs(semaineId).length;
    if (actuels && !confirm('Cette semaine contient déjà ' + actuels + ' bloc(s). Ils seront remplacés par les '
        + prec.blocs.length + ' blocs de la semaine précédente. Continuer ?')) return;
    S.dupliquerPrecedente(semaineId);
    selectionId = null;
    fermerPanneau();
    dessiner(false);
  }

  /* ---------------------------------------------------- interactions */

  function surPointerDown(ev) {
    if (!rendu || ev.button === 1 || ev.button === 2) return;
    var colonnes = rendu.colonnes;
    var elBloc = ev.target.closest ? ev.target.closest('.bloc') : null;
    var col = ev.target.closest ? ev.target.closest('.colonne') : null;
    if (!col) return;

    var rectC = colonnes.getBoundingClientRect();
    var y = ev.clientY - rectC.top;
    var minute = Grille.minuteDepuisY(y, rendu.pasH);
    var jour = jourDepuisX(ev.clientX, rectC);

    if (elBloc) {
      var b = S.bloc(semaineId, elBloc.dataset.id);
      if (!b) return;
      selectionner(b.id);
      var poignee = ev.target.classList.contains('poignee');
      drag = {
        mode: poignee ? 'redim' : 'deplacer',
        el: elBloc, id: b.id,
        decalage: minute - b.heureDebut,
        bougé: false,
        depart: { jour: b.jour, heureDebut: b.heureDebut, duree: b.duree }
      };
      elBloc.classList.add('deplace');
    } else {
      // Sur écran tactile, un appui simple pose un bloc d'une heure ; à la souris, on glisse.
      if (ev.pointerType === 'touch') {
        creer(jour, Math.min(minute, U.FIN_GRILLE - 60), 60);
        return;
      }
      var fantome = U.el('div', 'bloc fantome');
      var d = domaineCourant();
      fantome.style.setProperty('--c', d.couleur);
      fantome.style.left = '1px';
      fantome.style.width = 'calc(100% - 2px)';
      fantome.appendChild(U.el('div', 'bloc-remplissage'));
      var tx = U.el('div', 'bloc-texte');
      tx.appendChild(U.el('span', 'bloc-heure', ''));
      fantome.appendChild(tx);
      col.appendChild(fantome);
      drag = { mode: 'creer', el: fantome, ancre: minute, jour: jour, col: col, bougé: false };
      majFantome(minute);
    }

    ev.preventDefault();
    try { colonnes.setPointerCapture(ev.pointerId); } catch (e) {}
    colonnes.addEventListener('pointermove', surPointerMove);
    colonnes.addEventListener('pointerup', surPointerUp);
    colonnes.addEventListener('pointercancel', surPointerUp);
  }

  function jourDepuisX(x, rectC) {
    var l = rectC.width / 7;
    return Math.max(0, Math.min(6, Math.floor((x - rectC.left) / l)));
  }

  function surPointerMove(ev) {
    if (!drag) return;
    var rectC = rendu.colonnes.getBoundingClientRect();
    var minute = Grille.minuteDepuisY(ev.clientY - rectC.top, rendu.pasH);
    drag.bougé = true;

    if (drag.mode === 'creer') {
      majFantome(minute);
    } else if (drag.mode === 'deplacer') {
      var b = S.bloc(semaineId, drag.id);
      if (!b) return;
      var debut = Math.max(U.DEBUT_GRILLE, Math.min(U.FIN_GRILLE - b.duree, minute - drag.decalage));
      var j = jourDepuisX(ev.clientX, rectC);
      drag.el.style.top = Grille.dessus(debut, rendu.pasH) + 'px';
      drag.enCours = { jour: j, heureDebut: debut };
      if (j !== +drag.el.parentNode.dataset.jour) {
        rendu.colonnes.children[j].appendChild(drag.el);
        drag.el.style.left = '1px';
        drag.el.style.width = 'calc(100% - 2px)';
      }
      majEtiquette(drag.el, debut);
    } else if (drag.mode === 'redim') {
      var bb = S.bloc(semaineId, drag.id);
      if (!bb) return;
      var duree = Math.max(U.PAS, Math.min(U.FIN_GRILLE - bb.heureDebut, minute - bb.heureDebut));
      drag.el.style.height = Grille.hauteur(duree, rendu.pasH) + 'px';
      drag.enCours = { duree: duree };
    }
  }

  function majFantome(minute) {
    var debut = Math.min(drag.ancre, minute);
    var fin = Math.max(drag.ancre, minute);
    if (fin - debut < U.PAS) fin = debut + U.PAS;
    drag.el.style.top = Grille.dessus(debut, rendu.pasH) + 'px';
    drag.el.style.height = Grille.hauteur(fin - debut, rendu.pasH) + 'px';
    drag.el.querySelector('.bloc-heure').textContent = U.fmtHeure(debut) + ' · ' + U.fmtDuree(fin - debut);
    drag.resultat = { debut: debut, duree: fin - debut };
  }

  function majEtiquette(el, debut) {
    var e = el.querySelector('.bloc-heure');
    if (e) e.textContent = U.fmtHeure(debut);
  }

  function surPointerUp(ev) {
    var colonnes = rendu.colonnes;
    colonnes.removeEventListener('pointermove', surPointerMove);
    colonnes.removeEventListener('pointerup', surPointerUp);
    colonnes.removeEventListener('pointercancel', surPointerUp);
    try { colonnes.releasePointerCapture(ev.pointerId); } catch (e) {}
    if (!drag) return;

    var d = drag;
    drag = null;

    if (d.mode === 'creer') {
      if (d.el.parentNode) d.el.parentNode.removeChild(d.el);
      var r = d.resultat;
      if (r) creer(d.jour, r.debut, r.duree);
      return;
    }

    d.el.classList.remove('deplace');
    if (d.bougé && d.enCours) {
      S.majBloc(semaineId, d.id, d.enCours);
    }
    dessiner(false);
    if (selectionId) chargerPanneau(selectionId);
  }

  function creer(jour, debut, duree) {
    var d = domaineCourant();
    var b = S.ajouterBloc(semaineId, {
      domaineId: d.id, jour: jour, heureDebut: debut, duree: duree,
      titre: '', premierGeste: ''
    });
    selectionner(b.id);
    dessiner(false);
    ouvrirPanneau(b.id);
    document.getElementById('pan-titre').focus();
  }

  function domaineCourant() {
    return dernierDomaine ? S.domaine(dernierDomaine) : S.domaines()[0];
  }

  function selectionner(id) {
    selectionId = id;
    Array.prototype.forEach.call(hote.querySelectorAll('.bloc.selection'), function (n) {
      n.classList.remove('selection');
    });
    var n = hote.querySelector('.bloc[data-id="' + id + '"]');
    if (n) n.classList.add('selection');
    ouvrirPanneau(id);
  }

  function surTouche(ev) {
    if (document.getElementById('vue-semaine').classList.contains('active') === false) return;
    var actif = document.activeElement;
    var saisie = actif && /^(INPUT|TEXTAREA|SELECT)$/.test(actif.tagName);
    if (ev.key === 'Escape') {
      if (saisie) actif.blur();
      selectionId = null;
      fermerPanneau();
      dessiner(false);
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && !saisie && selectionId) {
      ev.preventDefault();
      S.supprimerBloc(semaineId, selectionId);
      selectionId = null;
      fermerPanneau();
      dessiner(false);
    }
  }

  /* ---------------------------------------------------- panneau */

  var pan = {};

  function initPanneau() {
    pan.racine = document.getElementById('panneau');
    pan.titre = document.getElementById('pan-titre');
    pan.geste = document.getElementById('pan-geste');
    pan.debut = document.getElementById('pan-debut');
    pan.duree = document.getElementById('pan-duree');
    pan.note = document.getElementById('pan-geste-note');
    pan.domaines = document.getElementById('pan-domaines');

    for (var m = U.DEBUT_GRILLE; m < U.FIN_GRILLE; m += U.PAS) {
      var o = document.createElement('option');
      o.value = m; o.textContent = U.fmtHeure(m);
      pan.debut.appendChild(o);
    }
    for (var d = 15; d <= 360; d += 15) {
      var o2 = document.createElement('option');
      o2.value = d; o2.textContent = U.fmtDuree(d);
      pan.duree.appendChild(o2);
    }

    S.domaines().forEach(function (dom) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = dom.id;
      b.style.setProperty('--co', dom.couleur);
      b.appendChild(U.el('span', 'pastille'));
      b.appendChild(document.createTextNode(dom.nom));
      b.onclick = function () {
        if (!selectionId) return;
        dernierDomaine = dom.id;
        S.majBloc(semaineId, selectionId, { domaineId: dom.id });
        chargerPanneau(selectionId);
        dessiner(false);
        var n = hote.querySelector('.bloc[data-id="' + selectionId + '"]');
        if (n) n.classList.add('selection');
      };
      pan.domaines.appendChild(b);
    });

    pan.titre.oninput = function () {
      if (selectionId) { S.majBloc(semaineId, selectionId, { titre: pan.titre.value }); rafraichirBloc(); }
    };
    pan.geste.oninput = function () {
      if (!selectionId) return;
      S.majBloc(semaineId, selectionId, { premierGeste: pan.geste.value });
      etatGeste();
      rafraichirBloc();
    };
    pan.debut.onchange = function () {
      if (!selectionId) return;
      var b = S.bloc(semaineId, selectionId);
      var debut = +pan.debut.value;
      var duree = Math.min(b.duree, U.FIN_GRILLE - debut);
      S.majBloc(semaineId, selectionId, { heureDebut: debut, duree: duree });
      chargerPanneau(selectionId);
      dessiner(false);
      remarquerSelection();
    };
    pan.duree.onchange = function () {
      if (!selectionId) return;
      var b = S.bloc(semaineId, selectionId);
      var duree = Math.min(+pan.duree.value, U.FIN_GRILLE - b.heureDebut);
      S.majBloc(semaineId, selectionId, { duree: duree });
      chargerPanneau(selectionId);
      dessiner(false);
      remarquerSelection();
    };
    document.getElementById('pan-fermer').onclick = function () {
      selectionId = null; fermerPanneau(); dessiner(false);
    };
    document.getElementById('pan-supprimer').onclick = function () {
      if (!selectionId) return;
      S.supprimerBloc(semaineId, selectionId);
      selectionId = null; fermerPanneau(); dessiner(false);
    };
  }

  function remarquerSelection() {
    var n = hote.querySelector('.bloc[data-id="' + selectionId + '"]');
    if (n) n.classList.add('selection');
  }

  function rafraichirBloc() {
    var n = hote.querySelector('.bloc[data-id="' + selectionId + '"]');
    if (!n) return;
    var b = S.bloc(semaineId, selectionId);
    if (!b) return;
    var t = n.querySelector('.bloc-titre');
    if (t) t.textContent = b.titre || S.domaine(b.domaineId).nom;
    var a = n.querySelector('.alerte');
    var manque = !b.premierGeste || !b.premierGeste.trim();
    if (manque && !a) n.appendChild(U.el('div', 'alerte'));
    if (!manque && a) a.parentNode.removeChild(a);
    compteurs();
  }

  function ouvrirPanneau(id) {
    pan.racine.hidden = false;
    chargerPanneau(id);
  }

  function chargerPanneau(id) {
    var b = S.bloc(semaineId, id);
    if (!b) { fermerPanneau(); return; }
    pan.titre.value = b.titre || '';
    pan.geste.value = b.premierGeste || '';
    pan.debut.value = b.heureDebut;
    if (!pan.duree.querySelector('option[value="' + b.duree + '"]')) {
      var o = document.createElement('option');
      o.value = b.duree; o.textContent = U.fmtDuree(b.duree);
      pan.duree.appendChild(o);
    }
    pan.duree.value = b.duree;
    Array.prototype.forEach.call(pan.domaines.children, function (n) {
      n.setAttribute('aria-pressed', n.dataset.id === b.domaineId ? 'true' : 'false');
    });
    dernierDomaine = b.domaineId;
    etatGeste();
  }

  function etatGeste() {
    var vide = !pan.geste.value.trim();
    pan.geste.classList.toggle('manquant', vide);
    pan.note.classList.toggle('avertit', vide);
    pan.note.textContent = vide
      ? 'Sans premier geste, le jour venu il faudra décider. Écrivez le geste, pas l’intention.'
      : 'C’est ce qui s’affichera en grand le jour venu.';
  }

  function fermerPanneau() { pan.racine.hidden = true; }

  function activer() {
    dessiner(true);
  }

  return { init: init, activer: activer, dessiner: dessiner, idCourant: idCourant };
})();
