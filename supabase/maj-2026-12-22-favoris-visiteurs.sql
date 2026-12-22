-- TROOVANTE — 22 décembre 2026 : compter aussi les favoris des visiteurs sans compte acheteur.
-- À coller dans Supabase > SQL Editor, puis « Run ». Peut être relancé sans risque.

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

-- Le site voit la nouvelle table tout de suite.
notify pgrst, 'reload schema';
