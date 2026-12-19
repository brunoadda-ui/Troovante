-- =====================================================================
-- TROOVANTE — mise à jour du 19 décembre 2026 : site internet et compte
-- Instagram de la boutique, saisis à l'inscription ou dans les réglages et
-- affichés sur la carte du marchand (fiche des objets) et sa page boutique.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Visibles de tous et facultatifs.
alter table public.marchands add column if not exists site_internet text;
alter table public.marchands add column if not exists instagram text;
