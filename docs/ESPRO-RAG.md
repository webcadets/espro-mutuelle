# ESPRO — mise en service de l’IA documentaire

Cette branche est une proposition de reprise, non un déploiement. Les migrations et les appels à Cloudflare ne sont pas exécutés sur la production. Les documents réels ne doivent être envoyés au prestataire qu’après autorisation explicite, vérification contractuelle et confidentialité.

## Architecture
Le document publié déclenche une tâche Supabase. Le worker Node.js récupère une tâche avec un bail de 30 minutes, extrait le texte (PDF, OCR, Office, CSV, TXT, images), découpe, vectorise avec BGE-M3 (1024 dimensions), puis enregistre les fragments et le statut dans une transaction. L’échec est visible, la relance est manuelle. Le chat authentifié recherche exclusivement les fragments publiés et indexés de la mutuelle du profil connecté, puis envoie les passages sélectionnés au modèle de conversation et affiche leurs extraits. Une citation identifiée n’est pas une garantie que chaque affirmation du modèle est vraie : validation humaine nécessaire.

## Ordre de mise en service
1. Créer un environnement de recette Supabase isolé, restaurer uniquement le schéma et des données fictives. Vérifier l’historique des migrations et les règles RLS. La fondation RAG semble déjà appliquée en production : ne pas la rejouer aveuglément. Comparer le schéma et réconcilier l’historique avec un administrateur avant toute migration.
2. Appliquer les migrations dans l’ordre. Vérifier chemins des documents (préfixe UUID de la mutuelle), profils/roles existants, statut des abonnements, droits du bucket privé, et les triggers d’inscription. Tester notamment la création de comptes mutualistes et les inscriptions administrées. Vérifier qu’aucun autre processus ne traite la même file.
3. Dans le worker, installer les dépendances, copier .env.example vers .env local, renseigner les secrets dans l’environnement d’exécution uniquement, compiler (npm run build), lancer (npm start). Garder RAG_INDEXING_ENABLED=false jusqu’à recette et autorisation du traitement Cloudflare. Vérifier /health. Prévoir un hébergement Node persistant et supervisé, non une fonction Vercel éphémère.
4. Déployer la fonction ai-chat sur la recette. Secrets : CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_EMBEDDING_MODEL, CLOUDFLARE_CHAT_MODEL; SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY côté serveur. Même modèle embedding sur worker et chat. RAG_CHAT_ENABLED=false par défaut. Confirmer la disponibilité réelle des modèles et la forme des réponses API avant activation. Ne jamais publier les secrets ou les mettre dans VITE_*.
5. Avec autorisation, activer RAG_INDEXING_ENABLED=true puis publier un document fictif. Vérifier pending → processing → completed, fragments non vides, vecteurs 1024, une seule tâche active. Tester échec, relance, archivage, changement de version, concurrence et expiration de bail. Pour remplacer un fichier, créer un nouveau chemin et incrémenter la version; ne pas écraser directement l'objet Storage.
6. Activer RAG_CHAT_ENABLED=true sur la recette. Tester question documentée, question hors corpus, refus des utilisateurs sans session, abonnement expiré, autre mutuelle, document archivé, absence de fragments, et citations à vérifier. Tester les inscriptions et les droits de gestion sur l'interface. Tester l'extraction de chaque format avec fichiers fictifs, y compris PDF scanné/mixte.
7. Après réussite des tests et validation du propriétaire : sauvegarde de production, migration contrôlée, configuration des secrets, déploiement worker/fonction, validation Vercel, activation progressive. Vérifier que le document déjà en attente passe à completed seulement après accord. En cas d'incident, désactiver les deux drapeaux et arrêter le worker; ne pas annuler les migrations de sécurité à l'aveugle.

## Tests locaux
Node 22+ : node --test tests/espro-rag.test.mjs (Node 22 peut nécessiter --experimental-strip-types). Ces tests couvrent découpage, validation vectorielle et validation des références, non le pipeline réel. Compiler le frontend/worker et vérifier Deno et PostgreSQL en recette. La réponse est limitée à la question courante, sans mémoire conversationnelle transmise au modèle; les références désignent des fragments, pas des pages garanties. Seuil initial 0,35 à calibrer sur corpus fictif.

Les dépendances d’extraction sont reprises du projet local et doivent être installées et auditées avant déploiement. Limites de traitement : fichier 25 Mio, 1000 fragments, bail de 30 minutes; tester les fichiers volumineux. Le OCR de PDF mixtes est à améliorer : un PDF contenant du texte peut comporter des pages scannées non extraites.

### Résultats de vérification du 26 décembre 2026
- Sept tests unitaires réussis sous Node 24.24.0.
- Installation des dépendances et compilation TypeScript du worker réussies.
- Démarrage local avec configuration fictive : /health 200, appel sans secret 401, appel authentifié avec indexation désactivée 503.
- Extraction des fichiers synthétiques TXT et CSV réussie.
- Aucun appel Supabase/Cloudflare réel. Compilation frontend complète, migrations et tests de bout en bout encore nécessaires.
