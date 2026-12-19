import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import CarteAcces from "@/components/Acces/CarteAcces";
import Champ from "@/components/Acces/Champ";
import ChampSecret from "@/components/Acces/ChampSecret";
import a from "@/components/Acces/acces.module.css";
import { LIEN_ESPACE_VENDEUR, connexionVendeurConfiguree, vendeurConnecte } from "@/lib/authVendeur";
import { PROFILS } from "@/lib/depot";
import { FORMATS_JUSTIFICATIF, JUSTIFICATIFS_PROPOSES } from "@/lib/justificatifs";
import { LIEN_ADHESION, LIEN_MON_ESPACE } from "@/lib/liensVendeur";
import ChampEntreprise from "./ChampEntreprise";
import FormulaireInscription from "./FormulaireInscription";

export const metadata: Metadata = {
  title: "Créer un compte professionnel",
  robots: { index: false },
};

/**
 * Un marchand ou un créateur demande son adhésion : SIREN vérifié dans
 * l'annuaire officiel, justificatif facultatif joint. Le compte s'ouvre une
 * fois validé par TROOVANTE.
 */
export default async function PageInscriptionVendeur() {
  if (await vendeurConnecte()) redirect(LIEN_ESPACE_VENDEUR);

  return (
    <CarteAcces
      large
      titreInter
      titre="Devenir vendeur"
      sousTitre="Marchands et créateurs : demandez l’ouverture de votre espace. Nous vérifions votre entreprise, puis vous pourrez déposer vos objets."
      pied={
        <p className={a.ligne}>
          Déjà un compte ? <Link href={LIEN_MON_ESPACE}>Se connecter</Link>
        </p>
      }
    >
      {connexionVendeurConfiguree ? (
        <FormulaireInscription retour={LIEN_ESPACE_VENDEUR}>
          <fieldset className={a.choix}>
            <legend className={a.libelle}>Vous êtes</legend>
            {PROFILS.map((profil, rang) => (
              <label key={profil.valeur} className={a.option}>
                <input type="radio" name="profil" value={profil.valeur} defaultChecked={rang === 0} required />
                <span className={a.optionTitre}>{profil.label}</span>
                <span className={a.optionDetail}>{profil.detail}</span>
              </label>
            ))}
          </fieldset>

          <ChampEntreprise />

          <div className={a.deuxColonnes}>
            <Champ prefixe="inscription" name="prenom" libelle="Prénom" autoComplete="given-name" maxLength={80} />
            <Champ prefixe="inscription" name="nom" libelle="Nom" autoComplete="family-name" maxLength={120} />
          </div>

          <Champ
            prefixe="inscription"
            name="societe"
            libelle="Nom de la boutique ou de l’atelier"
            autoComplete="organization"
            maxLength={160}
            requis={false}
            aide="Il s’affiche sur les fiches de vos objets (sinon votre prénom et votre nom). Modifiable ensuite dans vos réglages."
          />

          <Champ prefixe="inscription" name="email" libelle="E-mail" type="email" autoComplete="email" maxLength={160} placeholder="vous@exemple.fr" />

          <div className={a.deuxColonnes}>
            <Champ prefixe="inscription" name="telephone" libelle="Téléphone" type="tel" autoComplete="tel" maxLength={30} />
            <Champ prefixe="inscription" name="ville" libelle="Ville" autoComplete="address-level2" maxLength={120} requis={false} />
          </div>

          <div className={a.champ}>
            <div className={a.deuxColonnes}>
              <Champ
                prefixe="inscription"
                name="site_internet"
                libelle="Site internet"
                autoComplete="url"
                inputMode="url"
                maxLength={200}
                placeholder="www.maboutique.fr"
                requis={false}
              />
              <Champ
                prefixe="inscription"
                name="instagram"
                libelle="Instagram"
                autoComplete="off"
                maxLength={200}
                placeholder="@maboutique"
                requis={false}
              />
            </div>
            <span className={a.aide}>Visibles de tous, sur votre boutique et sous vos objets. Modifiables dans vos réglages.</span>
          </div>

          <fieldset className={a.justificatifs}>
            <legend className={a.libelle}>
              Justificatif<span className={a.facultatif}> · facultatif</span>
            </legend>
            <p className={a.aide}>
              Attestation URSSAF ou extrait Kbis. PDF ou photo, 10 Mo au plus. Il n’est vu que par TROOVANTE.
            </p>
            <select name="justificatif_type" defaultValue="" aria-label="Type de document" className={a.saisie}>
              <option value="">Choisir le type de document</option>
              {JUSTIFICATIFS_PROPOSES.map((justificatif) => (
                <option key={justificatif.cle} value={justificatif.cle}>
                  {justificatif.libelle}
                </option>
              ))}
            </select>
            <label className={a.fichier}>
              <span className={a.optionTitre}>Fichier du justificatif</span>
              <input
                type="file"
                name="justificatif"
                accept={Object.keys(FORMATS_JUSTIFICATIF).join(",")}
                className={a.fichierSaisie}
              />
            </label>
          </fieldset>

          <ChampSecret
            name="mot_de_passe"
            libelle="Mot de passe"
            aide="8 caractères au moins."
            autoComplete="new-password"
            minLength={8}
          />

          <label className={a.case}>
            <input type="checkbox" name="conditions" required />
            <span>
              J’ai lu et j’accepte les{" "}
              <Link href={LIEN_ADHESION} target="_blank" className={a.lienDiscret}>
                conditions de l’adhésion
              </Link>{" "}
              : un ticket par objet mis en ligne, vente en direct avec l’acheteur, expédition par mes soins.
            </span>
          </label>
        </FormulaireInscription>
      ) : (
        <p className={a.aide}>La base de données n’est pas branchée : l’inscription est impossible.</p>
      )}
    </CarteAcces>
  );
}
