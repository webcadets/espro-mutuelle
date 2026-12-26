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
- Voir `docs/ESPRO-RAG.md`. Ce sprint n'active ni Cloudflare ni le traitement en production.

## Roadmap

Sprint 1.2

Sprint 1.3

Sprint 2...