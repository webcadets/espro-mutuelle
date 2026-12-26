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

## Statut de la recette IA
Sept scénarios précédents validés par le propriétaire. Scénario 5 : calcul de référence local vérifié, mais nouvelle invocation GLM-4.7-Flash via Supabase/Cloudflare non exécutée dans cette session. Le quota Cloudflare actuel et la voie d'invocation sécurisée ne sont pas vérifiés ; aucun appel payant ou nouveau déploiement. La cause des deux erreurs historiques reste inconnue. Ne pas déclarer 8/8 IA. Prochain test : fournir uniquement la règle fictive à 10 %, demander intérêt, total, mensualité et citation ; vérifier les trois nombres et la source ; consigner le statut fournisseur ou le type d'erreur sans secrets. Ajouter un test IA distinct d'épargne capitalisée. Vérifier le quota gratuit avant tout appel et neutraliser la fonction temporaire après. Aucune modification des données de production ni de ai-chat, aucune fusion vers main, étape 3 non lancée.
