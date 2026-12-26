# ESPRO — Recette étape 3 (partielle)
26 décembre 2026. Branche feat/espro-rag-finalisation.

Audit précédent : neuf migrations enregistrées en production, tables document_chunks et document_ingestion_jobs présentes avec RLS. Aucune migration appliquée.

Correction chunker.ts : normalisation des accents des titres de résolution, conservation du point lors de la coupure de phrase, protection des paires de substitution UTF-16 lors des coupures forcées. Commit 2680ae426f99d14ec3a6bcc800c4b7766d060234.

Six assertions réellement exécutées dans un environnement JavaScript isolé à partir du code TypeScript récupéré, après retrait des annotations et interfaces : texte vide, taille et index des fragments, présence du titre accentué, ponctuation, intégrité Unicode, rejet de maxChars invalide. 6/6 réussies. Le test de titre vérifie sa présence, pas toutes les propriétés du regroupement des résolutions. Pas de compilation TypeScript complète ni de dépendances Node dans cette recette.

Restent à exécuter : correction et test PDF mixte OCR page par page, extraction réelle de tous les formats, tests de doublons et réindexation, stockage et vectorisation de bout en bout dans un environnement isolé, hébergement permanent gratuit du worker. Aucun appel Cloudflare, aucune écriture Supabase, aucun déploiement de production ni achat dans cette session. Étape 3 non clôturée, étape 4 non lancée.
