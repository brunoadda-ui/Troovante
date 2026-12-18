"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, CircleAlert, ImagePlus, LoaderCircle, Sparkles, Ticket, X } from "lucide-react";
import Button from "@/components/ui/Button";
import { ChoiceCard, Field, FieldLabel, FieldRow, FormSection, Input, Select, Textarea } from "@/components/ui/Field";
import f from "@/components/ui/form.module.css";
import {
  CHOIX_AUTRE,
  FORMATS_PHOTO,
  PHOTOS_MAX,
  STOCKAGE_DEPOTS,
  TAILLE_PHOTO_MAX,
  listesDeClassement,
} from "@/lib/depot";
import { TECHNIQUE_MAX, TIRAGES, UNIVERS_CREATIONS, trouverSpecialite } from "@/lib/creation";
import { proposerDescriptionModele } from "@/lib/descriptionModele";
import { cleSous } from "@/lib/filtres";
import { supabase } from "@/lib/supabase";
import { TALENTS, cleTalent } from "@/lib/talents";
import { alleger } from "@/lib/imagesNavigateur";
import type { GroupeFiltres } from "@/lib/types";
import { LIEN_ESPACE_VENDEUR } from "@/lib/liensVendeur";
import { enregistrerDepot, preparerEnvoi } from "../../actions";
import s from "./deposer.module.css";

type PhotoChoisie = { fichier: File; apercu: string };

/** Les parties du formulaire, dans l'ordre de la barre de progression. */
const PARTIES = [
  { id: "depot-partie-photos", titre: "Photos" },
  { id: "depot-partie-objet", titre: "L’objet" },
  { id: "depot-partie-prix", titre: "Dimensions et prix" },
  { id: "depot-partie-engagement", titre: "Engagement" },
] as const;

/** Si la liste a déjà son choix « Autre », le choix de secours devient « Je ne sais pas ». */
const libelleAutre = (options: string[]) =>
  options.includes("Autre") ? "Je ne sais pas" : "Autre / je ne sais pas";

/** Une partie est remplie quand tous ses champs obligatoires le sont. */
function partieRemplie(formulaire: HTMLFormElement, id: string): boolean {
  const partie = formulaire.querySelector(`#${id}`);
  if (!partie) return false;
  const champs = partie.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "input[required], select[required], textarea[required]",
  );
  return Array.from(champs).every((champ) => champ.checkValidity());
}

type Props = {
  univers: { slug: string; nom: string; filtres: GroupeFiltres[] }[];
  /** Sans limite de tickets, la mention du ticket réservé est masquée. */
  illimite?: boolean;
  /** Formulaire des créateurs : spécialité Talents à la place de la catégorie du site, année, technique, exemplaires. */
  createur?: boolean;
  /** Styles proposés aux créateurs. */
  styles?: string[];
  /** Spécialité du créateur (« artisan-d-art/ceramique »), choisie d'office. */
  specialite?: string;
};

