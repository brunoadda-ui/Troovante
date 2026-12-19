-- =====================================================================
-- TROOVANTE — mise à jour du 19 décembre 2026 : téléphone et e-mail
-- publics de la boutique, saisis par le vendeur dans ses réglages et
-- affichés sur la carte du marchand (fiche des objets) et sa page boutique.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Visibles de tous et facultatifs : distincts des coordonnées privées du compte (table vendeurs).
alter table public.marchands add column if not exists telephone text;
alter table public.marchands add column if not exists email text;
