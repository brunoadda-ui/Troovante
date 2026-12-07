import type { Metadata } from "next";
import { Camera, Handshake, Package, Ruler, ScrollText, Tag, Ticket } from "lucide-react";
import Button from "@/components/ui/Button";
import { lienTelephone, site } from "@/data/site";
import { vendeurConnecte } from "@/lib/authVendeur";
import { LIEN_CONNEXION_VENDEUR, LIEN_ESPACE_VENDEUR, LIEN_INSCRIPTION_VENDEUR } from "@/lib/liensVendeur";
import s from "./adhesion.module.css";

export const metadata: Metadata = {
  title: "Adhésion",
  description:
    "Marchands et créateurs : déposez vos objets sur TROOVANTE. Nous retouchons les photos et publions la fiche, avec une mise en situation si vous le souhaitez.",
};


const PUBLICS = [
  {
    titre: "Marchands",
    texte:
      "Antiquaires, galeristes, brocanteurs, spécialistes de pièces signées : mobilier, luminaires, arts de la table, tableaux, objets de curiosité.",
  },
  {
    titre: "Créateurs",
    texte:
      "Artisans d’art, designers, artistes : vos créations d’aujourd’hui, présentées avec le même soin que les pièces anciennes.",
  },
];

const ETAPES = [
  {
    num: "1",
    titre: "Vous déposez l’objet",
    texte:
      "Quelques photos prises avec votre téléphone, les dimensions, le prix souhaité et ce que vous savez de la pièce. Depuis votre espace vendeur, le formulaire se remplit en quelques minutes.",
  },
  {
    num: "2",
    titre: "Nous retravaillons les photos",
    texte:
      "Nous retouchons vos photos et, si vous le demandez, mettons l’objet en situation dans un décor. L’objet lui-même n’est jamais modifié, et votre photo d’origine reste visible sur la fiche.",
  },
  {
    num: "3",
    titre: "Nos experts valident",
    texte:
      "Nous relisons la description, vérifions l’époque et l’état annoncés, et revenons vers vous s’il manque une information. Rien n’est publié sans cette relecture.",
  },
  {
    num: "4",
    titre: "L’objet est en ligne",
    texte:
      "Il rejoint le catalogue TROOVANTE. Les acheteurs intéressés vous contactent, et vous expédiez la pièce à la vente.",
  },
];

const CONDITIONS = [
  {
    Icone: Ticket,
    titre: "Un ticket par objet",
    texte:
      "Un ticket met un objet en ligne jusqu’à sa vente. Il n’est décompté qu’à la publication : un objet refusé ne vous coûte rien. Aucune commission sur la vente.",
  },
  {
    Icone: Handshake,
    titre: "Vous vendez en direct",
    texte: "Les acheteurs intéressés par un objet vous contactent : vous concluez la vente directement avec eux.",
  },
  {
    Icone: Package,
    titre: "Vous expédiez",
    texte:
      "À la vente, c’est vous qui emballez et expédiez la pièce. Les frais de livraison sont réglés par l’acheteur, en plus du prix.",
  },
];

const A_PREPARER = [
  {
    Icone: Camera,
    titre: "De 1 à 5 photos",
    texte: "L’objet en entier, net, en lumière naturelle si possible. Des détails si vous en avez.",
  },
  { Icone: Ruler, titre: "Les dimensions", texte: "Hauteur, largeur et profondeur en centimètres ; le poids si vous le connaissez." },
  { Icone: Tag, titre: "Le prix souhaité", texte: "Le prix de vente que vous voulez voir affiché sur le site." },
  {
    Icone: ScrollText,
    titre: "Ce que vous savez de la pièce",
    texte: "Son nom, son époque et son origine, une signature éventuelle, son état.",
  },
];

export default async function PageAdhesion() {
  // Un vendeur connecté (lien « Mon adhésion » de son menu) relit ses conditions : pas d’invitation à s’inscrire.
  const vendeur = await vendeurConnecte();

  return (
    <>
      <div className={s.hero}>
        <div className={`container ${s.heroInner}`}>
          <div className={s.eyebrow}>Marchands et créateurs</div>
          <h1 className={s.title}>Adhésion</h1>
          <p className={s.lead}>
            Confiez-nous vos pièces. Vous envoyez les photos et les informations ; nous nous chargeons de la retouche,
            de la fiche et de la mise en ligne, avec une mise en situation si vous le souhaitez.
          </p>
          <div className={s.heroActions}>
            {vendeur ? (
              <Button href={LIEN_ESPACE_VENDEUR} size="lg">
                Accéder à mon espace vendeur
              </Button>
            ) : (
              <>
                <Button href={LIEN_INSCRIPTION_VENDEUR} size="lg">
                  Créer mon compte professionnel
                </Button>
                <Button href={LIEN_CONNEXION_VENDEUR} variant="secondary" size="lg">
                  J’ai déjà un compte
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <section className={`container ${s.section}`}>
        <h2 className={s.h2}>À qui s’adresse cet espace</h2>
        <div className={s.publics}>
          {PUBLICS.map((cible) => (
            <div key={cible.titre} className={s.public}>
              <h3 className={s.publicTitle}>{cible.titre}</h3>
              <p className={s.text}>{cible.texte}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={`container ${s.section}`}>
        <h2 className={s.h2}>Comment ça se passe</h2>
        <div className={s.steps}>
          {ETAPES.map((etape) => (
            <div key={etape.num} className={s.step}>
              <div className={s.stepNum}>{etape.num}</div>
              <h3 className={s.stepTitle}>{etape.titre}</h3>
              <p className={s.text}>{etape.texte}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={`container ${s.section}`}>
        <h2 className={s.h2}>Les conditions</h2>
        <div className={s.items}>
          {CONDITIONS.map(({ Icone, titre, texte }) => (
            <div key={titre} className={s.item}>
              <Icone size={24} strokeWidth={1.5} aria-hidden="true" className={s.itemIcon} />
              <div>
                <h3 className={s.itemTitle}>{titre}</h3>
                <p className={s.itemText}>{texte}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`container ${s.section}`}>
        <h2 className={s.h2}>Ce qu’il faut préparer</h2>
        <div className={`${s.items} ${s.items4}`}>
          {A_PREPARER.map(({ Icone, titre, texte }) => (
            <div key={titre} className={s.item}>
              <Icone size={24} strokeWidth={1.5} aria-hidden="true" className={s.itemIcon} />
              <div>
                <h3 className={s.itemTitle}>{titre}</h3>
                <p className={s.itemText}>{texte}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`container ${s.section} ${s.sectionLast}`}>
        <div className={s.cta}>
          <div className={s.ctaText}>
            <h2 className={s.ctaTitle}>Vous souhaitez vendre sur TROOVANTE ?</h2>
            <p className={s.ctaLead}>
              Créez votre compte en deux minutes : il est actif aussitôt, et votre premier ticket est offert. Une
              question ? Appelez-nous au{" "}
              <a href={lienTelephone(site.telephone)} className={s.ctaLink}>
                {site.telephone}
              </a>{" "}
              ou écrivez à{" "}
              <a href={`mailto:${site.email}`} className={s.ctaLink}>
                {site.email}
              </a>
              .
            </p>
          </div>
          {!vendeur && (
            <div>
              <Button href={LIEN_INSCRIPTION_VENDEUR} variant="inverse" size="lg">
                Créer mon compte
              </Button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
