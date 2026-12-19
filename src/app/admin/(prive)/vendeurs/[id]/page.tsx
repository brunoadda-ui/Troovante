import Link from "next/link";
import { notFound } from "next/navigation";
import f from "@/components/ui/form.module.css";
import { lienTelephone } from "@/data/site";
import { exigerAdmin } from "@/lib/auth";
import { listerDepotsDuVendeur, type StatutDepot } from "@/lib/depots";
import { formatPrix } from "@/lib/format";
import { liensJustificatifs, lireVendeur, mouvementsTickets, nomPublic, soldeTickets, type MouvementTickets } from "@/lib/vendeurs";
import { changerActivation, changerEmail, changerTickets, changerValidation, modifierVendeur } from "../../../actionsVendeurs";
import s from "../../../admin.module.css";
import ChampsVendeur from "../ChampsVendeur";
import FormulaireAction from "../FormulaireAction";
import NouveauCode from "../NouveauCode";
import SupprimerVendeur from "../SupprimerVendeur";

type Props = { params: Promise<{ id: string }> };

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

const STATUTS: Record<StatutDepot, string> = { nouveau: "À traiter", publie: "Publié", refuse: "Refusé" };

const MOTIFS: Record<MouvementTickets["motif"], string> = {
  offert: "Ajout",
  publication: "Publication d’un objet",
  correction: "Retrait",
};

