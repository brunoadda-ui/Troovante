import type { Metadata } from "next";
import { site } from "@/data/site";
import { exigerVendeur } from "@/lib/authVendeur";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { mouvementsTickets, nomPublic, prenomEtNom, soldeTickets } from "@/lib/vendeurs";
import ChoixTalents from "./ChoixTalents";
import FormulaireCoordonnees from "./FormulaireCoordonnees";
import FormulaireEmailConnexion from "./FormulaireEmailConnexion";
import PhotoProfil from "./PhotoProfil";
import s from "./reglages.module.css";

export const metadata: Metadata = { title: "Administration" };

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

/** Coordonnées, photo et talents publics de la boutique (vides tant que les mises à jour SQL ne sont pas passées). */
type BoutiquePublique = { adresse?: string; telephone?: string; email?: string; siteInternet?: string; instagram?: string; photo?: string; talents: string[] };

async function boutiquePublique(marchandId?: string): Promise<BoutiquePublique> {
  if (!marchandId) return { talents: [] };
  const { data } = await supabaseAdmin().from("marchands").select("*").eq("id", marchandId).maybeSingle();
  const ligne = data as { [cle in "adresse" | "telephone" | "email" | "site_internet" | "instagram" | "photo"]?: string | null } & { talents?: string[] | null } | null;
  return {
    adresse: ligne?.adresse ?? undefined,
    telephone: ligne?.telephone ?? undefined,
    email: ligne?.email ?? undefined,
    siteInternet: ligne?.site_internet ?? undefined,
    instagram: ligne?.instagram ?? undefined,
    photo: ligne?.photo ?? undefined,
    talents: ligne?.talents ?? [],
  };
}

const MOTIFS = { offert: "Ajout par TROOVANTE", publication: "Mise en ligne", correction: "Correction" } as const;

/** Réglages du vendeur : son compte, ses coordonnées et ses tickets. */
export default async function PageReglagesVendeur() {
  const vendeur = await exigerVendeur();
  const [solde, mouvements, boutique] = await Promise.all([
    soldeTickets(vendeur),
    mouvementsTickets(vendeur.id),
    boutiquePublique(vendeur.marchandId),
  ]);

  // L'historique ne montre que les tickets reçus : les mises en ligne (−1) n'y figurent plus.
  const ajouts = mouvements.filter((m) => m.quantite > 0);
  const contact = prenomEtNom(vendeur);

  return (
    <div className={`container ${s.page}`}>
      <h1 className={s.titre}>Administration</h1>

      <div className={s.grille}>
        <section className={s.carte} aria-labelledby="titre-compte">
          <h2 id="titre-compte" className={s.sousTitre}>
            Votre compte
          </h2>
          {vendeur.marchandId && (
            <>
              <h3 className={s.petitTitre}>Photo de profil</h3>
              <PhotoProfil nom={nomPublic(vendeur)} photo={boutique.photo} />
              <hr className={s.separateur} />
            </>
          )}
          <FormulaireCoordonnees
            boutique={nomPublic(vendeur)}
            prenom={contact.prenom}
            nom={contact.nom}
            telephone={vendeur.telephone}
            ville={vendeur.ville}
            adresse={boutique.adresse}
            telephonePublic={boutique.telephone}
            emailPublic={boutique.email}
            siteInternet={boutique.siteInternet}
            instagram={boutique.instagram}
          />
          <hr className={s.separateur} />
          <FormulaireEmailConnexion email={vendeur.email} />
        </section>

        <section className={s.carte} aria-labelledby="titre-tickets">
          <h2 id="titre-tickets" className={s.sousTitre}>
            Vos tickets
          </h2>
          <div className={s.compteur}>
            <span className={s.chiffre}>{solde.illimite ? "∞" : solde.disponibles}</span>
            <span className={s.compteurLibelle}>
              {solde.illimite
                ? "Tickets restants : illimités pour l’instant"
                : `ticket${solde.disponibles > 1 ? "s" : ""} restant${solde.disponibles > 1 ? "s" : ""}`}
            </span>
          </div>
          {!solde.illimite && solde.disponibles === 0 && (
            <p className={s.aide}>
              Pour obtenir des tickets, écrivez-nous à <a href={`mailto:${site.email}`}>{site.email}</a>.
            </p>
          )}
          {ajouts.length > 0 && (
            <>
              <hr className={s.separateur} />
              <h3 className={s.petitTitre}>Historique</h3>
              <ul className={s.historique}>
                {ajouts.slice(0, 20).map((m) => (
                  <li key={m.id}>
                    <span>
                      <span className={s.motif}>{MOTIFS[m.motif]}</span>
                      <span className={s.aide}>
                        {date.format(new Date(m.creeLe))}
                        {m.note ? ` · ${m.note}` : ""}
                      </span>
                    </span>
                    <span className={s.quantite}>+{m.quantite}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {vendeur.marchandId && (
          <section className={`${s.carte} ${s.carteLarge}`} aria-labelledby="titre-talents">
            <h2 id="titre-talents" className={s.sousTitre}>
              Talents
            </h2>
            <ChoixTalents talents={boutique.talents} />
          </section>
        )}
      </div>
    </div>
  );
}
