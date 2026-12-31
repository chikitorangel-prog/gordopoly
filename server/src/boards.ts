// Datos de los tableros físicos reales de Monopoly Pokémon y tipos compartidos.
// Fuentes: Bulbapedia (ediciones 1999, 2001, 2014 Kanto, 2016 Johto, 2024)
// y el reglamento de la edición 2024 (lista de Pokémon salvajes por tipo).
// Los precios y rentas de los tableros clásicos son los estándar de Monopoly,
// como confirma el reglamento de la edición Kanto.

export type BoardId = string;

export interface BoardThemeOverride {
  tileBg?: string;
  tileBg2?: string;
  region?: "kanto" | "johto" | "paldea" | "classic";
  mapStyle?: "anime" | "satellite" | "landscape" | "classic";
  editionLabel?: string;
  centerTitle?: string;
  centerSubtitle?: string;
  houseRoof?: string;
  hotelRoof?: string;
  deckColors?: [string, string];
}

export type SpaceKind =
  | "go"
  | "property"
  | "railroad"
  | "utility"
  | "chance"
  | "community"
  | "tax"
  | "jail"
  | "free"
  | "gotojail"
  | "location"
  | "lapras"
  | "adventure"
  | "challenge";

export interface GroupDef {
  id: string;
  name: string;
  color: string;
  darkText?: boolean;
}

export interface SpaceDef {
  index: number;
  kind: SpaceKind;
  name: string;
  sub?: string;
  dex?: number;
  group?: string;
  price?: number;
  rents?: number[]; // [base, 1, 2, 3, 4, hotel]
  houseCost?: number;
  taxAmount?: number;
  typeId?: string;
}

export interface TokenDef {
  dex: number;
  name: string;
  modelUrl?: string;
}

export interface WildDef {
  dex: number;
  name: string;
}

export interface BoardDef {
  id: BoardId;
  title: string;
  short: string;
  year: string;
  publisher: string;
  author?: string;
  isCustom?: boolean;
  currencySymbol?: string;
  mode: "classic" | "catch";
  minPlayers: number;
  maxPlayers: number;
  description: string;
  spaces: SpaceDef[];
  groups: GroupDef[];
  tokens: TokenDef[];
  tokenSets: { name: string; dexes: number[] }[];
  tokenNote: string;
  chanceName: string;
  communityName: string;
  houseName: string;
  hotelName: string;
  startMoney: number;
  goMoney: number;
  powerDoubles: boolean;
  sourceUrl: string;
  wild?: Record<string, WildDef[]>;
  themeOverride?: BoardThemeOverride;
}

const GROUP_COLORS = [
  "#955436", // café
  "#AAE0FA", // azul claro
  "#D93A96", // rosa
  "#F7922C", // naranja
  "#ED1B24", // rojo
  "#FEF200", // amarillo
  "#1FB25A", // verde
  "#254AA5", // azul
];
const GROUP_DARK_TEXT = [false, true, false, true, false, true, false, false];

// Precios y rentas estándar de Monopoly, en orden de casilla.
const PRICES = [60, 60, 100, 100, 120, 140, 140, 160, 180, 180, 200, 220, 220, 240, 260, 260, 280, 300, 300, 320, 350, 400];
const RENTS: number[][] = [
  [2, 10, 30, 90, 160, 250],
  [4, 20, 60, 180, 320, 450],
  [6, 30, 90, 270, 400, 550],
  [6, 30, 90, 270, 400, 550],
  [8, 40, 100, 300, 450, 600],
  [10, 50, 150, 450, 625, 750],
  [10, 50, 150, 450, 625, 750],
  [12, 60, 180, 500, 700, 900],
  [14, 70, 200, 550, 750, 950],
  [14, 70, 200, 550, 750, 950],
  [16, 80, 220, 600, 800, 1000],
  [18, 90, 250, 700, 875, 1050],
  [18, 90, 250, 700, 875, 1050],
  [20, 100, 300, 750, 925, 1100],
  [22, 110, 330, 800, 975, 1150],
  [22, 110, 330, 800, 975, 1150],
  [24, 120, 360, 850, 1025, 1200],
  [26, 130, 390, 900, 1100, 1275],
  [26, 130, 390, 900, 1100, 1275],
  [28, 150, 450, 1000, 1200, 1400],
  [35, 175, 500, 1100, 1300, 1500],
  [50, 200, 600, 1400, 1700, 2000],
];
const HOUSE_COSTS = [50, 50, 100, 100, 150, 150, 200, 200];
// Índices de casilla de cada propiedad, en el mismo orden que PRICES.
const PROPERTY_SPACES = [1, 3, 6, 8, 9, 11, 13, 14, 16, 18, 19, 21, 23, 24, 26, 27, 29, 31, 32, 34, 37, 39];
const GROUP_OF_PROPERTY = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7];

type PropTuple = [name: string, dex?: number];

interface ClassicSpec {
  groups: { name: string; props: PropTuple[] }[];
  railroads: { name: string; dex?: number }[];
  utilities: { name: string; dex?: number }[];
  taxIncome: string;
  taxLuxury: string;
  chanceName: string;
  communityName: string;
  currencySymbol?: string;
}

