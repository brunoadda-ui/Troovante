"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight, ChevronDown, Heart, Menu, Search, User, X } from "lucide-react";
import IconButton from "@/components/ui/IconButton";
import Photo from "@/components/ui/Photo";
import SearchPill from "@/components/ui/SearchPill";
import { useCompte } from "@/lib/compteClient";
import { useFavoris } from "@/lib/favoris";
import { LIEN_ADHESION, LIEN_MON_ESPACE } from "@/lib/liensVendeur";
import { LIEN_TALENTS } from "@/lib/talents";
import s from "./Header.module.css";
import BoutonTheme from "./BoutonTheme";
import MenuVendeur from "./MenuVendeur";

export type EntreeMenu = {
  slug: string;
  /** Page ouverte par « Voir tout » ; par défaut, celle de l'univers. */
  href?: string;
  nom: string;
  titre: string;
  accroche: string;
  /** Libellé déjà accordé : « 12 objets », « 1 objet ». */
  nombreObjets: string;
  /** Libellé du bouton du menu : « Voir les 12 objets ». */
  voirTout: string;
  /** Photo d'ambiance, affichée seule quand l'univers n'a pas de photos cliquables. */
  image?: string;
  /** Photos cliquables, à droite des colonnes : chacune mène à une catégorie. */
  photos: { label: string; image?: string; href: string }[];
  /** Listes du menu ; « pastilles » : affichée en petites étiquettes (les styles). */
  colonnes: { label: string; pastilles?: boolean; liens: { label: string; href: string }[] }[];
};

/** Réglages de la barre (voir /admin/reglages). */
export type ReglageBarre = {
  /** Barre posée sur la photo de l'accueil, en blanc, jusqu'au premier défilement. */
  transparente: boolean;
  /** Liens dans l'ordre : slugs d'univers et « espace-professionnel » (le lien Adhésion), avec leur titre éventuellement renommé. */
  liens: { cle: string; afficher: boolean; libelle?: string }[];
  /** Variables CSS du nom TROOVANTE et des liens (police, taille, épaisseur, espacement). */
  style: CSSProperties;
};

type Props = {
  menu: EntreeMenu[];
  telephone: string;
  lienTelephone: string;
  barre: ReglageBarre;
};

type LienBarre = { cle: string; label: string; href: string; entree?: EntreeMenu };

/** Les liens à afficher, dans l'ordre réglé. Un univers absent des réglages s'ajoute à la fin. */
function liensAffiches(menu: EntreeMenu[], reglage: ReglageBarre["liens"]): LienBarre[] {
  const ordre = [...reglage];
  for (const m of menu) {
    if (ordre.some((l) => l.cle === m.slug)) continue;
    // « Talents », ajouté après coup, se place juste avant « Adhésion ».
    const adhesion = ordre.findIndex((l) => l.cle === "espace-professionnel");
    if (m.slug === LIEN_TALENTS && adhesion !== -1) ordre.splice(adhesion, 0, { cle: m.slug, afficher: true });
    else ordre.push({ cle: m.slug, afficher: true });
  }
  if (!ordre.some((l) => l.cle === "espace-professionnel")) ordre.push({ cle: "espace-professionnel", afficher: true });

  return ordre.flatMap((lien): LienBarre[] => {
    if (!lien.afficher) return [];
    if (lien.cle === "espace-professionnel") {
      return [{ cle: lien.cle, label: lien.libelle || "Adhésion", href: LIEN_ADHESION }];
    }
    const entree = menu.find((m) => m.slug === lien.cle);
    return entree ? [{ cle: entree.slug, label: lien.libelle || entree.nom, href: lienEntree(entree), entree }] : [];
  });
}

/** Page d'un univers, ou page propre d'une entrée comme « Talents ». */
const lienEntree = (entree: EntreeMenu) => entree.href ?? `/univers/${entree.slug}`;

const PLACEHOLDER_RECHERCHE = "Rechercher un objet, un style, une époque";

/** Seul ce menu a des listes resserrées, sa photo en largeur montrée entière et sans légende. */
const MENU_SERRE = "mobilier";

/** Au-delà, les liens d'une colonne du grand menu se répartissent sur deux colonnes. */
const LIENS_SUR_UNE_COLONNE = 10;
const estLongue = (colonne: EntreeMenu["colonnes"][number]) =>
  !colonne.pastilles && colonne.liens.length > LIENS_SUR_UNE_COLONNE;

/** Nombre de colonnes de listes : une liste longue en occupe deux. */
const nombreDeColonnes = ({ colonnes }: EntreeMenu) => colonnes.length + colonnes.filter(estLongue).length;