export default function FormulaireDepot({ univers, illimite = false, createur = false, styles = [], specialite = "" }: Props) {
  const [categorieTalent, setCategorieTalent] = useState(specialite.split("/")[0]);
  const [tirage, setTirage] = useState("");
  const [universSlug, setUniversSlug] = useState("");
  // Valeur choisie dans chaque déroulant qui a des sous-catégories (la catégorie de la Galerie d’art…).
  const [choix, setChoix] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<PhotoChoisie[]>([]);
  const [phase, setPhase] = useState<"saisie" | "envoi" | "termine">("saisie");
  const [avancement, setAvancement] = useState("");
  // Nom de l’objet qui vient d’être déposé, repris dans le message de confirmation.
  const [nomDepose, setNomDepose] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  // Des fichiers sont en train d’être glissés au-dessus de la zone des photos.
  const [survol, setSurvol] = useState(false);
  const [description, setDescription] = useState("");
  // Nombre de propositions déjà faites : chaque clic donne une autre variante du texte.
  const [propositions, setPropositions] = useState(0);
  const hautDePage = useRef<HTMLDivElement>(null);
  const formulaireRef = useRef<HTMLFormElement>(null);
  // Les parties déjà remplies, pour la barre de progression.
  const [remplies, setRemplies] = useState<boolean[]>(PARTIES.map(() => false));

  const evaluer = useCallback(() => {
    const formulaire = formulaireRef.current;
    if (!formulaire) return;
    setRemplies(
      PARTIES.map((partie) =>
        partie.id === "depot-partie-photos" ? photos.length > 0 : partieRemplie(formulaire, partie.id),
      ),
    );
  }, [photos.length]);

  // Les photos, la description proposée et la catégorie changent sans saisie au clavier.
  useEffect(() => {
    evaluer();
  }, [evaluer, description, universSlug, choix, categorieTalent, tirage]);

  const ajouter = async (fichiers: FileList | null) => {
    if (!fichiers) return;
    setErreur(null);
    const places = PHOTOS_MAX - photos.length;
    const nouvelles: PhotoChoisie[] = [];
    for (const fichier of Array.from(fichiers).slice(0, places)) {
      if (!FORMATS_PHOTO[fichier.type]) {
        setErreur("Les photos doivent être au format JPEG, PNG ou WebP.");
        continue;
      }
      const allegee = await alleger(fichier);
      if (allegee.size > TAILLE_PHOTO_MAX) {
        setErreur("Une photo dépasse la taille maximale de 15 Mo.");
        continue;
      }
      nouvelles.push({ fichier: allegee, apercu: URL.createObjectURL(allegee) });
    }
    if (fichiers.length > places) setErreur(`Vous pouvez envoyer ${PHOTOS_MAX} photos au maximum.`);
    setPhotos((actuelles) => [...actuelles, ...nouvelles].slice(0, PHOTOS_MAX));
  };

  const retirer = (rang: number) => {
    URL.revokeObjectURL(photos[rang].apercu);
    setPhotos((actuelles) => actuelles.filter((_, i) => i !== rang));
  };

  const mettreEnPremier = (rang: number) =>
    setPhotos((actuelles) => [actuelles[rang], ...actuelles.filter((_, i) => i !== rang)]);

  const soumettre = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const formulaire = evenement.currentTarget;
    if (photos.length === 0) {
      setErreur("Ajoutez au moins une photo de l’objet.");
      return;
    }

    setErreur(null);
    setPhase("envoi");
    const echec = (message: string) => {
      setErreur(message);
      setPhase("saisie");
    };

    try {
      setAvancement("Préparation de l’envoi…");
      const preparation = await preparerEnvoi(photos.map((p) => ({ type: p.fichier.type, taille: p.fichier.size })));
      if (!preparation.ok) return echec(preparation.message);

      // Les photos partent directement du navigateur vers le stockage, une par une.
      const stockage = supabase().storage.from(STOCKAGE_DEPOTS);
      for (const [rang, envoi] of preparation.envois.entries()) {
        setAvancement(`Envoi de la photo ${rang + 1} sur ${photos.length}…`);
        const { error } = await stockage.uploadToSignedUrl(envoi.chemin, envoi.jeton, photos[rang].fichier, {
          contentType: photos[rang].fichier.type,
        });
        if (error) return echec("Une photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.");
      }

      setAvancement("Enregistrement de votre dépôt…");
      const donnees = new FormData(formulaire);
      donnees.set("depotId", preparation.depotId);
      const reponse = await enregistrerDepot(donnees);
      if (!reponse.ok) return echec(reponse.message);

      setNomDepose(String(donnees.get("titre") ?? "").trim());
      photos.forEach((p) => URL.revokeObjectURL(p.apercu));
      setPhotos([]);
      setUniversSlug("");
      setChoix({});
      setCategorieTalent(specialite.split("/")[0]);
      setTirage("");
      setDescription("");
      setPropositions(0);
      setPhase("termine");
      hautDePage.current?.scrollIntoView({ block: "start" });
    } catch {
      echec("Votre dépôt n’a pas pu être envoyé. Vérifiez votre connexion et réessayez.");
    }
  };

  if (phase === "termine") {
    return (
      <div ref={hautDePage} className={s.done} role="status">
        <h2 className={s.doneTitle}>
          {nomDepose ? `Merci, votre objet « ${nomDepose} » est bien reçu.` : "Merci, votre objet est bien reçu."}
        </h2>
        <p>Votre objet est en attente de vérification. Une fois votre demande validée, votre objet sera publié.</p>
        <div className={s.doneActions}>
          {/* Un nouvel affichage de la page recalcule les tickets restants. */}
          <Button href="/espace-professionnel/deposer" onClick={() => setPhase("saisie")}>
            {createur ? "Déposer une autre création" : "Déposer un autre objet"}
          </Button>
          <Button variant="secondary" href={LIEN_ESPACE_VENDEUR}>
            Retour à mon espace
          </Button>
        </div>
      </div>
    );
  }

  const enEnvoi = phase === "envoi";
  const choisi = univers.find((u) => u.slug === universSlug);
  const listes = choisi ? listesDeClassement(choisi.slug, choisi.filtres) : [];
  // La proposition de texte s'appuie sur la catégorie du site, ou sur la catégorie Talents d'un créateur.
  const peutProposer = createur ? Boolean(categorieTalent) : Boolean(choisi);
  const metier = TALENTS.find((t) => t.slug === categorieTalent);

  /** Propose une description, sans IA, d'après la catégorie, les listes choisies et l'époque. */
  const proposer = () => {
    const formulaire = formulaireRef.current;
    if (!formulaire || !peutProposer) return;
    if (description.trim() && !window.confirm("Remplacer le texte actuel par une nouvelle proposition ?")) return;

    const saisie = new FormData(formulaire);
    const valeur = (nom: string) => {
      const brute = String(saisie.get(nom) ?? "").trim();
      return brute === CHOIX_AUTRE ? "" : brute;
    };
    const valeurs: Record<string, string> = {};
    if (createur) {
      valeurs.style = valeur("style");
      valeurs.discipline = trouverSpecialite(valeur("specialite"))?.sous.nom ?? "";
    }
    for (const groupe of listes) {
      valeurs[groupe.cle] = valeur(`attribut:${groupe.cle}`);
      valeurs[cleSous(groupe.cle)] = valeur(`attribut:${cleSous(groupe.cle)}`);
    }

    setDescription(
      proposerDescriptionModele({
        universSlug: choisi?.slug ?? UNIVERS_CREATIONS,
        valeurs,
        clePrecision: cleSous("categories"),
        origine: valeur("origine"),
        variante: propositions,
      }),
    );
    setPropositions((n) => n + 1);
  };

  return (
    <div ref={hautDePage}>
      {/* Pas de onInput ici : sur une liste déroulante il se déclenche avant onChange, et le
          réaffichage remettrait la catégorie à vide avant que le choix soit enregistré. */}
      <form ref={formulaireRef} className={s.form} onSubmit={soumettre} onChange={evaluer}>
        {/* Barre de progression : reste en haut de l'écran et avance au fil des parties remplies. */}
        <nav className={s.progression} aria-label="Avancement du dépôt">
          <ol className={s.etapes}>
            {PARTIES.map((partie, rang) => (
              <li key={partie.id}>
                <a href={`#${partie.id}`} className={`${s.etape} ${remplies[rang] ? s.etapeFaite : ""}`}>
                  {remplies[rang] && <Check size={13} strokeWidth={2} aria-hidden="true" />}
                  {createur && partie.id === "depot-partie-objet" ? "Votre création" : partie.titre}
                  {remplies[rang] && <span className="visually-hidden"> (remplie)</span>}
                </a>
              </li>
            ))}
          </ol>
          <span className={s.compte}>
            <span className={s.compteTexte}>Parties remplies </span>
            {remplies.filter(Boolean).length} / {PARTIES.length}
          </span>
          <div className={s.jauge} aria-hidden="true">
            <div
              className={s.jaugeRemplie}
              style={{ width: `${(remplies.filter(Boolean).length / PARTIES.length) * 100}%` }}
            />
          </div>
        </nav>

        {/* Piège à robots : invisible et à laisser vide. */}
        <input type="text" name="site_web" tabIndex={-1} autoComplete="off" className={f.trap} aria-hidden="true" />

        <FormSection
          id="depot-partie-photos"
          titre="Les photos"
          description={`De 1 à ${PHOTOS_MAX} photos. La première est la photo principale : l’objet en entier, net, en lumière naturelle si possible.`}
        >
          {photos.length < PHOTOS_MAX && (
            <label
              className={`${s.dropzone} ${survol ? s.dropzoneActive : ""} ${photos.length > 0 ? s.dropzoneCompact : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setSurvol(true);
              }}
              onDragLeave={() => setSurvol(false)}
              onDrop={(e) => {
                e.preventDefault();
                setSurvol(false);
                void ajouter(e.dataTransfer.files);
              }}
            >
              <span className={s.dropzoneIcon}>
                <ImagePlus size={20} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <span className={s.dropzoneText}>
                <span className={s.dropzoneTitle}>
                  Glissez vos photos ici ou <span className={s.dropzoneLink}>parcourez vos fichiers</span>
                </span>
                <span className={s.dropzoneHint}>
                  JPEG, PNG ou WebP · 15 Mo maximum · {photos.length} / {PHOTOS_MAX} ajoutée
                  {photos.length > 1 ? "s" : ""}
                </span>
              </span>
              <input
                type="file"
                accept={Object.keys(FORMATS_PHOTO).join(",")}
                multiple
                className="visually-hidden"
                onChange={(e) => {
                  void ajouter(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {photos.length > 0 && (
            <div className={s.photos}>
              {photos.map((photo, rang) => (
                <div key={photo.apercu} className={s.photo}>
                  <Image src={photo.apercu} alt={`Photo ${rang + 1}`} fill unoptimized className={s.photoImg} />
                  {rang === 0 ? (
                    <span className={s.photoMain}>Principale</span>
                  ) : (
                    <button
                      type="button"
                      className={s.photoFirst}
                      title="Mettre cette photo en premier"
                      onClick={() => mettreEnPremier(rang)}
                    >
                      En principale
                    </button>
                  )}
                  <button
                    type="button"
                    className={s.photoRemove}
                    aria-label={`Retirer la photo ${rang + 1}`}
                    onClick={() => retirer(rang)}
                  >
                    <X size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <ChoiceCard
            name="mise_en_situation"
            titre="Mise en situation de l’objet"
            badge="Facultatif"
            description="Un décor créé par ordinateur autour de la photo principale, pour aider l’acheteur à se projeter."
          />
        </FormSection>

        <FormSection id="depot-partie-objet" titre={createur ? "Votre création" : "L’objet"}>
          {/* Créateurs : d'abord les catégories et spécialités du menu Talents. */}
          {createur && (
            <FieldRow>
              <Field>
                <FieldLabel htmlFor="depot-talent">Catégorie Talents</FieldLabel>
                <Select
                  id="depot-talent"
                  required
                  value={categorieTalent}
                  onChange={(e) => setCategorieTalent(e.target.value)}
                >
                  <option value="" disabled>
                    Choisir…
                  </option>
                  {TALENTS.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.nom}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field key={categorieTalent}>
                <FieldLabel htmlFor="depot-specialite">Spécialité</FieldLabel>
                <Select
                  id="depot-specialite"
                  name="specialite"
                  required
                  disabled={!metier}
                  defaultValue={specialite.startsWith(`${categorieTalent}/`) ? specialite : ""}
                >
                  <option value="" disabled>
                    {metier ? "Choisir…" : "Choisissez d’abord la catégorie"}
                  </option>
                  {metier?.sous.map((sous) => (
                    <option key={sous.slug} value={cleTalent(metier.slug, sous.slug)}>
                      {sous.nom}
                    </option>
                  ))}
                </Select>
              </Field>
            </FieldRow>
          )}

          <FieldRow>
            <Field>
              <FieldLabel htmlFor="depot-titre">{createur ? "Nom de la création" : "Nom de l’objet"}</FieldLabel>
              <Input
                id="depot-titre"
                name="titre"
                required
                maxLength={160}
                placeholder={createur ? "Vase en grès émaillé bleu" : "Commode en noyer à façade galbée"}
              />
            </Field>
            {createur ? (
              <Field>
                <FieldLabel htmlFor="depot-style" optionnel>
                  Style
                </FieldLabel>
                <Select id="depot-style" name="style" defaultValue="">
                  <option value="">Non précisé</option>
                  {styles.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
            <Field>
              <FieldLabel htmlFor="depot-univers">Catégorie</FieldLabel>
              <Select
                id="depot-univers"
                name="univers"
                required
                value={universSlug}
                onChange={(e) => {
                  setUniversSlug(e.target.value);
                  setChoix({});
                }}
              >
                <option value="" disabled>
                  Choisir…
                </option>
                {univers.map((u) => (
                  <option key={u.slug} value={u.slug}>
                    {u.nom}
                  </option>
                ))}
              </Select>
            </Field>
            )}
          </FieldRow>

          {/* Marchands : les listes de la catégorie choisie, celles du menu de l'accueil, la sous-catégorie en premier. */}
          {!createur && (
          <FieldRow>
            {listes.length === 0 ? (
              <Field>
                <FieldLabel htmlFor="depot-sous-categorie">Sous-catégorie</FieldLabel>
                <Select id="depot-sous-categorie" disabled defaultValue="">
                  <option value="">Choisissez d’abord la catégorie</option>
                </Select>
              </Field>
            ) : (
              listes.map((groupe, rang) => {
                const precisions = groupe.sousOptions?.[choix[groupe.cle] ?? ""] ?? [];
                const id = `depot-${groupe.cle}`;
                return [
                  <Field key={`${universSlug}-${groupe.cle}`}>
                    <FieldLabel htmlFor={id}>{rang === 0 ? "Sous-catégorie" : groupe.label}</FieldLabel>
                    <Select
                      id={id}
                      name={`attribut:${groupe.cle}`}
                      required
                      defaultValue=""
                      onChange={(e) => setChoix((avant) => ({ ...avant, [groupe.cle]: e.target.value }))}
                    >
                      <option value="" disabled>
                        Choisir…
                      </option>
                      {groupe.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                      <option value={CHOIX_AUTRE}>{libelleAutre(groupe.options)}</option>
                    </Select>
                  </Field>,
                  precisions.length > 0 && (
                    <Field key={`${universSlug}-${groupe.cle}-${choix[groupe.cle]}`}>
                      <FieldLabel htmlFor={`${id}-precision`}>Précision</FieldLabel>
                      <Select id={`${id}-precision`} name={`attribut:${cleSous(groupe.cle)}`} required defaultValue="">
                        <option value="" disabled>
                          Choisir…
                        </option>
                        {precisions.map((precision) => (
                          <option key={precision} value={precision}>
                            {precision}
                          </option>
                        ))}
                        <option value={CHOIX_AUTRE}>{libelleAutre(precisions)}</option>
                      </Select>
                    </Field>
                  ),
                ];
              })
            )}
          </FieldRow>
          )}

          <FieldRow>
            <Field>
              <FieldLabel htmlFor="depot-origine">{createur ? "Année de création" : "Époque et origine"}</FieldLabel>
              {createur ? (
                <Input
                  id="depot-origine"
                  name="origine"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  title="Une année en quatre chiffres"
                  maxLength={4}
                  placeholder={String(new Date().getFullYear())}
                />
              ) : (
                <Input id="depot-origine" name="origine" required maxLength={200} placeholder="France, vers 1760" />
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="depot-signature" optionnel>
                Signature ou estampille
              </FieldLabel>
              <Input id="depot-signature" name="signature" maxLength={200} placeholder="Telle qu’elle figure sur l’objet" />
            </Field>
          </FieldRow>

          {createur && (
            <>
              <Field>
                <FieldLabel htmlFor="depot-technique">Matières et technique</FieldLabel>
                <Input
                  id="depot-technique"
                  name="technique"
                  required
                  maxLength={TECHNIQUE_MAX}
                  placeholder="Grès émaillé, tourné à la main"
                />
              </Field>
              <FieldRow>
                <Field>
                  <FieldLabel htmlFor="depot-tirage">Pièce unique ou en série</FieldLabel>
                  <Select
                    id="depot-tirage"
                    name="tirage"
                    required
                    value={tirage}
                    onChange={(e) => setTirage(e.target.value)}
                  >
                    <option value="" disabled>
                      Choisir…
                    </option>
                    {TIRAGES.map((t) => (
                      <option key={t.valeur} value={t.valeur}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                {tirage === "serie" && (
                  <Field>
                    <FieldLabel htmlFor="depot-nombre">Nombre d’exemplaires</FieldLabel>
                    <Input id="depot-nombre" name="nombre" required type="number" min={2} max={100000} step={1} />
                  </Field>
                )}
              </FieldRow>
            </>
          )}

          <Field>
            <FieldLabel htmlFor="depot-etat">État</FieldLabel>
            <Textarea
              id="depot-etat"
              name="etat"
              required
              rows={3}
              maxLength={2000}
              placeholder={createur ? "Neuf, sorti de l’atelier." : "Restaurations, manques, traces d’usage."}
            />
          </Field>

          <Field>
            <div className={s.descriptionTete}>
              <FieldLabel htmlFor="depot-description">Description</FieldLabel>
              <button
                type="button"
                className={s.proposer}
                onClick={proposer}
                disabled={!peutProposer || enEnvoi}
                title={peutProposer ? undefined : "Choisissez d’abord la catégorie"}
              >
                <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />
                {propositions > 0 ? "Proposer une autre description" : "Proposer une description"}
              </button>
            </div>
            <Textarea
              id="depot-description"
              name="description"
              required
              rows={5}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Son histoire, sa fabrication, ce qui le rend singulier. Quelques lignes suffisent."
            />
            <p className={s.descriptionAide}>
              {propositions > 0
                ? "Texte à personnaliser : ajoutez ce qui rend votre objet unique (matière, histoire, détails, marques)."
                : `Le bouton propose un premier texte d’après ${createur ? "la spécialité, le style et l’année" : "la catégorie, le style et l’époque"} : choisissez-les d’abord, puis personnalisez-le.`}
            </p>
          </Field>
        </FormSection>

        <FormSection
          id="depot-partie-prix"
          titre="Dimensions et prix"
          description="Les mesures hors tout, et le prix tel qu’il sera affiché sur le site."
        >
          <FieldRow cols={4}>
            <Field>
              <FieldLabel htmlFor="depot-hauteur">Hauteur</FieldLabel>
              <Input id="depot-hauteur" inputMode="decimal" name="hauteur" required maxLength={12} suffixe="cm" />
            </Field>
            <Field>
              <FieldLabel htmlFor="depot-largeur">Largeur</FieldLabel>
              <Input id="depot-largeur" inputMode="decimal" name="largeur" required maxLength={12} suffixe="cm" />
            </Field>
            <Field>
              <FieldLabel htmlFor="depot-profondeur">Profondeur</FieldLabel>
              <Input id="depot-profondeur" inputMode="decimal" name="profondeur" maxLength={12} suffixe="cm" placeholder="Facultatif" />
            </Field>
            <Field>
              <FieldLabel htmlFor="depot-poids">Poids</FieldLabel>
              <Input id="depot-poids" inputMode="decimal" name="poids" maxLength={12} suffixe="kg" placeholder="Facultatif" />
            </Field>
          </FieldRow>
          <FieldRow>
            <Field>
              <FieldLabel htmlFor="depot-prix">Prix de vente souhaité</FieldLabel>
              <Input id="depot-prix" inputMode="numeric" name="prix" required maxLength={12} suffixe="€" />
            </Field>
          </FieldRow>
        </FormSection>

        <FormSection
          id="depot-partie-engagement"
          titre="Votre engagement"
          description="Rien n’est publié sans la validation de nos experts."
        >
          <ChoiceCard
            name="droit_de_vendre"
            required
            titre="J’ai le droit de vendre cet objet"
            description="Et la description que j’en donne est exacte."
          />
        </FormSection>

        {erreur && (
          <p className={s.erreur} role="alert">
            <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{erreur}</span>
          </p>
        )}

        <div className={s.submit}>
          {!illimite && (
            <p className={s.privacy}>
              <Ticket size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Un ticket est réservé à l’envoi, et décompté seulement si l’objet est publié.</span>
            </p>
          )}
          <button type="submit" className={s.submitButton} disabled={enEnvoi}>
            {enEnvoi ? (
              <>
                <LoaderCircle size={17} strokeWidth={1.75} aria-hidden="true" className={s.spin} />
                {avancement || "Envoi…"}
              </>
            ) : (
              <>
                Envoyer mon objet
                <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
