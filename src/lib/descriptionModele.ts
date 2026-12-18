/**
 * Proposition de description d'un objet déposé, sans IA et sans frais :
 * des phrases toutes faites, choisies selon la catégorie (l'univers), le style,
 * la matière, la technique et l'époque saisis par le vendeur. Le texte n'est
 * qu'un point de départ, que le vendeur personnalise.
 *
 * Toutes les phrases parlent de « la pièce » ou de « l'œuvre » (féminin) :
 * le nom de l'objet n'est jamais repris, ce qui évite les fautes d'accord.
 * Aucune phrase n'affirme un fait invérifiable (auteur, provenance, rareté).
 */

/** Ce qui qualifie la pièce dans la première phrase : « Cette pièce Art déco… ». */
const QUALIFICATIFS: Record<string, string> = {
  "Art déco": "Art déco",
  "Art nouveau": "Art nouveau",
  "Artisanat du monde": "issue de l’artisanat du monde",
  Bauhaus: "d’inspiration Bauhaus",
  Bohème: "d’esprit bohème",
  Brutaliste: "d’inspiration brutaliste",
  Classique: "de style classique",
  Contemporain: "contemporaine",
  Design: "de design",
  Empire: "de style Empire",
  Industriel: "de style industriel",
  "Louis XV": "de style Louis XV",
  "Louis XVI": "de style Louis XVI",
  Memphis: "d’esprit Memphis",
  "Napoléon III": "de style Napoléon III",
  Rustique: "rustique",
  Scandinave: "de style scandinave",
  Vintage: "vintage",
  "Space age": "d’esprit Space age",
  Bistrot: "de style bistrot",
  Campagne: "d’esprit campagne",
  // Galerie d'art
  Abstrait: "abstraite",
  "Art brut": "d’art brut",
  "Art naïf": "d’art naïf",
  Cubisme: "d’inspiration cubiste",
  Expressionnisme: "d’inspiration expressionniste",
  Figuratif: "figurative",
  Impressionnisme: "d’inspiration impressionniste",
  "Pop art": "d’esprit pop art",
  Réalisme: "réaliste",
  "Street art": "d’esprit street art",
  Surréalisme: "d’inspiration surréaliste",
};

/**
 * Une phrase sur ce qui caractérise chaque style. Le style est déjà nommé dans la
 * première phrase (« Cette pièce Art nouveau… ») : ici, on ne le répète pas.
 */
const STYLES: Record<string, string> = {
  "Art déco": "Elle en a les lignes nettes, la géométrie maîtrisée et le goût des belles matières.",
  "Art nouveau": "Elle en a les lignes souples et le vocabulaire emprunté à la nature.",
  "Artisanat du monde": "On y lit des gestes, des matières et des motifs venus d’ailleurs.",
  Bauhaus: "Elle en a les formes géométriques, la sobriété et l’alliance de la fonction et de la forme.",
  Bohème: "Elle mêle liberté, chaleur des matières et touches venues d’ailleurs.",
  Brutaliste: "Elle assume la franchise des volumes et la force brute de la matière.",
  Classique: "Elle en a les proportions équilibrées et la retenue.",
  Contemporain: "Son écriture est attentive à la justesse de la forme et à la qualité de la matière.",
  Design: "La fonction y guide une forme épurée, pensée pour durer.",
  Empire: "Elle en a les lignes droites, la solennité et le goût de l’ornement antique.",
  Industriel: "Elle assume la robustesse de la construction et la franchise des matériaux.",
  "Louis XV": "Elle en a les courbes et l’élégance mouvementée.",
  "Louis XVI": "Elle en a la rigueur et les lignes droites, inspirées de l’Antique.",
  Memphis: "Elle joue des couleurs franches, des formes inattendues et d’une bonne dose d’audace.",
  "Napoléon III": "Elle reflète le goût du Second Empire pour le confort, l’ornement et les finitions soignées.",
  Rustique: "Elle célèbre le travail artisanal et l’authenticité des matières.",
  Scandinave: "Elle en a la simplicité des lignes et la douceur des matières naturelles.",
  Vintage: "Elle porte le charme des décennies passées et la patine d’un objet qui a vécu.",
  "Space age": "Elle rappelle l’optimisme des années 1960 et leurs formes venues du futur.",
  Bistrot: "Elle a le charme simple et robuste des tables de bistrot.",
  Campagne: "Elle a le charme généreux et sans façon des tables de campagne.",
  // Galerie d'art
  Abstrait: "Elle privilégie la forme, la couleur et le rythme plutôt que la représentation.",
  "Art brut": "Elle en a la spontanéité, l’invention libre et l’indifférence aux conventions.",
  "Art naïf": "Elle en a la fraîcheur et la liberté de regard.",
  Cubisme: "Les formes y sont décomposées pour mieux être recomposées.",
  Expressionnisme: "La couleur et le geste y traduisent l’émotion.",
  Figuratif: "Elle donne à voir son sujet avec justesse.",
  Impressionnisme: "Elle est attentive à la lumière et aux vibrations de la couleur.",
  "Pop art": "Elle en a les couleurs vives et le regard porté sur l’imagerie populaire.",
  Réalisme: "Elle s’attache à rendre son sujet avec exactitude.",
  "Street art": "Elle porte l’énergie de la rue, ses couleurs franches et son goût du message.",
  Surréalisme: "Elle convoque le rêve, l’étrangeté et les associations inattendues.",
};

