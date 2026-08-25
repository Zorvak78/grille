/* Écran Aujourd'hui : un seul bloc, un seul bouton, un minuteur de 10 minutes. */
'use strict';

var Aujourdhui = (function () {

  var AMORCE = 10; // minutes
  var scene, signature = null, actif = false;

  function init() {
    scene = document.getElementById('scene');
  }

  /* ---------------------------------------------------- état courant */

  function jourCourant(n) { return (n.getDay() + 6) % 7; }

  // Le bloc à montrer : celui du minuteur, sinon celui en cours, sinon le prochain.
  function choisirBloc(n) {
    var sid = S.idSemaine(n);
    var m = S.minuteur();
    if (m) {
      var bm = S.bloc(m.semaineId, m.blocId);
      if (bm) return { bloc: bm, semaineId: m.semaineId };
    }
    var j = jourCourant(n);
    var liste = S.blocs(sid).filter(function (b) { return b.jour === j; })
      .sort(function (a, b) { return a.heureDebut - b.heureDebut; });

    var enCours = null, prochain = null;
    liste.forEach(function (b) {
      var st = S.statut(b, sid, n);
      var d = S.dateDebut(sid, b), f = S.dateFin(sid, b);
      if (st !== 'tenu' && d <= n && n < f && !enCours) enCours = b;
      if (d > n && !prochain) prochain = b;
    });
    var b = enCours || prochain;
    return b ? { bloc: b, semaineId: sid } : null;
  }

  function etat(n) {
    var c = choisirBloc(n);
    if (!c) return { mode: 'aucun' };
    var m = S.minuteur();
    var e = { mode: 'attente', bloc: c.bloc, semaineId: c.semaineId, minuteur: null };

    if (m && m.blocId === c.bloc.id) {
      e.minuteur = m;
      if (n < m.fin) e.mode = (m.phase === 'amorce') ? 'amorce' : 'suite';
      else e.mode = (m.phase === 'amorce') ? 'choix' : 'suite';
    }
    return e;
  }

  /* ---------------------------------------------------- horloge */

  function tick() {
    var n = new Date();
    var m = S.minuteur();

    // Échéances du minuteur, traitées même si l'écran n'est pas affiché.
    if (m) {
      var b = S.bloc(m.semaineId, m.blocId);
      if (!b) { S.effacerMinuteur(); }
      else if (n.getTime() >= m.fin) {
        if (m.phase === 'suite' || b.duree <= AMORCE) {
          S.majBloc(m.semaineId, m.blocId, { statut: 'tenu' });
          S.effacerMinuteur();
        } else if (n.getTime() > m.fin + 2 * 3600000) {
          // Choix jamais tranché : le bloc reste simplement démarré.
          S.effacerMinuteur();
        }
      }
    }
    if (actif) rendre(n);
  }

  /* ---------------------------------------------------- rendu */

  function rendre(n) {
    n = n || new Date();
    var e = etat(n);
    var sig = e.mode + '|' + (e.bloc ? e.bloc.id + '|' + e.bloc.statut + '|' + e.bloc.domaineId + '|'
      + e.bloc.titre + '|' + e.bloc.premierGeste + '|' + e.bloc.heureDebut + '|' + e.bloc.duree : '');

    if (sig !== signature) {
      signature = sig;
      construire(e, n);
    }
    majDynamique(e, n);
    entete(n);
    bande(n);
  }

  function entete(n) {
    var sid = S.idSemaine(n);
    var st = S.statsSemaine(sid, n);
    var chiffre = document.getElementById('score-chiffre');
    var legende = document.getElementById('score-legende');
    if (st.echus) {
      chiffre.textContent = st.regulariteEchus + '%';
      legende.textContent = 'régularité · ' + st.echusDemarres + '/' + st.echus + ' blocs';
    } else {
      chiffre.textContent = '—';
      legende.textContent = st.planifies ? 'la semaine n’a pas commencé' : 'aucun bloc planifié';
    }
    document.getElementById('auj-date').textContent = U.fmtDateLongue(n) + ' · ' + U.fmtHeure(n.getHours() * 60 + n.getMinutes());
  }

  /* ---------------------------------------------------- la carte */

  function construire(e, n) {
    U.vider(scene);

    if (e.mode === 'aucun') {
      var r = U.el('div', 'rien');
      var sid = S.idSemaine(n);
      var reste = S.blocs(sid).filter(function (b) { return b.jour === jourCourant(n); }).length;
      r.appendChild(U.el('div', 'grand', reste ? 'La journée est passée.' : 'Rien de prévu aujourd’hui.'));
      r.appendChild(U.el('div', null, reste
        ? 'Plus aucun bloc devant vous. Rien à reporter.'
        : 'La grille se construit le dimanche, sur l’écran Semaine.'));
      scene.appendChild(r);
      return;
    }

    var b = e.bloc, d = S.domaine(b.domaineId);
    var carte = U.el('div', 'carte');
    carte.style.setProperty('--c', d.couleur);
    carte.style.setProperty('--ct', U.contraste(d.couleur));
    if (e.mode === 'amorce' || e.mode === 'suite') carte.classList.add('encours');

    var remplissage = U.el('div', 'carte-remplissage');
    remplissage.id = 'carte-remplissage';
    carte.appendChild(remplissage);

    var tete = U.el('div', 'carte-tete');
    tete.appendChild(U.el('span', 'etiquette-domaine', d.nom));
    tete.appendChild(U.el('span', 'carte-horaire',
      U.fmtHeure(b.heureDebut) + '–' + U.fmtHeure(b.heureDebut + b.duree) + ' · ' + U.fmtDuree(b.duree)));
    carte.appendChild(tete);

    var quand = U.el('div', 'carte-quand');
    quand.id = 'carte-quand';
    carte.appendChild(quand);

    var geste = (b.premierGeste || '').trim();
    var g = U.el('p', 'geste' + (geste ? '' : ' absent'), geste || 'Aucun premier geste défini');
    carte.appendChild(g);

    if (b.titre) carte.appendChild(U.el('div', 'carte-titre', b.titre));

    if (e.mode === 'amorce' || e.mode === 'suite') {
      var c = U.el('div');
      var ch = U.el('div', 'chrono', '00:00');
      ch.id = 'chrono';
      c.appendChild(ch);
      c.appendChild(U.el('div', 'chrono-legende', e.mode === 'amorce' ? 'amorce de 10 minutes' : 'durée restante du bloc'));
      carte.appendChild(c);

      var a1 = U.el('div', 'actions');
      var arret = U.el('button', 'btn', 'Arrêter');
      arret.type = 'button';
      arret.onclick = arreter;
      a1.appendChild(arret);
      carte.appendChild(a1);

    } else if (e.mode === 'choix') {
      carte.appendChild(U.el('div', 'chrono-legende', 'Dix minutes faites.'));
      var a2 = U.el('div', 'actions');
      var cont = U.el('button', 'btn-demarrer', 'Continuer');
      cont.type = 'button';
      cont.style.flex = '1';
      cont.style.marginTop = '0';
      cont.onclick = continuer;
      var stop = U.el('button', 'btn', 'Arrêter');
      stop.type = 'button';
      stop.onclick = arreter;
      a2.appendChild(cont);
      a2.appendChild(stop);
      carte.appendChild(a2);

    } else {
      var btn = U.el('button', 'btn-demarrer', b.statut === 'demarre' ? 'Reprendre' : 'Démarrer');
      btn.type = 'button';
      btn.onclick = demarrer;
      carte.appendChild(btn);
    }

    scene.appendChild(carte);
  }

  function majDynamique(e, n) {
    if (e.mode === 'aucun') return;
    var b = e.bloc;

    var quand = document.getElementById('carte-quand');
    if (quand) {
      var deb = S.dateDebut(e.semaineId, b);
      if (e.mode === 'amorce' || e.mode === 'suite') quand.textContent = 'EN COURS';
      else if (deb <= n) quand.textContent = 'MAINTENANT';
      else {
        var mins = Math.round((deb - n) / 60000);
        quand.textContent = 'DANS ' + (mins >= 60 ? U.fmtDuree(mins) : mins + ' MIN');
      }
    }

    var ch = document.getElementById('chrono');
    if (ch && e.minuteur) ch.textContent = U.fmtChrono((e.minuteur.fin - n.getTime()) / 1000);

    var rem = document.getElementById('carte-remplissage');
    if (rem) {
      var f = 0;
      if (e.minuteur && (e.mode === 'amorce' || e.mode === 'suite')) {
        f = (n.getTime() - e.minuteur.debutTotal) / (b.duree * 60000);
      } else if (b.statut === 'demarre' || b.statut === 'tenu') {
        f = 1;
      }
      f = Math.max(0, Math.min(1, f));
      if (U.reduitMouvement()) f = Math.round(f * 10) / 10;
      rem.style.height = (f * 100) + '%';
    }
  }

  /* ---------------------------------------------------- bande de la journée */

  function bande(n) {
    var zone = document.getElementById('bande-jour');
    U.vider(zone);
    var sid = S.idSemaine(n), j = jourCourant(n);
    var liste = S.blocs(sid).filter(function (b) { return b.jour === j; })
      .sort(function (a, b) { return a.heureDebut - b.heureDebut; });
    if (!liste.length) return;

    var m = S.minuteur();
    var piste = U.el('div', 'bande-piste');
    piste.style.position = 'relative';
    piste.style.display = 'block';

    var etendue = U.FIN_GRILLE - U.DEBUT_GRILLE;
    liste.forEach(function (b) {
      var d = S.domaine(b.domaineId);
      var seg = U.el('div', 'bande-seg');
      seg.dataset.statut = S.statut(b, sid, n);
      seg.style.setProperty('--c', d.couleur);
      seg.style.setProperty('--cf', U.assombrir(d.couleur, .62));
      seg.style.position = 'absolute';
      seg.style.top = '0';
      seg.style.bottom = '0';
      seg.style.left = (100 * (b.heureDebut - U.DEBUT_GRILLE) / etendue) + '%';
      seg.style.width = 'max(3px, ' + (100 * b.duree / etendue) + '%)';
      seg.title = U.fmtHeure(b.heureDebut) + ' · ' + (b.titre || d.nom);
      if (m && m.blocId === b.id) seg.classList.add('encours');
      piste.appendChild(seg);
    });

    var minuteNow = n.getHours() * 60 + n.getMinutes();
    if (minuteNow >= U.DEBUT_GRILLE && minuteNow <= U.FIN_GRILLE) {
      var marque = U.el('div');
      marque.style.cssText = 'position:absolute;top:-3px;bottom:-3px;width:1px;background:var(--accent);left:'
        + (100 * (minuteNow - U.DEBUT_GRILLE) / etendue) + '%';
      piste.appendChild(marque);
    }

    zone.appendChild(piste);
    var lg = U.el('div', 'bande-legende');
    lg.appendChild(U.el('span', null, '05:00'));
    lg.appendChild(U.el('span', null, '24:00'));
    zone.appendChild(lg);
  }

  /* ---------------------------------------------------- actions */

  function demarrer() {
    var e = etat(new Date());
    if (!e.bloc) return;
    var n = Date.now();
    var duree = Math.min(AMORCE, e.bloc.duree);
    S.majBloc(e.semaineId, e.bloc.id, { statut: 'demarre' });
    S.poserMinuteur({
      blocId: e.bloc.id, semaineId: e.semaineId, phase: 'amorce',
      debutTotal: n, debut: n, fin: n + duree * 60000
    });
    signature = null;
    rendre();
  }

  function continuer() {
    var m = S.minuteur();
    if (!m) return;
    var b = S.bloc(m.semaineId, m.blocId);
    if (!b) { S.effacerMinuteur(); rendre(); return; }
    var reste = Math.max(1, b.duree - AMORCE);
    var n = Date.now();
    S.poserMinuteur({
      blocId: m.blocId, semaineId: m.semaineId, phase: 'suite',
      debutTotal: m.debutTotal, debut: n, fin: n + reste * 60000
    });
    signature = null;
    rendre();
  }

  function arreter() {
    S.effacerMinuteur();
    signature = null;
    rendre();
  }

  /* ---------------------------------------------------- cycle de vie */

  function activer() { actif = true; signature = null; rendre(); }
  function desactiver() { actif = false; }

  return { init: init, activer: activer, desactiver: desactiver, tick: tick, rendre: rendre };
})();
