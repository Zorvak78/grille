/* Assemblage : navigation entre les trois écrans et horloge commune. */
'use strict';

(function () {

  var vues = ['semaine', 'aujourdhui', 'bilan'];
  var vueActive = null;
  var derniereMinute = -1;

  function afficher(nom) {
    if (vues.indexOf(nom) < 0) nom = 'aujourdhui';
    if (vueActive === nom) return;

    if (vueActive === 'aujourdhui') Aujourdhui.desactiver();
    vueActive = nom;

    vues.forEach(function (v) {
      document.getElementById('vue-' + v).classList.toggle('active', v === nom);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#onglets button'), function (b) {
      b.setAttribute('aria-current', b.dataset.vue === nom ? 'true' : 'false');
    });

    if (nom !== 'semaine') document.getElementById('panneau').hidden = true;

    if (nom === 'semaine') Semaine.activer();
    else if (nom === 'aujourdhui') Aujourdhui.activer();
    else Bilan.activer();

    try { location.hash = nom; } catch (e) {}
  }

  // Remplissage progressif du bloc en cours, sur la grille de la semaine.
  function majGrilleEnCours() {
    var m = S.minuteur();
    var n = Date.now();
    Array.prototype.forEach.call(document.querySelectorAll('.bloc.encours'), function (el) {
      if (!m) { el.classList.remove('encours'); el.style.removeProperty('--rf'); return; }
      var b = S.bloc(m.semaineId, m.blocId);
      if (!b) return;
      var f = Math.max(0, Math.min(1, (n - m.debutTotal) / (b.duree * 60000)));
      if (U.reduitMouvement()) f = Math.round(f * 10) / 10;
      el.style.setProperty('--rf', (f * 100) + '%');
    });
  }

  function battement() {
    Aujourdhui.tick();

    var n = new Date();
    if (vueActive === 'semaine') {
      majGrilleEnCours();
      // Une fois par minute : ligne du temps présent et statuts échus.
      if (n.getMinutes() !== derniereMinute && !document.querySelector('.bloc.fantome, .bloc.deplace')) {
        derniereMinute = n.getMinutes();
        Semaine.dessiner(false);
      }
    }
  }

  function demarrer() {
    S.charger();

    Semaine.init();
    Aujourdhui.init();
    Bilan.init();

    Array.prototype.forEach.call(document.querySelectorAll('#onglets button'), function (b) {
      b.onclick = function () { afficher(b.dataset.vue); };
    });

    window.addEventListener('hashchange', function () {
      afficher((location.hash || '').replace('#', ''));
    });

    var depart = (location.hash || '').replace('#', '');
    afficher(vues.indexOf(depart) >= 0 ? depart : 'aujourdhui');

    setInterval(battement, 1000);

    // Retour d'arrière-plan sur iPhone : on resynchronise immédiatement.
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        derniereMinute = -1;
        Aujourdhui.tick();
        if (vueActive === 'semaine') Semaine.dessiner(false);
        else if (vueActive === 'bilan') Bilan.dessiner();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
