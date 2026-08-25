# Grille

Construction de la semaine à l'avance sur une grille horaire, puis exécution sans décision quotidienne.
Application web autonome : HTML, CSS, JavaScript. Aucune dépendance, aucun build, aucun serveur.

## Mise en route

Servir le dossier en statique — n'importe quel hébergement de fichiers suffit.

En local :

```bash
python -m http.server 8123
```

Puis ouvrir `http://localhost:8123`. Sur iPhone : ouvrir l'URL hébergée, *Partager* → *Sur l'écran d'accueil*.

## Fichiers

```
index.html          les trois écrans et le panneau d'édition
css/app.css         direction visuelle : papier, trame, encre
js/util.js          dates, formats d'heures, outils
js/store.js         modèle, localStorage, statuts, statistiques, import/export
js/semaine.js       rendu de la grille (réutilisé par le Bilan) + écran Semaine
js/aujourdhui.js    écran Aujourd'hui, minuteur de 10 minutes
js/bilan.js         écran Bilan, objectifs, données
js/app.js           navigation et horloge commune
```

## Les trois écrans

**Semaine** — PC, une fois par semaine. Glisser verticalement dans une colonne crée un bloc ; glisser
un bloc le déplace, sa poignée basse le redimensionne ; `Suppr.` efface le bloc sélectionné. Sur écran
tactile, un appui simple pose un bloc d'une heure. Le bandeau du haut garde les trois objectifs du mois
sous les yeux, les compteurs affichent les heures planifiées par domaine.
**Dupliquer la semaine précédente** recopie les blocs sans leurs statuts.

**Aujourd'hui** — iPhone, plusieurs fois par jour. Un seul bloc : celui en cours, sinon le prochain.
Ce qui s'affiche en grand est le **premier geste**. Un seul bouton, *Démarrer*, qui lance dix minutes.
Au terme des dix minutes : *Continuer* (le minuteur passe à la durée restante) ou *Arrêter*.

**Bilan** — PC, une fois par semaine. Grille écoulée, trois chiffres, heures tenues par domaine
comparées aux heures planifiées, série de jours, vue mois, saisie des objectifs, export et import.

## Statuts

| Statut | Comment on l'obtient | Rendu |
|---|---|---|
| `planifie` | bloc créé, heure pas encore passée | contour vide de la couleur du domaine |
| `demarre` | *Démarrer* pressé, arrêt avant la fin | bloc rempli |
| `tenu` | durée prévue menée à son terme | bloc rempli + liseré plein sur le bord gauche |
| `abandonne` | *Démarrer* jamais pressé, heure passée | contour pointillé, atténué |

`abandonne` n'est pas stocké : il se déduit de l'heure. Aucun bloc n'est reporté ni reconduit.

Pendant le minuteur, le bloc se remplit de haut en bas à la vitesse réelle du temps écoulé, sur la
carte comme sur la grille. C'est le seul effet de l'application ; `prefers-reduced-motion` le rend
instantané par paliers de 10 %.

## Synchronisation PC → iPhone

Pas de backend. Après la construction du dimanche : **Bilan → Exporter (JSON)**, transférer le fichier
sur l'iPhone, **Bilan → Importer (JSON)**.

L'import remplace les semaines de même date et **conserve les statuts déjà acquis sur l'appareil**
(reconnaissance par identifiant de bloc) : importer en milieu de semaine n'efface pas ce qui a été fait.

**Exporter le détail (CSV)** produit une ligne par bloc — date, horaires, domaine, titre, premier
geste, statut — séparateur `;`, encodage UTF-8 avec BOM, ouvrable directement dans Excel.

Historique conservé : 12 mois glissants, purge automatique au chargement.

## Ce qui reste à faire hors de l'application

L'application n'envoie aucune notification et n'est reliée à aucun agenda. Rien ne rappellera de
l'ouvrir en semaine. Créer une fois pour toutes, dans l'app **Rappels** de l'iPhone, deux à trois
rappels quotidiens récurrents pointant vers l'écran Aujourd'hui. Cinq minutes de configuration.
Sans cela, la grille sera construite le dimanche et jamais consultée.

## Hors v1

Suivi détaillé des séances de sport, gestion de tâches, prise de notes, synchronisation automatique,
statistiques au-delà de l'écran Bilan. La liste des sept domaines est figée ; seules leurs couleurs
sont modifiables (Bilan → Domaines).
