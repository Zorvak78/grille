/* Données : modèle, persistance localStorage, import / export. */
'use strict';

var S = (function () {

  var CLE = 'grille.v1';
  var RETENTION_JOURS = 372; // 12 mois glissants

  var DOMAINES_DEFAUT = [
    { id: 'inside-circle',   nom: 'Inside Circle',   couleur: '#2E6F73' },
    { id: 'inside-training', nom: 'Inside Training', couleur: '#4A5FA8' },
    { id: 'sport',           nom: 'Sport',           couleur: '#B2503F' },
    { id: 'loisirs',         nom: 'Loisirs',         couleur: '#7A5AA0' },
    { id: 'lecture',         nom: 'Lecture',         couleur: '#3F7A4F' },
    { id: 'famille',         nom: 'Famille',         couleur: '#C07A2C' },
    { id: 'perso',           nom: 'Perso',           couleur: '#5A6672' }
  ];

  var data = null;
  var abonnes = [];

  /* ------------------------------------------------ base */

  // Un bloc d'une heure par domaine : de quoi remplir une semaine sans rien saisir.
  function modelesDefaut() {
    return DOMAINES_DEFAUT.map(function (d) {
      return { id: 'm-' + d.id, domaineId: d.id, titre: '', premierGeste: '', duree: 60 };
    });
  }

  function neuf() {
    return {
      version: 1,
      domaines: DOMAINES_DEFAUT.map(function (d) { return { id: d.id, nom: d.nom, couleur: d.couleur }; }),
      semaines: {},     // { 'AAAA-MM-JJ': { id, dateLundi, blocs: [] } }
      objectifs: [],    // { id, mois:'AAAA-MM', libelle, domaineId }
      modeles: modelesDefaut(),  // { id, domaineId, titre, premierGeste, duree }
      minuteur: null    // { blocId, semaineId, phase:'amorce'|'suite', debut, fin }
    };
  }

  function charger() {
    var brut = null;
    try { brut = localStorage.getItem(CLE); } catch (e) { brut = null; }
    if (brut) {
      try { data = JSON.parse(brut); } catch (e) { data = null; }
    }
    if (!data || typeof data !== 'object') data = neuf();
    if (!data.domaines || !data.domaines.length) data.domaines = neuf().domaines;
    if (!data.semaines) data.semaines = {};
    if (!data.objectifs) data.objectifs = [];
    if (!data.modeles) data.modeles = modelesDefaut();
    if (data.minuteur === undefined) data.minuteur = null;
    // Liste des domaines figée en v1 : d'un fichier importé on ne reprend que la couleur.
    var parId = {};
    data.domaines.forEach(function (d) { parId[d.id] = d; });
    data.domaines = DOMAINES_DEFAUT.map(function (d) {
      return { id: d.id, nom: d.nom, couleur: (parId[d.id] && parId[d.id].couleur) || d.couleur };
    });
    purger();
    return data;
  }

  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(data)); }
    catch (e) { console.warn('Sauvegarde impossible', e); }
    abonnes.forEach(function (f) { f(); });
  }

  function surChangement(f) { abonnes.push(f); }

  function purger() {
    var limite = U.iso(U.ajouterJours(new Date(), -RETENTION_JOURS));
    Object.keys(data.semaines).forEach(function (id) {
      if (id < limite) delete data.semaines[id];
    });
  }

  /* ------------------------------------------------ domaines */

  function domaines() { return data.domaines; }

  function domaine(id) {
    for (var i = 0; i < data.domaines.length; i++) if (data.domaines[i].id === id) return data.domaines[i];
    return data.domaines[data.domaines.length - 1];
  }

  function majCouleur(id, couleur) {
    var d = domaine(id);
    if (d) { d.couleur = couleur; sauver(); }
  }

  /* ------------------------------------------------ semaines */

  function idSemaine(date) { return U.iso(U.lundiDe(date)); }

  function semaine(id) { return data.semaines[id] || null; }

  function assurerSemaine(id) {
    if (!data.semaines[id]) data.semaines[id] = { id: id, dateLundi: id, blocs: [] };
    return data.semaines[id];
  }

  function blocs(id) {
    var s = data.semaines[id];
    return s ? s.blocs : [];
  }

  function bloc(semaineId, blocId) {
    var l = blocs(semaineId);
    for (var i = 0; i < l.length; i++) if (l[i].id === blocId) return l[i];
    return null;
  }

  function ajouterBloc(semaineId, champs) {
    var s = assurerSemaine(semaineId);
    var b = {
      id: U.uid(),
      semaineId: semaineId,
      domaineId: champs.domaineId || data.domaines[0].id,
      titre: champs.titre || '',
      premierGeste: champs.premierGeste || '',
      jour: champs.jour,
      heureDebut: champs.heureDebut,
      duree: champs.duree,
      statut: 'planifie'
    };
    s.blocs.push(b);
    sauver();
    return b;
  }

  function majBloc(semaineId, blocId, champs) {
    var b = bloc(semaineId, blocId);
    if (!b) return null;
    Object.keys(champs).forEach(function (k) { b[k] = champs[k]; });
    sauver();
    return b;
  }

  function supprimerBloc(semaineId, blocId) {
    var s = semaine(semaineId);
    if (!s) return;
    s.blocs = s.blocs.filter(function (b) { return b.id !== blocId; });
    if (data.minuteur && data.minuteur.blocId === blocId) data.minuteur = null;
    sauver();
  }

  // Copie les blocs de la semaine précédente. Les statuts ne sont pas repris.
  function dupliquerPrecedente(semaineId) {
    var precId = U.iso(U.ajouterJours(U.depuisIso(semaineId), -7));
    var prec = semaine(precId);
    if (!prec || !prec.blocs.length) return 0;
    var s = assurerSemaine(semaineId);
    s.blocs = prec.blocs.map(function (b) {
      return {
        id: U.uid(), semaineId: semaineId, domaineId: b.domaineId,
        titre: b.titre, premierGeste: b.premierGeste,
        jour: b.jour, heureDebut: b.heureDebut, duree: b.duree,
        statut: 'planifie'
      };
    });
    sauver();
    return s.blocs.length;
  }

  /* ------------------------------------------------ statuts */

  function dateDebut(semaineId, b) {
    var d = U.ajouterJours(U.depuisIso(semaineId), b.jour);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, b.heureDebut);
  }

  function dateFin(semaineId, b) {
    var d = dateDebut(semaineId, b);
    return new Date(d.getTime() + b.duree * 60000);
  }

  // Un bloc jamais démarré dont l'heure est passée est abandonné.
  function statut(b, semaineId, maintenant) {
    if (b.statut !== 'planifie') return b.statut;
    var n = maintenant || new Date();
    return dateFin(semaineId || b.semaineId, b) <= n ? 'abandonne' : 'planifie';
  }

  function echu(b, semaineId, maintenant) {
    return dateDebut(semaineId || b.semaineId, b) <= (maintenant || new Date());
  }

  /* ------------------------------------------------ minuteur */

  function minuteur() { return data.minuteur; }

  function poserMinuteur(m) { data.minuteur = m; sauver(); }

  function effacerMinuteur() { data.minuteur = null; sauver(); }

  /* ------------------------------------------------ modèles */

  function modeles() { return data.modeles; }

  function modele(id) {
    for (var i = 0; i < data.modeles.length; i++) if (data.modeles[i].id === id) return data.modeles[i];
    return null;
  }

  function ajouterModele(champs) {
    var m = {
      id: U.uid(),
      domaineId: champs.domaineId,
      titre: (champs.titre || '').trim(),
      premierGeste: (champs.premierGeste || '').trim(),
      duree: champs.duree || 60
    };
    data.modeles.push(m);
    sauver();
    return m;
  }

  function supprimerModele(id) {
    data.modeles = data.modeles.filter(function (m) { return m.id !== id; });
    sauver();
  }

  function reinitialiserModeles() {
    data.modeles = modelesDefaut();
    sauver();
  }

  /* ------------------------------------------------ objectifs */

  function objectifs(mois) {
    return data.objectifs.filter(function (o) { return o.mois === mois; });
  }

  function majObjectifs(mois, liste) {
    data.objectifs = data.objectifs.filter(function (o) { return o.mois !== mois; });
    liste.forEach(function (o) {
      if (!o.libelle || !o.libelle.trim()) return;
      data.objectifs.push({ id: o.id || U.uid(), mois: mois, libelle: o.libelle.trim(), domaineId: o.domaineId });
    });
    sauver();
  }

  /* ------------------------------------------------ statistiques */

  function statsSemaine(semaineId, maintenant) {
    var l = blocs(semaineId), n = maintenant || new Date();
    var r = {
      planifies: l.length, demarres: 0, tenus: 0, abandonnes: 0, echus: 0, echusDemarres: 0,
      minutesPlan: {}, minutesTenues: {}, minutesPlanTotal: 0, minutesTenuesTotal: 0
    };
    l.forEach(function (b) {
      var st = statut(b, semaineId, n);
      if (st === 'demarre' || st === 'tenu') r.demarres++;
      if (st === 'tenu') r.tenus++;
      if (st === 'abandonne') r.abandonnes++;
      if (echu(b, semaineId, n)) {
        r.echus++;
        if (st === 'demarre' || st === 'tenu') r.echusDemarres++;
      }
      r.minutesPlan[b.domaineId] = (r.minutesPlan[b.domaineId] || 0) + b.duree;
      r.minutesPlanTotal += b.duree;
      if (st === 'tenu') {
        r.minutesTenues[b.domaineId] = (r.minutesTenues[b.domaineId] || 0) + b.duree;
        r.minutesTenuesTotal += b.duree;
      }
    });
    r.regularite = r.planifies ? Math.round(100 * r.demarres / r.planifies) : null;
    r.regulariteEchus = r.echus ? Math.round(100 * r.echusDemarres / r.echus) : null;
    return r;
  }

  // Jours consécutifs, en remontant depuis aujourd'hui, avec au moins un bloc démarré.
  function serie(maintenant) {
    var n = maintenant || new Date();
    var jours = {};
    Object.keys(data.semaines).forEach(function (sid) {
      data.semaines[sid].blocs.forEach(function (b) {
        if (b.statut === 'demarre' || b.statut === 'tenu') {
          jours[U.iso(U.ajouterJours(U.depuisIso(sid), b.jour))] = true;
        }
      });
    });
    var curseur = U.auJour(n), compte = 0;
    // La journée en cours, encore ouverte, n'interrompt pas la série.
    if (!jours[U.iso(curseur)]) curseur = U.ajouterJours(curseur, -1);
    while (jours[U.iso(curseur)]) { compte++; curseur = U.ajouterJours(curseur, -1); }
    return compte;
  }

  /* ------------------------------------------------ export / import */

  function exportJSON() {
    var copie = JSON.parse(JSON.stringify(data));
    copie.exporteLe = new Date().toISOString();
    return JSON.stringify(copie, null, 2);
  }

  // Fusion : les semaines du fichier remplacent les semaines locales de même identifiant,
  // mais un statut déjà acquis localement est conservé (bloc de même identifiant).
  function importJSON(texte) {
    var e = JSON.parse(texte);
    if (!e || !e.semaines) throw new Error('Fichier non reconnu.');
    var recap = { semaines: 0, blocs: 0, statutsGardes: 0 };
    Object.keys(e.semaines).forEach(function (sid) {
      var entrante = e.semaines[sid];
      if (!entrante || !entrante.blocs) return;
      var locale = data.semaines[sid];
      var statutsLocaux = {};
      if (locale) locale.blocs.forEach(function (b) { statutsLocaux[b.id] = b.statut; });
      entrante.blocs.forEach(function (b) {
        b.semaineId = sid;
        var sl = statutsLocaux[b.id];
        if (sl && sl !== 'planifie') { b.statut = sl; recap.statutsGardes++; }
        if (!b.statut) b.statut = 'planifie';
      });
      data.semaines[sid] = { id: sid, dateLundi: sid, blocs: entrante.blocs };
      recap.semaines++;
      recap.blocs += entrante.blocs.length;
    });
    if (e.objectifs) {
      var vus = {};
      e.objectifs.forEach(function (o) { vus[o.mois] = true; });
      data.objectifs = data.objectifs.filter(function (o) { return !vus[o.mois]; }).concat(e.objectifs);
    }
    if (e.domaines) {
      e.domaines.forEach(function (d) { var l = domaine(d.id); if (l && d.couleur) l.couleur = d.couleur; });
    }
    if (e.modeles && e.modeles.length) data.modeles = e.modeles;
    purger();
    sauver();
    return recap;
  }

  function csv(t) {
    t = (t || '').replace(/[\r\n]+/g, ' ');
    return /[;"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }

  function exportCSV() {
    var lignes = [['date', 'jour', 'debut', 'fin', 'duree_min', 'domaine', 'titre', 'premier_geste', 'statut'].join(';')];
    var ids = Object.keys(data.semaines).sort();
    var n = new Date();
    ids.forEach(function (sid) {
      var l = data.semaines[sid].blocs.slice().sort(function (a, b) {
        return (a.jour - b.jour) || (a.heureDebut - b.heureDebut);
      });
      l.forEach(function (b) {
        var d = U.ajouterJours(U.depuisIso(sid), b.jour);
        lignes.push([
          U.iso(d), U.JOURS[b.jour], U.fmtHeure(b.heureDebut), U.fmtHeure(b.heureDebut + b.duree),
          b.duree, domaine(b.domaineId).nom, csv(b.titre), csv(b.premierGeste), statut(b, sid, n)
        ].join(';'));
      });
    });
    return String.fromCharCode(0xFEFF) + lignes.join('\r\n');
  }

  return {
    charger: charger, sauver: sauver, surChangement: surChangement,
    domaines: domaines, domaine: domaine, majCouleur: majCouleur,
    idSemaine: idSemaine, semaine: semaine, assurerSemaine: assurerSemaine,
    blocs: blocs, bloc: bloc, ajouterBloc: ajouterBloc, majBloc: majBloc, supprimerBloc: supprimerBloc,
    dupliquerPrecedente: dupliquerPrecedente,
    dateDebut: dateDebut, dateFin: dateFin, statut: statut, echu: echu,
    minuteur: minuteur, poserMinuteur: poserMinuteur, effacerMinuteur: effacerMinuteur,
    modeles: modeles, modele: modele, ajouterModele: ajouterModele,
    supprimerModele: supprimerModele, reinitialiserModeles: reinitialiserModeles,
    objectifs: objectifs, majObjectifs: majObjectifs,
    statsSemaine: statsSemaine, serie: serie,
    exportJSON: exportJSON, importJSON: importJSON, exportCSV: exportCSV
  };
})();