/** Comment la pièce trouve sa place chez soi, selon la catégorie (univers). Deux variantes chacune. */
const USAGES: Record<string, string[]> = {
  mobilier: [
    "Un meuble de caractère, qui trouvera naturellement sa place dans un intérieur ancien comme contemporain.",
    "Elle saura structurer un espace et lui donner une vraie personnalité.",
  ],
  luminaires: [
    "Elle apportera à un intérieur une lumière chaleureuse et une présence singulière.",
    "Allumée ou éteinte, elle compte dans un décor.",
  ],
  "arts-de-la-table": [
    "Elle habillera la table avec raffinement, pour les grandes occasions comme au quotidien.",
    "De quoi dresser une belle table et recevoir avec élégance.",
  ],
  decoration: [
    "Posée sur une console, une cheminée ou une étagère, elle donnera du caractère à l’ensemble.",
    "Un objet de décoration à part entière, de ceux qui suffisent à donner une âme à un intérieur.",
  ],
  galerie: [
    "Elle pourra être accrochée ou installée là où elle sera regardée chaque jour.",
    "Une œuvre à vivre au quotidien, qui dialoguera avec un intérieur ancien comme contemporain.",
  ],
  createurs: [
    "Une pièce de créateur, pensée et réalisée avec soin.",
    "Elle séduira les amateurs attentifs au geste et au savoir-faire.",
  ],
  curiosites: [
    "Un objet de curiosité, de ceux qui attirent le regard et nourrissent la conversation.",
    "Elle trouvera sa place dans une vitrine ou sur une étagère, pour le plaisir des yeux.",
  ],
};
const USAGES_PAR_DEFAUT = ["Elle trouvera facilement sa place dans un intérieur choisi."];

/** Galerie d'art : la nature de l'œuvre, d'après sa catégorie. */
const TECHNIQUES: Record<string, string> = {
  Peinture: "une peinture",
  "Dessin et illustration": "un dessin",
  Sculpture: "une sculpture",
  Photographie: "une photographie",
  "Estampe et gravure": "une estampe",
  "Techniques mixtes et collage": "une œuvre en technique mixte",
  "Installation et vidéo": "une installation",
};

/** Galerie d'art : le sujet. */
const SUJETS: Record<string, string> = {
  Paysage: "du paysage",
  Portrait: "du portrait",
  Personnage: "de la figure humaine",
  "Nature morte": "de la nature morte",
  Marine: "de la marine",
  Abstraction: "de l’abstraction",
};

