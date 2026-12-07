import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ACHETEUR, COOKIE_VENDEUR, cleSupabase, urlSupabase } from "@/lib/supabase";

/** Pages qui lisent à la fois la session vendeur et la session acheteur (le petit bonhomme). */
const LES_DEUX_SESSIONS = ["/connexion", "/api/compte"];

/**
 * Prolonge la session de la personne connectée : à l'espace privé (/admin), à
 * l'espace vendeur (/espace-professionnel), aux deux espaces sur la page du
 * petit bonhomme, ou, partout ailleurs, à son compte acheteur. La connexion
 * Supabase expire au bout d'une heure, et seul ce fichier peut renouveler ses
 * cookies pendant l'affichage d'une page. Il ne décide pas qui a le droit
 * d'entrer : ce contrôle est fait dans chaque page et chaque action (auth.ts,
 * authVendeur.ts, authAcheteur.ts).
 */
export async function proxy(requete: NextRequest) {
  let reponse = NextResponse.next({ request: requete });
  if (!urlSupabase || !cleSupabase) return reponse;

  const chemin = requete.nextUrl.pathname;
  // `undefined` : le cookie par défaut, celui de l'espace privé.
  const nomsCookies: (string | undefined)[] = chemin.startsWith("/admin")
    ? [undefined]
    : chemin.startsWith("/espace-professionnel")
      ? [COOKIE_VENDEUR]
      : LES_DEUX_SESSIONS.includes(chemin)
        ? [COOKIE_VENDEUR, COOKIE_ACHETEUR]
        : [COOKIE_ACHETEUR];

  for (const nomCookie of nomsCookies) {
    // Hors espace privé, sans cookie de session il n'y a rien à prolonger : on ne dérange pas Supabase.
    if (nomCookie && !requete.cookies.getAll().some((c) => c.name.startsWith(nomCookie))) continue;

    const session = createServerClient(urlSupabase, cleSupabase, {
      ...(nomCookie ? { cookieOptions: { name: nomCookie } } : {}),
      cookies: {
        getAll: () => requete.cookies.getAll(),
        setAll: (aPoser) => {
          for (const { name, value } of aPoser) requete.cookies.set(name, value);
          // Nouvelle réponse : on y reporte les cookies déjà renouvelés pour l'autre session.
          const dejaPoses = reponse.cookies.getAll();
          reponse = NextResponse.next({ request: requete });
          for (const cookie of dejaPoses) reponse.cookies.set(cookie);
          for (const { name, value, options } of aPoser) reponse.cookies.set(name, value, options);
        },
      },
    });

    await session.auth.getUser();
  }
  return reponse;
}

export const config = {
  // Toutes les pages, sauf les fichiers du site (scripts, images, polices…).
  matcher: ["/((?!_next/static|_next/image|images/|favicon\\.ico|.*\\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|txt|xml)$).*)"],
};