function classicSpaces(spec: ClassicSpec): { spaces: SpaceDef[]; groups: GroupDef[] } {
  const cur = spec.currencySymbol ?? "₽";
  const groups: GroupDef[] = spec.groups.map((g, i) => ({
    id: `g${i}`,
    name: g.name,
    color: GROUP_COLORS[i] ?? "#888",
    darkText: GROUP_DARK_TEXT[i] ?? false,
  }));
  const flat: { name: string; dex?: number; group: number }[] = [];
  spec.groups.forEach((g, gi) => g.props.forEach(([name, dex]) => flat.push({ name, dex, group: gi })));

  const spaces: SpaceDef[] = new Array(40);
  const put = (index: number, s: Omit<SpaceDef, "index">) => {
    spaces[index] = { index, ...s };
  };
  put(0, { kind: "go", name: "SALIDA", sub: `Cobra ${cur}200` });
  put(2, { kind: "community", name: spec.communityName });
  put(4, { kind: "tax", name: spec.taxIncome, taxAmount: 200, sub: `Paga ${cur}200` });
  put(7, { kind: "chance", name: spec.chanceName });
  put(10, { kind: "jail", name: "CÁRCEL", sub: "Solo de visita" });
  put(17, { kind: "community", name: spec.communityName });
  put(20, { kind: "free", name: "ESTACIONAMIENTO LIBRE", sub: "Descansa" });
  put(22, { kind: "chance", name: spec.chanceName });
  put(30, { kind: "gotojail", name: "VE A LA CÁRCEL", sub: "Directo, sin cobrar" });
  put(33, { kind: "community", name: spec.communityName });
  put(36, { kind: "chance", name: spec.chanceName });
  put(38, { kind: "tax", name: spec.taxLuxury, taxAmount: 100, sub: `Paga ${cur}100` });

  const railroadSpaces = [5, 15, 25, 35];
  spec.railroads.forEach((r, i) => {
    const idx = railroadSpaces[i] ?? 5;
    put(idx, { kind: "railroad", name: r.name, dex: r.dex, price: 200, group: "rail" });
  });
  put(12, { kind: "utility", name: spec.utilities[0]?.name ?? "Servicio", dex: spec.utilities[0]?.dex, price: 150, group: "util" });
  put(28, { kind: "utility", name: spec.utilities[1]?.name ?? "Servicio", dex: spec.utilities[1]?.dex, price: 150, group: "util" });

  flat.forEach((p, i) => {
    const idx = PROPERTY_SPACES[i] ?? 1;
    const gi = GROUP_OF_PROPERTY[i] ?? 0;
    put(idx, {
      kind: "property",
      name: p.name,
      dex: p.dex,
      group: `g${gi}`,
      sub: spec.groups[gi]?.name,
      price: PRICES[i] ?? 60,
      rents: RENTS[i] ?? [2, 10, 30, 90, 160, 250],
      houseCost: HOUSE_COSTS[gi] ?? 50,
    });
  });
  return { spaces, groups };
}

const KANTO_GROUPS: ClassicSpec["groups"] = [
  { name: "Gimnasio de Brock", props: [["Geodude", 74], ["Onix", 95]] },
  { name: "Gimnasio de Misty", props: [["Staryu", 120], ["Starmie", 121], ["Horsea", 116]] },
  { name: "Gimnasio del Tte. Surge", props: [["Voltorb", 100], ["Electabuzz", 125], ["Raichu", 26]] },
  { name: "Gimnasio de Erika", props: [["Victreebel", 71], ["Tangela", 114], ["Vileplume", 45]] },
  { name: "Gimnasio de Sabrina", props: [["Kadabra", 64], ["Mr. Mime", 122], ["Venomoth", 49]] },
  { name: "Gimnasio de Koga", props: [["Koffing", 109], ["Muk", 89], ["Weezing", 110]] },
  { name: "Gimnasio de Blaine", props: [["Growlithe", 58], ["Ponyta", 77], ["Rapidash", 78]] },
  { name: "Gimnasio de Giovanni", props: [["Nidoqueen", 31], ["Nidoking", 34]] },
];

const POKEBALL_RAILROADS = [
  { name: "Poké Ball" },
  { name: "Super Ball" },
  { name: "Ultra Ball" },
  { name: "Master Ball" },
];

function kantoBoard(taxIncome: string, chanceName: string): ClassicSpec {
  return {
    groups: KANTO_GROUPS,
    railroads: POKEBALL_RAILROADS,
    utilities: [
      { name: "Zapdos", dex: 145 },
      { name: "Articuno", dex: 144 },
    ],
    taxIncome,
    taxLuxury: "¡Ataque del Equipo Rocket!",
    chanceName,
    communityName: "Batalla de Entrenador",
  };
}

