-- =====================================================================
-- TROOVANTE — mise à jour du 18 décembre 2026 : prénom et nom du
-- contact vendeur dans deux champs distincts (inscription et réglages).
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Prénom du contact. Les comptes existants gardent « Prénom Nom » dans
-- la colonne nom jusqu'à ce que le vendeur enregistre ses réglages.
alter table public.vendeurs add column if not exists prenom text;
