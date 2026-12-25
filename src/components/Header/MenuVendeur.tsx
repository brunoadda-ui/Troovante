"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, CirclePlus, Inbox, LayoutGrid, LogOut, Settings, Store } from "lucide-react";
import { deconnecterVendeur, type VendeurClient } from "@/lib/compteClient";
import {
  LIEN_ADHESION,
  LIEN_DEMANDES_VENDEUR,
  LIEN_DEPOT_VENDEUR,
  LIEN_ESPACE_VENDEUR,
  LIEN_REGLAGES_VENDEUR,
  lienBoutique,
} from "@/lib/liensVendeur";
import s from "./MenuVendeur.module.css";

type Props = {
  vendeur: VendeurClient;
  /** La barre est posée, transparente, sur la photo de l’accueil : le menu prend le même verre. */
  transparent?: boolean;
  /** La carte de l’en-tête : le menu s’aligne sur son bord droit, juste en dessous. */
  carte?: RefObject<HTMLDivElement | null>;
  /** Prévient l'en-tête, qui referme alors ses propres menus. */
  onOuverture?: () => void;
};

const ENTREES = [
  { href: LIEN_ESPACE_VENDEUR, label: "Mes objets", Icone: LayoutGrid },
  { href: LIEN_DEPOT_VENDEUR, label: "Déposer un objet", Icone: CirclePlus },
  { href: LIEN_DEMANDES_VENDEUR, label: "Demandes d’acheteurs", Icone: Inbox },
];

/**
 * Le petit bonhomme d'un vendeur connecté : un rond à ses initiales, qui ouvre
 * le menu de son espace (boutique, objets, dépôt, demandes, réglages, déconnexion).
 * Se referme par Échap, par un clic ailleurs, ou en choisissant une entrée.
 */
