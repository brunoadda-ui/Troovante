# TROOVANTE — le site

Place de marché d'antiquités et d'objets anciens. Ce dossier contient le code du site.

## Voir le site sur cet ordinateur

Dans un terminal ouvert dans ce dossier :

```bash
npm run dev
```

Puis ouvrir <http://localhost:3000> dans un navigateur. Le site se met à jour tout seul à chaque modification du code. `Ctrl + C` dans le terminal l'arrête.

## Où en est le projet

| Étape | Contenu | État |
|---|---|---|
| 1 | Les 4 écrans de la maquette reconstruits à l'identique, avec une version mobile | Fait |
| 2 | Catalogue vivant : base de données, recherche, filtres, tri, favoris, demandes d'achat et de rappel | Fait, base à brancher (voir ci-dessous) |
| 3A | Espace professionnel : page d'information et formulaire de dépôt d'objet (photos, dimensions, prix…) | Fait, à tester sur la base |
| 3B | Page privée `/admin` où TROOVANTE valide, corrige et publie chaque dépôt | Fait, publication à tester une fois connecté |
| 3C | Mise en situation automatique des photos par IA (service Photoroom), objet conservé | Fait, essayé sur de vraies photos |
| 4A | Espace vendeur : comptes vendeurs sur invitation, connexion par e-mail + code d’accès, tickets, dépôt réservé aux vendeurs | Fait, à tester sur la base |
| 4 | Mise en ligne : nom de domaine, mentions légales, confidentialité, cookies | À faire |

Le paiement en ligne viendra après, une fois le concept validé.

Conditions annoncées aux professionnels (depuis le 10 novembre 2026) : un ticket par objet mis en ligne, décompté à la publication (offerts pour commencer) ; pas de commission ni d’exclusivité ; l’acheteur contacte le vendeur, qui expédie lui-même.

## Brancher la base de données (Supabase)

Tant que ce n'est pas fait, le site affiche le catalogue de démonstration de `src/data/demo.ts` et les formulaires répondent que rien n'a été enregistré.

1. Dans Supabase, créer un projet (région en Europe).
2. Ouvrir **SQL Editor**, coller tout le contenu de `supabase/installation.sql`, cliquer **Run**. Cela crée les tables, les espaces de stockage des photos, et y met le catalogue de démonstration. Ce fichier peut être relancé sans risque : il est à relancer chaque fois qu'il change.
3. Copier `.env.example` en `.env.local` et y coller l'adresse du projet, sa clé **publishable** et sa clé **secret**. La clé secrète donne tous les droits sur la base : elle ne doit figurer nulle part ailleurs.
4. Relancer `npm run dev`.

Ensuite, le contenu se consulte et se modifie dans Supabase (**Table Editor**) :

| Table | Contenu |
|---|---|
| `univers` | Les univers, leurs filtres et leurs tuiles |
| `marchands` | Les marchands (informations publiques) |
| `objets` | Les objets. Seuls ceux dont le `statut` vaut `publie` apparaissent sur le site |
| `demandes` | Les demandes d'achat, questions et demandes de rappel laissées par les visiteurs |
| `depots` | Les objets déposés par les vendeurs, avec leurs coordonnées. Table privée |
| `vendeurs` | Les comptes de l’espace vendeur : coordonnées, tickets restants, compte de test, actif ou non. Table privée |
| `tickets_mouvements` | L’historique des tickets de chaque vendeur (ajouts, publications, retraits). Table privée |

Les photos reçues des professionnels sont dans **Storage**, espace privé `depots`, un dossier par dépôt. Les images des objets publiés sont dans l'espace public `photos`.

## L'espace privé (`/admin`)

C'est là que se traitent les objets déposés : liste des dépôts, fiche préremplie à corriger, choix des photos, puis **Publier** ou **Refuser**. Publier crée l'objet dans `objets` et le met aussitôt en ligne.