const JOHTO_2016: ClassicSpec = {
  groups: [
    { name: "Gimnasio de Pegaso", props: [["Noctowl", 164], ["Pidgeotto", 17]] },
    { name: "Gimnasio de Antón", props: [["Pinsir", 127], ["Heracross", 214], ["Scizor", 212]] },
    { name: "Gimnasio de Blanca", props: [["Clefable", 36], ["Girafarig", 203], ["Miltank", 241]] },
    { name: "Gimnasio de Morti", props: [["Gastly", 92], ["Haunter", 93], ["Gengar", 94]] },
    { name: "Gimnasio de Aníbal", props: [["Hitmonchan", 107], ["Hitmonlee", 106], ["Primeape", 57]] },
    { name: "Gimnasio de Yasmina", props: [["Magnemite", 81], ["Skarmory", 227], ["Steelix", 208]] },
    { name: "Gimnasio de Fredo", props: [["Seel", 86], ["Dewgong", 87], ["Piloswine", 221]] },
    { name: "Gimnasio de Débora", props: [["Kingdra", 230], ["Dragonite", 149]] },
  ],
  railroads: POKEBALL_RAILROADS,
  utilities: [
    { name: "Raikou", dex: 243 },
    { name: "Suicune", dex: 245 },
  ],
  taxIncome: "¡Ataque de tu rival!",
  taxLuxury: "¡Ataque del Equipo Rocket!",
  chanceName: "Profesor Elm",
  communityName: "Batalla de Entrenador",
};

const JOHTO_2001: ClassicSpec = {
  groups: [
    { name: "Grupo morado", props: [["Pikachu", 25], ["Hoothoot", 163]] },
    { name: "Grupo azul claro", props: [["Bellossom", 182], ["Spinarak", 167], ["Snubbull", 209]] },
    { name: "Grupo rosa", props: [["Stantler", 234], ["Quagsire", 195], ["Blissey", 242]] },
    { name: "Grupo naranja", props: [["Sentret", 161], ["Sunflora", 192], ["Hoppip", 187]] },
    { name: "Grupo rojo", props: [["Gligar", 207], ["Mareep", 179], ["Scizor", 212]] },
    { name: "Grupo amarillo", props: [["Pineco", 204], ["Wobbuffet", 202], ["Wooper", 194]] },
    { name: "Grupo verde", props: [["Houndour", 228], ["Skarmory", 227], ["Azumarill", 184]] },
    { name: "Grupo azul", props: [["Pichu", 172], ["Entei", 244]] },
  ],
  railroads: [
    { name: "Chikorita", dex: 152 },
    { name: "Cyndaquil", dex: 155 },
    { name: "Totodile", dex: 158 },
    { name: "Heracross", dex: 214 },
  ],
  utilities: [{ name: "Medalla Céfiro" }, { name: "Medalla Colmena" }],
  taxIncome: "¡Ataque de Gary!",
  taxLuxury: "¡Ataque del Equipo Rocket!",
  chanceName: "Profesor Elm",
  communityName: "Ash",
};

// ---------- Edición 2024 ----------
export const TYPE_GROUPS: GroupDef[] = [
  { id: "rock", name: "Tipo Roca", color: GROUP_COLORS[0] ?? "#955436" },
  { id: "ice", name: "Tipo Hielo", color: GROUP_COLORS[1] ?? "#AAE0FA", darkText: true },
  { id: "psychic", name: "Tipo Psíquico", color: GROUP_COLORS[2] ?? "#D93A96" },
  { id: "fighting", name: "Tipo Lucha", color: GROUP_COLORS[3] ?? "#F7922C", darkText: true },
  { id: "fire", name: "Tipo Fuego", color: GROUP_COLORS[4] ?? "#ED1B24" },
  { id: "electric", name: "Tipo Eléctrico", color: GROUP_COLORS[5] ?? "#FEF200", darkText: true },
  { id: "grass", name: "Tipo Planta", color: GROUP_COLORS[6] ?? "#1FB25A" },
  { id: "water", name: "Tipo Agua", color: GROUP_COLORS[7] ?? "#254AA5" },
];

const WILD_2024: Record<string, WildDef[]> = {
  rock: [
    { dex: 74, name: "Geodude" }, { dex: 75, name: "Graveler" }, { dex: 95, name: "Onix" },
    { dex: 112, name: "Rhydon" }, { dex: 248, name: "Tyranitar" }, { dex: 744, name: "Rockruff" },
  ],
  ice: [
    { dex: 363, name: "Spheal" }, { dex: 460, name: "Abomasnow" }, { dex: 473, name: "Mamoswine" },
    { dex: 478, name: "Froslass" }, { dex: 613, name: "Cubchoo" }, { dex: 875, name: "Eiscue" },
  ],
  psychic: [
    { dex: 65, name: "Alakazam" }, { dex: 79, name: "Slowpoke" }, { dex: 196, name: "Espeon" },
    { dex: 202, name: "Wobbuffet" }, { dex: 282, name: "Gardevoir" }, { dex: 575, name: "Gothorita" },
  ],
  fighting: [
    { dex: 56, name: "Mankey" }, { dex: 68, name: "Machamp" }, { dex: 106, name: "Hitmonlee" },
    { dex: 448, name: "Lucario" }, { dex: 701, name: "Hawlucha" }, { dex: 760, name: "Bewear" },
  ],
  fire: [
    { dex: 4, name: "Charmander" }, { dex: 37, name: "Vulpix" }, { dex: 59, name: "Arcanine" },
    { dex: 78, name: "Rapidash" }, { dex: 126, name: "Magmar" }, { dex: 324, name: "Torkoal" },
  ],
  electric: [
    { dex: 100, name: "Voltorb" }, { dex: 135, name: "Jolteon" }, { dex: 181, name: "Ampharos" },
    { dex: 239, name: "Elekid" }, { dex: 523, name: "Zebstrika" }, { dex: 835, name: "Yamper" },
  ],
  grass: [
    { dex: 1, name: "Bulbasaur" }, { dex: 103, name: "Exeggutor" }, { dex: 254, name: "Sceptile" },
    { dex: 511, name: "Pansage" }, { dex: 722, name: "Rowlet" }, { dex: 928, name: "Smoliv" },
  ],
  water: [
    { dex: 7, name: "Squirtle" }, { dex: 129, name: "Magikarp" }, { dex: 183, name: "Marill" },
    { dex: 258, name: "Mudkip" }, { dex: 458, name: "Mantyke" }, { dex: 658, name: "Greninja" },
  ],
};

