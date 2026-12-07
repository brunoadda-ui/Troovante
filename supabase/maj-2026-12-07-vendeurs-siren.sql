-- =====================================================================
-- TROOVANTE — mise à jour du 7 décembre 2026 : SIREN et justificatifs URSSAF
-- des professionnels, et validation des comptes par TROOVANTE.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Les vendeurs déjà inscrits restent ouverts.
-- =====================================================================

-- L'entreprise du vendeur, lue dans l'annuaire officiel à l'inscription.
alter table public.vendeurs add column if not exists siren text;
alter table public.vendeurs add column if not exists siret text;
alter table public.vendeurs add column if not exists raison_sociale text;
alter table public.vendeurs add column if not exists adresse_entreprise text;
alter table public.vendeurs add column if not exists dirigeant text;

-- Emplacement des justificatifs URSSAF dans le stockage privé « justificatifs ».
alter table public.vendeurs add column if not exists justificatif_vigilance text;
alter table public.vendeurs add column if not exists justificatif_affiliation text;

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
