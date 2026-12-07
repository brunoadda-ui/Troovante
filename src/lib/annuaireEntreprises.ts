import "server-only";

/**
 * Recherche d'une entreprise dans l'annuaire officiel de l'État
 * (« Recherche d'entreprises », https://recherche-entreprises.api.gouv.fr) :
 * gratuit, sans clé ni inscription. On y retrouve, à partir d'un SIREN
 * (9 chiffres) ou d'un SIRET (14 chiffres), le nom de la société, son adresse
 * et ses dirigeants.
 */

export type Entreprise = {
  siren: string;
  /** Présent quand le vendeur a saisi un SIRET (un établissement précis). */
  siret?: string;
  nom: string;
  adresse: string;
  /** « Prénom NOM (qualité) », ou le nom de la société qui dirige. */
  dirigeant?: string;
};

export type ResultatRecherche = { ok: true; entreprise: Entreprise } | { ok: false; message: string };

const ADRESSE_API = "https://recherche-entreprises.api.gouv.fr/search";

const INTROUVABLE = "Ce numéro ne correspond à aucune entreprise. Vérifiez votre SIREN ou votre SIRET.";
const FERMEE = "Cette entreprise (ou cet établissement) est fermée d’après l’annuaire officiel.";
const INDISPONIBLE = "L’annuaire officiel des entreprises ne répond pas. Réessayez dans un instant.";

/** « 356 000 000 » → « 356000000 ». */
export const chiffresSeuls = (numero: string) => numero.replace(/[\s.\-]/g, "");

/**
 * Clé de Luhn : le contrôle officiel des numéros SIREN et SIRET. Évite
 * d'interroger l'annuaire pour une simple faute de frappe.
 */
function cleValide(numero: string): boolean {
  let somme = 0;
  for (let i = 0; i < numero.length; i++) {
    let chiffre = Number(numero[numero.length - 1 - i]);
    if (i % 2 === 1) {
      chiffre *= 2;
      if (chiffre > 9) chiffre -= 9;
    }
    somme += chiffre;
  }
  return somme % 10 === 0;
}

/** Contrôle le format, sans interroger l'annuaire. Renvoie un message d'erreur, ou `undefined`. */
export function erreurFormat(numero: string): string | undefined {
  if (!/^\d+$/.test(numero) || (numero.length !== 9 && numero.length !== 14)) {
    return "Le SIREN compte 9 chiffres, le SIRET 14.";
  }
  // La Poste a des SIRET hors règle de Luhn : on la laisse passer.
  if (!cleValide(numero) && !numero.startsWith("356000000")) {
    return "Ce numéro ne semble pas valide : vérifiez qu’aucun chiffre n’a été inversé.";
  }
  return undefined;
}

type Dirigeant = {
  nom?: string | null;
  prenoms?: string | null;
  denomination?: string | null;
  qualite?: string | null;
  type_dirigeant?: string | null;
};

type Etablissement = {
  siret?: string;
  adresse?: string | null;
  etat_administratif?: string | null;
};

type Resultat = {
  siren: string;
  nom_complet?: string | null;
  nom_raison_sociale?: string | null;
  etat_administratif?: string | null;
  siege?: Etablissement | null;
  dirigeants?: Dirigeant[] | null;
  matching_etablissements?: Etablissement[] | null;
};

/** « JEAN PIERRE » → « Jean Pierre ». */
const capitaliser = (texte: string) =>
  texte.toLocaleLowerCase("fr-FR").replace(/(^|[\s'-])(\p{L})/gu, (_, avant: string, lettre: string) => avant + lettre.toLocaleUpperCase("fr-FR"));

function formaterDirigeant(dirigeants: Dirigeant[] | null | undefined): string | undefined {
  if (!dirigeants?.length) return undefined;
  // Les représentants légaux d'abord (président, gérant…), puis les autres.
  const principal =
    dirigeants.find((d) => d.qualite && /pr[ée]sident|g[ée]rant|directeur g[ée]n[ée]ral/i.test(d.qualite)) ?? dirigeants[0];
  const qui =
    principal.type_dirigeant === "personne morale"
      ? principal.denomination?.trim()
      : [principal.prenoms && capitaliser(principal.prenoms.split(",")[0].trim()), principal.nom?.trim()].filter(Boolean).join(" ");
  if (!qui) return undefined;
  const qualite = principal.qualite && principal.qualite !== "Autre" ? ` (${principal.qualite})` : "";
  return `${qui}${qualite}`;
}

/** Interroge l'annuaire officiel. Le numéro doit déjà être réduit à ses chiffres. */
export async function rechercherEntreprise(numero: string): Promise<ResultatRecherche> {
  const format = erreurFormat(numero);
  if (format) return { ok: false, message: format };

  let resultats: Resultat[];
  try {
    const adresse = `${ADRESSE_API}?q=${numero}&page=1&per_page=1`;
    const reponse = await fetch(adresse, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!reponse.ok) {
      console.error(`Annuaire des entreprises : réponse ${reponse.status}`);
      return { ok: false, message: INDISPONIBLE };
    }
    resultats = ((await reponse.json()) as { results?: Resultat[] }).results ?? [];
  } catch (probleme) {
    console.error("Annuaire des entreprises injoignable :", probleme);
    return { ok: false, message: INDISPONIBLE };
  }

  const siren = numero.slice(0, 9);
  const trouve = resultats.find((r) => r.siren === siren);
  if (!trouve) return { ok: false, message: INTROUVABLE };
  if (trouve.etat_administratif && trouve.etat_administratif !== "A") return { ok: false, message: FERMEE };

  let etablissement = trouve.siege ?? undefined;
  if (numero.length === 14) {
    etablissement = trouve.matching_etablissements?.find((e) => e.siret === numero);
    if (!etablissement) return { ok: false, message: INTROUVABLE };
    if (etablissement.etat_administratif && etablissement.etat_administratif !== "A") return { ok: false, message: FERMEE };
  }

  const nom = (trouve.nom_complet || trouve.nom_raison_sociale || "").trim();
  if (!nom) return { ok: false, message: INTROUVABLE };

  return {
    ok: true,
    entreprise: {
      siren,
      siret: numero.length === 14 ? numero : undefined,
      nom,
      adresse: etablissement?.adresse?.trim() || "Adresse non diffusée",
      dirigeant: formaterDirigeant(trouve.dirigeants),
    },
  };
}
