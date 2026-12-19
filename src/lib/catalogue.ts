import { connection } from "next/server";
import { cache } from "react";
import { demoMarchands, demoObjets, demoUnivers } from "@/data/demo";
import { slugifier } from "./slug";
import { parRangBoutique } from "./ordreBoutique";
import { UNIVERS_CREATIONS, lireCreation, trouverSpecialite } from "./creation";
import { supabase, supabaseConfigure } from "./supabase";
import type { CarteObjet, Catalogue, Marchand, Objet, ObjetComplet, Univers } from "./types";

/**
 * Lecture du catalogue. Tant que Supabase n'est pas configuré, le site
 * affiche les données de démonstration ; ensuite, il lit la base.
 *
 * Tout le catalogue publié est chargé d'un coup, puis filtré et trié par le
 * serveur (voir filtres.ts). C'est simple et suffisant jusqu'à quelques
 * centaines d'objets ; au-delà, il faudra filtrer directement en base.
 */

type LigneUnivers = {
  slug: string;
  nom: string;
  titre: string;
  accroche: string;
  intro: string;
  image: string | null;
  tuiles: Univers["tuiles"] | null;
  filtres: { label: string; options: string[]; sousOptions?: Record<string, string[]> }[] | null;
};

type LigneMarchand = {
  id: string;
  slug: string;
  nom: string;
  ville: string | null;
  region: string | null;
  presentation: string | null;
  /** Absent tant que supabase/installation.sql n'a pas été relancé. */
  masque?: boolean | null;
  /** Absente tant que supabase/maj-2026-12-18-adresse-boutique.sql n'a pas été collé. */
  adresse?: string | null;
  /** Absente tant que supabase/maj-2026-12-18-photo-profil.sql n'a pas été collé. */
  photo?: string | null;
  /** Absente tant que supabase/maj-2026-12-18-talents.sql n'a pas été collé. */
  talents?: string[] | null;
  /** Absents tant que supabase/maj-2026-12-19-contact-boutique.sql n'a pas été collé. */
  telephone?: string | null;
  email?: string | null;
  /** Absents tant que supabase/maj-2026-12-19-site-instagram.sql n'a pas été collé. */
  site_internet?: string | null;
  instagram?: string | null;
};

/** Colonne inconnue (mise à jour SQL pas encore passée). */
const COLONNE_ABSENTE = new Set(["42703", "PGRST204"]);

/** Les marchands, avec leurs coordonnées publiques, leur photo et leurs talents si ces colonnes existent déjà en base. */
async function lireMarchands(base: ReturnType<typeof supabase>) {
  const colonnes = "id, slug, nom, ville, region, presentation, masque";
  for (const enPlus of [
    ", adresse, photo, talents, telephone, email, site_internet, instagram",
    ", adresse, photo, talents, telephone, email",
    ", adresse, photo, talents",
    ", adresse, photo",
    ", adresse",
  ]) {
    const lecture = await base.from("marchands").select(`${colonnes}${enPlus}`);
    if (!lecture.error || !COLONNE_ABSENTE.has(lecture.error.code)) return lecture;
  }
  return base.from("marchands").select(colonnes);
}

type LigneObjet = {
  id: string;
  slug: string;
  univers_slug: string;
  marchand_id: string | null;
  nom: string;
  nom_court: string | null;
  origine: string;
  signature: string | null;
  prix: number;
  attributs: Objet["attributs"] | null;
  photos: Objet["photos"] | null;
  histoire: string | null;
  dimensions: string | null;
  etat: string | null;
  livraison: string | null;
  publie_le: string | null;
  created_at: string;
  /** Absent tant que la mise à jour SQL du 19 décembre 2026 (ordre de la boutique) n'est pas passée. */
  rang_boutique?: number | null;
};

/** Codes d'erreur renvoyés quand une table n'existe pas encore dans la base. */
const TABLE_ABSENTE = new Set(["PGRST205", "42P01"]);