function spaces2024(): SpaceDef[] {
  const loc = (index: number, name: string, typeId: string, cost: number, dex: number): SpaceDef => ({
    index, kind: "location", name, typeId, group: typeId, price: cost, dex,
    sub: TYPE_GROUPS.find((g) => g.id === typeId)?.name,
  });
  return [
    { index: 0, kind: "go", name: "SALIDA", sub: "Cobra 2 Poké Balls" },
    loc(1, "Sendero Rocoso", "rock", 1, 74),
    { index: 2, kind: "challenge", name: "Desafío" },
    loc(3, "Acantilado", "rock", 1, 112),
    { index: 4, kind: "lapras", name: "Lapras", dex: 131, sub: "Navega adelante" },
    loc(5, "Montaña Nevada", "ice", 1, 613),
    { index: 6, kind: "adventure", name: "Aventura" },
    loc(7, "Glaciar", "ice", 1, 478),
    { index: 8, kind: "jail", name: "CÁRCEL", sub: "Solo de visita" },
    loc(9, "Cueva", "psychic", 2, 79),
    { index: 10, kind: "adventure", name: "Aventura" },
    loc(11, "Bosque", "psychic", 2, 282),
    { index: 12, kind: "lapras", name: "Lapras", dex: 131, sub: "Navega adelante" },
    loc(13, "Gimnasio", "fighting", 2, 56),
    { index: 14, kind: "challenge", name: "Desafío" },
    loc(15, "Estadio", "fighting", 2, 448),
    { index: 16, kind: "free", name: "ESTACIONAMIENTO LIBRE", sub: "Descansa" },
    loc(17, "Meseta", "fire", 3, 324),
    { index: 18, kind: "adventure", name: "Aventura" },
    loc(19, "Desierto", "fire", 3, 78),
    { index: 20, kind: "lapras", name: "Lapras", dex: 131, sub: "Navega adelante" },
    loc(21, "Pueblo", "electric", 3, 835),
    { index: 22, kind: "challenge", name: "Desafío" },
    loc(23, "Ciudad", "electric", 3, 181),
    { index: 24, kind: "gotojail", name: "VE A LA CÁRCEL", sub: "Directo, sin cobrar" },
    loc(25, "Campo", "grass", 4, 928),
    { index: 26, kind: "challenge", name: "Desafío" },
    loc(27, "Campiña", "grass", 4, 722),
    { index: 28, kind: "lapras", name: "Lapras", dex: 131, sub: "Navega adelante" },
    loc(29, "Río", "water", 5, 418),
    { index: 30, kind: "adventure", name: "Aventura" },
    loc(31, "Playa", "water", 5, 658),
  ];
}

const GORDOPOLY_CLASSIC_SPEC: ClassicSpec = {
  currencySymbol: "$",
  groups: [
    { name: "Barrio Antiguo", props: [["Callejón del Sol"], ["Avenida del Parque"]] },
    { name: "Zona Universitaria", props: [["Calle Ciencia"], ["Paseo Biblioteca"], ["Plaza Estudiantes"]] },
    { name: "Distrito Bohemio", props: [["Calle del Arte"], ["Teatro Central"], ["Alameda Sur"]] },
    { name: "Mercado y Puerto", props: [["Mercado Mayor"], ["Muelle Viejo"], ["Avenida Comercio"]] },
    { name: "Avenida Roja", props: [["Bulevar Central"], ["Estadio Ciudad"], ["Gran Mirador"]] },
    { name: "Zona Dorada", props: [["Jardín Botánico"], ["Avenida Real"], ["Hotel Miramar"]] },
    { name: "Distrito Financiero", props: [["Torre Norte"], ["Paseo Reforma"], ["Centro Financiero"]] },
    { name: "Cumbre Gordopoly", props: [["Mansión Imperial"], ["Torre Gordopoly"]] },
  ],
  railroads: [
    { name: "Estación Norte" },
    { name: "Estación Este" },
    { name: "Estación Sur" },
    { name: "Estación Oeste" },
  ],
  utilities: [
    { name: "Compañía Eléctrica" },
    { name: "Agua Potable" },
  ],
  taxIncome: "Impuesto sobre la Renta",
  taxLuxury: "Impuesto de Lujo",
  chanceName: "Fortuna",
  communityName: "Arca Comunal",
};

