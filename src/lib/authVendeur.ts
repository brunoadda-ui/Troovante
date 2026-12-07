import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { LIEN_CONNEXION_VENDEUR, LIEN_ESPACE_VENDEUR } from "./liensVendeur";
import { COOKIE_VENDEUR, cleSupabase, urlSupabase } from "./supabase";
import { supabaseAdminConfigure } from "./supabaseAdmin";
import { vendeurDuCompte, type Vendeur } from "./vendeurs";

/**
 * Connexion à l'espace vendeur : e-mail + code d'accès personnel (le mot de
 * passe du compte Supabase du vendeur). La session est gardée dans un cookie
 * distinct de celui de l'espace privé : on peut être connecté aux deux.
 */

export { LIEN_CONNEXION_VENDEUR, LIEN_ESPACE_VENDEUR };

export const connexionVendeurConfiguree = Boolean(urlSupabase && cleSupabase && supabaseAdminConfigure);

export async function clientSessionVendeur() {
  if (!urlSupabase || !cleSupabase) {
    throw new Error("Supabase n'est pas configuré : renseigner .env.local (voir .env.example).");
  }
  const magasin = await cookies();
  return createServerClient(urlSupabase, cleSupabase, {
    cookieOptions: { name: COOKIE_VENDEUR },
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
 * Le vendeur connecté, s'il existe et que son compte est actif et validé ; sinon `null`.
 * L'identité est revérifiée auprès de Supabase, une fois par page.
 */
export const vendeurConnecte = cache(async (): Promise<Vendeur | null> => {
  if (!connexionVendeurConfiguree) return null;
  // Pas de cookie de session : inutile d'interroger Supabase.
  const magasin = await cookies();
  if (!magasin.getAll().some((c) => c.name.startsWith(COOKIE_VENDEUR))) return null;
  const session = await clientSessionVendeur();
  const { data, error } = await session.auth.getUser();
  if (error || !data.user) return null;
  const vendeur = await vendeurDuCompte(data.user.id);
  // Un compte en attente de validation (ou refusé) n'ouvre pas l'espace vendeur.
  return vendeur?.actif && vendeur.validation === "validee" ? vendeur : null;
});

/** À appeler en tête de chaque page et de chaque action de l'espace vendeur. */
export async function exigerVendeur(): Promise<Vendeur> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) redirect(LIEN_CONNEXION_VENDEUR);
  return vendeur;
}
