# AGENTS.md

Instructions de contexte et contraintes strictes pour ce projet. À lire avant toute modification.

## 1. Projet & Stack

* **Framework** : AdonisJS (TypeScript), Lucid ORM, SQLite, Inertia.js.
* **API externe** : TMDB (The Movie Database).
* **Files & planification** : `@adonisjs/queue` avec le driver `database`.
* **E-mails** : `@adonisjs/mail` avec le transport SMTP (testé en local avec MailDev).
* **Organisation des dossiers** :
  * `app/models/` : modèles Lucid (ex: `movie.ts`).
  * `app/services/` : logique et intégration TMDB (ex: synchronisation).
  * `app/jobs/` : jobs `@adonisjs/queue`.
  * `app/mails/` : e-mails `@adonisjs/mail`.
  * `commands/` : commandes Ace (`movies:sync`, `movies:upcoming`, `notify:movie-releases`).
  * `database/migrations/` et `database/seeders/` : base de données et peuplement initial.
  * `inertia/` : vues et composants frontend.

## 2. Commandes utiles

* **Serveur de dev** : `npm run dev`
* **Worker de file** : `node ace queue:work --queue=tmdb,mails` (ou `--queue=tmdb` / `--queue=mails` séparément)
* **Migrations** : `node ace migration:run`
* **Typecheck** : `npm run typecheck`
* **Tests** : `node ace test`
* **Synchronisation manuelle** :
  * `node ace movies:sync <id>` (immédiat + tableau des changements)
  * `node ace movies:sync <id> --queue` (délégué au worker)
  * `node ace movies:sync --all` (met en file toute la base)
* **Import des sorties à venir** :
  * `node ace movies:upcoming` (option `--queue` pour déléguer au worker)
* **Alertes de sortie** :
  * `node ace notify:movie-releases` (lance l'envoi des alertes du jour via la file)
  * `node ace notify:movie-releases --dry-run` (liste les alertes à envoyer `film -> email` sans rien envoyer)

## 3. Contraintes techniques

### Files & Planification

* Utiliser **exclusivement** `@adonisjs/queue` (driver `database`).
* **Files dédiées** : `tmdb` pour tous les jobs liés à TMDB, `mails` réservée aux e-mails.
* **Fuseau horaire** : toujours expliciter `Europe/Paris` pour les tâches planifiées.
* **Idempotence** : la planification doit être définie dans le code et ne jamais se dupliquer au redémarrage du serveur.
* **Horaires** :
  * Import des prochaines sorties (`upcoming`) : chaque nuit **avant** 3h00 (`Europe/Paris`).
  * Synchronisation complète du catalogue : chaque nuit à **3h00** (`Europe/Paris`).
  * Envoi des alertes de sortie du jour : chaque matin à **8h00** (`Europe/Paris`), après la synchro de 3h00.

### Synchronisation TMDB & Jobs

* **Source unique de mapping** : la conversion « réponse TMDB → attributs du modèle `Movie` » ne doit exister qu'à **un seul endroit** (service/mapper partagé entre le seeder, la sync et l'import `upcoming`).
* **Écriture conditionnelle** : le service de mise à jour ne sauvegarde en base que si au moins une colonne a changé, et retourne la liste des champs modifiés (`champ`, `ancienne valeur`, `nouvelle valeur`).
* La synchronisation complète dispatch **1 job par film** (jamais une boucle sur tout le catalogue dans un seul job).
* **Gestion d'erreurs des jobs** :
  * Erreurs réseau / 5xx / rate-limit (429) : retry avec délai croissant.
  * Erreur 404 chez TMDB : **ne pas réessayer**, logger un avertissement (`warning`).
  * Film supprimé de la base locale entre-temps : terminer le job proprement sans erreur.
  * Échec définitif : logger l'erreur.

### Import des prochaines sorties (`upcoming`)

* Utiliser l'endpoint TMDB `upcoming` avec le paramètre de région France (`FR`).
* Paginer sur plusieurs pages avec une limite raisonnable.
* Ne conserver que les films dont la date de sortie est **aujourd'hui ou dans le futur**.
* **Upsert** : aucun doublon si relancé plusieurs fois (mettre à jour si déjà présent en base).
* Le seeder doit réutiliser ce même code pour importer les prochaines sorties.

### Suivi de films & Alertes par e-mail

* Utiliser `@adonisjs/mail` avec le transport **SMTP**.
* **Base de données** :
  * Table qui relie un utilisateur à un film suivi et retient si l'alerte a déjà été envoyée.
  * Unicité garantie par la base de données (un utilisateur ne peut pas suivre deux fois le même film).
  * Suppression en cascade (`ON DELETE CASCADE`) si l'utilisateur ou le film est supprimé.
