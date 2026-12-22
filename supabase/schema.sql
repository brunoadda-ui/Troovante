-- =====================================================================
-- TROOVANTE — structure de la base de données
-- Peut être relancé sans risque : rien n'est effacé ni dupliqué.
-- =====================================================================

-- ---------- Les univers (Mobilier, Luminaires…) ----------
create table if not exists public.univers (
  slug        text primary key,
  nom         text not null,
  titre       text not null,
  accroche    text not null default '',
  intro       text not null default '',
  image       text,
  -- [{ "label": "Commode", "groupe": "categories", "option": "Commode", "image": "…" }]
  tuiles      jsonb not null default '[]',
  -- [{ "label": "Époque", "options": ["XVIIIe siècle", "XIXe siècle"] }]
  filtres     jsonb not null default '[]',
  position    integer not null default 0
);

-- ---------- Les marchands (informations publiques uniquement) ----------
create table if not exists public.marchands (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  nom           text not null,
  ville         text,
  region        text,
  presentation  text,
  created_at    timestamptz not null default now()
);

-- ---------- Les objets ----------
create table if not exists public.objets (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  univers_slug  text not null references public.univers (slug) on update cascade,
  marchand_id   uuid references public.marchands (id) on delete set null,
  nom           text not null,
  nom_court     text,
  origine       text not null default '',
  signature     text,
  prix          integer not null check (prix >= 0),
  -- brouillon → en_validation → publie → vendu (ou refuse, ou retire par son vendeur)
  statut        text not null default 'brouillon'
                check (statut in ('brouillon', 'en_validation', 'publie', 'vendu', 'refuse', 'retire')),
  -- { "categories": ["Commode"], "epoque": ["XVIIIe siècle"] }
  attributs     jsonb not null default '{}',
  -- [{ "src": "…", "alt": "…" }] — la première photo est la photo principale
  photos        jsonb not null default '[]',
  histoire      text,
  dimensions    text,
  etat          text,
  livraison     text,
  publie_le     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Statut « retire » (objet retiré de la vente par son vendeur) : complète une base déjà installée.
alter table public.objets drop constraint if exists objets_statut_check;
alter table public.objets add constraint objets_statut_check
  check (statut in ('brouillon', 'en_validation', 'publie', 'vendu', 'refuse', 'retire'));

create index if not exists objets_univers_idx on public.objets (univers_slug);
create index if not exists objets_marchand_idx on public.objets (marchand_id);
create index if not exists objets_publication_idx on public.objets (statut, publie_le desc);

-- ---------- Les demandes des visiteurs (achat, question, rappel) ----------
create table if not exists public.demandes (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('achat', 'question', 'rappel')),
  objet_id    uuid references public.objets (id) on delete set null,
  objet_nom   text,
  prenom      text not null,
  email       text,
  telephone   text,
  message     text,
  -- nouvelle → traitee
  statut      text not null default 'nouvelle' check (statut in ('nouvelle', 'traitee')),
  created_at  timestamptz not null default now()
);

-- ---------- Les objets déposés par les professionnels (Espace professionnel) ----------
-- Table privée : elle contient les coordonnées du professionnel. Un dépôt ne
-- devient un objet du catalogue qu'après validation par TROOVANTE.
create table if not exists public.depots (
  id                uuid primary key default gen_random_uuid(),
  -- Le professionnel (jamais affiché sur le site)
  profil            text not null check (profil in ('marchand', 'createur')),
  nom               text not null,
  societe           text,
  email             text not null,
  telephone         text not null,
  ville             text,
  -- L'objet, tel que décrit par le professionnel
  titre             text not null,
  univers_slug      text references public.univers (slug) on update cascade on delete set null,
  -- Sous-catégorie et autres listes choisies dans le formulaire : { "categories": ["Commode"], "epoque": [...] }
  attributs         jsonb not null default '{}',
  description       text not null,
  origine           text not null,
  signature         text,
  etat              text not null,
  hauteur_cm        numeric(7, 1) not null check (hauteur_cm > 0),
  largeur_cm        numeric(7, 1) not null check (largeur_cm > 0),
  profondeur_cm     numeric(7, 1) check (profondeur_cm > 0),
  poids_kg          numeric(7, 1) check (poids_kg > 0),
  prix_souhaite     integer not null check (prix_souhaite > 0),
  -- Ancien engagement d'exclusivité, abandonné le 2026-11-10 (gardé pour les anciens dépôts)
  exclusivite       boolean not null default false,
  -- Photos reçues : chemins dans l'espace de stockage privé « depots »
  photos_origine    jsonb not null default '[]',
  -- Mises en situation générées par IA : chemins dans le même espace privé
  photos_situation  jsonb not null default '[]',
  ia_statut         text not null default 'en_attente'
                    check (ia_statut in ('en_attente', 'en_cours', 'terminee', 'echec')),
  ia_erreur         text,
  -- Suivi par TROOVANTE : nouveau → publie (ou refuse)
  statut            text not null default 'nouveau' check (statut in ('nouveau', 'publie', 'refuse')),
  objet_id          uuid references public.objets (id) on delete set null,
  note_interne      text,
  created_at        timestamptz not null default now()
);

