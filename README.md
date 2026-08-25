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

**Semaine** — construction. Une **palette de modèles** surmonte la grille : un bloc d'une heure par
domaine au départ, auxquels s'ajoutent les vôtres. On glisse un modèle sur la grille, ou on l'appuie
une fois puis on appuie l'emplacement voulu. Le bloc arrive avec son domaine, son titre, son premier
geste et sa durée — tout se réajuste ensuite. N'importe quel bloc devient un modèle réutilisable par
**Enregistrer comme modèle** dans le panneau d'édition.

À la souris, on peut aussi tracer un bloc directement dans une colonne, le déplacer au glisser,
changer sa durée par son bord bas, l'effacer avec `Suppr.`.
**Dupliquer la semaine précédente** recopie les blocs sans leurs statuts.

Le bandeau du haut garde les trois objectifs du mois sous les yeux ; la règle sous la palette ramène
la semaine à une seule barre segmentée par domaine, pour voir un déséquilibre avant de le vivre.

**Sur téléphone**, l'écran Semaine se réduit pour tenir en entier : sept colonnes, 5h–24h, sans aucun
défilement. Les blocs deviennent des barres de couleur, l'appui sur l'une d'elles ouvre son détail.
Un appui sur une zone vide ne crée rien — la grille se parcourt sans risque. La création passe par la
palette. Les objectifs du mois y sont masqués pour laisser la place à la grille ; ils restent sur PC.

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
