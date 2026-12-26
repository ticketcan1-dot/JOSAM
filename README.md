# JOSAM · site, commande et administration

Le site du café-restaurant JOSAM : un film qui avance avec le doigt sur l'accueil, la carte, le panier avec son code à scanner, l'espace serveur et l'espace gérant.

| Adresse | Pour qui |
| --- | --- |
| `/` et `/carte` | les clients |
| `/panier` | le client montre son code, puis suit sa commande |
| `/serveur` | le serveur se connecte, scanne le code et valide |
| `/admin` | le gérant : tableau de bord, commandes, calendrier, produits, collections, page d'accueil, salle, réglages |

## La base de données (Supabase)

Dans le projet Supabase : **SQL Editor**, coller tout le fichier [`supabase/installation.sql`](supabase/installation.sql), puis **Run**. Résultat attendu : 6 collections, 34 produits.

Le projet Supabase peut être partagé avec un autre site : tout ce qui est créé ici commence par `josam`, le reste n'est ni lu, ni modifié. Le fichier peut être relancé sans risque.

## Mettre en ligne (Vercel)

1. Importer ce dépôt : Vercel reconnaît Next.js tout seul.
2. Ajouter les variables ci-dessous (**Settings, Environment Variables**), puis déployer.

| Variable | Valeur |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | l'adresse du projet Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | sa clé secrète (**Settings, API Keys**). Ne jamais la mettre dans le code |
| `AUTH_SECRET` | un long texte secret (`npx auth secret`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | le compte du propriétaire |
| `APP_URL` | facultatif : l'adresse du site, écrite dans les QR codes |
| `CAFE_TIME_ZONE` | facultatif : `Africa/Casablanca` par défaut |

Une variable ajoutée après coup ne compte qu'au déploiement suivant (**Redeploy**). Sans base de données, le site s'ouvre quand même avec la carte de départ, mais les paniers n'ont pas de code.

## Première ouverture

1. Aller sur `/admin` et se connecter avec `ADMIN_EMAIL` et `ADMIN_PASSWORD`.
2. **Produits** : compléter les prix manquants. Sans prix, un produit se voit mais ne se commande pas.
3. **Salle** : ajouter les tables et imprimer leurs QR codes, puis ajouter chaque serveur et lui donner son code ou sa carte.
4. **Réglages** : adresse, téléphone, horaires. Le propriétaire y crée aussi les comptes des gérants.

Les photos des produits sont verticales, en 4:5 (1200 × 1500 pixels) : la carte les affiche en entier.
Celles du dossier `public/produits` ont des versions légères, préparées avec `npm run photos` : à relancer après chaque photo
ajoutée, et une photo remplacée doit changer de nom (les téléphones gardent l'ancienne un an).

## Se connecter

| Qui | Comment | Durée |
| --- | --- | --- |
| Serveur | il choisit son nom et tape son code à 6 chiffres, ou scanne son QR code | jusqu'à ce qu'il se déconnecte (60 jours au plus) |
| Gérant | e-mail et mot de passe, ou son propre code créé dans **Réglages** (QR code et code-barres) | 18 heures |

- Un serveur ne voit que les commandes qu'il a validées. Le gérant les voit toutes.
- « Changer le code » annule l'ancien et déconnecte les téléphones du serveur.
- Après 5 mauvais codes, le nom est bloqué 5 minutes, puis de plus en plus longtemps. Le QR code continue de marcher.
- Les codes sont calculés à partir de `AUTH_SECRET` : ils ne sont pas dans la base, et ils changent tous si cette variable change.

## Le parcours d'une commande

1. Le client compose son panier. Un code de 4 lettres, un QR code et un code-barres s'affichent.
2. Le serveur scanne avec son téléphone ou une douchette, ou tape les 4 lettres. Il choisit la table et valide.
3. La commande arrive dans `/admin`. Le client la suit sur son téléphone.

Les prix sont toujours recalculés par le serveur à partir de la base.

## Changer le film

Il faut une vidéo verticale (9:16), `ffmpeg` et Python (`numpy`, `opencv-python`).

```bash
npm run film -- ma-video.mp4
```

Il reste à régler les scènes dans `src/content/film.js` : le début et la fin de chaque pause en secondes, le cadre du produit et les couleurs de la pièce. `npm run film -- --scenes` dessine ces cadres dans `.film/scenes.jpg`. Le rythme est dans `src/components/home/hero/timeline.js`.

## Travailler sur le site

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

| Dossier | Contenu |
| --- | --- |
| `src/components/home/hero` | le film de l'accueil |
| `src/components/{menu,cart}` | la carte et le panier |
| `src/components/{staff,admin}` | l'espace serveur et l'espace gérant |
| `src/lib/db.js` | l'accès à Supabase, côté serveur seulement |
| `src/content/menu.json` | la carte de départ (`npm run sql` la recopie dans `installation.sql`) |
| `src/lib/prompt.js` | le modèle de prompt photo, copié depuis la fiche d'un produit |

Polices : Marcellus et Alegreya Sans, sous licence libre (`src/fonts/OFL.txt`).
