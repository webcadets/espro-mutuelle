# ESPRO — Règles financières validées et complément de recette étape 2
Date : 26 décembre 2026. Validation explicite du propriétaire. Ce document complète le rapport historique ESPRO-RAG-RECETTE-ETAPE-2.md sans réécrire ses observations.

## Emprunts
Intérêt fixe unique de 10 % du principal, remboursement en 10 mensualités. I=P×0,10 ; T=P+I ; M=T/10. Pas de capitalisation mensuelle. Cas fictif corrigé pour le scénario 5 : P=200 000 FCFA, I=20 000 FCFA, T=220 000 FCFA, M=22 000 FCFA. Le taux fictif de 8 % du précédent test est remplacé pour la prochaine recette métier.

## Épargnes
Taux mensuel 0,4075 % (coefficient 0,004075), avec capitalisation. Pour chaque mois t : B(t)=S(t-1)+V(t)-R(t) ; I(t)=B(t)×0,004075 ; S(t)=B(t)+I(t). Solde initial nul dans les exemples. Capital versé=ΣV ; retrait cumulé=ΣR ; intérêt cumulé=ΣI ; capital épargné=ΣV−ΣR+ΣI. Ne jamais ajouter deux fois les intérêts. Les intérêts précédents entrent dans la base du mois suivant. Calculs déterministes recommandés, IA pour explication et citations. Politique d'arrondi comptable et traitement des retraits supérieurs au disponible restent à définir avant mise en production ; aucun arrondi intermédiaire dans cette recette.

## Vérification locale réellement exécutée
Python fractions.Fraction, arithmétique rationnelle exacte, sans appel réseau. Assertions réussies : intérêt emprunt 20 000, mensualité 22 000, capitalisation sur deux mois sans nouveau versement, rapprochement du solde avec capital net et intérêts. Cas épargne avec versements de 100 000 chaque mois sur trois mois et retrait de 50 000 au mois 3 :
| Mois | Intérêt (FCFA, affichage 2 décimales) | Solde |
|---|---:|---:|
| 1 | 407,50 | 100 407,50 |
| 2 | 816,66 | 201 224,16 |
| 3 | 1 023,74 | 252 247,90 |
Capital versé 300 000 ; retraits 50 000 ; intérêts 2 247,90 ; capital épargné 252 247,90.

## Statut historique avant nouvelle invocation IA
Sept scénarios précédents validés par le propriétaire. Scénario 5 : calcul de référence local vérifié, mais nouvelle invocation GLM-4.7-Flash via Supabase/Cloudflare non exécutée dans cette session. Le quota Cloudflare actuel et la voie d'invocation sécurisée ne sont pas vérifiés ; aucun appel payant ou nouveau déploiement. La cause des deux erreurs historiques reste inconnue. Ne pas déclarer 8/8 IA. Prochain test : fournir uniquement la règle fictive à 10 %, demander intérêt, total, mensualité et citation ; vérifier les trois nombres et la source ; consigner le statut fournisseur ou le type d'erreur sans secrets. Ajouter un test IA distinct d'épargne capitalisée. Vérifier le quota gratuit avant tout appel et neutraliser la fonction temporaire après. Aucune modification des données de production ni de ai-chat, aucune fusion vers main, étape 3 non lancée.

## Complément de recette réelle — 26 décembre 2026 (heure de Douala)
**Verdict : 8/8 scénarios initiaux réussis (sept déjà validés + scénario 5 corrigé). Le scénario complémentaire d'épargne capitalisée n'est pas réussi par le modèle ; l'arithmétique exacte locale réussit les cinq tests de référence. Pas de validation de production ni de passage à l'étape 3.**