-- Colonnes ajoutées après la création de la table : complète une base déjà installée.
alter table public.depots add column if not exists attributs jsonb not null default '{}';

create index if not exists depots_suivi_idx on public.depots (statut, created_at desc);

-- L'exclusivité n'est plus demandée aux professionnels.
alter table public.depots drop constraint if exists depots_exclusivite_check;
alter table public.depots alter column exclusivite set default false;

-- Un marchand « masqué » (vendeur désactivé ou compte de test) n'a plus d'objet visible sur le site.
alter table public.marchands add column if not exists masque boolean not null default false;

-- Adresse publique de la boutique, saisie par le vendeur (mise à jour du 18 décembre 2026).
alter table public.marchands add column if not exists adresse text;

-- Photo de profil de la boutique, envoyée par le vendeur (mise à jour du 18 décembre 2026).
alter table public.marchands add column if not exists photo text;

-- Téléphone et e-mail publics de la boutique, saisis par le vendeur (mise à jour du 19 décembre 2026).
alter table public.marchands add column if not exists telephone text;
alter table public.marchands add column if not exists email text;

-- Site internet et compte Instagram de la boutique, saisis par le vendeur (mise à jour du 19 décembre 2026).
alter table public.marchands add column if not exists site_internet text;
alter table public.marchands add column if not exists instagram text;

-- ---------- Les vendeurs (comptes de l'espace vendeur) ----------
-- Table privée. Un vendeur se connecte avec son e-mail et un code d'accès
-- personnel, créé par TROOVANTE : c'est le mot de passe de son compte
-- Supabase (Authentication → Users), jamais conservé en clair ici.
create table if not exists public.vendeurs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid unique references auth.users (id) on delete set null,
  -- Son nom public sur le site (fiches des objets, page boutique)
  marchand_id       uuid unique references public.marchands (id) on delete set null,
  profil            text not null check (profil in ('marchand', 'createur')),
  nom               text not null,
  societe           text,
  email             text not null unique,
  telephone         text not null,
  ville             text,
  -- Tickets restants : un ticket est décompté à la publication de chaque objet
  tickets           integer not null default 0 check (tickets >= 0),
  -- Compte de test : tickets illimités, objets invisibles du public
  compte_test       boolean not null default false,
  actif             boolean not null default true,
  note_interne      text,
  code_cree_le      timestamptz,
  created_at        timestamptz not null default now()
);

-- SIREN, justificatif et validation des comptes (mise à jour du 7 décembre 2026)
-- L'entreprise du vendeur, lue dans l'annuaire officiel à l'inscription.
alter table public.vendeurs add column if not exists siren text;
alter table public.vendeurs add column if not exists siret text;
alter table public.vendeurs add column if not exists raison_sociale text;
alter table public.vendeurs add column if not exists adresse_entreprise text;
alter table public.vendeurs add column if not exists dirigeant text;

-- Emplacement des justificatifs URSSAF dans le stockage privé « justificatifs ».
alter table public.vendeurs add column if not exists justificatif_vigilance text;
alter table public.vendeurs add column if not exists justificatif_affiliation text;
alter table public.vendeurs add column if not exists justificatif_kbis text;

-- Un compte créé depuis le site attend la validation de TROOVANTE.
-- Les comptes existants sont considérés comme validés.
alter table public.vendeurs add column if not exists validation text not null default 'validee';
alter table public.vendeurs drop constraint if exists vendeurs_validation_check;
alter table public.vendeurs add constraint vendeurs_validation_check
  check (validation in ('en_attente', 'validee', 'refusee'));
