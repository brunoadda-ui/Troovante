/**
 * Site internet et compte Instagram d'une boutique, saisis librement par le
 * vendeur (inscription ou réglages) puis affichés à tous : on les remet en
 * forme ici, et on refuse ce qui ne ferait pas un lien sûr.
 */

type Lecture = { ok: true; valeur: string | null } | { ok: false; message: string };

const SITE_INVALIDE = "Cette adresse de site internet ne semble pas valide. Exemple : www.maboutique.fr";
const INSTAGRAM_INVALIDE = "Ce compte Instagram ne semble pas valide. Exemple : @maboutique";

/** Pages d'Instagram qui ne sont pas des comptes : lien vers une publication, une story, etc. */
const PAGES_INSTAGRAM = new Set(["p", "reel", "reels", "tv", "stories", "explore", "accounts", "direct", "share"]);

function lireAdresse(saisie: string): URL | undefined {
  try {
    return new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(saisie) ? saisie : `https://${saisie}`);
  } catch {
    return undefined;
  }
}

/** « maboutique.fr » devient « https://maboutique.fr » ; seuls http et https sont acceptés. */
export function lireSiteInternet(saisie: string): Lecture {
  const texte = saisie.trim();
  if (!texte) return { ok: true, valeur: null };
  const url = /\s/.test(texte) ? undefined : lireAdresse(texte);
  if (
    !url ||
    !/^https?:$/.test(url.protocol) ||
    url.username ||
    url.password ||
    !/^([a-z\d-]+\.)+[a-z][a-z\d-]+$/i.test(url.hostname)
  ) {
    return { ok: false, message: SITE_INVALIDE };
  }
  return { ok: true, valeur: url.href.replace(/\/$/, "") };
}

/** « @maboutique », « maboutique » ou le lien du profil : on ne garde que le nom du compte. */
export function lireInstagram(saisie: string): Lecture {
  let compte = saisie.trim();
  if (!compte) return { ok: true, valeur: null };
  if (/instagram\.com/i.test(compte)) {
    const url = lireAdresse(compte);
    if (!url || !/^(www\.|m\.)?instagram\.com$/i.test(url.hostname)) return { ok: false, message: INSTAGRAM_INVALIDE };
    compte = url.pathname.split("/")[1] ?? "";
    if (PAGES_INSTAGRAM.has(compte.toLowerCase())) return { ok: false, message: INSTAGRAM_INVALIDE };
  }
  compte = compte.replace(/^@\s*/, "").toLowerCase();
  // Règle d'Instagram : 30 caractères au plus, lettres, chiffres, points et tirets bas.
  return /^[a-z\d._]{1,30}$/.test(compte) ? { ok: true, valeur: compte } : { ok: false, message: INSTAGRAM_INVALIDE };
}

/** Ce que lit le visiteur : « maboutique.fr », sans « https://www. ». */
export const texteSite = (adresse: string) => adresse.replace(/^https?:\/\/(www\.)?/i, "");

export const lienInstagram = (compte: string) => `https://www.instagram.com/${compte}/`;

/** Les colonnes manquent tant que supabase/maj-2026-12-19-site-instagram.sql n'a pas été collé. */
export const sansColonnesLiens = (message: string) => /column/i.test(message) && /site_internet|instagram/i.test(message);
