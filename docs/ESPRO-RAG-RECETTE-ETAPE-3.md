# ESPRO — Recette étape 3 (partielle)
26 décembre 2026. Branche feat/espro-rag-finalisation.

Audit précédent : neuf migrations enregistrées en production, tables document_chunks et document_ingestion_jobs présentes avec RLS. Aucune migration appliquée.

Correction chunker.ts : normalisation des accents des titres de résolution, conservation du point lors de la coupure de phrase, protection des paires de substitution UTF-16 lors des coupures forcées. Commit 2680ae426f99d14ec3a6bcc800c4b7766d060234.

Six assertions réellement exécutées dans un environnement JavaScript isolé à partir du code TypeScript récupéré, après retrait des annotations et interfaces : texte vide, taille et index des fragments, présence du titre accentué, ponctuation, intégrité Unicode, rejet de maxChars invalide. 6/6 réussies. Le test de titre vérifie sa présence, pas toutes les propriétés du regroupement des résolutions. Pas de compilation TypeScript complète ni de dépendances Node dans cette recette.

Restent à exécuter : correction et test PDF mixte OCR page par page, extraction réelle de tous les formats, tests de doublons et réindexation, stockage et vectorisation de bout en bout dans un environnement isolé, hébergement permanent gratuit du worker. Aucun appel Cloudflare, aucune écriture Supabase, aucun déploiement de production ni achat dans cette session. Étape 3 non clôturée, étape 4 non lancée.

## Correction PDF page par page
Commit f7464c698942083dcbdd8996aee9b1b145f8c950, relu sur GitHub. Extraction directe par page, OCR ciblé sur les pages sans texte, ordre et numéros conservés, métadonnées text/OCR/mixed, échec explicite si image ou texte OCR indisponible. Cinq tests de logique exécutés avec doubles de PDFParse et extractImage : mixte, texte court, scan intégral, image manquante, OCR vide ; 5/5 réussis, destruction du parseur vérifiée. Limites : pas de test des bibliothèques réelles, ni compilation complète ; pages blanches et pages contenant simultanément image et texte à traiter ultérieurement. Node v22.16.0 et npm 10.9.2 disponibles localement ; npm view pdf-parse@2.4.5 échoue EAI_AGAIN (résolution DNS du registre npm). Aucune installation payante, aucun appel Cloudflare, aucune écriture Supabase. Étape 3 ouverte.

## Validation des embeddings
Commit f4ea7ee27972c0f2bb45ba1d8b826d50ea597bab. Vérification du nombre et de l'index de la réponse individuelle, présence d'un tableau pour les réponses individuelles et groupées. Sept assertions sur la fonction individuelle avec fournisseur simulé, 7/7 : valide, mauvais index, vecteur supplémentaire, nul, mauvaise dimension, absent, non fini. Total cumulé des assertions de logique : 18/18. Aucun appel réel Cloudflare dans cette session ; pas de validation des lots réels ni de compilation complète. Cache npm local vide, dépendances non disponibles. Aucun changement Supabase, aucun achat. Étape 3 ouverte.

## Environnement isolé Windows et correction des dépendances — 26 décembre 2026
Le propriétaire a créé un clone ESPRO-TEST de feat/espro-rag-finalisation sur son ordinateur, distinct du projet principal. Dans le terminal VS Code, Node 24.18.0, npm 11.16.0, git 2.55.0, npm ping PONG 651 ms. Le blocage EPERM sur esbuild.exe a été résolu en arrêtant le processus et en réinstallant les dépendances. Le propriétaire a partagé la sortie réelle de npm run build et npm audit : après mise à jour, compilation sans erreur et 0 vulnérabilité connue signalée par npm (176 packages audités). Commit 131ad4f poussé sur la branche, confirmé par le journal git et par lecture GitHub : officeparser 8.4.1, pdfjs-dist transitif 6.2.108, SheetJS 0.20.3 depuis CDN officiel, remplacement de ast.toText() par (await ast.to("text")).value. Aucun npm audit fix --force, aucune approbation automatique du script d'installation Tesseract. L'audit ne garantit pas l'absence de vulnérabilités inconnues.

## Suite de recette réelle préparée sur GitHub
Fixtures entièrement synthétiques indépendamment générées : PDF numérique 2 pages, PDF scanné, PDF mixte, PDF avec page blanche, PDF image et texte sur la même page, DOCX, XLSX, PPTX, PNG et JPG. Création par ReportLab, python-docx, openpyxl, python-pptx et Pillow, puis contrôle structure PDF avec PyMuPDF et OCR des deux images avec Tesseract natif anglais (textes et numéros reconnus). Ces contrôles indépendants ne valident pas les extracteurs ESPRO. Fixtures binaires en base64 dans `workers/document-worker/tests/fixtures-recette.json`, commit 546f7dcf4dbdeb4b8b43426ebd2b9cd76ca81a55.
Suite Node `workers/document-worker/tests/document-recette.test.mjs`, commit a03d598b06e2946aa4e0d4fd6054288d9a470137 : syntaxe JavaScript vérifiée par node --check, contenus relus et comparés sur GitHub. 19 tests actifs (y compris deux cas limites PDF susceptibles d'échouer), 2 tests explicitement ignorés faute de fixtures binaires DOC/PPT anciennes. XLS BIFF8 produit par SheetJS localement ; autres formats générés indépendamment. Aucune importation de client Supabase ni Cloudflare, aucune donnée réelle. Tesseract.js peut récupérer ses fichiers linguistiques publics au premier appel. La suite n'a PAS encore été exécutée avec les bibliothèques du moteur ESPRO, aucune réussite d'extracteur n'est déclarée sur cette base.

Exécution dans VS Code, depuis workers/document-worker du clone ESPRO-TEST :
```powershell
git pull --ff-only origin feat/espro-rag-finalisation
npm run build
node --test --test-concurrency=1 .\tests\document-recette.test.mjs
```
Le propriétaire transmet la sortie ; corriger les échecs, répéter la recette, puis vérifier indexation/pgvector dans un espace isolé. Aucun déploiement, aucune modification de la production et aucun appel aux modèles IA dans cette session. Étape 3 toujours ouverte, étape 4 non lancée.

## Résultats réels Windows — recette documentaire
Première exécution sur 4aef34d : 17 réussites, 2 échecs (page blanche et image sur page avec texte), 2 ignorés, 29,943 s. Correction PDF commit 90fb51bd037d8dbc860d527b22e36dd659e6517c : détection stricte de page blanche, OCR des images intégrées, déduplication textuelle simple. Deuxième exécution sur 90fb51b : compilation TypeScript réussie, 19 réussites, 0 échec, 2 ignorés (DOC et PPT anciens), 11,450 s. Résultats issus des journaux PowerShell transmis par le propriétaire. OCR réel PNG/JPG/PDF validé sur fixtures synthétiques. Le gain de durée observé ne constitue pas un benchmark contrôlé (cache OCR possible). Restent les fixtures DOC/PPT, la vectorisation et l'indexation isolées, les doublons, la réindexation, l'isolation inter-mutuelle et l'hébergement. Étape 3 ouverte ; aucune modification de production ni lancement de l'étape 4.
