import "server-only";
import { randomInt } from "node:crypto";

/**
 * Les codes d'accès des vendeurs, de la forme « TRV-7K4P-92QX ».
 * Les caractères qui se confondent à la lecture (0 et O, 1, I et L) sont exclus.
 */

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LONGUEUR = 8;

export function genererCode(): string {
  let brut = "";
  for (let i = 0; i < LONGUEUR; i++) brut += ALPHABET[randomInt(ALPHABET.length)];
  return `TRV-${brut.slice(0, 4)}-${brut.slice(4)}`;
}

/**
 * Remet en forme un code saisi par le vendeur : minuscules, espaces, tirets
 * oubliés ou préfixe « TRV » absent sont acceptés. Renvoie `undefined` si ce
 * n'est visiblement pas un code.
 */
export function normaliserCode(saisie: string): string | undefined {
  let brut = saisie.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (brut.length === LONGUEUR + 3 && brut.startsWith("TRV")) brut = brut.slice(3);
  if (brut.length !== LONGUEUR) return undefined;
  return `TRV-${brut.slice(0, 4)}-${brut.slice(4)}`;
}
