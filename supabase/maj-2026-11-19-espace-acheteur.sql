-- =====================================================================
-- TROOVANTE — mise à jour du 19 novembre 2026 : l'espace acheteur
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Ne touche ni au catalogue ni aux vendeurs.
-- =====================================================================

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

-- Une demande d'achat ou une question est désormais rattachée au compte de l'acheteur.
alter table public.demandes add column if not exists acheteur_id uuid references public.acheteurs (id) on delete set null;
create index if not exists demandes_acheteur_idx on public.demandes (acheteur_id, created_at desc);

-- ---------- Droits d'accès ----------
-- Ces tables ne sont lisibles que par le serveur du site (clé secrète),
-- après qu'il a vérifié qui est connecté. Aucune règle publique.
alter table public.acheteurs enable row level security;
alter table public.favoris   enable row level security;
grant all on public.acheteurs, public.favoris to service_role;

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
