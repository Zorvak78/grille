/* Écran Bilan : semaine écoulée, mois, objectifs, données. */
'use strict';

var Bilan = (function () {

  var semaineId = null;

  function init() {
    semaineId = U.iso(U.ajouterJours(U.lundiDe(new Date()), -7)); // la semaine écoulée
    if (!S.blocs(semaineId).length && S.blocs(S.idSemaine(new Date())).length) {
      semaineId = S.idSemaine(new Date());
    }
    document.getElementById('bil-prec').onclick = function () { aller(-7); };
    document.getElementById('bil-suiv').onclick = function () { aller(7); };

    document.getElementById('btn-export-json').onclick = exporterJSON;
    document.getElementById('btn-export-csv').onclick = exporterCSV;
    document.getElementById('btn-import-json').onclick = function () {
      document.getElementById('fichier-json').click();
    };
    document.getElementById('fichier-json').onchange = importer;
  }

  function aller(n) {
    semaineId = U.iso(U.ajouterJours(U.depuisIso(semaineId), n));
    dessiner();
  }

  /* ---------------------------------------------------- rendu */

  function dessiner() {
    var st = S.statsSemaine(semaineId);
    document.getElementById('bil-libelle').textContent = U.libelleSemaine(U.depuisIso(semaineId));

    chiffres(st);
    var hoteBilan = document.getElementById('grille-bilan');
    Grille.rendre(hoteBilan, semaineId, { interactif: false, pasH: Grille.pasHAjuste(hoteBilan, 9) });
    repartition(st);
    serie();
    mois();
    objectifs();
    domaines();
  }

  function chiffres(st) {
    var zone = document.getElementById('chiffres');
    U.vider(zone);
    ajouterChiffre(zone, st.planifies, 'blocs planifiés', false);
    ajouterChiffre(zone, st.demarres, 'démarrés', false);
    ajouterChiffre(zone, st.tenus, 'tenus', false);
    ajouterChiffre(zone, st.regularite === null ? '—' : st.regularite + '%', 'régularité', true);
    ajouterChiffre(zone, U.fmtDuree(st.minutesTenuesTotal), 'heures tenues', false);
  }

  function ajouterChiffre(zone, valeur, etiquette, fort) {
    var c = U.el('div', 'chiffre' + (fort ? ' fort' : ''));
    c.appendChild(U.el('div', 'valeur', String(valeur)));
    c.appendChild(U.el('div', 'etiquette', etiquette));
    zone.appendChild(c);
  }

  function repartition(st) {
    var zone = document.getElementById('repartition');
    U.vider(zone);
    var liste = S.domaines().filter(function (d) { return st.minutesPlan[d.id]; })
      .sort(function (a, b) { return st.minutesPlan[b.id] - st.minutesPlan[a.id]; });

    if (!liste.length) {
      zone.appendChild(U.el('p', 'aide', 'Aucun bloc planifié sur cette semaine.'));
      return;
    }
    var max = 0;
    liste.forEach(function (d) { max = Math.max(max, st.minutesPlan[d.id]); });

    liste.forEach(function (d) {
      var prevu = st.minutesPlan[d.id] || 0;
      var tenu = st.minutesTenues[d.id] || 0;
      var l = U.el('div', 'ligne-domaine');
      l.style.setProperty('--c', d.couleur);
      var t = U.el('div', 'tete');
      t.appendChild(U.el('span', null, d.nom));
      t.appendChild(U.el('span', 'val', U.fmtDuree(tenu) + ' / ' + U.fmtDuree(prevu)));
      l.appendChild(t);
      var j = U.el('div', 'jauge');
      var p = U.el('div', 'prevu');
      p.style.width = (100 * prevu / max) + '%';
      var q = U.el('div', 'tenu');
      q.style.width = (100 * tenu / max) + '%';
      j.appendChild(p); j.appendChild(q);
      l.appendChild(j);
      zone.appendChild(l);
    });
  }

  function serie() {
    var zone = document.getElementById('serie');
    U.vider(zone);
    var n = S.serie();
    zone.appendChild(U.el('div', 'serie-nombre', String(n)));
    zone.appendChild(U.el('div', 'serie-legende', n <= 1
      ? 'jour consécutif avec au moins un bloc démarré'
      : 'jours consécutifs avec au moins un bloc démarré'));
  }

  function mois() {
    var ref = U.depuisIso(semaineId);
    var cle = U.cleMois(ref);
    document.getElementById('mois-libelle').textContent = U.libelleMois(cle);

    var zone = document.getElementById('mois-lignes');
    U.vider(zone);

    var premier = new Date(ref.getFullYear(), ref.getMonth(), 1);
    var dernier = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    var curseur = U.lundiDe(premier);
    var semaineActuelle = S.idSemaine(new Date());

    while (curseur <= dernier) {
      var sid = U.iso(curseur);
      var st = S.statsSemaine(sid);
      var l = U.el('div', 'ligne-mois');
      if (sid === semaineActuelle) l.classList.add('courante');
      l.appendChild(U.el('div', 'sem', U.libelleSemaine(curseur).replace(/ \d{4}$/, '')));

      var fond = U.el('div', 'barre-fond');
      var part = U.el('div', 'barre-part');
      part.style.width = (st.regularite || 0) + '%';
      fond.appendChild(part);
      l.appendChild(fond);

      var pc = U.el('div', 'pc' + (st.regularite === null ? ' nul' : ''),
        st.regularite === null ? '—' : st.regularite + '%');
      l.appendChild(pc);

      (function (id) {
        l.style.cursor = 'pointer';
        l.onclick = function () { semaineId = id; dessiner(); };
      })(sid);

      zone.appendChild(l);
      curseur = U.ajouterJours(curseur, 7);
    }
  }

  function objectifs() {
    var zone = document.getElementById('objectifs-edit');
    U.vider(zone);
    var cle = U.cleMois(U.depuisIso(semaineId));
    var objs = S.objectifs(cle);

    for (var i = 0; i < 3; i++) {
      (function (i) {
        var o = objs[i] || { libelle: '', domaineId: S.domaines()[0].id };
        var l = U.el('div', 'objectif-ligne');
        l.appendChild(U.el('span', 'rang', (i + 1) + '.'));

        var inp = document.createElement('input');
        inp.type = 'text';
        inp.value = o.libelle;
        inp.placeholder = 'Objectif ' + (i + 1) + ' de ' + U.libelleMois(cle);
        inp.dataset.rang = i;

        var sel = document.createElement('select');
        S.domaines().forEach(function (d) {
          var op = document.createElement('option');
          op.value = d.id; op.textContent = d.nom;
          sel.appendChild(op);
        });
        sel.value = o.domaineId;
        sel.dataset.rang = i;

        inp.onchange = enregistrerObjectifs;
        sel.onchange = enregistrerObjectifs;

        l.appendChild(inp);
        l.appendChild(sel);
        zone.appendChild(l);
      })(i);
    }
    zone.appendChild(U.el('p', 'aide', 'Trois au maximum. Ils restent visibles pendant la construction de la semaine.'));
  }

  function enregistrerObjectifs() {
    var zone = document.getElementById('objectifs-edit');
    var cle = U.cleMois(U.depuisIso(semaineId));
    var lignes = zone.querySelectorAll('.objectif-ligne');
    var liste = [];
    Array.prototype.forEach.call(lignes, function (l) {
      liste.push({
        libelle: l.querySelector('input').value,
        domaineId: l.querySelector('select').value
      });
    });
    S.majObjectifs(cle, liste);
  }

  function domaines() {
    var zone = document.getElementById('domaines-edit');
    U.vider(zone);
    S.domaines().forEach(function (d) {
      var l = U.el('label', 'domaine-edit');
      var c = document.createElement('input');
      c.type = 'color';
      c.value = d.couleur;
      c.onchange = function () { S.majCouleur(d.id, c.value); dessiner(); };
      l.appendChild(c);
      l.appendChild(document.createTextNode(d.nom));
      zone.appendChild(l);
    });
  }

  /* ---------------------------------------------------- données */

  function telecharger(nom, contenu, type) {
    var blob = new Blob([contenu], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function exporterJSON() {
    telecharger('grille-' + U.iso(new Date()) + '.json', S.exportJSON(), 'application/json');
  }

  function exporterCSV() {
    telecharger('grille-blocs-' + U.iso(new Date()) + '.csv', S.exportCSV(), 'text/csv;charset=utf-8');
  }

  function importer(ev) {
    var f = ev.target.files && ev.target.files[0];
    if (!f) return;
    var lecteur = new FileReader();
    lecteur.onload = function () {
      try {
        if (!confirm('Importer « ' + f.name + ' » ?\n\nLes semaines de même date seront remplacées. '
            + 'Les statuts déjà acquis sur cet appareil sont conservés.')) return;
        var r = S.importJSON(String(lecteur.result));
        alert('Import terminé.\n' + r.semaines + ' semaine(s), ' + r.blocs + ' bloc(s).'
          + (r.statutsGardes ? '\n' + r.statutsGardes + ' statut(s) conservé(s).' : ''));
        dessiner();
        Semaine.dessiner(false);
        Aujourdhui.rendre();
      } catch (e) {
        alert('Import impossible : ' + e.message);
      } finally {
        ev.target.value = '';
      }
    };
    lecteur.readAsText(f);
  }

  function activer() { dessiner(); }

  return { init: init, activer: activer, dessiner: dessiner };
})();