* **Routes & contrôleur** :
  * Deux routes : suivre un film, ne plus le suivre (réservées aux utilisateurs connectés).
  * Le serveur refuse de suivre un film déjà sorti, même si la requête est envoyée sans passer par le bouton.
  * La règle « le film n'est pas encore sorti » est écrite à **un seul endroit** et sert à la fois au contrôleur et à l'affichage.
* **Fiche film (frontend)** :
  * Bouton « M'avertir à la sortie » ou « Ne plus suivre » selon le cas, visible uniquement pour un film à venir (et utilisateur connecté).
* **Envoi des e-mails (file `mails`)** :
  * Quand l'utilisateur suit un film, un e-mail de confirmation part via la file `mails` : la réponse HTTP n'attend jamais l'envoi et une panne SMTP ne fait pas échouer la requête.
  * Le job planifié de 8h00 met en file **1 job par e-mail** dans la file `mails` (un e-mail en échec est retenté sans renvoyer les autres).
  * Un utilisateur ne reçoit jamais deux fois la même alerte, même si l'envoi est relancé plusieurs fois.
  * Un e-mail en échec définitif n'est **pas** marqué comme envoyé.
  * Si un passage a été manqué (worker arrêté), les alertes en retard partent au passage suivant.

### Commandes Ace

* `movies:sync` : afficher un message explicite si le film est déjà à jour (pas de tableau vide) ; tronquer les synopsis trop longs dans le tableau ; retourner un code de sortie non nul en cas d'ID inconnu, film absent de TMDB ou absence d'argument/`--all`.
* `movies:upcoming` : afficher le nombre de films **ajoutés** et **mis à jour**.
* `notify:movie-releases` :
  * Sans option : passe par le même job que la planification (mêmes retries, même protection contre les doublons).
  * Avec `--dry-run` : liste les alertes à envoyer (`film -> email`) sans rien envoyer.
  * Affiche un message clair s'il n'y a rien à envoyer.

### Frontend (Page d'accueil)

* Rail **« Prochainement au cinéma »** :
  * Affiche jusqu'à **6 films à venir**, triés du plus proche au plus lointain.
  * Vignettes : afficher la date en toutes lettres en français (ex: *« Sortie le 9 décembre 2026 »*) à la place de l'année et de la note.
  * Ne pas afficher le lien « Tout voir » sur ce rail.
  * Masquer complètement la section s'il n'y a aucun film à venir.
* Bannière **« À l'affiche »** : exclure strictement les films non encore sortis.
* Ne pas modifier l'affichage des autres rails existants.

## 4. Conventions & style de code

* **Langue** : interface utilisateur, messages CLI et commentaires métier en français ; noms de fichiers, classes, variables et méthodes en anglais (conventions AdonisJS).
* **Style simple (niveau BUT MMI3)** : privilégier un code lisible, direct et bien commenté en français ; éviter les types TypeScript trop abstraits et éviter les `try / catch` quand on peut gérer les cas avec des `if` simples.
* **Fichiers complets** : toujours donner les fichiers en entier prêts à copier/coller.
* **Messages de commit** : à la fin d'une tâche, proposer un message de commit clair et atomique (ex: `feat(queue): configure @adonisjs/queue with database driver`, ou `docs(agents): add rules for mail alerts` pour les mises à jour de `AGENTS.md`), sans jamais l'exécuter soi-même.
* **Vérification** : lancer `npm run typecheck` avant de considérer une tâche terminée (sans toucher aux fichiers du starter hors périmètre).

## 5. Interdits stricts

* **Ne jamais exécuter `git commit`, `git push` ou toute commande Git modifiant l'historique** : ne jamais commiter automatiquement. Seules les commandes Git en lecture seule (`git status`, `git diff`, `git log`) sont autorisées.
* **Ne jamais** lire, afficher ou commiter le fichier `.env` ou des clés API TMDB.
* **Ne jamais** modifier une migration déjà jouée (créer une nouvelle migration si besoin).
* **Ne jamais** utiliser `node-cron`, un `cron` système ou `setInterval` pour la planification.
* **Ne jamais** dupliquer la logique de transformation des données TMDB entre le seeder et les services.
* **Mode accompagnement uniquement** : ne modifie aucun fichier et n'exécute aucune commande terminal. Explique-moi quoi faire étape par étape et laisse-moi écrire le code.