# ESPRO — Recette étape 3 (partielle)
26 décembre 2026. Branche feat/espro-rag-finalisation.

Audit précédent : neuf migrations enregistrées en production, tables document_chunks et document_ingestion_jobs présentes avec RLS. Aucune migration appliquée.

Correction chunker.ts : normalisation des accents des titres de résolution, conservation du point lors de la coupure de phrase, protection des paires de substitution UTF-16 lors des coupures forcées. Commit 2680ae426f99d14ec3a6bcc800c4b7766d060234.

Six assertions réellement exécutées dans un environnement JavaScript isolé à partir du code TypeScript récupéré, après retrait des annotations et interfaces : texte vide, taille et index des fragments, présence du titre accentué, ponctuation, intégrité Unicode, rejet de maxChars invalide. 6/6 réussies. Le test de titre vérifie sa présence, pas toutes les propriétés du regroupement des résolutions. Pas de compilation TypeScript complète ni de dépendances Node dans cette recette.

Restent à exécuter : correction et test PDF mixte OCR page par page, extraction réelle de tous les formats, tests de doublons et réindexation, stockage et vectorisation de bout en bout dans un environnement isolé, hébergement permanent gratuit du worker. Aucun appel Cloudflare, aucune écriture Supabase, aucun déploiement de production ni achat dans cette session. Étape 3 non clôturée, étape 4 non lancée.

## Correction PDF page par page
Commit f7464c698942083dcbdd8996aee9b1b145f8c950, relu sur GitHub. Extraction directe par page, OCR ciblé sur les pages sans texte, ordre et numéros conservés, métadonnées text/OCR/mixed, échec explicite si image ou texte OCR indisponible. Cinq tests de logique exécutés avec doubles de PDFParse et extractImage : mixte, texte court, scan intégral, image manquante, OCR vide ; 5/5 réussis, destruction du parseur vérifiée. Limites : pas de test des bibliothèques réelles, ni compilation complète ; pages blanches et pages contenant simultanément image et texte à traiter ultérieurement. Node v22.16.0 et npm 10.9.2 disponibles localement ; npm view pdf-parse@2.4.5 échoue EAI_AGAIN (résolution DNS du registre npm). Aucune installation payante, aucun appel Cloudflare, aucune écriture Supabase. Étape 3 ouverte.