/** Créateurs : le métier. */
const DISCIPLINES: Record<string, string> = {
  Ébénisterie: "Elle témoigne d’un savoir-faire d’ébéniste.",
  Verrerie: "Elle témoigne d’un savoir-faire de verrier.",
  Céramique: "Elle témoigne d’un savoir-faire de céramiste.",
  "Verre et vitrail": "Elle témoigne d’un savoir-faire de verrier.",
  Maroquinerie: "Elle témoigne d’un savoir-faire de maroquinier.",
  "Mobilier design": "Elle témoigne d’un regard de designer sur le mobilier.",
  "Luminaire d’auteur": "Elle relève du luminaire d’auteur, entre objet d’usage et pièce de collection.",
};

const OUVERTURES = [
  (sujet: string) => `${sujet} réunit caractère et élégance.`,
  (sujet: string) => `${sujet} se distingue par sa présence et le soin de sa facture.`,
  (sujet: string) => `${sujet} a été retenue pour son allure et sa singularité.`,
];

const CONCLUSIONS = [
  (nom: string) => `Une ${nom} à faire entrer dans son intérieur pour longtemps.`,
  () => "De celles que l’on garde et que l’on transmet.",
  () => "Une présence discrète et durable, à découvrir en détail sur les photos.",
];

export type SaisieDescription = {
  universSlug: string;
  /** Les choix des listes, rangés par clé : { categories: "Commode", style: "Louis XV", matiere: "Laiton" }. */
  valeurs: Record<string, string>;
  /** Clé de la précision d'une catégorie (« categories__sous »), pour la Galerie d'art. */
  clePrecision?: string;
  origine: string;
  /** Change à chaque clic, pour proposer un autre texte. */
  variante: number;
};

const minusculeInitiale = (texte: string) => texte.charAt(0).toLowerCase() + texte.slice(1);
const choisir = <T>(liste: T[], rang: number): T => liste[((rang % liste.length) + liste.length) % liste.length];

export function proposerDescriptionModele({ universSlug, valeurs, clePrecision, origine, variante }: SaisieDescription): string {
  const galerie = universSlug === "galerie";
  const nom = galerie ? "œuvre" : "pièce";
  const style = valeurs.style ?? "";
  const matiere = valeurs.matiere ?? "";

  // 1. Ouverture : « Cette pièce Art nouveau en verre soufflé (1900) réunit caractère et élégance. »
  const sujet = [
    `Cette ${nom}`,
    QUALIFICATIFS[style],
    matiere && `en ${minusculeInitiale(matiere)}`,
    origine.trim() && `(${origine.trim()})`,
  ]
    .filter(Boolean)
    .join(" ");
  const phrases = [choisir(OUVERTURES, variante)(sujet)];

  // 2. Galerie d'art : la technique et le sujet, en une phrase.
  if (galerie) {
    const technique = TECHNIQUES[valeurs.categories ?? ""];
    const precision = clePrecision ? valeurs[clePrecision] : "";
    const genre = SUJETS[valeurs.sujet ?? ""];
    if (technique) {
      phrases.push(
        `Il s’agit d’${technique}${precision ? ` (${minusculeInitiale(precision)})` : ""}${genre ? `, dont le sujet relève ${genre}` : ""}.`,
      );
    } else if (genre) {
      phrases.push(`Son sujet relève ${genre}.`);
    }
  }

  // 3. Le style, puis le métier pour les créateurs.
  if (STYLES[style]) phrases.push(STYLES[style]);
  if (DISCIPLINES[valeurs.discipline ?? ""]) phrases.push(DISCIPLINES[valeurs.discipline ?? ""]);

  // 4. Sa place dans un intérieur, puis une conclusion si le texte reste court (3 ou 4 phrases).
  phrases.push(choisir(USAGES[universSlug] ?? USAGES_PAR_DEFAUT, Math.floor(variante / OUVERTURES.length)));
  if (phrases.length < 4) phrases.push(choisir(CONCLUSIONS, variante)(nom));

  return phrases.slice(0, 4).join(" ");
}
