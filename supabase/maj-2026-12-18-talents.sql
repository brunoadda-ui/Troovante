-- =====================================================================
-- TROOVANTE — mise à jour du 18 décembre 2026 (3) : menu « Talents ».
-- Le vendeur coche « Je suis un talent » dans ses réglages et choisit ses
-- spécialités (ex. Artisan d'art › Céramique) : sa boutique apparaît alors
-- dans les listes du menu Talents.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Spécialités du talent, sous la forme « artisan-d-art/ceramique ».
-- Liste vide : la boutique n'est pas un talent.
alter table public.marchands add column if not exists talents text[] not null default '{}';
