# [AGENTS.md](http://AGENTS.md)

> Ce document est la référence officielle pour tous les assistants IA intervenant sur le projet ESPRO. Toute proposition ou modification de code doit respecter les règles décrites ci-dessous.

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

---

# Convention de développement

Toutes les nouvelles fonctionnalités doivent respecter le cycle suivant :

1. Analyse de la demande
2. Proposition d'architecture
3. Validation du plan
4. Développement
5. Compilation
6. Tests techniques
7. Validation utilisateur
8. Commit Git
9. Push GitHub
10. Mise à jour de PROJECT_[GUIDE.md](http://GUIDE.md)

## Règles obligatoires

- Une fonctionnalité = un sprint.
- Un sprint = un commit Git.
- Aucun sprint n'est considéré comme terminé tant que les 10 étapes ci-dessus ne sont pas terminées.
- Ne jamais modifier plusieurs modules sans validation.
- Toujours privilégier des composants réutilisables.
- Toujours préserver la compatibilité avec les fonctionnalités existantes.
- Toute nouvelle architecture doit être validée avant le développement.
- Les composants doivent rester génériques et réutilisables.
- Les pages ne doivent contenir que l'orchestration ; la logique doit être placée dans les hooks, services ou composants dédiés.

