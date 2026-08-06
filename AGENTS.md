# [AGENTS.md](http://AGENTS.md)

# ESPRO – Instructions de développement

## Description

ESPRO est une plateforme SaaS de gestion de mutuelles.

Chaque mutuelle possède son propre espace (multi-tenant).

Les données d'une mutuelle ne doivent jamais être visibles par une autre.

Stack :

- React

- TypeScript

- Vite

- TailwindCSS

- Supabase

- PostgreSQL

---

# Architecture

Toujours respecter cette organisation.

src/

components/

pages/

hooks/

lib/

services/

types/

utils/

Ne jamais créer de logique métier dans les composants UI.

---

# Règles

Toujours privilégier :

- composants réutilisables

- fonctions courtes

- code lisible

- TypeScript strict

Éviter :

- les gros composants (>300 lignes)

- les duplications

- le code mort

---

# UI

Toujours utiliser les composants UI existants.

Respecter la charte graphique actuelle.

Ne jamais casser le responsive.

---

# Supabase

Ne jamais modifier :

- les politiques RLS existantes

- les migrations existantes

Créer une nouvelle migration si nécessaire.

Toujours utiliser :

select()

insert()

update()

delete()

avec une bonne gestion des erreurs.

---

# Git

Une fonctionnalité = un commit.

Ne jamais modifier plusieurs modules non liés.

---

# Développement

Avant toute modification :

1. expliquer le plan

2. lister les fichiers qui seront modifiés

3. attendre la validation

Après les modifications :

- vérifier les erreurs TypeScript

- vérifier que le projet compile

- résumer les changements

---

# Fonctionnalités

Toujours développer par petites étapes.

Exemple :

1. Interface

2. Logique

3. Base de données

4. Tests

---

# Mutualistes

Les mutualistes seront importés depuis Excel.

Ne jamais importer directement en base sans validation.

Toujours prévoir :

- prévisualisation

- contrôle des erreurs

- validation

- import

---

# Sécurité

Aucune donnée d'une mutuelle ne doit être accessible à une autre.

Toujours filtrer par mutuelle_id.

---

# Qualité

Avant de terminer une tâche :

- vérifier le typage

- vérifier les imports

- vérifier les composants inutilisés

- vérifier eslint

---

# Style

Toujours écrire du code professionnel.

Préférer la qualité à la rapidité.

Ne jamais casser une fonctionnalité existante.

Toujours préserver la compatibilité avec le reste du projet.