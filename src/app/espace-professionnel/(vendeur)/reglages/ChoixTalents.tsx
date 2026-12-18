"use client";

import { useState, useTransition, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { estRedirection } from "@/lib/redirection";
import { TALENTS, cleTalent } from "@/lib/talents";
import { modifierTalents, type EtatCoordonnees } from "../../actionsReglages";
import s from "./reglages.module.css";

const INITIAL: EtatCoordonnees = { statut: "initial" };

/** « Je suis un talent » et le choix des spécialités, affichées dans le menu Talents du site. */
export default function ChoixTalents({ talents }: { talents: string[] }) {
  const [actif, setActif] = useState(talents.length > 0);
  const [etat, setEtat] = useState<EtatCoordonnees>(INITIAL);
  const [enCours, demarrer] = useTransition();

  const enregistrer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        setEtat(await modifierTalents(INITIAL, donnees));
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  return (
    <form onSubmit={enregistrer} className={s.formulaire}>
      <label className={f.check}>
        <input type="checkbox" name="talent" value="oui" checked={actif} onChange={(e) => setActif(e.target.checked)} />
        <span>
          Je suis un talent : je crée moi-même les pièces que je vends.
          <span className={s.aide}> Votre boutique apparaît alors dans le menu « Talents » du site.</span>
        </span>
      </label>

      {actif && (
        <div className={s.talents}>
          {TALENTS.map((categorie) => (
            <fieldset key={categorie.slug} className={s.talentGroupe}>
              <legend className={s.petitTitre}>{categorie.nom}</legend>
              {categorie.sous.map((sous) => {
                const cle = cleTalent(categorie.slug, sous.slug);
                return (
                  <label key={cle} className={f.check}>
                    <input type="checkbox" name="specialite" value={cle} defaultChecked={talents.includes(cle)} />
                    <span>{sous.nom}</span>
                  </label>
                );
              })}
            </fieldset>
          ))}
          <p className={s.aide}>Cochez une ou plusieurs spécialités : vous apparaîtrez dans chacune. Celles de vos créations en vente s’ajoutent d’elles-mêmes.</p>
        </div>
      )}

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
