# ESPRO - Guide du projet

## Présentation

## Vision du projet

## Architecture

## Technologies

## Base de données

## Rôles utilisateurs

## Modules

- Authentification

- Mutuelles

- Mutualistes

- Documents

- IA

- Prêts

- Cotisations

- Notifications

- Comptabilité

- Import

## Décisions d'architecture

## Conventions

## Historique des sprints

### Sprint 1.1

- Framework d'import universel

- ImportWizard

- FileDropzone

- useImportWizard

Commit :

71b26ad

Date :

06/08/2026

### Sprint RAG — recette technique (26/12/2026)

- Code RAG repris dans la branche `feat/espro-rag-finalisation` (PR #1).
- Compilation React et worker, test du découpage et vérification des sources.
- Recette PostgreSQL/pgvector isolée : applications des 11 migrations à partir d’un schéma vierge avec services Auth/Storage simulés, file d’attente, bail, indexation et recherche entre mutuelles, archivage et droits.
- Recette réelle : la fondation existe dans Supabase mais n'est pas inscrite dans l'historique des migrations; la migration pipeline est absente. Ne pas rejouer ou appliquer sans validation et sauvegarde.
- Voir `docs/ESPRO-RAG.md`. Le pipeline RAG n'est pas activé en production.

### Sprint RAG — connexion Cloudflare (26/12/2026)

- Offre gratuite Cloudflare et Supabase confirmée. Deux appels réels sur corpus fictif : BGE-M3 (1024 dimensions) et GLM-4.7-Flash (réponse attendue), tous deux HTTP 200.
- Fonction temporaire `espro-ai-test` neutralisée et HTTP 410 vérifié; `ai-chat` inchangée. Aucun document réel transmis ni migration appliquée.
- Prochaine étape : recette de bout en bout avec des documents fictifs, réconciliation des migrations et recherche d'un hébergement worker gratuit. Voir `docs/ESPRO-RAG.md`.

## Roadmap

Sprint 1.2

Sprint 1.3

Sprint 2...