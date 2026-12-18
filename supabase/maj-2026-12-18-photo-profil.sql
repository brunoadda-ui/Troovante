-- =====================================================================
-- TROOVANTE — mise à jour du 18 décembre 2026 (2) : photo de profil de la
-- boutique, envoyée par le vendeur dans ses réglages et affichée sur la
-- carte du marchand (fiche des objets) et sur sa page boutique.
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Adresse publique de la photo (rangée dans le stockage public « photos »).
alter table public.marchands add column if not exists photo text;
