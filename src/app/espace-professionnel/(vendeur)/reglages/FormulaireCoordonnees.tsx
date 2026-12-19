"use client";

import { useState, useTransition, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { estRedirection } from "@/lib/redirection";
import { modifierCoordonnees, type EtatCoordonnees } from "../../actionsReglages";
import s from "./reglages.module.css";

type Props = {
  boutique: string;
  prenom: string;
  nom: string;
  telephone: string;
  ville?: string;
  adresse?: string;
  telephonePublic?: string;
  emailPublic?: string;
  siteInternet?: string;
  instagram?: string;
};

const INITIAL: EtatCoordonnees = { statut: "initial" };

/** Nom de la boutique et coordonnées du vendeur. En cas de refus, la saisie reste en place. */
export default function FormulaireCoordonnees({
  boutique,
  prenom,
  nom,
  telephone,
  ville,
  adresse,
  telephonePublic,
  emailPublic,
  siteInternet,
  instagram,
}: Props) {
  const [etat, setEtat] = useState<EtatCoordonnees>(INITIAL);
  const [enCours, demarrer] = useTransition();

  const enregistrer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        setEtat(await modifierCoordonnees(INITIAL, donnees));
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  return (
    <form onSubmit={enregistrer} className={s.formulaire}>
      <label className={f.field}>
        Nom de la boutique
        <input name="boutique" defaultValue={boutique} required maxLength={160} autoComplete="organization" />
        <span className={f.hint}>Il s’affiche sur les fiches de vos objets et sur votre page boutique.</span>
      </label>

      <hr className={s.separateur} />
      <h3 className={s.petitTitre}>Vos coordonnées</h3>
      <div className={s.deuxColonnes}>
        <label className={f.field}>
          Prénom
          <input name="prenom" defaultValue={prenom} required maxLength={80} autoComplete="given-name" />
        </label>
        <label className={f.field}>
          Nom
          <input name="nom" defaultValue={nom} required maxLength={120} autoComplete="family-name" />
        </label>
      </div>
      <label className={f.field}>
        Téléphone
        <input name="telephone" type="tel" defaultValue={telephone} required maxLength={40} autoComplete="tel" />
        <span className={f.hint}>Réservé à TROOVANTE : ce numéro n’est pas affiché sur le site.</span>
      </label>
      <label className={f.field}>
        Ville
        <input name="ville" defaultValue={ville ?? ""} maxLength={120} autoComplete="address-level2" />
      </label>

      <hr className={s.separateur} />
      <h3 className={s.petitTitre}>Coordonnées visibles sur le site</h3>
      <p className={s.aide}>
        Facultatives. Ce que vous remplissez ici s’affiche, pour tous les visiteurs, sous la fiche de vos objets et sur
        votre page boutique.
      </p>
      <label className={f.field}>
        Adresse complète
        <input
          name="adresse"
          defaultValue={adresse ?? ""}
          maxLength={200}
          autoComplete="street-address"
          placeholder="12 rue Jacob, 75006 Paris"
        />
        <span className={f.hint}>Sans adresse, seule la ville apparaît.</span>
      </label>
      <label className={f.field}>
        Téléphone public
        <input name="telephonePublic" type="tel" defaultValue={telephonePublic ?? ""} maxLength={40} autoComplete="off" />
      </label>
      <label className={f.field}>
        E-mail public
        <input name="emailPublic" type="email" defaultValue={emailPublic ?? ""} maxLength={160} autoComplete="off" />
        <span className={f.hint}>Pour les visiteurs seulement : il ne change pas votre adresse de connexion.</span>
      </label>
      <label className={f.field}>
        Site internet
        <input
          name="siteInternet"
          inputMode="url"
          defaultValue={siteInternet ?? ""}
          maxLength={200}
          autoComplete="url"
          placeholder="www.maboutique.fr"
        />
      </label>
      <label className={f.field}>
        Instagram
        <input
          name="instagram"
          defaultValue={instagram ? `@${instagram}` : ""}
          maxLength={200}
          autoComplete="off"
          placeholder="@maboutique"
        />
      </label>
      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}
      {etat.statut === "ok" && (
        <p className={s.confirmation} role="status">
          {etat.message}
        </p>
      )}
      <div>
        <Button type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