/** Renvoie `null` si la base est branchée mais que ses tables n'ont pas encore été créées. */
async function lireSupabase(): Promise<{ univers: Univers[]; marchands: Marchand[]; objets: Objet[] } | null> {
  // Le catalogue change en base : la page doit être recalculée à chaque visite,
  // et non figée au moment de la mise en ligne.
  await connection();

  const base = supabase();
  const [univers, marchands, objets] = await Promise.all([
    base.from("univers").select("*").order("position"),
    lireMarchands(base),
    base.from("objets").select("*").eq("statut", "publie").order("publie_le", { ascending: false }),
  ]);

  const erreur = univers.error ?? marchands.error ?? objets.error;
  if (erreur) {
    if (TABLE_ABSENTE.has(erreur.code)) {
      console.warn(
        "Supabase est branché mais ses tables n'existent pas encore : exécuter supabase/installation.sql. " +
          "En attendant, le site affiche le catalogue de démonstration.",
      );
      return null;
    }
    throw new Error(`Lecture du catalogue impossible (Supabase) : ${erreur.message}`);
  }

  // Vendeur désactivé ou compte de test : ni lui ni ses objets n'apparaissent sur le site.
  // La base les cache déjà au public ; ce filtre est une seconde sécurité.
  const masques = new Set((marchands.data as LigneMarchand[]).filter((m) => m.masque).map((m) => m.id));
  const marchandsVisibles = (marchands.data as LigneMarchand[]).filter((m) => !m.masque);
  const objetsVisibles = (objets.data as LigneObjet[]).filter((o) => !o.marchand_id || !masques.has(o.marchand_id));

  return {
    univers: (univers.data as LigneUnivers[]).map((u) => ({
      slug: u.slug,
      nom: u.nom,
      titre: u.titre,
      accroche: u.accroche,
      intro: u.intro,
      image: u.image ?? undefined,
      tuiles: u.tuiles ?? [],
      filtres: (u.filtres ?? []).map((g) => ({
        cle: slugifier(g.label),
        label: g.label,
        options: g.options,
        ...(g.sousOptions ? { sousOptions: g.sousOptions } : {}),
      })),
    })),
    marchands: marchandsVisibles.map((m) => ({
      id: m.id,
      slug: m.slug,
      nom: m.nom,
      ville: m.ville ?? undefined,
      region: m.region ?? undefined,
      presentation: m.presentation ?? undefined,
      adresse: m.adresse ?? undefined,
      telephone: m.telephone ?? undefined,
      email: m.email ?? undefined,
      siteInternet: m.site_internet ?? undefined,
      instagram: m.instagram ?? undefined,
      photo: m.photo ?? undefined,
      talents: m.talents ?? [],
    })),
    objets: objetsVisibles.map((o) => ({
      id: o.id,
      slug: o.slug,
      universSlug: o.univers_slug,
      marchandId: o.marchand_id ?? undefined,
      nom: o.nom,
      nomCourt: o.nom_court ?? undefined,
      origine: o.origine,
      signature: o.signature ?? undefined,
      prix: o.prix,
      attributs: o.attributs ?? {},
      photos: o.photos ?? [],
      histoire: o.histoire ?? undefined,
      dimensions: o.dimensions ?? undefined,
      etat: o.etat ?? undefined,
      livraison: o.livraison ?? undefined,
      publieLe: o.publie_le ?? o.created_at,
      rangBoutique: o.rang_boutique ?? undefined,
    })),
  };
}

/** Le catalogue complet. Lu une seule fois par page affichée. */
export const chargerCatalogue = cache(async (): Promise<Catalogue> => {
  const source = (supabaseConfigure ? await lireSupabase() : null) ?? {
    univers: demoUnivers,
    marchands: demoMarchands,
    objets: demoObjets,
  };

  const universParSlug = new Map(source.univers.map((u) => [u.slug, u]));

  // Publier une création suffit pour figurer dans le menu Talents : sa spécialité
  // s'ajoute à celles que la boutique a cochées dans ses réglages.
  const specialites = new Map<string, string[]>();
  for (const objet of source.objets) {
    const cle = lireCreation(objet.attributs)?.specialite;
    if (cle && objet.marchandId && trouverSpecialite(cle)) {
      specialites.set(objet.marchandId, [...(specialites.get(objet.marchandId) ?? []), cle]);
    }
  }
  const marchands = source.marchands.map((m) => ({
    ...m,
    talents: [...new Set([...(m.talents ?? []), ...(specialites.get(m.id) ?? [])])],
  }));
  const marchandParId = new Map(marchands.map((m) => [m.id, m]));

  const objets: ObjetComplet[] = [];
  for (const objet of source.objets) {
    const univers = universParSlug.get(objet.universSlug);
    if (!univers) continue;
    objets.push({ ...objet, univers, marchand: objet.marchandId ? marchandParId.get(objet.marchandId) : undefined });
  }
  // Du plus récent au plus ancien : c'est l'ordre par défaut de toutes les listes.
  objets.sort((a, b) => b.publieLe.localeCompare(a.publieLe));

  return { univers: source.univers, marchands, objets };
});

export async function getUnivers(): Promise<Univers[]> {
  return (await chargerCatalogue()).univers;
}

export async function getUniversParSlug(slug: string): Promise<Univers | undefined> {
  return (await chargerCatalogue()).univers.find((u) => u.slug === slug);
}

export async function getObjetsUnivers(slug: string): Promise<ObjetComplet[]> {
  return (await chargerCatalogue()).objets.filter((o) => o.universSlug === slug);
}