export default async function PageVendeur({ params }: Props) {
  await exigerAdmin();

  const vendeur = await lireVendeur((await params).id);
  if (!vendeur) notFound();

  const [solde, mouvements, depots, justificatifs] = await Promise.all([
    soldeTickets(vendeur),
    mouvementsTickets(vendeur.id),
    listerDepotsDuVendeur(vendeur.id),
    liensJustificatifs(vendeur),
  ]);
  const entreprise = vendeur.entreprise;

  return (
    <div className={`container ${s.page}`}>
      <Link href="/admin/vendeurs" className={s.back}>
        ← Tous les vendeurs
      </Link>
      <div>
        <h1 className={s.title}>{nomPublic(vendeur)}</h1>
        <p className={s.muted}>
          Vendeur depuis le {date.format(new Date(vendeur.creeLe))}
          {vendeur.compteTest && " · Compte de test"}
          {!vendeur.actif && " · Désactivé"}
          {vendeur.validation === "en_attente" && " · À valider"}
          {vendeur.validation === "refusee" && " · Demande refusée"}
        </p>
      </div>

      <div className={s.detail}>
        <div className={s.column}>
          {(entreprise || vendeur.validation !== "validee") && (
            <div className={s.block}>
              <h2 className={s.subtitle}>Entreprise et justificatifs</h2>
              {entreprise?.siren ? (
                <div className={s.card}>
                  <strong>{entreprise.raisonSociale ?? "Raison sociale inconnue"}</strong>
                  <span>
                    SIREN {entreprise.siren}
                    {entreprise.siret && ` · SIRET ${entreprise.siret}`}
                  </span>
                  {entreprise.adresse && <span>{entreprise.adresse}</span>}
                  {entreprise.dirigeant && <span>Dirigeant : {entreprise.dirigeant}</span>}
                  <a
                    href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${entreprise.siren}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Voir la fiche officielle
                  </a>
                  <div className={s.muted}>Lu dans l’annuaire officiel à l’inscription.</div>
                </div>
              ) : (
                <p className={s.muted}>Aucun SIREN enregistré pour ce vendeur.</p>
              )}
              {(entreprise || vendeur.validation !== "validee") && (
                <ul className={s.historique}>
                  {justificatifs.length === 0 ? (
                    <li>
                      <span className={s.muted}>Aucun justificatif joint.</span>
                    </li>
                  ) : (
                    justificatifs.map(({ libelle, lien }) => (
                      <li key={libelle}>
                        <span>{libelle}</span>
                        {lien ? (
                          <a href={lien} target="_blank" rel="noreferrer">
                            Ouvrir
                          </a>
                        ) : (
                          <span className={s.muted}>Fichier introuvable</span>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              )}

              {vendeur.validation === "validee" ? (
                vendeur.validationLe && (
                  <p className={s.muted}>Compte validé le {dateHeure.format(new Date(vendeur.validationLe))}.</p>
                )
              ) : (
                <>
                  <p>
                    {vendeur.validation === "en_attente"
                      ? "Ce compte attend votre validation : le vendeur ne peut pas encore se connecter."
                      : `Demande refusée${vendeur.validationLe ? ` le ${dateHeure.format(new Date(vendeur.validationLe))}` : ""} : le vendeur ne peut pas se connecter.`}
                  </p>
                  <div className={s.row2}>
                    <FormulaireAction
                      action={changerValidation}
                      caches={{ id: vendeur.id, decision: "validee" }}
                      bouton="Valider le compte"
                    />
                    {vendeur.validation === "en_attente" && (
                      <FormulaireAction
                        action={changerValidation}
                        caches={{ id: vendeur.id, decision: "refusee" }}
                        bouton="Refuser"
                        variante="secondary"
                        confirmation={`Refuser la demande de ${nomPublic(vendeur)} ? Le vendeur ne pourra pas se connecter.`}
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          <div className={s.block}>
            <h2 className={s.subtitle}>Code d’accès</h2>
            <div className={s.card}>
              <a href={`mailto:${vendeur.email}`}>{vendeur.email}</a>
              <a href={lienTelephone(vendeur.telephone)}>{vendeur.telephone}</a>
              <div className={s.muted}>
                {vendeur.codeCreeLe
                  ? `Code actuel créé le ${dateHeure.format(new Date(vendeur.codeCreeLe))}. Il n’est affiché qu’au moment de sa création : en cas de perte, créez-en un nouveau.`
                  : "Aucun code créé pour l’instant."}
              </div>
            </div>
            <NouveauCode vendeurId={vendeur.id} premier={!vendeur.codeCreeLe} />
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Tickets</h2>
            {solde.illimite ? (
              <p>Tickets illimités : c’est un compte de test.</p>
            ) : (
              <>
                <p>
                  <strong>
                    {solde.restants} ticket{solde.restants > 1 ? "s" : ""}
                  </strong>
                  {solde.reserves > 0
                    ? `, dont ${solde.reserves} réservé${solde.reserves > 1 ? "s" : ""} par des objets à traiter : ${solde.disponibles} disponible${solde.disponibles > 1 ? "s" : ""} pour un nouveau dépôt.`
                    : "."}
                </p>
                <FormulaireAction
                  action={changerTickets}
                  caches={{ id: vendeur.id }}
                  bouton="Enregistrer"
                  variante="secondary"
                  viderSiOk
                >
                  <div className={s.row2}>
                    <label className={f.field}>
                      Tickets à ajouter
                      <span className={f.hint}>Précédé de « - » pour en retirer.</span>
                      <input type="text" name="quantite" required maxLength={8} placeholder="5" />
                    </label>
                    <label className={f.field}>
                      <span>
                        Note <span className={f.optional}>(facultatif)</span>
                      </span>
                      <input type="text" name="note" maxLength={300} placeholder="Offerts au lancement" />
                    </label>
                  </div>
                </FormulaireAction>
              </>
            )}
            {mouvements.length > 0 && (
              <ul className={s.historique}>
                {mouvements.map((m) => (
                  <li key={m.id}>
                    <span className={s.historiqueQuantite}>{m.quantite > 0 ? `+${m.quantite}` : m.quantite}</span>
                    <span>
                      {MOTIFS[m.motif]}
                      {m.note ? ` — ${m.note}` : ""}
                      {m.depotId && (
                        <>
                          {" "}
                          (<Link href={`/admin/depots/${m.depotId}`}>voir le dépôt</Link>)
                        </>
                      )}
                    </span>
                    <span className={s.rowMeta}>{dateHeure.format(new Date(m.creeLe))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Dépôts</h2>
            {depots.length === 0 ? (
              <p className={s.muted}>Aucun objet déposé pour l’instant.</p>
            ) : (
              <ul className={s.historique}>
                {depots.map((depot) => (
                  <li key={depot.id}>
                    <span className={s.historiqueQuantite}>{STATUTS[depot.statut]}</span>
                    <Link href={`/admin/depots/${depot.id}`}>{depot.titre}</Link>
                    <span className={s.rowMeta}>
                      {formatPrix(depot.prixSouhaite)} · {date.format(new Date(depot.creeLe))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={s.column}>
          <div className={s.block}>
            <h2 className={s.subtitle}>Coordonnées</h2>
            <FormulaireAction action={modifierVendeur} caches={{ id: vendeur.id }} bouton="Enregistrer les modifications">
              <ChampsVendeur vendeur={vendeur} />
            </FormulaireAction>
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>E-mail de connexion</h2>
            <FormulaireAction
              action={changerEmail}
              caches={{ id: vendeur.id }}
              bouton="Changer l’adresse"
              variante="secondary"
              confirmation={`Changer l’adresse de connexion de ${nomPublic(vendeur)} ? L’ancienne ne fonctionnera plus.`}
            >
              <label className={f.field}>
                Adresse e-mail
                <span className={f.hint}>
                  Le vendeur se connecte avec elle et y reçoit les e-mails du site. Son mot de passe ne change pas :
                  prévenez-le, et vérifiez qu’il a accès à cette boîte.
                </span>
                <input key={vendeur.email} type="email" name="email" required maxLength={160} defaultValue={vendeur.email} autoComplete="off" />
              </label>
            </FormulaireAction>
          </div>

          <div className={s.status}>
            <h2 className={s.subtitle}>{vendeur.actif ? "Compte actif" : "Compte désactivé"}</h2>
            <p>
              {vendeur.actif
                ? "Désactiver le compte bloque l’accès à l’espace vendeur et retire ses objets du site. Tout revient à la réactivation."
                : "Le vendeur ne peut plus se connecter et ses objets ne sont plus visibles sur le site."}
            </p>
            <FormulaireAction
              action={changerActivation}
              caches={{ id: vendeur.id }}
              bouton={vendeur.actif ? "Désactiver le compte" : "Réactiver le compte"}
              variante={vendeur.actif ? "secondary" : "primary"}
              confirmation={
                vendeur.actif ? `Désactiver ${nomPublic(vendeur)} ? Ses objets seront retirés du site.` : undefined
              }
            />
          </div>

          {vendeur.validation !== "validee" && (
            <div className={s.zoneSuppression}>
              <h2 className={s.subtitle}>Supprimer le vendeur</h2>
              <p>
                Sa fiche, son compte de connexion, sa boutique et ses justificatifs seront effacés, sans retour possible.
                La personne pourra se réinscrire avec la même adresse.
              </p>
              <SupprimerVendeur vendeurId={vendeur.id} nom={nomPublic(vendeur)} email={vendeur.email} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
