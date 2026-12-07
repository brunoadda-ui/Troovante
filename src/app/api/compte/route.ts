import { acheteurConnecte } from "@/lib/authAcheteur";
import { vendeurConnecte } from "@/lib/authVendeur";
import { favorisDe } from "@/lib/acheteurs";
import { initiales, nomPublic, phraseTickets, soldeTickets } from "@/lib/vendeurs";

/**
 * Dit au navigateur qui est connecté : l'acheteur (prénom et favoris) et, le
 * cas échéant, le vendeur (de quoi remplir son menu dans l'en-tête). Appelé
 * une fois par chargement de page.
 */
export const dynamic = "force-dynamic";

const SANS_CACHE = { "Cache-Control": "private, no-store" };

export type VendeurEnTete = { nom: string; email: string; initiales: string; tickets: string };

async function vendeurEnTete(): Promise<VendeurEnTete | undefined> {
  try {
    const vendeur = await vendeurConnecte();
    if (!vendeur) return undefined;
    const nom = nomPublic(vendeur);
    return { nom, email: vendeur.email, initiales: initiales(nom), tickets: phraseTickets(await soldeTickets(vendeur)) };
  } catch (probleme) {
    console.error("Lecture du compte vendeur impossible :", probleme);
    return undefined;
  }
}

export async function GET() {
  const vendeur = await vendeurEnTete();
  try {
    const acheteur = await acheteurConnecte();
    if (!acheteur) return Response.json({ connecte: false, vendeur }, { headers: SANS_CACHE });
    const favoris = await favorisDe(acheteur.id);
    return Response.json({ connecte: true, prenom: acheteur.prenom, favoris, vendeur }, { headers: SANS_CACHE });
  } catch (probleme) {
    console.error("Lecture du compte acheteur impossible :", probleme);
    return Response.json({ connecte: false, vendeur }, { headers: SANS_CACHE });
  }
}
