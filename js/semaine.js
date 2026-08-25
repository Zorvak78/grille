/* Écran Semaine : rendu de la grille, palette de modèles, panneau d'édition. */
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

  function etroit() { return window.innerWidth <= 720; }

  /* Sur petit écran, la semaine entière doit tenir sans défilement :
     la hauteur d'un pas se calcule à partir de la place réellement disponible. */
  function pasHAjuste(hote, defaut) {
    if (!etroit()) return defaut;
    var haut = hote.getBoundingClientRect().top;
    var dispo = window.innerHeight - haut - 34 /* marge basse */ - 30 /* en-tête des jours */;
    return Math.max(4.2, Math.min(defaut, dispo / U.NB_PAS));
  }

  function hauteur(min, ph) { return Math.max(3, (min / U.PAS) * ph); }
  function dessus(minute, ph) { return ((minute - U.DEBUT_GRILLE) / U.PAS) * ph; }

  function elementBloc(b, semaineId, ph, maintenant, minuteurActif, minimal) {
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
    n.title = U.fmtHeure(b.heureDebut) + '–' + U.fmtHeure(b.heureDebut + b.duree)
      + ' · ' + (b.titre || d.nom);

    n.appendChild(U.el('div', 'bloc-remplissage'));

    if (!minimal && h >= 16) {
      var t = U.el('div', 'bloc-texte');
      if (h >= 30) t.appendChild(U.el('span', 'bloc-heure', U.fmtHeure(b.heureDebut)));
      t.appendChild(U.el('span', 'bloc-titre', b.titre || d.nom));
      n.appendChild(t);
    }

    if (!minimal && (!b.premierGeste || !b.premierGeste.trim())) n.appendChild(U.el('div', 'alerte'));
    n.appendChild(U.el('div', 'poignee'));

    if (minuteurActif && minuteurActif.blocId === b.id) n.classList.add('encours');
    return n;
  }

  /*  hote  : conteneur .grille-enveloppe
      opts  : { interactif, selectionId, pasH }                              */
  function rendre(hote, semaineId, opts) {
    opts = opts || {};
    var maintenant = new Date();
    var lundi = U.depuisIso(semaineId);
    var ph = opts.pasH || 14;
    var minimal = ph < 8;
    var hauteurTotale = U.NB_PAS * ph;
    var m = S.minuteur();

    hote.style.setProperty('--pas-h', ph + 'px');
    var scroll = hote.scrollTop;
    U.vider(hote);

    var g = U.el('div', 'grille' + (opts.interactif ? ' interactive' : '') + (minimal ? ' minimale' : ''));

    /* --- en-tête des jours --- */
    var tete = U.el('div', 'grille-tete');
    tete.appendChild(U.el('div', 'coin'));
    for (var j = 0; j < 7; j++) {
      var dj = U.ajouterJours(lundi, j);
      var ct = U.el('div', 'jour-tete');
      if (U.memeJour(dj, maintenant)) ct.classList.add('auj');
      ct.appendChild(U.el('span', 'jour-nom', minimal ? U.JOURS_COURT[j][0] : U.JOURS_COURT[j]));
      ct.appendChild(U.el('span', 'jour-date', minimal ? String(dj.getDate())
        : U.pad2(dj.getDate()) + '.' + U.pad2(dj.getMonth() + 1)));
      tete.appendChild(ct);
    }
    g.appendChild(tete);

    /* --- corps --- */
    var corps = U.el('div', 'grille-corps');
    var gout = U.el('div', 'gouttiere');
    gout.style.height = hauteurTotale + 'px';
    var pasEtiq = ph >= 11 ? 1 : (ph >= 7 ? 2 : 3);
    for (var hh = U.DEBUT_GRILLE / 60; hh <= U.FIN_GRILLE / 60; hh++) {
      if ((hh - U.DEBUT_GRILLE / 60) % pasEtiq !== 0) continue;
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
        var n = elementBloc(b, semaineId, ph, maintenant, m, minimal);
        var largeur = 100 / p.n;
        n.style.left = 'calc(' + (p.col * largeur) + '% + 1px)';
        n.style.width = 'calc(' + largeur + '% - 2px)';
        if (opts.selectionId === b.id) n.classList.add('selection');
        col.appendChild(n);
      });
      colonnes.appendChild(col);
    }

    /* --- ligne du temps présent --- */
    var ecart = Math.round((U.auJour(maintenant).getTime() - U.auJour(lundi).getTime()) / 86400000);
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

    return { colonnes: colonnes, pasH: ph, hauteurTotale: hauteurTotale, minimal: minimal };
  }

  function minuteDepuisY(y, ph) {
    var min = U.DEBUT_GRILLE + Math.round(y / ph) * U.PAS;
    return Math.max(U.DEBUT_GRILLE, Math.min(U.FIN_GRILLE, min));
  }

  return {
    rendre: rendre, disposer: disposer, pasHAjuste: pasHAjuste, etroit: etroit,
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
  var drag = null;     // création / déplacement / redimensionnement à la souris
  var pose = null;     // dépôt d'un modèle venu de la palette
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
    document.getElementById('modeles').addEventListener('pointerdown', surModeleDown);
    document.addEventListener('keydown', surTouche);
    window.addEventListener('resize', function () {
      if (document.getElementById('vue-semaine').classList.contains('active')) dessiner(false);
    });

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
    bandeauObjectifs();
    palette();
    compteurs();
    // Palette et compteurs posés d'abord : la place restante devient mesurable.
    var ph = Grille.pasHAjuste(hote, 14);
    rendu = Grille.rendre(hote, semaineId, { interactif: true, selectionId: selectionId, pasH: ph });
    if (recentrer) centrer();
  }

  function centrer() {
    if (rendu.minimal) { hote.scrollTop = 0; return; }
    var maintenant = new Date();
    var cible = 7 * 60;
    var lundi = U.depuisIso(semaineId);
    if (U.auJour(maintenant) >= lundi && U.auJour(maintenant) <= U.ajouterJours(lundi, 6)) {
      cible = Math.max(U.DEBUT_GRILLE, maintenant.getHours() * 60 - 60);
    }
    hote.scrollTop = Grille.dessus(cible, rendu.pasH);
  }

  /* ---------------------------------------------------- palette de modèles */

  function palette() {
    var zone = document.getElementById('modeles');
    U.vider(zone);

    var liste = S.modeles();
    if (!liste.length) {
      var vide = U.el('div', 'modeles-vide');
      vide.appendChild(U.el('span', null, 'Aucun modèle.'));
      var raz = U.el('button', 'btn-plat', 'Rétablir les modèles de base');
      raz.type = 'button';
      raz.onclick = function () { S.reinitialiserModeles(); dessiner(false); };
      vide.appendChild(raz);
      zone.appendChild(vide);
      return;
    }

    liste.forEach(function (m) {
      var d = S.domaine(m.domaineId);
      var chip = U.el('div', 'modele');
      chip.dataset.id = m.id;
      chip.style.setProperty('--co', d.couleur);
      if (pose && pose.arme && pose.modeleId === m.id) chip.classList.add('arme');

      chip.appendChild(U.el('span', 'modele-pastille'));
      var txt = U.el('span', 'modele-texte');
      txt.appendChild(U.el('span', 'modele-nom', m.titre || d.nom));
      txt.appendChild(U.el('span', 'modele-meta', (m.titre ? d.nom + ' · ' : '') + U.fmtDuree(m.duree)));
      chip.appendChild(txt);

      var x = U.el('button', 'modele-suppr', '×');
      x.type = 'button';
      x.title = 'Retirer ce modèle';
      x.onclick = function (ev) {
        ev.stopPropagation();
        if ((m.titre || m.premierGeste)
            && !confirm('Retirer le modèle « ' + (m.titre || d.nom) + ' » ?')) return;
        if (pose && pose.modeleId === m.id) annulerPose();
        S.supprimerModele(m.id);
        dessiner(false);
      };
      chip.appendChild(x);

      zone.appendChild(chip);
    });
  }

  /* ---------------------------------------------------- compteurs */

  function compteurs() {
    var zone = document.getElementById('compteurs');
    U.vider(zone);
    var st = S.statsSemaine(semaineId);
    var liste = S.domaines().filter(function (d) { return st.minutesPlan[d.id]; })
      .sort(function (a, b) { return st.minutesPlan[b.id] - st.minutesPlan[a.id]; });

    if (!liste.length) {
      zone.appendChild(U.el('div', 'regle vide'));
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

  /* ============================================================
     Dépôt d'un modèle venu de la palette
     ============================================================ */

  function surModeleDown(ev) {
    var chip = ev.target.closest ? ev.target.closest('.modele') : null;
    if (!chip || ev.target.closest('.modele-suppr')) return;
    var m = S.modele(chip.dataset.id);
    if (!m) return;

    // Palette déjà armée sur ce modèle : le second appui la désarme.
    if (pose && pose.arme && pose.modeleId === m.id) { annulerPose(); return; }

    ev.preventDefault();
    if (pose) nettoyerPose();
    pose = { modeleId: m.id, arme: false, bouge: false, apercu: null, vignette: null, cible: null };

    pose.vignette = U.el('div', 'pose-vignette');
    pose.vignette.style.setProperty('--co', S.domaine(m.domaineId).couleur);
    pose.vignette.textContent = (m.titre || S.domaine(m.domaineId).nom) + ' · ' + U.fmtDuree(m.duree);
    document.body.appendChild(pose.vignette);
    majVignette(ev.clientX, ev.clientY);

    document.addEventListener('pointermove', surPoseMove);
    document.addEventListener('pointerup', surPoseUp);
    document.addEventListener('pointercancel', surPoseUp);
  }

  function majVignette(x, y) {
    if (!pose || !pose.vignette) return;
    pose.vignette.style.left = (x + 14) + 'px';
    pose.vignette.style.top = (y + 14) + 'px';
  }

  function cibleGrille(x, y) {
    if (!rendu) return null;
    var r = rendu.colonnes.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    return {
      jour: Math.max(0, Math.min(6, Math.floor((x - r.left) / (r.width / 7)))),
      minute: Grille.minuteDepuisY(y - r.top, rendu.pasH)
    };
  }

  function surPoseMove(ev) {
    if (!pose) return;
    pose.bouge = true;
    var m = S.modele(pose.modeleId);
    if (!m) return;
    var c = cibleGrille(ev.clientX, ev.clientY);

    if (c) {
      if (pose.vignette) pose.vignette.style.display = 'none';
      apercuDansGrille(c, m);
    } else {
      if (pose.vignette) pose.vignette.style.display = '';
      majVignette(ev.clientX, ev.clientY);
      retirerApercu();
    }
  }

  function apercuDansGrille(c, m) {
    if (!pose.apercu) {
      pose.apercu = U.el('div', 'bloc fantome');
      pose.apercu.appendChild(U.el('div', 'bloc-remplissage'));
      var t = U.el('div', 'bloc-texte');
      t.appendChild(U.el('span', 'bloc-heure', ''));
      pose.apercu.appendChild(t);
    }
    var debut = Math.min(c.minute, U.FIN_GRILLE - m.duree);
    pose.apercu.style.setProperty('--c', S.domaine(m.domaineId).couleur);
    pose.apercu.style.left = '1px';
    pose.apercu.style.width = 'calc(100% - 2px)';
    pose.apercu.style.top = Grille.dessus(debut, rendu.pasH) + 'px';
    pose.apercu.style.height = Grille.hauteur(m.duree, rendu.pasH) + 'px';
    var e = pose.apercu.querySelector('.bloc-heure');
    if (e) e.textContent = U.fmtHeure(debut);
    rendu.colonnes.children[c.jour].appendChild(pose.apercu);
    pose.cible = { jour: c.jour, minute: debut };
  }

  function retirerApercu() {
    if (!pose) return;
    if (pose.apercu && pose.apercu.parentNode) pose.apercu.parentNode.removeChild(pose.apercu);
    pose.cible = null;
  }

  function surPoseUp(ev) {
    document.removeEventListener('pointermove', surPoseMove);
    document.removeEventListener('pointerup', surPoseUp);
    document.removeEventListener('pointercancel', surPoseUp);
    if (!pose) return;

    var m = S.modele(pose.modeleId);
    var c = cibleGrille(ev.clientX, ev.clientY);

    if (c && m) {                        // relâché sur la grille : on pose
      var debut = Math.min(c.minute, U.FIN_GRILLE - m.duree);
      annulerPose();
      placer(m, c.jour, debut);
      return;
    }
    if (!pose.bouge) {                   // simple appui : la palette reste armée
      var idArme = pose.modeleId;
      nettoyerPose();
      pose = { modeleId: idArme, arme: true };
      palette();
      return;
    }
    annulerPose();
  }

  function nettoyerPose() {
    if (!pose) return;
    retirerApercu();
    if (pose.vignette && pose.vignette.parentNode) pose.vignette.parentNode.removeChild(pose.vignette);
  }

  function annulerPose() {
    nettoyerPose();
    pose = null;
    palette();
  }

  function placer(m, jour, debut) {
    var b = S.ajouterBloc(semaineId, {
      domaineId: m.domaineId,
      titre: m.titre,
      premierGeste: m.premierGeste,
      jour: jour,
      heureDebut: debut,
      duree: m.duree
    });
    dernierDomaine = m.domaineId;
    selectionId = b.id;
    dessiner(false);
    ouvrirPanneau(b.id);
  }

  /* ============================================================
     Interactions sur la grille
     ============================================================ */

  function surPointerDown(ev) {
    if (!rendu || ev.button === 1 || ev.button === 2) return;
    var col = ev.target.closest ? ev.target.closest('.colonne') : null;
    if (!col) return;

    var colonnes = rendu.colonnes;
    var rectC = colonnes.getBoundingClientRect();
    var minute = Grille.minuteDepuisY(ev.clientY - rectC.top, rendu.pasH);
    var jour = jourDepuisX(ev.clientX, rectC);
    var elBloc = ev.target.closest('.bloc');

    // Palette armée : le prochain appui sur une zone libre dépose le modèle.
    if (pose && pose.arme && !elBloc) {
      var mArme = S.modele(pose.modeleId);
      annulerPose();
      if (mArme) {
        ev.preventDefault();
        placer(mArme, jour, Math.min(minute, U.FIN_GRILLE - mArme.duree));
      }
      return;
    }

    if (elBloc) {
      var b = S.bloc(semaineId, elBloc.dataset.id);
      if (!b) return;
      selectionner(b.id);
      // Au doigt on ne déplace pas : l'appui ouvre le panneau, les réglages s'y font.
      if (ev.pointerType === 'touch') { ev.preventDefault(); return; }

      drag = {
        mode: ev.target.classList.contains('poignee') ? 'redim' : 'deplacer',
        el: elBloc, id: b.id,
        decalage: minute - b.heureDebut,
        bouge: false
      };
      elBloc.classList.add('deplace');

    } else {
      // Zone libre : la création au glisser reste réservée à la souris. Au doigt,
      // rien ne se passe — la grille doit pouvoir être parcourue sans rien créer.
      if (ev.pointerType === 'touch') return;

      var fantome = U.el('div', 'bloc fantome');
      fantome.style.setProperty('--c', domaineCourant().couleur);
      fantome.style.left = '1px';
      fantome.style.width = 'calc(100% - 2px)';
      fantome.appendChild(U.el('div', 'bloc-remplissage'));
      var tx = U.el('div', 'bloc-texte');
      tx.appendChild(U.el('span', 'bloc-heure', ''));
      fantome.appendChild(tx);
      col.appendChild(fantome);
      drag = { mode: 'creer', el: fantome, ancre: minute, jour: jour, bouge: false };
      majFantome(minute);
    }

    ev.preventDefault();
    try { colonnes.setPointerCapture(ev.pointerId); } catch (e) {}
    colonnes.addEventListener('pointermove', surPointerMove);
    colonnes.addEventListener('pointerup', surPointerUp);
    colonnes.addEventListener('pointercancel', surPointerUp);
  }

  function jourDepuisX(x, rectC) {
    return Math.max(0, Math.min(6, Math.floor((x - rectC.left) / (rectC.width / 7))));
  }

  function surPointerMove(ev) {
    if (!drag) return;
    var rectC = rendu.colonnes.getBoundingClientRect();
    var minute = Grille.minuteDepuisY(ev.clientY - rectC.top, rendu.pasH);
    drag.bouge = true;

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
      var e = drag.el.querySelector('.bloc-heure');
      if (e) e.textContent = U.fmtHeure(debut);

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
      // Un simple clic ne crée rien : sans glisser, on passe par la palette.
      if (d.bouge && d.resultat) {
        var b = S.ajouterBloc(semaineId, {
          domaineId: domaineCourant().id, jour: d.jour,
          heureDebut: d.resultat.debut, duree: d.resultat.duree,
          titre: '', premierGeste: ''
        });
        selectionId = b.id;
        dessiner(false);
        ouvrirPanneau(b.id);
        document.getElementById('pan-titre').focus();
      }
      return;
    }

    d.el.classList.remove('deplace');
    if (d.bouge && d.enCours) S.majBloc(semaineId, d.id, d.enCours);
    dessiner(false);
    if (selectionId) { chargerPanneau(selectionId); remarquerSelection(); }
  }

  function domaineCourant() {
    return dernierDomaine ? S.domaine(dernierDomaine) : S.domaines()[0];
  }

  function selectionner(id) {
    selectionId = id;
    Array.prototype.forEach.call(hote.querySelectorAll('.bloc.selection'), function (n) {
      n.classList.remove('selection');
    });
    remarquerSelection();
    ouvrirPanneau(id);
  }

  function remarquerSelection() {
    var n = hote.querySelector('.bloc[data-id="' + selectionId + '"]');
    if (n) n.classList.add('selection');
  }

  function surTouche(ev) {
    if (!document.getElementById('vue-semaine').classList.contains('active')) return;
    var actif = document.activeElement;
    var saisie = actif && /^(INPUT|TEXTAREA|SELECT)$/.test(actif.tagName);

    if (ev.key === 'Escape') {
      if (saisie) { actif.blur(); return; }
      if (pose) { annulerPose(); return; }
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

  /* ============================================================
     Panneau d'édition
     ============================================================ */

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
        remarquerSelection();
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
      S.majBloc(semaineId, selectionId, { heureDebut: debut, duree: Math.min(b.duree, U.FIN_GRILLE - debut) });
      chargerPanneau(selectionId); dessiner(false); remarquerSelection();
    };
    pan.duree.onchange = function () {
      if (!selectionId) return;
      var b = S.bloc(semaineId, selectionId);
      S.majBloc(semaineId, selectionId, { duree: Math.min(+pan.duree.value, U.FIN_GRILLE - b.heureDebut) });
      chargerPanneau(selectionId); dessiner(false); remarquerSelection();
    };
    document.getElementById('pan-fermer').onclick = function () {
      selectionId = null; fermerPanneau(); dessiner(false);
    };
    document.getElementById('pan-supprimer').onclick = function () {
      if (!selectionId) return;
      S.supprimerBloc(semaineId, selectionId);
      selectionId = null; fermerPanneau(); dessiner(false);
    };
    document.getElementById('pan-modele').onclick = function () {
      if (!selectionId) return;
      var b = S.bloc(semaineId, selectionId);
      if (!b) return;
      S.ajouterModele({
        domaineId: b.domaineId, titre: b.titre,
        premierGeste: b.premierGeste, duree: b.duree
      });
      palette();
      var btn = document.getElementById('pan-modele');
      btn.textContent = 'Ajouté à la palette';
      setTimeout(function () { btn.textContent = 'Enregistrer comme modèle'; }, 1600);
    };
  }

  function rafraichirBloc() {
    var n = hote.querySelector('.bloc[data-id="' + selectionId + '"]');
    var b = S.bloc(semaineId, selectionId);
    if (!n || !b) return;
    var t = n.querySelector('.bloc-titre');
    if (t) t.textContent = b.titre || S.domaine(b.domaineId).nom;
    var a = n.querySelector('.alerte');
    var manque = !b.premierGeste || !b.premierGeste.trim();
    if (manque && !a && !rendu.minimal) n.appendChild(U.el('div', 'alerte'));
    if (!manque && a) a.parentNode.removeChild(a);
    compteurs();
  }

  function ouvrirPanneau(id) { pan.racine.hidden = false; chargerPanneau(id); }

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

  function activer() { dessiner(true); }

  return { init: init, activer: activer, dessiner: dessiner, idCourant: idCourant };
})();