export default function MenuVendeur({ vendeur, transparent = false, carte, onOuverture }: Props) {
  const [ouvert, setOuvert] = useState(false);
  const [enDeconnexion, setEnDeconnexion] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});
  const zone = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const idMenu = useId();

  const entrees = () => [
    ...(menu.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []),
  ];

  // Un clic en dehors referme le menu.
  useEffect(() => {
    if (!ouvert) return;
    const surClic = (evenement: PointerEvent) => {
      const cible = evenement.target as Node;
      if (!zone.current?.contains(cible) && !menu.current?.contains(cible))
        setOuvert(false);
    };
    document.addEventListener("pointerdown", surClic);
    return () => document.removeEventListener("pointerdown", surClic);
  }, [ouvert]);

  // La carte de l'en-tête masque ce qui dépasse : le menu est posé sur la page,
  // sous la barre, aligné sur son bord droit, et la suit si la fenêtre change de taille ou défile.
  useLayoutEffect(() => {
    if (!ouvert) return;
    const placer = () => {
      const repere = (carte?.current ?? bouton.current)?.getBoundingClientRect();
      if (repere)
        setPosition({
          top: repere.bottom + 8,
          right: Math.max(12, document.documentElement.clientWidth - repere.right),
        });
    };
    placer();
    window.addEventListener("resize", placer);
    window.addEventListener("scroll", placer, { passive: true });
    return () => {
      window.removeEventListener("resize", placer);
      window.removeEventListener("scroll", placer);
    };
  }, [ouvert, carte]);

  // À l'ouverture, la première entrée prend le focus (navigation au clavier).
  useEffect(() => {
    if (ouvert) entrees()[0]?.focus({ preventScroll: true });
  }, [ouvert]);

  const basculer = () => {
    if (!ouvert) onOuverture?.();
    setOuvert((v) => !v);
  };

  const fermer = (rendreFocus = false) => {
    setOuvert(false);
    if (rendreFocus) bouton.current?.focus();
  };

  const surTouche = (evenement: KeyboardEvent<HTMLDivElement>) => {
    const liste = entrees();
    const position = liste.indexOf(document.activeElement as HTMLElement);
    const aller = (index: number) =>
      liste[(index + liste.length) % liste.length]?.focus();
    if (evenement.key === "Escape") {
      evenement.preventDefault();
      fermer(true);
    } else if (evenement.key === "ArrowDown") {
      evenement.preventDefault();
      aller(position + 1);
    } else if (evenement.key === "ArrowUp") {
      evenement.preventDefault();
      aller(position - 1);
    } else if (evenement.key === "Home") {
      evenement.preventDefault();
      aller(0);
    } else if (evenement.key === "End") {
      evenement.preventDefault();
      aller(liste.length - 1);
    } else if (evenement.key === "Tab") {
      fermer();
    }
  };

  const seDeconnecter = () => {
    setEnDeconnexion(true);
    void deconnecterVendeur();
  };

  return (
    <div className={s.zone} ref={zone}>
      <button
        ref={bouton}
        type="button"
        className={s.declencheur}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? idMenu : undefined}
        aria-label={`Espace professionnel : ${vendeur.nom}`}
        title={vendeur.nom}
        onClick={basculer}
        onKeyDown={(evenement) => {
          if (evenement.key === "ArrowDown" && !ouvert) {
            evenement.preventDefault();
            basculer();
          }
        }}
      >
        <span className={s.avatar} aria-hidden="true">
          {vendeur.initiales}
          <span className={s.enLigne} />
        </span>
      </button>

      {ouvert &&
        createPortal(
          <div
            ref={menu}
            id={idMenu}
            role="menu"
            aria-label="Espace professionnel"
            className={`${s.menu} ${transparent ? s.menuTransparent : ""}`}
            style={position}
            onKeyDown={surTouche}
          >
            <div className={s.identite}>
              <span
                className={`${s.avatar} ${s.avatarGrand}`}
                aria-hidden="true"
              >
                {vendeur.initiales}
                <span className={s.enLigne} />
              </span>
              <span className={s.identiteTexte}>
                <span className={s.nom}>{vendeur.nom}</span>
                <span className={s.email}>{vendeur.email}</span>
                <span className={s.tickets}>{vendeur.tickets}</span>
              </span>
            </div>

            <div className={s.separateur} role="separator" />

            {/* Sa page publique, telle que la voient les acheteurs. */}
            {vendeur.boutique && (
              <Link
                href={lienBoutique(vendeur.boutique)}
                role="menuitem"
                tabIndex={-1}
                className={s.entree}
                onClick={() => fermer()}
              >
                <Store size={18} strokeWidth={1.5} aria-hidden="true" />
                Voir ma boutique
              </Link>
            )}

            {ENTREES.map(({ href, label, Icone }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                tabIndex={-1}
                className={s.entree}
                onClick={() => fermer()}
              >
                <Icone size={18} strokeWidth={1.5} aria-hidden="true" />
                {label}
              </Link>
            ))}

            <div className={s.separateur} role="separator" />

            <Link
              href={LIEN_REGLAGES_VENDEUR}
              role="menuitem"
              tabIndex={-1}
              className={s.entree}
              onClick={() => fermer()}
            >
              <Settings size={18} strokeWidth={1.5} aria-hidden="true" />
              Administration
            </Link>

            {/* Le lien « Adhésion » quitte la barre une fois connecté : le vendeur retrouve ses conditions ici. */}
            <Link
              href={LIEN_ADHESION}
              role="menuitem"
              tabIndex={-1}
              className={s.entree}
              onClick={() => fermer()}
            >
              <BadgeCheck size={18} strokeWidth={1.5} aria-hidden="true" />
              Mon adhésion
            </Link>

            <div className={s.separateur} role="separator" />

            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={`${s.entree} ${s.entreeSortie}`}
              onClick={seDeconnecter}
              disabled={enDeconnexion}
            >
              <LogOut size={18} strokeWidth={1.5} aria-hidden="true" />
              {enDeconnexion ? "Déconnexion…" : "Se déconnecter"}
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}