/** Vrai dès que la page a défilé de quelques pixels. Faux côté serveur. */
function useADefile(): boolean {
  return useSyncExternalStore(
    (surChangement) => {
      window.addEventListener("scroll", surChangement, { passive: true });
      return () => window.removeEventListener("scroll", surChangement);
    },
    () => window.scrollY > 24,
    () => false,
  );
}

export default function Header({ menu, telephone, lienTelephone, barre }: Props) {
  // Univers dont le grand menu est déplié (ordinateur), ou dont la liste est dépliée (téléphone).
  const [ouvert, setOuvert] = useState<string | null>(null);
  // Dernier univers ouvert : il reste affiché le temps que le menu se replie.
  const [affiche, setAffiche] = useState<string | null>(null);
  // Menu déplié sous la barre (téléphone et tablette).
  const [tiroir, setTiroir] = useState(false);
  const carteRef = useRef<HTMLDivElement>(null);
  const nombreFavoris = useFavoris().length;
  const compte = useCompte();
  const chemin = usePathname();
  const aDefile = useADefile();

  // Sur l'accueil, la barre est posée sur la photo, transparente, en blanc.
  // Elle redevient une carte blanche dès qu'on fait défiler la page ou qu'un menu s'ouvre.
  const accueil = chemin === "/";
  const transparente = accueil && barre.transparente && !aDefile && !ouvert && !tiroir;
  // Une fois connecté (acheteur ou professionnel), le lien « Adhésion » quitte la barre.
  const connecte = compte.connecte || Boolean(compte.vendeur);
  const liens = liensAffiches(menu, barre.liens).filter((lien) => !connecte || lien.href !== LIEN_ADHESION);

  const fermer = () => setOuvert(null);
  const toutFermer = () => {
    setOuvert(null);
    setTiroir(false);
  };
  // Ouverture au survol (souris seulement) : le menu se déroule au passage du pointeur
  // et se replie peu après que le pointeur a quitté la barre et son menu.
  const minuterieFermeture = useRef<number | undefined>(undefined);
  const ouvertAuSurvolLe = useRef(0);
  const annulerFermeture = () => window.clearTimeout(minuterieFermeture.current);
  const survoler = (cle: string | null, evenement: ReactPointerEvent<HTMLElement>) => {
    if (evenement.pointerType !== "mouse" || tiroir) return;
    annulerFermeture();
    if (cle === null) {
      setOuvert(null);
      return;
    }
    if (ouvert !== cle) ouvertAuSurvolLe.current = evenement.timeStamp;
    setAffiche(cle);
    setOuvert(cle);
  };
  const quitter = (evenement: ReactPointerEvent<HTMLElement>) => {
    if (evenement.pointerType !== "mouse" || tiroir) return;
    annulerFermeture();
    minuterieFermeture.current = window.setTimeout(() => setOuvert(null), 250);
  };
  useEffect(() => () => window.clearTimeout(minuterieFermeture.current), []);

  /** Un clic sur un univers ouvre son menu ; un second clic le referme. */
  const basculer = (cle: string, instant = Infinity) => {
    // Le clic qui suit de près l'ouverture au survol ne doit pas refermer le menu aussitôt.
    if (ouvert === cle && instant - ouvertAuSurvolLe.current < 600) return;
    setAffiche(cle);
    setOuvert((actuel) => (actuel === cle ? null : cle));
  };
  const entree = menu.find((m) => m.slug === affiche);

  // Proportions (largeur / hauteur) de chaque photo d'ambiance : une photo en largeur
  // est montrée entière, dans un cadre à son format, au lieu d'être rognée en hauteur.
  const [proportions, setProportions] = useState<Record<string, number>>({});
  useEffect(() => {
    for (const m of menu) {
      if (!m.image || m.photos.length > 0) continue;
      const src = m.image;
      const img = new window.Image();
      img.onload = () => {
        if (img.naturalWidth && img.naturalHeight) {
          setProportions((p) => ({ ...p, [src]: img.naturalWidth / img.naturalHeight }));
        }
      };
      img.src = src;
    }
  }, [menu]);

  // Un changement de page (y compris par le bouton « retour ») referme tout.
  const [cheminVu, setCheminVu] = useState(chemin);
  if (cheminVu !== chemin) {
    setCheminVu(chemin);
    setOuvert(null);
    setTiroir(false);
  }

  // Un clic en dehors de la barre, ou la touche Échap, referme le menu.
  useEffect(() => {
    if (!ouvert && !tiroir) return;
    const surClic = (e: PointerEvent) => {
      if (carteRef.current && !carteRef.current.contains(e.target as Node)) toutFermer();
    };
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") toutFermer();
    };
    document.addEventListener("pointerdown", surClic);
    window.addEventListener("keydown", surTouche);
    return () => {
      document.removeEventListener("pointerdown", surClic);
      window.removeEventListener("keydown", surTouche);
    };
  }, [ouvert, tiroir]);

  // Tant que le menu mobile est ouvert, la page derrière ne défile pas.
  // Il se referme si la fenêtre redevient assez large pour la barre complète.
  useEffect(() => {
    if (!tiroir) return;
    const precedent = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const ecranLarge = window.matchMedia("(min-width: 1280px)");
    const surElargissement = () => {
      if (ecranLarge.matches) setTiroir(false);
    };
    ecranLarge.addEventListener("change", surElargissement);

    return () => {
      document.body.style.overflow = precedent;
      ecranLarge.removeEventListener("change", surElargissement);
    };
  }, [tiroir]);

  return (
    <header
      className={[
        s.header,
        accueil && barre.transparente ? s.headerAccueil : "",
        transparente ? s.transparent : "",
        ouvert || tiroir ? s.ouvert : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={barre.style}
    >
      <div ref={carteRef} className={s.carte} onPointerEnter={(e) => e.pointerType === "mouse" && annulerFermeture()} onPointerLeave={quitter}>
        {/* ---------- La barre ---------- */}
        <div className={s.bar}>
          <Link href="/" className={s.logo} onClick={toutFermer} aria-label="TROOVANTE — accueil">
            <span className={s.logoImage} aria-hidden="true" />
          </Link>

          <nav className={s.links} aria-label="Univers">
            {liens.map((lien) =>
              lien.entree ? (
                <button
                  key={lien.cle}
                  type="button"
                  className={s.navLink}
                  data-open={ouvert === lien.cle}
                  aria-expanded={ouvert === lien.cle}
                  aria-controls="grand-menu"
                  aria-current={chemin.startsWith(lien.href) ? "page" : undefined}
                  onPointerEnter={(e) => survoler(lien.cle, e)}
                  onClick={(e) => basculer(lien.cle, e.timeStamp)}
                >
                  {lien.label}
                  <ChevronDown size={14} strokeWidth={1.75} className={s.chevron} aria-hidden="true" />
                </button>
              ) : (
                <Link
                  key={lien.cle}
                  href={lien.href}
                  className={s.navLink}
                  onPointerEnter={(e) => survoler(null, e)}
                  onClick={fermer}
                  aria-current={chemin.startsWith(lien.href) ? "page" : undefined}
                >
                  {lien.label}
                </Link>
              ),
            )}
          </nav>

          <div className={s.tools}>
            <SearchPill placeholder={PLACEHOLDER_RECHERCHE} className={s.searchDesktop} />
            {/* Sur téléphone et tablette, la loupe ouvre la page de recherche. */}
            <Link href="/recherche" className={s.searchLink} aria-label="Rechercher" onClick={toutFermer}>
              <Search size={20} strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              href="/favoris"
              className={s.favoris}
              aria-label={nombreFavoris > 0 ? `Mes favoris (${nombreFavoris})` : "Mes favoris"}
              onClick={toutFermer}
            >
              <Heart size={20} strokeWidth={1.5} aria-hidden="true" />
              {nombreFavoris > 0 && <span className={s.count}>{nombreFavoris}</span>}
            </Link>
            <BoutonTheme className={`${s.favoris} ${s.boutonTheme}`} onClick={toutFermer} />
            {compte.vendeur ? (
              <MenuVendeur
                vendeur={compte.vendeur}
                transparent={transparente}
                carte={carteRef}
                onOuverture={toutFermer}
              />
            ) : (
              <Link
                href={LIEN_MON_ESPACE}
                className={s.favoris}
                aria-label={
                  compte.connecte
                    ? `Mon compte (${compte.prenom ?? "connecté"})`
                    : "Se connecter : espace professionnel ou compte acheteur"
                }
                title={compte.connecte ? "Mon compte" : "Se connecter"}
                onClick={toutFermer}
              >
                <User size={20} strokeWidth={1.5} aria-hidden="true" />
                {compte.connecte && <span className={s.pointConnecte} aria-hidden="true" />}
              </Link>
            )}
            <IconButton
              label={tiroir ? "Fermer le menu" : "Ouvrir le menu"}
              className={s.burger}
              onClick={() => {
                setOuvert(null);
                setTiroir((v) => !v);
              }}
            >
              {tiroir ? (
                <X size={22} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Menu size={22} strokeWidth={1.5} aria-hidden="true" />
              )}
            </IconButton>
          </div>
        </div>

        {/* ---------- Grand menu (ordinateur) : il se déplie dans la carte ---------- */}
        <div id="grand-menu" className={s.deroulant} data-ouvert={!tiroir && ouvert !== null} inert={!ouvert}>
          <div className={s.deroulantInterieur}>
            {entree && (
              <div
                key={entree.slug}
                className={entree.slug === MENU_SERRE ? `${s.panelInner} ${s.panelSerre}` : s.panelInner}
              >
                <div className={s.panelGauche}>
                  <div
                    className={s.colonnes}
                    style={{ gridTemplateColumns: `repeat(${nombreDeColonnes(entree)}, minmax(0, 1fr))` }}
                  >
                    {entree.colonnes.map((col, i) => (
                      <div
                        key={col.label}
                        className={s.col}
                        style={{ animationDelay: `${40 + i * 50}ms`, gridColumn: estLongue(col) ? "span 2" : undefined }}
                      >
                        <span className={s.colLabel}>{col.label}</span>
                        <div
                          className={col.pastilles ? s.pastilles : estLongue(col) ? s.colLiensDouble : s.colLiens}
                          style={
                            estLongue(col)
                              ? { gridTemplateRows: `repeat(${Math.ceil(col.liens.length / 2)}, auto)` }
                              : undefined
                          }
                        >
                          {col.liens.map((lien) => (
                            <Link
                              key={lien.label}
                              href={lien.href}
                              className={col.pastilles ? s.pastille : s.colLink}
                              aria-current={chemin === lien.href ? "page" : undefined}
                              onClick={fermer}
                            >
                              {lien.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Sous les colonnes, comme les petits liens du modèle : l'accroche et « Voir tout ». */}
                  <div className={s.panelPied}>
                    <p className={s.promo}>{entree.accroche}</p>
                    <Link href={lienEntree(entree)} className={s.voirTout} onClick={fermer}>
                      {entree.voirTout}
                      <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* À droite : les photos cliquables, ou la photo d'ambiance, légende posée dessus. */}
                <div className={s.visuels}>
                  {(entree.photos.length > 0
                    ? entree.photos
                    : [{ label: entree.titre, image: entree.image, href: lienEntree(entree) }]
                  ).map((photo) => {
                    const ratio = photo.image ? proportions[photo.image] : undefined;
                    const paysage = entree.slug === MENU_SERRE && ratio !== undefined && ratio > 1.05;
                    return (
                      <Link
                        key={photo.label}
                        href={photo.href}
                        className={paysage ? `${s.photoLien} ${s.photoLienPaysage}` : s.photoLien}
                        onClick={fermer}
                      >
                        <Photo
                          src={photo.image}
                          alt=""
                          legende={photo.label}
                          sizes={paysage ? "420px" : "260px"}
                          ratio={paysage ? String(ratio) : undefined}
                          className={paysage ? undefined : s.photoCadre}
                        />
                        {photo.image && entree.slug !== MENU_SERRE && (
                          <span className={s.photoLegende}>{photo.label}</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ---------- Menu mobile : il se déplie aussi dans la carte ---------- */}
        <div className={s.deroulantMobile} data-ouvert={tiroir} inert={!tiroir}>
          <div className={s.deroulantInterieur}>
            <div className={s.mobile}>
              <nav className={s.mobileNav} aria-label="Univers">
                {liens.map((lien) =>
                  lien.entree ? (
                    <div key={lien.cle}>
                      <button
                        type="button"
                        className={s.mobileLien}
                        aria-expanded={ouvert === lien.cle}
                        onClick={() => basculer(lien.cle)}
                      >
                        <span>
                          {lien.label}
                          <span className={s.mobileCompte}>{lien.entree.nombreObjets}</span>
                        </span>
                        <ChevronDown size={18} strokeWidth={1.75} className={s.chevron} aria-hidden="true" />
                      </button>
                      {ouvert === lien.cle && (
                        <div className={s.mobileSous}>
                          {lien.entree.colonnes.map((col) => (
                            <div key={col.label} className={s.mobileGroupe}>
                              <span className={s.mobileGroupeTitre}>{col.label}</span>
                              <div className={col.pastilles ? s.pastilles : s.mobileGroupeLiens}>
                                {col.liens.map((sous) => (
                                  <Link
                                    key={sous.label}
                                    href={sous.href}
                                    className={col.pastilles ? s.pastille : undefined}
                                    onClick={toutFermer}
                                  >
                                    {sous.label}
                                  </Link>
                                ))}
                              </div>
                            </div>
                          ))}
                          <Link href={lien.href} className={s.mobileVoirTout} onClick={toutFermer}>
                            {lien.entree.voirTout}
                            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                        </div>
                      )}
                    </div>
                  ) : (
                    <Link key={lien.cle} href={lien.href} className={s.mobileLien} onClick={toutFermer}>
                      {lien.label}
                    </Link>
                  ),
                )}
              </nav>

              <div className={s.mobilePied}>
                <span>Nos experts</span>
                <span>Aide</span>
                <span>Se connecter</span>
                <a href={lienTelephone} className={s.mobileTelephone}>
                  {telephone}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