const gordopolyClassic = classicSpaces(GORDOPOLY_CLASSIC_SPEC);
const kanto1999 = classicSpaces(kantoBoard("¡Ataque de Gary!", "Profesor Oak"));
const kanto2014 = classicSpaces(kantoBoard("¡Ataque de Azul!", "Profesor Oak"));
const johto2001 = classicSpaces(JOHTO_2001);
const johto2016 = classicSpaces(JOHTO_2016);

export const BOARDS: BoardDef[] = [
  {
    id: "gordopolyClassic",
    title: "Gordopoly: Edición Clásica",
    short: "Gordopoly Clásico",
    year: "2026",
    publisher: "Gordopoly Studio",
    currencySymbol: "$",
    mode: "classic",
    minPlayers: 2,
    maxPlayers: 6,
    description:
      "El tablero clásico original de Gordopoly con fichas 3D clásicas (sombrero, auto, corona, barco, estrella, diamante), calles, estaciones y servicios. Ideal para empezar o usar como plantilla en el Creador de Escenarios.",
    spaces: gordopolyClassic.spaces,
    groups: gordopolyClassic.groups,
    tokens: [
      { dex: -1, name: "Sombrero" },
      { dex: -2, name: "Auto 3D" },
      { dex: -3, name: "Corona" },
      { dex: -4, name: "Barco" },
      { dex: -5, name: "Estrella" },
      { dex: -6, name: "Diamante" },
    ],
    tokenSets: [{ name: "Fichas Clásicas 3D", dexes: [-1, -2, -3, -4, -5, -6] }],
    tokenNote: "Fichas 3D clásicas de Gordopoly (también puedes importar paquetes comunitarios o subir tu propio .glb).",
    chanceName: "Fortuna",
    communityName: "Arca Comunal",
    houseName: "Casa",
    hotelName: "Hotel",
    startMoney: 1500,
    goMoney: 200,
    powerDoubles: false,
    sourceUrl: "https://github.com/chikitorangel-prog/gordopoly",
  },
  {
    id: "gordopolyNeon",
    title: "Gordopoly: Neón Arcade 80s",
    short: "Neón Arcade",
    year: "2026",
    publisher: "Gordopoly Studio",
    currencySymbol: "◈",
    mode: "classic",
    minPlayers: 2,
    maxPlayers: 6,
    description:
      "Tablero original retro-arcade con distritos de neón, salones recreativos y torres synthwave. Ideal para partidas rápidas en celular y pantalla de TV.",
    ...classicSpaces({
      groups: [
        { name: "Zona 8-Bits", props: [["Callejón Pixel"], ["Pasaje Chiptune"]] },
        { name: "Distrito Arcade", props: [["Salón Pinball"], ["Plaza Joystick"], ["Galería Insert Coin"]] },
        { name: "Barrio Cassette", props: [["Estudio VHS"], ["Bulevar Walkman"], ["Avenida Vinilo"]] },
        { name: "Sector Láser", props: [["Pista Neón"], ["Arena Cibernética"], ["Circuito Turbo"]] },
        { name: "Distrito Synth", props: [["Mirador Sunset"], ["Club Retro"], ["Palacio Cromado"]] },
        { name: "Zona Holograma", props: [["Puente Estelar"], ["Torre Prisma"], ["Jardín Binario"]] },
        { name: "Metrópoli 3D", props: [["Cúpula Polígono"], ["Centro Cuántico"], ["Avenida Vértice"]] },
        { name: "Cumbre Dorada", props: [["Ciudadela Arcade"], ["Torre Gordopoly"]] },
      ],
      railroads: [
        { name: "Monorriel Norte" },
        { name: "Teleférico Neón" },
        { name: "Metro Turbo" },
        { name: "Expreso Estelar" },
      ],
      utilities: [
        { name: "Planta Láser" },
        { name: "Red Satelital" },
      ],
      taxIncome: "Impuesto Arcade",
      taxLuxury: "Cuota VIP",
      chanceName: "Bonus Stage",
      communityName: "Cofre Retro",
      currencySymbol: "◈",
    }),
    tokens: [
      { dex: -2, name: "Auto Turbo" },
      { dex: -5, name: "Estrella" },
      { dex: -6, name: "Diamante" },
      { dex: -3, name: "Corona" },
      { dex: -1, name: "Sombrero" },
      { dex: -4, name: "Velero" },
    ],
    tokenSets: [{ name: "Fichas Neón 3D", dexes: [-2, -5, -6, -3, -1, -4] }],
    tokenNote: "Fichas 3D originales incluidas en la edición base de Gordopoly.",
    chanceName: "Bonus Stage",
    communityName: "Cofre Retro",
    houseName: "Cabina",
    hotelName: "Mega Arcade",
    startMoney: 1500,
    goMoney: 200,
    powerDoubles: true,
    sourceUrl: "https://github.com/chikitorangel-prog/gordopoly",
    themeOverride: {
      region: "classic",
      mapStyle: "classic",
      tileBg: "#eef2ff",
      tileBg2: "#dbeafe",
      centerTitle: "GORDOPOLY",
      centerSubtitle: "Neón Arcade",
      editionLabel: "EDICIÓN BASE ARCADE",
      houseRoof: "#0284c7",
      hotelRoof: "#d946ef",
      deckColors: ["#7c3aed", "#ec4899"],
    },
  },
  {
    id: "kanto2014",
    title: "Monopoly Pokémon: Edición Kanto",
    short: "Kanto 2014",
    year: "2014",
    publisher: "USAopoly / Hasbro",
    mode: "classic",
    minPlayers: 2,
    maxPlayers: 6,
    description:
      "El tablero de Kanto con los 8 gimnasios: compra los Pokémon de Brock a Giovanni, construye Poké Marts y Centros Pokémon, y cobra renta a tus rivales. Poké Balls en vez de ferrocarriles y Zapdos/Articuno como servicios.",
    spaces: kanto2014.spaces,
    groups: kanto2014.groups,
    tokens: [
      { dex: 25, name: "Pikachu" }, { dex: 1, name: "Bulbasaur" }, { dex: 4, name: "Charmander" },
      { dex: 7, name: "Squirtle" }, { dex: 39, name: "Jigglypuff" }, { dex: 133, name: "Eevee" },
      { dex: 52, name: "Meowth" }, { dex: 54, name: "Psyduck" }, { dex: 104, name: "Cubone" },
      { dex: 129, name: "Magikarp" },
    ],
    tokenSets: [{ name: "Edición estándar (metal)", dexes: [25, 1, 4, 7, 39, 133] }, { name: "Exclusiva GameStop (metal)", dexes: [25, 1, 4, 7, 39, 133, 52, 54, 104, 129] }],
    tokenNote: "Fichas de metal originales: Pikachu, Bulbasaur, Charmander, Squirtle, Jigglypuff y Eevee (más Meowth, Psyduck, Cubone y Magikarp de la edición exclusiva de GameStop).",
    chanceName: "Profesor Oak",
    communityName: "Batalla de Entrenador",
    houseName: "Poké Mart",
    hotelName: "Centro Pokémon",
    startMoney: 1500,
    goMoney: 200,
    powerDoubles: false,
    sourceUrl: "https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Kanto_Edition",
  },
  {
    id: "johto2016",
    title: "Monopoly Pokémon: Edición Johto",
    short: "Johto 2016",
    year: "2016",
    publisher: "USAopoly / Hasbro",
    mode: "classic",
    minPlayers: 2,
    maxPlayers: 6,
    description:
      "Los 8 gimnasios de Johto, de Pegaso a Débora: Dragonite es la casilla más cara del tablero. Raikou y Suicune son los servicios y las cartas son del Profesor Elm y de Batalla de Entrenador.",
    spaces: johto2016.spaces,
    groups: johto2016.groups,
    tokens: [
      { dex: 25, name: "Pikachu" }, { dex: 152, name: "Chikorita" }, { dex: 155, name: "Cyndaquil" },
      { dex: 158, name: "Totodile" }, { dex: 172, name: "Pichu" }, { dex: 175, name: "Togepi" },
    ],
    tokenSets: [{ name: "Fichas de metal", dexes: [25, 152, 155, 158, 172, 175] }],
    tokenNote: "Fichas de metal originales: Pikachu, Chikorita, Cyndaquil, Totodile, Pichu y Togepi.",
    chanceName: "Profesor Elm",
    communityName: "Batalla de Entrenador",
    houseName: "Poké Mart",
    hotelName: "Centro Pokémon",
    startMoney: 1500,
    goMoney: 200,
    powerDoubles: false,
    sourceUrl: "https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Johto_Edition",
  },
  {
    id: "edition2024",
    title: "Monopoly: Edición Pokémon (2024)",
    short: "Pokémon 2024",
    year: "2024",
    publisher: "Hasbro",
    mode: "catch",
    minPlayers: 2,
    maxPlayers: 4,
    description:
      "La edición nueva, distinta a todas: sin dinero, pagas con Poké Balls. Explora 16 ubicaciones, captura un Pokémon de cada uno de los 8 tipos con el dado de captura, batalla por las ubicaciones rivales y navega con Lapras. Gana quien complete su registro o sea el último con Poké Balls.",
    spaces: spaces2024(),
    groups: TYPE_GROUPS,
    tokens: [
      { dex: 25, name: "Pikachu" }, { dex: 906, name: "Sprigatito" },
      { dex: 909, name: "Fuecoco" }, { dex: 912, name: "Quaxly" },
    ],
    tokenSets: [{ name: "Fichas de plástico", dexes: [25, 906, 909, 912] }],
    tokenNote: "Fichas de plástico originales: Pikachu, Sprigatito, Fuecoco y Quaxly, cada una con su registro de tipos.",
    chanceName: "Aventura",
    communityName: "Desafío",
    houseName: "Poké Mart",
    hotelName: "Centro Pokémon",
    startMoney: 20,
    goMoney: 2,
    powerDoubles: false,
    sourceUrl: "https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Edition_(2024)",
    wild: WILD_2024,
  },
  {
    id: "kanto1999",
    title: "Monopoly Pokémon: Edición Coleccionista (1999)",
    short: "Kanto 1999",
    year: "1999",
    publisher: "Parker Brothers / Hasbro",
    mode: "classic",
    minPlayers: 2,
    maxPlayers: 6,
    description:
      "La primera edición, la del anime clásico: mismos gimnasios de Kanto y la regla especial Pokémon Power — si sacas dobles puedes activar un poder en vez de tirar otra vez (teletransporte de Mewtwo, Drenadoras de Bulbasaur y más).",
    spaces: kanto1999.spaces,
    groups: kanto1999.groups,
    tokens: [
      { dex: 25, name: "Pikachu" }, { dex: 1, name: "Bulbasaur" }, { dex: 4, name: "Charmander" },
      { dex: 9, name: "Blastoise" }, { dex: 35, name: "Clefairy" }, { dex: 150, name: "Mewtwo" },
      { dex: 52, name: "Meowth" }, { dex: 54, name: "Psyduck" }, { dex: 61, name: "Poliwhirl" },
      { dex: 143, name: "Snorlax" },
    ],
    tokenSets: [{ name: "Edición pintada", dexes: [25, 1, 4, 9, 35, 150] }, { name: "Edición pewter", dexes: [25, 4, 52, 54, 61, 143] }],
    tokenNote: "Fichas originales de 1999: la edición pintada (Bulbasaur, Charmander, Blastoise, Pikachu, Clefairy, Mewtwo) y la edición pewter (Charmander, Pikachu, Meowth, Psyduck, Poliwhirl, Snorlax).",
    chanceName: "Profesor Oak",
    communityName: "Batalla de Entrenador",
    houseName: "Centro Pokémon",
    hotelName: "Poké Mart",
    startMoney: 1500,
    goMoney: 200,
    powerDoubles: true,
    sourceUrl: "https://bulbapedia.bulbagarden.net/wiki/Pokemon_Monopoly_1999",
  },
  {
    id: "johto2001",
    title: "Monopoly Pokémon: Oro y Plata (2001)",
    short: "Johto 2001",
    year: "2001",
    publisher: "Parker Brothers / Hasbro",
    mode: "classic",
    minPlayers: 2,
    maxPlayers: 6,
    description:
      "La edición Oro y Plata: Entei es la casilla más cara, Pichu su pareja, los iniciales de Johto y Heracross hacen de ferrocarriles, y las medallas Céfiro y Colmena son los servicios. También trae Pokémon Power al sacar dobles.",
    spaces: johto2001.spaces,
    groups: johto2001.groups,
    tokens: [
      { dex: 25, name: "Pikachu" }, { dex: 152, name: "Chikorita" }, { dex: 155, name: "Cyndaquil" },
      { dex: 158, name: "Totodile" }, { dex: 182, name: "Bellossom" }, { dex: 183, name: "Marill" },
    ],
    tokenSets: [{ name: "Fichas pintadas Oro y Plata", dexes: [25, 152, 155, 158, 182, 183] }],
    tokenNote: "Fichas pintadas originales Oro y Plata: Pikachu, Chikorita, Cyndaquil, Totodile, Bellossom y Marill.",
    chanceName: "Profesor Elm",
    communityName: "Ash",
    houseName: "Centro Pokémon",
    hotelName: "Poké Mart",
    startMoney: 1500,
    goMoney: 200,
    powerDoubles: true,
    sourceUrl: "https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Edition_(2001)",
  },
];

