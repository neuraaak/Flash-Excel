# Mettre à jour Flash-Excel

Installez une nouvelle version de Flash-Excel depuis l'application, sans retélécharger d'installateur.

## 🔧 Prérequis

- Flash-Excel installé avec l'installateur. Consultez la [prise en main](../../get-started.md).
- Une connexion internet au démarrage de Flash-Excel.
- Aucune exécution en cours : Flash-Excel se ferme pendant la mise à jour.

## 📝 Étapes

1. Démarrez Flash-Excel. Il cherche une nouvelle version à l'ouverture.
2. Quand une nouvelle version existe, un lien **Mettre à jour vers v<version>** apparaît en bas à droite de la fenêtre, à côté du numéro de version actuel. Sélectionnez-le.
3. Le lien affiche **Mise à jour…** pendant le téléchargement de la nouvelle version.
4. Une fenêtre de mise à jour distincte suit le thème de votre système et affiche la progression avec le vert d'accent de Flash-Excel. Flash-Excel se ferme pendant l'installation.
5. Une fois l'installation terminée, redémarrez Flash-Excel depuis la fenêtre de mise à jour.

## ✅ Résultat

Le numéro de version en bas à droite de la fenêtre indique la nouvelle version.

Vos préréglages, paramètres et fichiers de sortie sont conservés : ils sont stockés hors du dossier d'installation. Consultez [Emplacements des données](../../reference/data-locations.md).

!!! note "Pas de lien de mise à jour"
    Sans lien ni message, vous avez déjà la dernière version. Quand le pied de page affiche **Serveur de mise à jour injoignable**, sélectionnez **Télécharger l'installateur v<version>** à côté de **Dépôt**, si une version plus récente existe, et lancez l'installateur. Tous les installateurs sont sur la [page des versions](https://github.com/neuraaak/Flash-Excel/releases/latest).

Pour vérifier manuellement et voir les erreurs dans une console, fermez Flash-Excel puis lancez `Flash-Excel.exe update --debug` depuis un terminal. La commande affiche la progression du téléchargement et ouvre la même fenêtre native d'installation lorsqu'une mise à jour est disponible. Consultez [Mise à jour manuelle](../../reference/command-line.md#manual-update).

## ➡️ Étapes suivantes

- [Mises à jour automatiques](../../concepts/automatic-updates.md) — comment les mises à jour sont détectées et vérifiées.
- [Notes de version](../../release-notes.md) — ce qui a changé dans chaque version.