alter table public.vendeurs add column if not exists validation_le timestamptz;

-- Le stockage privé des justificatifs : PDF ou photo, 10 Mo au plus.
-- Seul le serveur du site (clé secrète) peut les lire.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('justificatifs', 'justificatifs', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Prénom du contact, distinct du nom (18 décembre 2026).
alter table public.vendeurs add column if not exists prenom text;

alter table public.depots add column if not exists vendeur_id uuid references public.vendeurs (id) on delete set null;

-- Le vendeur a coché « Mise en situation » au dépôt (18 décembre 2026).
alter table public.depots add column if not exists mise_en_situation_demandee boolean not null default false;
create index if not exists depots_vendeur_idx on public.depots (vendeur_id, statut);

-- ---------- L'historique des tickets de chaque vendeur ----------
create table if not exists public.tickets_mouvements (
  id          uuid primary key default gen_random_uuid(),
  vendeur_id  uuid not null references public.vendeurs (id) on delete cascade,
  -- + pour un ajout, − pour un retrait
  quantite    integer not null check (quantite <> 0),
  -- offert : ajouté par TROOVANTE ; publication : décompté à la mise en ligne d'un objet ; correction : retiré à la main
  motif       text not null check (motif in ('offert', 'publication', 'correction')),
  depot_id    uuid references public.depots (id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);

create index if not exists tickets_mouvements_vendeur_idx on public.tickets_mouvements (vendeur_id, created_at desc);

-- Ajoute (ou retire) des tickets et note le mouvement, en une seule opération.
-- Refuse de passer sous zéro (règle « tickets >= 0 » de la table vendeurs).
create or replace function public.mouvement_tickets(
  p_vendeur uuid,
  p_quantite integer,
  p_motif text,
  p_depot uuid default null,
  p_note text default null
) returns integer
language plpgsql
set search_path = public
as $$
declare
  solde integer;
begin
  update public.vendeurs set tickets = tickets + p_quantite where id = p_vendeur returning tickets into solde;
  if not found then
    raise exception 'Vendeur introuvable';
  end if;
  insert into public.tickets_mouvements (vendeur_id, quantite, motif, depot_id, note)
  values (p_vendeur, p_quantite, p_motif, p_depot, p_note);
  return solde;
end;
$$;

revoke all on function public.mouvement_tickets(uuid, integer, text, uuid, text) from public, anon, authenticated;

-- ---------- Les acheteurs (comptes de l'espace acheteur) ----------
-- Table privée. Un acheteur crée lui-même son compte (e-mail + mot de passe,
-- dans Supabase Authentication → Users) ; ses coordonnées sont rangées ici.
create table if not exists public.acheteurs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid unique references auth.users (id) on delete cascade,
  prenom            text not null,
  nom               text not null,
  email             text not null unique,
  telephone         text,
  -- Acheteur professionnel (décorateur, architecte d'intérieur, marchand…)
  professionnel     boolean not null default false,
  societe           text,
  siret             text,
  -- Adresse de livraison (France seulement)
  adresse           text,
  complement        text,
  code_postal       text,
  ville             text,
  actif             boolean not null default true,
  -- Vrai une fois l'adresse e-mail confirmée par un lien (envoi d'e-mails à venir)
  email_verifie     boolean not null default false,
  cgu_acceptees_le  timestamptz,
  created_at        timestamptz not null default now()
);

-- ---------- Les favoris des acheteurs connectés ----------
create table if not exists public.favoris (
  acheteur_id  uuid not null references public.acheteurs (id) on delete cascade,
  objet_slug   text not null,
  created_at   timestamptz not null default now(),
  primary key (acheteur_id, objet_slug)
);

create index if not exists favoris_objet_idx on public.favoris (objet_slug);

-- ---------- Les favoris des visiteurs sans compte (compteur des fiches) ----------
-- Un visiteur est représenté par un numéro tiré au hasard dans son navigateur :
-- ni nom, ni e-mail, ni adresse IP. Les favoris d'un objet supprimé partent avec lui.
create table if not exists public.favoris_visiteurs (
  visiteur_id  uuid not null,
  objet_slug   text not null references public.objets (slug) on update cascade on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (visiteur_id, objet_slug)
);

create index if not exists favoris_visiteurs_objet_idx on public.favoris_visiteurs (objet_slug);

-- Table lisible seulement par le serveur du site (clé secrète). Aucune règle publique.
alter table public.favoris_visiteurs enable row level security;
grant all on public.favoris_visiteurs to service_role;

-- Une demande d'achat ou une question est désormais rattachée au compte de l'acheteur.
alter table public.demandes add column if not exists acheteur_id uuid references public.acheteurs (id) on delete set null;
create index if not exists demandes_acheteur_idx on public.demandes (acheteur_id, created_at desc);

-- ---------- Le stockage des photos ----------
-- « depots » : privé, photos telles qu'envoyées par les professionnels.
-- « photos » : public, images des objets publiés sur le site.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('depots', 'depots', false, 15728640, array['image/jpeg', 'image/png', 'image/webp']),
  ('photos', 'photos', true, 15728640, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- =====================================================================
-- Droits d'accès : le site (visiteur anonyme) ne peut que
--  - lire les univers, les marchands et les objets publiés ;
--  - déposer une demande, sans jamais pouvoir relire celles des autres.
-- Les dépôts des professionnels ne sont accessibles qu'au serveur du site,
-- qui utilise la clé secrète.
-- =====================================================================

alter table public.univers   enable row level security;
alter table public.marchands enable row level security;
alter table public.objets    enable row level security;
alter table public.demandes  enable row level security;
alter table public.depots    enable row level security;
alter table public.vendeurs  enable row level security;
alter table public.tickets_mouvements enable row level security;
alter table public.acheteurs enable row level security;
alter table public.favoris   enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select on public.univers, public.marchands, public.objets to anon, authenticated;
grant insert on public.demandes to anon, authenticated;
grant all on public.univers, public.marchands, public.objets, public.demandes, public.depots,
  public.vendeurs, public.tickets_mouvements, public.acheteurs, public.favoris to service_role;
grant execute on function public.mouvement_tickets(uuid, integer, text, uuid, text) to service_role;

-- Les objets d'un marchand masqué ne sont plus visibles : la règle est réécrite à chaque installation.
drop policy if exists "Lecture publique des objets publiés" on public.objets;
create policy "Lecture publique des objets publiés" on public.objets
  for select to anon, authenticated
  using (
    statut = 'publie'
    and not exists (select 1 from public.marchands m where m.id = objets.marchand_id and m.masque)
  );

-- Verrou supplémentaire : une règle « restrictive » s'ajoute à toutes les autres. Même si une
-- autre règle de lecture existe sur « objets », le public ne voit jamais un objet non publié
-- ou celui d'un marchand masqué.
drop policy if exists "Jamais d'objet masqué ou non publié" on public.objets;
create policy "Jamais d'objet masqué ou non publié" on public.objets
  as restrictive
  for select to anon, authenticated
  using (
    statut = 'publie'
    and not exists (select 1 from public.marchands m where m.id = objets.marchand_id and m.masque)
  );

-- Un visiteur sans compte ne peut déposer qu'une demande de rappel. Les achats et les questions
-- passent par le serveur du site, qui vérifie le compte acheteur. Règle réécrite à chaque installation.
drop policy if exists "Dépôt public des demandes" on public.demandes;
create policy "Dépôt public des demandes" on public.demandes
  for insert to anon, authenticated
  with check (statut = 'nouvelle' and type = 'rappel' and acheteur_id is null);

-- Verrou supplémentaire : une règle « restrictive » s'ajoute à toutes les autres. Même si une
-- autre règle d'ajout existe sur « demandes », le public ne peut déposer qu'une demande de rappel.
drop policy if exists "Jamais de demande d'achat sans compte" on public.demandes;
create policy "Jamais de demande d'achat sans compte" on public.demandes
  as restrictive
  for insert to anon, authenticated
  with check (statut = 'nouvelle' and type = 'rappel' and acheteur_id is null);

create index if not exists demandes_objet_idx on public.demandes (objet_id, created_at desc);

-- Chaque règle n'est créée que si elle n'existe pas déjà. Aucune règle n'est
-- écrite pour « depots », « vendeurs », « tickets_mouvements », « acheteurs » et
-- « favoris » : sans règle,
-- ces tables restent fermées aux visiteurs.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'Lecture publique des univers') then
    create policy "Lecture publique des univers" on public.univers
      for select to anon, authenticated using (true);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'Lecture publique des marchands') then
    create policy "Lecture publique des marchands" on public.marchands
      for select to anon, authenticated using (true);
  end if;

end $$;
