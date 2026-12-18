import type { Metadata } from "next";
import Footer from "@/components/Footer/Footer";
import type { CSSProperties } from "react";
import Header, { type EntreeMenu, type ReglageBarre } from "@/components/Header/Header";
import { lienTelephone, photosMenu, site } from "@/data/site";
import { getChiffres, getTalents, getUnivers } from "@/lib/catalogue";
import { urlOption } from "@/lib/filtres";
import { compter, formatNombre } from "@/lib/format";
import { CLASSES_POLICES } from "@/lib/polices";
import { police } from "@/lib/reglages/css";
import { lireReglages } from "@/lib/reglages/fichier";
import { LIEN_PAGE_TALENTS, LIEN_TALENTS, TALENTS, lienTalent } from "@/lib/talents";
import { SCRIPT_THEME } from "@/lib/theme";
import "./globals.css";


/** Le titre de l'onglet du navigateur reprend le slogan réglé pour l'accueil. */
export async function generateMetadata(): Promise<Metadata> {
  const slogan = (await lireReglages()).textes.titre.texte.replace(/\s*\n\s*/g, " ").trim() || site.signature;
  return {
    title: {
      default: `${site.nom} — ${slogan}`,
      template: `%s — ${site.nom}`,
    },
    description:
      "Antiquités et objets anciens choisis, datés et vérifiés par nos experts, proposés par des marchands et des créateurs professionnels.",
    // Contenu de démonstration : le site ne doit pas être référencé avant le lancement.
    robots: { index: false, follow: false },
  };
}

/** Nombre de liens affichés au maximum dans une colonne du grand menu. */
const LIENS_PAR_COLONNE = 20;

/** Chaque lien du menu ouvre l'univers avec le filtre correspondant déjà coché. */
async function construireMenu(): Promise<EntreeMenu[]> {
  const [univers, chiffres, talents] = await Promise.all([getUnivers(), getChiffres(), getTalents()]);

  const entrees = univers.map((u): EntreeMenu => {
    const nombre = chiffres.parUnivers[u.slug] ?? 0;
    return {
      slug: u.slug,
      nom: u.nom,
      titre: u.titre,
      accroche: u.accroche,
      nombreObjets: compter(nombre, "objet", "objets"),
      // Le bouton annonce le nombre d'objets ; « Voir l'univers » seulement quand il est vide.
      voirTout:
        nombre > 1 ? `Voir les ${formatNombre(nombre)} objets` : nombre === 1 ? "Voir 1 objet" : "Voir l’univers",
      image: u.image,
      photos: (photosMenu[u.slug] ?? []).map((p) => ({
        label: p.label,
        image: p.image,
        href: urlOption(u.slug, p.groupe, p.option),
      })),
      colonnes: u.filtres.map((g) => ({
        label: g.label,
        // Les styles sont nombreux et courts : ils s'affichent en pastilles pour gagner de la place.
        pastilles: g.cle === "style",
        liens: g.options.slice(0, LIENS_PAR_COLONNE).map((option) => ({ label: option, href: urlOption(u.slug, g.cle, option) })),
      })),
    };
  });

  // « Talents » : les artistes, créateurs et artisans d'art, une colonne par catégorie.
  entrees.push({
    slug: LIEN_TALENTS,
    href: LIEN_PAGE_TALENTS,
    nom: "Créateurs",
    titre: "Créateurs",
    accroche: "Artistes, créateurs et artisans d’art",
    nombreObjets: compter(talents.length, "créateur", "créateurs"),
    voirTout: talents.length > 1 ? `Voir les ${formatNombre(talents.length)} créateurs` : "Voir les créateurs",
    image: "/images/univers/createurs.webp",
    photos: [],
    colonnes: TALENTS.map((c) => ({
      label: c.pluriel,
      liens: c.sous.map((sous) => ({ label: sous.nom, href: lienTalent(c.slug, sous.slug) })),
    })),
  });

  return entrees;
}

/** Les réglages de la barre de navigation, traduits pour l'en-tête. */
async function reglageBarre(): Promise<ReglageBarre> {
  const { barre } = await lireReglages();
  return {
    transparente: barre.transparente,
    liens: barre.liens,
    style: {
      "--nom-police": police(barre.nom.police),
      "--nom-taille": `${barre.nom.taille}px`,
      "--nom-graisse": barre.nom.graisse,
      "--nom-espacement": `${barre.nom.espacement / 100}em`,
      "--nom-decalage": `${barre.nom.decalage}px`,
      "--liens-police": police(barre.liensStyle.police),
      "--liens-taille": `${barre.liensStyle.taille}px`,
      "--liens-graisse": barre.liensStyle.graisse,
    } as CSSProperties,
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [menu, barre] = await Promise.all([construireMenu(), reglageBarre()]);
  return (
    // suppressHydrationWarning : le script ci-dessous ajoute data-theme avant React.
    <html lang="fr" className={CLASSES_POLICES} suppressHydrationWarning>
      <head>
        {/* Choisit le thème clair ou sombre avant le premier affichage. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body>
        <Header
          menu={menu}
          telephone={site.telephone}
          lienTelephone={lienTelephone(site.telephone)}
          barre={barre}
        />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
