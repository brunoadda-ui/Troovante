-- =====================================================================
-- TROOVANTE — mise à jour du 19 décembre 2026 : ordre d'affichage des
-- objets dans la boutique, choisi par le vendeur dans « Vos objets ».
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- 1 = premier de la boutique. Vide = jamais classé : l'objet s'affiche avant les autres, du plus récent au plus ancien.
alter table public.objets add column if not exists rang_boutique integer;