Tant qu'un dépôt est à traiter, on peut y ajouter des photos (5 au maximum), en supprimer définitivement, retirer une mise en situation et choisir la photo principale, celle qui sert à la mise en situation. Une fois l'objet publié, ses photos ne se modifient plus ici.

Pour y entrer, il faut :

1. un compte dans Supabase : **Authentication → Users → Add user**, en cochant « Auto Confirm User » ;
2. que l'adresse de ce compte figure dans `ADMIN_EMAILS` (fichier `.env.local`, adresses séparées par des virgules).

Par précaution, désactiver les inscriptions libres dans Supabase (**Authentication → Sign In / Providers → Allow new users to sign up**).

Pour corriger une fiche déjà publiée ou la retirer du site, modifier sa ligne dans la table `objets` (statut `vendu` pour la retirer).

## L’espace vendeur

Les vendeurs sont invités par TROOVANTE : il n’y a pas d’inscription libre, et le dépôt d’un objet est réservé aux vendeurs connectés.

1. Dans `/admin`, menu **Vendeurs → Nouveau vendeur** : coordonnées, nom public (boutique ou atelier), tickets offerts. La création affiche **une seule fois** son code d’accès personnel (de la forme `TRV-7K4P-92QX`), avec un message prêt à copier pour le lui envoyer.
2. Le vendeur se connecte sur `/espace-professionnel/connexion` avec son e-mail et ce code, voit ses tickets, puis dépose ses objets. Ses coordonnées sont reprises de son compte.
3. Chaque dépôt réserve un ticket. Le ticket n’est décompté qu’à la publication depuis `/admin` ; un dépôt refusé ne coûte rien. Sans ticket, le dépôt et la publication sont bloqués.

Depuis la fiche d’un vendeur : créer un nouveau code (l’ancien cesse de fonctionner, utile en cas de perte), ajouter ou retirer des tickets, modifier ses coordonnées, désactiver le compte (plus d’accès, objets retirés du site, tout revient à la réactivation).

Le code d’accès est le mot de passe du compte Supabase du vendeur (**Authentication → Users**) : il n’est conservé nulle part en clair. Une adresse de `ADMIN_EMAILS` ne peut pas devenir vendeur ; pour un compte de test, ajouter « +test » avant le @ (les e-mails arrivent dans la même boîte). Un **compte de test** a des tickets illimités et ses objets publiés restent invisibles du public.

## La description proposée

