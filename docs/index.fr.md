---
hide:
  - navigation
  - toc
---

<div class="ez-hero" markdown>

![](assets/branding/logo.svg){ .ez-hero__logo }

# Flash-Excel

Nettoyez et restructurez vos fichiers Excel et CSV. Décrivez la transformation une fois, appliquez-la à autant de fichiers que nécessaire.
{ .ez-hero__tagline }

[Prise en main](get-started.md){ .md-button .md-button--primary }
[Composer un préréglage](reference/preset-file.md#build-a-preset-file){ .md-button }

<div class="ez-hero__flow" markdown>

1. [Charger des fichiers](tasks/files/load-source-files.md)
2. [Créer un préréglage](tasks/presets/create-a-preset.md)
3. [Le lancer](tasks/run/run-a-preset.md)
4. [Le planifier](tasks/automate/schedule-a-preset.md)

</div>

</div>

--8<-- "includes/app-demo.fr.md"

**Flash-Excel** est une application de bureau Windows qui nettoie et restructure des fichiers Excel et CSV à l'aide de préréglages réutilisables : vous décrivez la transformation une fois, puis vous l'appliquez à autant de fichiers que nécessaire, à la main ou de façon planifiée.

[![CI](https://img.shields.io/github/actions/workflow/status/neuraaak/Flash-Excel/01-ci.yml?style=flat&label=ci&logo=githubactions&logoColor=white&cacheSeconds=900)](https://github.com/neuraaak/Flash-Excel/actions/workflows/01-ci.yml)
[![Docs](https://img.shields.io/badge/docs-GitHub%20Pages-blue?style=flat&logo=materialformkdocs&logoColor=white&cacheSeconds=900)](https://neuraaak.github.io/Flash-Excel/)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat&logo=github&logoColor=white&cacheSeconds=900)](https://github.com/neuraaak/Flash-Excel/blob/main/LICENSE)
[![uv](https://img.shields.io/badge/package%20manager-uv-DE5FE9?style=flat&logo=uv&logoColor=white&cacheSeconds=900)](https://github.com/astral-sh/uv)
[![linter](https://img.shields.io/badge/linter-ruff-D7FF64?style=flat&logo=ruff&logoColor=white&cacheSeconds=900)](https://github.com/astral-sh/ruff)
[![type checker](https://img.shields.io/badge/type%20checker-ty-261230?style=flat&logo=astral&logoColor=white&cacheSeconds=900)](https://github.com/astral-sh/ty)
[![test runner](https://img.shields.io/badge/test%20runner-pytest-0A9EDC?style=flat&logo=pytest&logoColor=white&cacheSeconds=900)](https://pytest.org)

## 🚀 Démarrage rapide

Vous découvrez Flash-Excel ? La [prise en main](get-started.md) vous mène de l'installation à votre premier fichier transformé en quelques minutes.

## 📚 Documentation

| Section                              | Ce que vous y trouvez                                                                          |
| :----------------------------------- | :--------------------------------------------------------------------------------------------- |
| [Prise en main](get-started.md)      | Installer Flash-Excel et transformer un premier fichier.                                       |
| [Guides](tasks/index.md)             | Tâches pas à pas : charger des fichiers, créer et lancer des préréglages, automatiser, régler. |
| [Concepts](concepts/index.md)        | Les préréglages, l'ordre des étapes, la gestion des erreurs et les mises à jour expliqués.     |
| [Référence](reference/index.md)      | Chaque étape, fonction de colonne calculée, paramètre, option de ligne de commande et chemin.  |
| [Dépannage](troubleshooting.md)      | Messages d'erreur et problèmes, avec leur cause et leur solution.                              |
| [FAQ](faq.md)                        | Réponses courtes aux questions fréquentes.                                                     |
| [Notes de version](release-notes.md) | Ce qui a changé dans chaque version.                                                           |

## ⭐ Tâches courantes

- [Créer un préréglage](tasks/presets/create-a-preset.md)
- [Ajouter une colonne calculée](tasks/presets/add-a-computed-column.md)
- [Lancer un préréglage](tasks/run/run-a-preset.md) sur un fichier ou tout un lot
- [Planifier un préréglage](tasks/automate/schedule-a-preset.md) pour qu'il s'exécute chaque jour

## 🆘 Obtenir de l'aide

- Quelque chose échoue ? Cherchez le message dans [Dépannage](troubleshooting.md).
- Une question rapide ? Consultez la [FAQ](faq.md).
- Un bug ou une fonctionnalité à proposer ? Ouvrez une issue sur [GitHub](https://github.com/neuraaak/Flash-Excel/issues).

## ⚖️ Licence

Flash-Excel est distribué sous [licence MIT](https://github.com/neuraaak/Flash-Excel/blob/main/LICENSE).
