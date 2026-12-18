-- =====================================================================
-- TROOVANTE — mise à jour du 18 décembre 2026 : l'espace privé voit si
-- le vendeur a coché « Mise en situation de l'objet » en déposant.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Vrai si le vendeur a demandé une mise en situation au dépôt.
alter table public.depots add column if not exists mise_en_situation_demandee boolean not null default false;
