-- =====================================================================
-- TROOVANTE — complément du 19 novembre 2026 (espace acheteur)
-- À coller dans l'éditeur SQL de Supabase, puis « Run ». Peut être relancé sans risque.
-- =====================================================================

-- Verrou supplémentaire : une règle « restrictive » s'ajoute à toutes les autres. Même si une
-- autre règle d'ajout existe sur « demandes », le public ne peut déposer qu'une demande de rappel.
drop policy if exists "Jamais de demande d'achat sans compte" on public.demandes;
create policy "Jamais de demande d'achat sans compte" on public.demandes
  as restrictive
  for insert to anon, authenticated
  with check (statut = 'nouvelle' and type = 'rappel' and acheteur_id is null);
