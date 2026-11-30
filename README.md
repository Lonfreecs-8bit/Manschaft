# Manschaft

App web installable (PWA) d'entraînement aux examens de L1 S1 Allemand LLCER, parcours L.AS (Sorbonne Université) : vocabulaire, grammaire, civilisation, littérature, bande dessinée, examens blancs. Fonctionne hors-ligne sur iPad et PC. Les données restent sur l'appareil.

- **Le contenu des cours n'est pas dans ce dépôt** (public). La base de révision (`.jsonl`) est importée depuis Réglages et reste sur l'appareil. Réimporter un paquet met la base à jour sans perdre la progression.
- Exercices : genre et pluriel, formes verbales, textes à trous (correction tolérante, barre ä ö ü ß), cartes recto-verso, questions de cours et traductions rédigées (comparaison au modèle, mots-clés, auto-notation), examens blancs au format des épreuves.
- Répétition espacée calée sur les dates d'examen (Réglages).
- Sauvegarde : Réglages > Exporter (feuille de partage sur iPad → « Enregistrer dans Fichiers »). Restaurer : choisir le fichier, vérifier l'aperçu, puis toucher deux fois « Restaurer » (la progression de l'appareil est remplacée). Supprimer l'icône ou vider Safari efface les données.
- Un examen blanc en cours est enregistré à chaque frappe : il survit à une fermeture de l'app (« Reprendre » sur l'accueil).
- Actions destructives (effacer, abandonner, vider, quitter un examen commencé) : deux touchers, aucune boîte de dialogue.
- Tests : `node --test`.

Installation : voir [INSTALLATION.md](INSTALLATION.md). Adresse : https://lonfreecs-8bit.github.io/manschaft/