export const BASE_BOARD_IDS = new Set<string>(["gordopolyClassic", "gordopolyNeon"]);
export const BASE_BOARDS: BoardDef[] = BOARDS.filter((b) => BASE_BOARD_IDS.has(b.id));
export const COMMUNITY_POKEMON_BOARDS: BoardDef[] = BOARDS.filter((b) => !BASE_BOARD_IDS.has(b.id));

const customBoardMap = new Map<string, BoardDef>();

export function registerCustomBoard(board: BoardDef) {
  customBoardMap.set(board.id, { ...board, isCustom: true });
}

export function unregisterCustomBoard(id: string) {
  customBoardMap.delete(id);
}

export function getCustomBoards(): BoardDef[] {
  return [...customBoardMap.values()];
}

export function getAllBoards(): BoardDef[] {
  // La APK base solo muestra los tableros originales de Gordopoly + packs comunitarios instalados.
  return [...BASE_BOARDS, ...customBoardMap.values()];
}

export function getBoard(id: BoardId): BoardDef {
  return customBoardMap.get(id) ?? BOARDS.find((b) => b.id === id) ?? (BASE_BOARDS[0] as BoardDef);
}

export function validateBoardPack(raw: unknown): { ok: true; board: BoardDef } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "El archivo JSON no es un objeto válido." };
  const obj = raw as Partial<BoardDef>;
  if (!obj.id || typeof obj.id !== "string" || !/^[a-zA-Z0-9_-]{3,48}$/.test(obj.id)) {
    return { ok: false, error: "El campo 'id' debe tener 3–48 caracteres alfanuméricos (sin espacios)." };
  }
  if (!obj.title || typeof obj.title !== "string") return { ok: false, error: "Falta 'title' del escenario." };
  if (!Array.isArray(obj.spaces) || (obj.spaces.length !== 40 && obj.spaces.length !== 32)) {
    return { ok: false, error: "El tablero debe tener exactamente 40 casillas (clásico) o 32 casillas (captura)." };
  }
  if (!Array.isArray(obj.groups) || obj.groups.length < 1) {
    return { ok: false, error: "El tablero debe incluir al menos un grupo de color en 'groups'." };
  }
  const tokens =
    Array.isArray(obj.tokens) && obj.tokens.length >= 2
      ? obj.tokens
      : BOARDS[0]!.tokens;
  const board: BoardDef = {
    id: obj.id,
    title: obj.title.slice(0, 80),
    short: (obj.short || obj.title).slice(0, 28),
    year: String(obj.year || new Date().getFullYear()),
    publisher: (obj.publisher || obj.author || "Comunidad Gordopoly").slice(0, 48),
    author: obj.author?.slice(0, 40),
    isCustom: true,
    currencySymbol: (obj.currencySymbol || "$").slice(0, 4),
    mode: obj.mode === "catch" ? "catch" : "classic",
    minPlayers: Math.max(2, Math.min(6, Number(obj.minPlayers) || 2)),
    maxPlayers: Math.max(2, Math.min(6, Number(obj.maxPlayers) || 6)),
    description: (obj.description || "Escenario creado por la comunidad de Gordopoly.").slice(0, 320),
    spaces: obj.spaces.map((s, idx) => ({ ...s, index: idx })),
    groups: obj.groups,
    tokens,
    tokenSets:
      Array.isArray(obj.tokenSets) && obj.tokenSets.length > 0
        ? obj.tokenSets
        : [{ name: "Fichas del escenario", dexes: tokens.map((t) => t.dex) }],
    tokenNote: obj.tokenNote || "Escenario personalizado de Gordopoly.",
    chanceName: obj.chanceName || "Fortuna",
    communityName: obj.communityName || "Arca Comunal",
    houseName: obj.houseName || "Casa",
    hotelName: obj.hotelName || "Hotel",
    startMoney: Math.max(20, Number(obj.startMoney) || 1500),
    goMoney: Math.max(1, Number(obj.goMoney) || 200),
    powerDoubles: Boolean(obj.powerDoubles),
    sourceUrl: obj.sourceUrl || "",
    wild: obj.wild,
    themeOverride: obj.themeOverride,
  };
  return { ok: true, board };
}