export async function getObjets(): Promise<ObjetComplet[]> {
  return (await chargerCatalogue()).objets;
}

export async function getObjetParSlug(slug: string): Promise<ObjetComplet | undefined> {
  return (await chargerCatalogue()).objets.find((o) => o.slug === slug);
}

export async function getNouveautes(nombre: number): Promise<ObjetComplet[]> {
  return (await chargerCatalogue()).objets.slice(0, nombre);
}

/** Les autres objets du même marchand, du plus récent au plus ancien. */
export async function getDuMemeMarchand(objet: ObjetComplet, nombre: number): Promise<ObjetComplet[]> {
  if (!objet.marchandId) return [];
  return (await chargerCatalogue()).objets
    .filter((o) => o.marchandId === objet.marchandId && o.id !== objet.id)
    .slice(0, nombre);
}

/** Un marchand visible et ses objets en vente (page boutique), dans l'ordre choisi par le vendeur. */
export async function getBoutique(slug: string): Promise<{ marchand: Marchand; objets: ObjetComplet[] } | undefined> {
  const catalogue = await chargerCatalogue();
  const marchand = catalogue.marchands.find((m) => m.slug === slug);
  if (!marchand) return undefined;
  return { marchand, objets: catalogue.objets.filter((o) => o.marchandId === marchand.id).sort(parRangBoutique) };
}

export type Talent = {
  marchand: Marchand;
  /** Ses objets en vente, du plus récent au plus ancien ; la spécialité n'est connue que pour les créations. */
  creations: { photo: string; specialite?: string }[];
};

/** Les boutiques présentées comme talents, les plus récemment actives d'abord. */
export async function getTalents(): Promise<Talent[]> {
  const { marchands, objets } = await chargerCatalogue();
  const talents = marchands
    .filter((m) => (m.talents?.length ?? 0) > 0)
    .map((marchand) => {
      const siens = objets.filter((o) => o.marchandId === marchand.id && o.photos[0]);
      const creations = siens.map((o) => ({
        photo: o.photos[0].src,
        specialite: lireCreation(o.attributs)?.specialite,
      }));
      return { marchand, creations, recent: siens[0]?.publieLe ?? "" };
    });
  talents.sort((a, b) => b.recent.localeCompare(a.recent) || a.marchand.nom.localeCompare(b.marchand.nom, "fr"));
  return talents.map(({ marchand, creations }) => ({ marchand, creations }));
}

/** Les objets correspondant à une liste de slugs, dans l'ordre demandé. */
export async function getObjetsParSlugs(slugs: string[]): Promise<ObjetComplet[]> {
  const parSlug = new Map((await chargerCatalogue()).objets.map((o) => [o.slug, o]));
  return slugs.flatMap((slug) => parSlug.get(slug) ?? []);
}

export type Chiffres = {
  objets: number;
  marchands: number;
  regions: number;
  /** Objets mis en ligne ces sept derniers jours. */
  nouveautesSemaine: number;
  /** Nombre d'objets par univers. */
  parUnivers: Record<string, number>;
};

export async function getChiffres(): Promise<Chiffres> {
  const { objets } = await chargerCatalogue();
  const ilYaUneSemaine = new Date(Date.now() - 7 * 24 * 3_600_000).toISOString();
  const marchands = new Set<string>();
  const regions = new Set<string>();
  const parUnivers: Record<string, number> = {};

  for (const o of objets) {
    parUnivers[o.universSlug] = (parUnivers[o.universSlug] ?? 0) + 1;
    if (o.marchand) {
      marchands.add(o.marchand.id);
      if (o.marchand.region) regions.add(o.marchand.region);
    }
  }

  return {
    objets: objets.length,
    marchands: marchands.size,
    regions: regions.size,
    nouveautesSemaine: objets.filter((o) => o.publieLe >= ilYaUneSemaine).length,
    parUnivers,
  };
}

/** Résumé d'un objet pour une carte. `avecUnivers` : préciser l'univers plutôt que le marchand. */
export function versCarte(objet: ObjetComplet, avecUnivers = false): CarteObjet {
  // Pièce de créateur : sa spécialité (« Céramique ») dit mieux ce qu'elle est que sa catégorie masquée.
  const specialite =
    objet.universSlug === UNIVERS_CREATIONS && trouverSpecialite(lireCreation(objet.attributs)?.specialite ?? "");
  const rayon = specialite ? specialite.sous.nom : objet.univers.nom;
  const complement = avecUnivers ? [rayon, objet.origine] : [objet.origine, objet.marchand?.nom];
  return {
    slug: objet.slug,
    nom: objet.nom,
    meta: complement.filter(Boolean).join(" · "),
    prix: objet.prix,
    image: objet.photos[0]?.src,
  };
}
