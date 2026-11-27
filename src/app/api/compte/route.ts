import { acheteurConnecte } from "@/lib/authAcheteur";
import { favorisDe } from "@/lib/acheteurs";

/**
 * Dit au navigateur si un acheteur est connecté, avec son prénom et ses
 * favoris. Appelé une fois par chargement de page (en-tête, fiches objets).
 */
export const dynamic = "force-dynamic";

const SANS_CACHE = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const acheteur = await acheteurConnecte();
    if (!acheteur) return Response.json({ connecte: false }, { headers: SANS_CACHE });
    const favoris = await favorisDe(acheteur.id);
    return Response.json({ connecte: true, prenom: acheteur.prenom, favoris }, { headers: SANS_CACHE });
  } catch (probleme) {
    console.error("Lecture du compte acheteur impossible :", probleme);
    return Response.json({ connecte: false }, { headers: SANS_CACHE });
  }
}