export const SEAT_COLORS = ["#E3350D", "#2A75BB", "#1FB25A", "#F5A623", "#8E44AD", "#E84393"];

// ---------- Estado de partida (compartido cliente/servidor) ----------

export interface CaughtMon {
  typeId: string;
  dex: number;
  name: string;
}

export interface Seat {
  id: string;
  kind: "human" | "bot" | "local";
  controllerKey: string | null;
  name: string;
  trainerId?: string;
  tokenDex: number;
  tokenName: string;
  color: string;
  money: number;
  pos: number;
  inJail: boolean;
  jailTurns: number;
  jailCards: number;
  bankrupt: boolean;
  caught: CaughtMon[];
}

export type Pending =
  | { kind: "buy"; seatId: string; space: number }
  | {
      kind: "auction";
      space: number;
      bid: number;
      bidderId: string | null;
      activeIds: string[];
      turnSeatId: string;
      forSeatId: string;
    }
  | {
      kind: "debt";
      seatId: string;
      amount: number;
      toSeatId: string | null;
      reason: string;
      distribute?: { seatId: string; amount: number }[];
      resume?:
        | { kind: "move"; steps: number }
        | { kind: "jailExit" }
        | { kind: "explore"; space: number }
        | { kind: "none" };
    }
  | { kind: "power"; seatId: string; dice: number }
  | { kind: "teleport"; seatId: string }
  | { kind: "duel"; seatId: string }
  | { kind: "exploreChoice"; seatId: string; space: number }
  | { kind: "catch"; seatId: string; space: number; attempts: number }
  | { kind: "lapras"; seatId: string; from: number };

