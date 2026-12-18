-- =====================================================================
-- TROOVANTE — mise à jour du 18 décembre 2026 : adresse publique de la
-- boutique, saisie par le vendeur dans ses réglages et affichée sous la
-- fiche de ses objets et sur sa page boutique.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Adresse de la galerie ou de l'atelier, visible de tous (facultative).
alter table public.marchands add column if not exists adresse text;
