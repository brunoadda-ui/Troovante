import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { acheteurDuCompte, type Acheteur } from "./acheteurs";
import { lienConnexion } from "./liensAcheteur";
import { COOKIE_ACHETEUR, cleSupabase, urlSupabase } from "./supabase";
import { supabaseAdminConfigure } from "./supabaseAdmin";

/**
 * Connexion à l'espace acheteur : e-mail + mot de passe. La session est gardée
 * dans un cookie distinct de ceux de l'espace privé et de l'espace vendeur.
 */

export const connexionAcheteurConfiguree = Boolean(urlSupabase && cleSupabase && supabaseAdminConfigure);

/** Rôle inscrit dans chaque compte acheteur (Supabase, app_metadata). */
export const ROLE_ACHETEUR = "acheteur";

export async function clientSessionAcheteur() {
  if (!urlSupabase || !cleSupabase) {
    throw new Error("Supabase n'est pas configuré : renseigner .env.local (voir .env.example).");
  }
  const magasin = await cookies();
  return createServerClient(urlSupabase, cleSupabase, {
    cookieOptions: { name: COOKIE_ACHETEUR },
    cookies: {
      getAll: () => magasin.getAll(),
      setAll: (aPoser) => {
        try {
          for (const { name, value, options } of aPoser) magasin.set(name, value, options);
        } catch {
          // Pendant l'affichage d'une page, les cookies ne peuvent pas être modifiés :
          // c'est src/proxy.ts qui prolonge la session.
        }
      },
    },
  });
}

/**
 * L'acheteur connecté, s'il existe et que son compte est actif ; sinon `null`.
 * L'identité est revérifiée auprès de Supabase, une fois par page.
 */
export const acheteurConnecte = cache(async (): Promise<Acheteur | null> => {
  if (!connexionAcheteurConfiguree) return null;
  const magasin = await cookies();
  // Pas de cookie de session : inutile d'interroger Supabase.
  if (!magasin.getAll().some((c) => c.name.startsWith(COOKIE_ACHETEUR))) return null;

  const session = await clientSessionAcheteur();
  const { data, error } = await session.auth.getUser();
  if (error || !data.user) return null;
  const acheteur = await acheteurDuCompte(data.user.id);
  return acheteur?.actif ? acheteur : null;
});

/** À appeler en tête de chaque page et de chaque action de l'espace acheteur. */
export async function exigerAcheteur(retour = "/compte"): Promise<Acheteur> {
  const acheteur = await acheteurConnecte();
  if (!acheteur) redirect(lienConnexion(retour));
  return acheteur;
}