export interface Trade {
  id: string;
  fromSeatId: string;
  toSeatId: string;
  giveProps: number[];
  getProps: number[];
  giveMoney: number;
  getMoney: number;
}

export interface LogEntry {
  id: number;
  text: string;
  kind: "move" | "money" | "card" | "system" | "battle" | "catch";
}

export interface GameRules {
  startMoney?: number;
  winMoneyTarget?: number;
  winPropsTarget?: number;
  winGroupsTarget?: number;
  timeLimitMinutes?: number;
  freeParkingPot?: boolean;
  exactGoBonus?: boolean;
  powerDoubles?: boolean;
}

export interface GameState {
  version: number;
  boardId: BoardId;
  phase: "lobby" | "playing" | "finished";
  hostKey: string;
  seats: Seat[];
  current: number;
  turnPhase: "roll" | "pending" | "post";
  extraRoll: boolean;
  rolledThisTurn: boolean;
  doublesCount: number;
  lastDice: [number, number] | null;
  lastDiceSeatId: string | null;
  owners: Record<string, string>;
  buildings: Record<string, number>;
  mortgaged: Record<string, boolean>;
  decks: { chance: number[]; community: number[] };
  pending: Pending | null;
  trades: Trade[];
  log: LogEntry[];
  logSeq: number;
  lastCard: { deck: string; text: string; seatId: string; seq: number } | null;
  wildRemaining: Record<string, number[]>;
  rules?: GameRules;
  freeParkingPot?: number;
  startedAt?: string | null;
  endsAt?: string | null;
  winnerSeatId: string | null;
  winReason: string | null;
  createdAt: string;
  updatedAt: string;
}