### Gratuité et sécurité
- Supabase organisation Ngue Services : plan free confirmé par API. Cloudflare Workers AI : 266,02 / 10 000 neurones consommés avant l'appel. Quota gratuit officiel : https://developers.cloudflare.com/workers-ai/platform/pricing/ ; GLM-4.7-Flash accessible dans le forfait Free. Les seuls appels IA ont été trois requêtes de chat bornées en jetons ; aucun achat ou changement de forfait.
- Fonction indépendante espro-ai-test : v6 (batch de deux cas fixes), v7 neutralisée, v8 (relance épargne seule), v9 neutralisée. JWT requis, nouveau code aléatoire SHA-256 et expiration absolue pour chaque activation, arrêt si RAG_CHAT_ENABLED différent de false ou modèle inattendu, garde d'usage en mémoire (non garantie distribuée), aucune entrée libre transmise au fournisseur. Pas de secret ni donnée métier dans le rapport.
- Aucun accès aux tables métier, aucun changement de ai-chat ni de ses paramètres, aucune fusion vers main. ai-chat reste en version 40 avec empreinte 3e93625220bb2fe88d242a72a1631f99a0a1f2ddae6dbe6e891a6c61927a901a. Vérification finale : espro-ai-test version 9, JWT true, réponse HTTP 410 « Recette temporaire terminée. Aucun appel IA. » dans le panneau Test ; code source fixe confirmé via API.
- Avant relance, le tableau montrait toujours 266,02 (télémétrie différée). Relevé final après actualisation : 354,57 / 10 000, dont GLM 354,25 et BGE 0,32 ; reste affiché 9 645,43. L'écart affiché 88,55 correspond aux deux premiers appels ; la relance peut ne pas encore être comptabilisée. À partir des compteurs de jetons et du tarif indicatif du modèle, estimation totale des trois appels ~191,88 neurones, largement sous le quota. Cette estimation n'est pas une mesure de facturation. Aucun nouvel appel IA.
- Preuves : https://dash.cloudflare.com/1dbf268e69cd3f086755ca9bbfb6e650/ai/workers-ai/usage ; https://supabase.com/dashboard/project/thqrvcbvqguvvrxsvkmf/functions/espro-ai-test.

### Résultats observés (pas de simulation)
Modèle exact @cf/zai-org/glm-4.7-flash appelé via REST Cloudflare depuis Supabase. Prompts contenant les règles approuvées et seulement les exemples synthétiques ci-dessus ; réponse JSON attendue, comparaison des nombres et de la citation. Température 0,1. Le diagnostic expose statut fournisseur, catégorie, durée, données numériques et compteurs de jetons (aucune clé, aucun raisonnement brut).

| Cas | Statut HTTP fournisseur | Durée | Résultat | Verdict |
|---|---:|---:|---|---|
| Emprunt de 200 000 FCFA à 10 %, 10 mensualités | 200 | 17 425 ms | intérêt 20 000 ; total 220 000 ; mensualité 22 000 ; citation [3] ; finish_reason stop ; 197 jetons entrée, 856 sortie | Réussi |
| Épargne 3 × 100 000, retrait 50 000 au mois 3 | 200 | 25 080 ms | contenu final vide ; finish_reason length ; 310 jetons entrée, 1 500 sortie | Échec diagnostiqué |
| Relance épargne seule, max_completion_tokens 4 000 | 200 | 32 753 ms | versements 300 000 ; retraits 50 000 ; intérêts 2 246,663729140625 ; solde 252 246,66 ; citation [5] ; finish_reason stop ; 310 jetons entrée, 2 792 sortie | Échec arithmétique |

Résultat attendu épargne : intérêts 2 247,90 et solde 252 247,90. Écart affiché du modèle : -1,24 FCFA sur le solde et les intérêts arrondis. Le premier échec de l'épargne était un budget de sortie insuffisant ; la relance a distingué une erreur mathématique après une réponse complète. Le nouvel emprunt passe, mais la cause technique exacte des deux échecs historiques de l'ancien test à 8 % demeure inconnue ; ne pas l'attribuer rétroactivement au plafond de jetons. Pas de troisième appel épargne. Aucun résultat n'est corrigé artificiellement après réception.

Journaux Supabase observés (UTC, ajouter 1 h pour Douala) :
- 15:26:22.128 : POST 403 sans code.
- 15:27:00.715 : POST 200, batch emprunt/épargne.
- 15:28:57.444 : POST 200, relance épargne.
- Après neutralisation v9 : HTTP 410 constaté dans le panneau Test, source vérifiée via API.

### Correctif de référence (développement uniquement)
Test automatisé autonome `tests/espro-finance-recette.test.mjs`, aucune dépendance npm, aucun accès réseau ni base de données ; arithmétique rationnelle exacte BigInt, taux 163/40000, arrondi à 2 décimales uniquement pour affichage. Exécuté localement avec Node v24.24.0, commande `node --test tests/espro-finance-recette.test.mjs` (copie de travail temporaire identique) : 5 tests, 5 réussites, 0 échec. Vérifie emprunt, épargne avec retrait, capitalisation sans versement, solde nul, rejet de la valeur GLM erronée. Commit du test : d2612540f263d9bea0f18018dcfc83f7a02acfea. Le calcul est une référence de recette et n'est pas encore raccordé aux services réels.

**Décision recommandée :** calculs financiers réalisés par un moteur déterministe de l'application (ou SQL exact), non par le LLM ; fournir ensuite les résultats calculés à l'IA pour explication en français et citations. L'intégration au code métier, la politique d'arrondi comptable et les opérations de retrait au-delà du disponible nécessitent validation avant toute mise en production. Le propriétaire doit valider la clôture de cette étape ; aucune étape 3 lancée.
