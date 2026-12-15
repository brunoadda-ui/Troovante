"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, CircleAlert, Loader2 } from "lucide-react";
import a from "@/components/Acces/acces.module.css";
import type { Entreprise } from "@/lib/annuaireEntreprises";
import { chercherEntreprise } from "../../connexion/actions";

type Etat =
  | { statut: "vide" }
  | { statut: "recherche" }
  | { statut: "trouve"; entreprise: Entreprise }
  | { statut: "erreur"; message: string };

const chiffres = (texte: string) => texte.replace(/\D/g, "");

/**
 * Champ SIREN / SIRET. Dès que le numéro est complet (9 ou 14 chiffres), la
 * société est cherchée dans l'annuaire officiel et affichée en lecture seule.
 * Le champ est facultatif (depuis le 15 décembre 2026) : vide, le formulaire
 * part ; rempli, il ne part que si la société est trouvée et ouverte.
 */
export default function ChampEntreprise() {
  const [numero, setNumero] = useState("");
  const [etat, setEtat] = useState<Etat>({ statut: "vide" });
  const saisie = useRef<HTMLInputElement>(null);
  const derniere = useRef(0);
  const minuteur = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(minuteur.current), []);

  const saisir = (valeur: string) => {
    setNumero(valeur);
    window.clearTimeout(minuteur.current);
    const brut = chiffres(valeur);
    // Une réponse arrivée après une nouvelle saisie est ignorée.
    const tour = ++derniere.current;
    if (brut.length !== 9 && brut.length !== 14) {
      setEtat({ statut: "vide" });
      return;
    }
    setEtat({ statut: "recherche" });
    minuteur.current = window.setTimeout(async () => {
      try {
        const resultat = await chercherEntreprise(brut);
        if (tour !== derniere.current) return;
        setEtat(resultat.ok ? { statut: "trouve", entreprise: resultat.entreprise } : { statut: "erreur", message: resultat.message });
      } catch {
        if (tour === derniere.current) {
          setEtat({ statut: "erreur", message: "La recherche n’a pas abouti. Vérifiez votre connexion et réessayez." });
        }
      }
    }, 350);
  };

  // Le navigateur refuse d'envoyer le formulaire tant que l'entreprise n'est pas trouvée.
  useEffect(() => {
    const champ = saisie.current;
    if (!champ) return;
    const brut = chiffres(numero);
    const message =
      etat.statut === "trouve"
        ? ""
        : etat.statut === "erreur"
          ? etat.message
          : etat.statut === "recherche"
            ? "Recherche de votre entreprise en cours…"
            : brut.length > 0
              ? "Le SIREN compte 9 chiffres, le SIRET 14."
              : "";
    champ.setCustomValidity(message);
  }, [etat, numero]);

  return (
    <div className={a.champ}>
      <label htmlFor="inscription-siren" className={a.libelle}>
        SIREN ou SIRET
        <span className={a.facultatif}> · facultatif</span>
      </label>
      <span id="inscription-siren-aide" className={a.aide}>
        9 chiffres pour l’entreprise, 14 pour un établissement précis.
      </span>
      <div className={a.saisieAvecBouton}>
        <input
          ref={saisie}
          id="inscription-siren"
          name="siren"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          placeholder="123 456 789"
          value={numero}
          onChange={(evenement) => saisir(evenement.target.value)}
          aria-describedby="inscription-siren-aide inscription-siren-resultat"
          aria-invalid={etat.statut === "erreur" || undefined}
          className={a.saisie}
        />
        {etat.statut === "recherche" && (
          <Loader2 size={18} aria-hidden="true" className={`${a.tourne} ${a.sirenAttente}`} />
        )}
      </div>

      <div id="inscription-siren-resultat" aria-live="polite">
        {etat.statut === "trouve" && (
          <div className={a.fiche}>
            <Building2 size={18} aria-hidden="true" className={a.ficheIcone} />
            <dl className={a.ficheDetail}>
              <dt className={a.ficheNom}>{etat.entreprise.nom}</dt>
              <dd>{etat.entreprise.adresse}</dd>
              {etat.entreprise.dirigeant && <dd>Dirigeant : {etat.entreprise.dirigeant}</dd>}
              <dd className={a.ficheSource}>Source : annuaire officiel des entreprises (INSEE)</dd>
            </dl>
          </div>
        )}
        {etat.statut === "erreur" && (
          <div role="alert" className={a.alerte}>
            <CircleAlert size={14} aria-hidden="true" className={a.alerteIcone} />
            {etat.message}
          </div>
        )}
      </div>
    </div>
  );
}