Dans le formulaire de dépôt, le bouton **Proposer une description** remplit le champ avec un premier texte de 3 ou 4 phrases, ton galerie, que le vendeur personnalise. Version **gratuite, sans IA** : des phrases toutes faites choisies selon la catégorie, le style, la matière, la technique (Galerie d'art) et l'époque saisis. Chaque clic propose une autre variante. Les phrases sont dans `src/lib/descriptionModele.ts` : on peut les modifier ou en ajouter librement. Elles parlent toujours de « la pièce » ou de « l'œuvre » et n'affirment rien d'invérifiable (auteur, provenance, rareté) ; le nom du créateur choisi dans la liste n'est volontairement pas repris.

**En réserve, une version par IA (OpenAI)** : `src/lib/descriptionIA.ts` et `src/app/espace-professionnel/actionsDescription.ts` rédigent un texte sur mesure à partir des mêmes informations et de la photo principale (modèle `gpt-5.4-mini`, moins d'un centime par texte). Elle n'est pas branchée sur le bouton : le compte OpenAI n'avait plus de crédit le 27 novembre 2026. Pour l'activer, il faudra du crédit sur le compte OpenAI, la clé `OPENAI_API_KEY` dans `.env.local` et dans Vercel, et rebrancher le bouton.

## La mise en situation par IA (Photoroom)

La mise en situation est facultative : le formulaire de dépôt propose une case, décochée par défaut. Si le professionnel la coche, la photo principale est envoyée au service Photoroom, qui détoure l'objet et génère une pièce autour. Sinon, TROOVANTE peut toujours la lancer à la main depuis la page du dépôt. L'objet n'est pas redessiné : seules sa lumière et sa netteté sont ajustées. L'image arrive dans la page du dépôt, où l'on peut en générer d'autres avec un autre décor, puis choisir celles à publier. Sur la fiche publique, elle porte l'étiquette « Mise en situation » et la photo d'origine reste visible.

- **Activation** : coller la clé du compte Photoroom dans `.env.local`, ligne `PHOTOROOM_API_KEY`, et dans les réglages de Vercel pour le site en ligne. Sans clé, tout fonctionne mais sans mise en situation.
- **Coût** : chaque image générée est facturée 0,10 $. Au-delà de 40 dépôts reçus dans la journée, la génération automatique s'arrête d'elle-même ; elle reste possible à la main depuis la page du dépôt.
- **Essais gratuits** : préfixer la clé par `sandbox_` donne 1 000 images gratuites par mois (100 par jour), avec un filigrane.
- **Décors** : neuf pièces sont décrites dans `src/lib/miseEnSituation.ts`, avec un décor proposé selon la sous-catégorie ou l'univers. Elles ne doivent jamais nommer l'objet, et la réécriture automatique du texte reste désactivée : sinon le service invente des objets dans la pièce.
- **Taille de l'objet** : elle est calculée d'après ses dimensions réelles, dans les limites de chaque type de présentation.
- **Limite** : l'image finale fait 1600 × 2000 pixels, mais la netteté de l'objet dépend de la photo reçue. Les photos de moins d'un million de pixels sont agrandies automatiquement.
- **Contrôle** : l'objet reste vu sous l'angle de la photo d'origine, et une image peut contenir un élément indésirable. Chaque image se vérifie donc avant publication.

## Ce qui est encore factice

- **Tout le contenu** (objets, prix, marchands, téléphone, WhatsApp, e-mail) vient de la maquette et est fictif.
- **Seule la commode Louis XV a des photos et un texte complet** ; les autres fiches affichent « Photo à venir ».
- **Les demandes et les dépôts arrivent dans les tables `demandes` et `depots`**, sans e-mail d'alerte pour l'instant.
- **La plupart des liens du pied de page** n'ont pas encore de page.
- **Les promesses de livraison faites aux acheteurs** (transporteur spécialisé, livraison incluse, retour à notre charge) datent de la maquette et ne correspondent plus à l'expédition par le professionnel.
- **Le site demande aux moteurs de recherche de ne pas le référencer** (réglage dans `src/app/layout.tsx`), à retirer au lancement.

## Organisation du code

| Dossier | Rôle |
|---|---|
| `src/app/` | Les pages : accueil, `univers/[slug]`, `objets/[slug]`, `recherche`, `favoris`, `vendre`, `espace-professionnel` |
| `src/app/actions.ts` | L'enregistrement des demandes des visiteurs |
| `src/app/espace-professionnel/actions.ts` | L'enregistrement des objets déposés par les professionnels |
| `src/app/admin/` | L'espace privé : connexion, liste des dépôts, publication |
| `src/proxy.ts` | Le maintien de la connexion à l'espace privé |
| `src/app/globals.css` | Le design system : couleurs, polices, espacements |
| `src/components/` | Les briques réutilisées : en-tête, pied de page, carte objet, boutons… |
| `src/lib/` | La lecture du catalogue, les filtres, le tri, la recherche, les favoris |
| `src/data/` | Le catalogue de démonstration et les coordonnées du site |
| `supabase/` | La structure de la base (`schema.sql`) et le fichier à coller dans Supabase (`installation.sql`) |
| `public/images/` | Logo, visuel d'accueil et photos |
| `Troovante/` | L'export d'origine de Claude Design, gardé comme référence visuelle |

## Commandes utiles

```bash
npm run build
```

Vérifie que le site complet se construit sans erreur (à lancer avant une mise en ligne).

```bash
npm run lint
```

Contrôle la qualité du code.

```bash
npm run sql
```

Régénère `supabase/installation.sql` après une modification de `supabase/schema.sql` ou de `src/data/demo.ts`.
