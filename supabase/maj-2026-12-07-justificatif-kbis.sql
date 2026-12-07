-- =====================================================================
-- TROOVANTE — mise à jour du 7 décembre 2026 : justificatif unique et
-- facultatif à l'adhésion (affiliation URSSAF, vigilance URSSAF ou Kbis).
-- À coller UNE FOIS dans l'éditeur SQL de Supabase, puis « Run ».
-- Peut être relancé sans risque. Rien n'est effacé.
-- =====================================================================

-- Emplacement de l'extrait Kbis dans le stockage privé « justificatifs ».
alter table public.vendeurs add column if not exists justificatif_kbis text;
