// Arte oficial de Pokémon (PokeAPI):
// - Los 129 Pokémon de los 5 tableros físicos se sirven localmente desde
//   `client/public/assets/pokemon/<dex>.webp` (256×256 optimizados, sin inflar el bundle JS).
// - Cualquier otro Pokémon (#1–#1025) se carga bajo demanda desde PokeAPI official-artwork.

export const LOCAL_POKEMON_IDS = new Set<number>([
  1, 4, 7, 9, 17, 25, 26, 31, 34, 35, 36, 37, 39, 45, 49, 52, 54, 56, 57, 58, 59, 61, 64, 65, 68,
  71, 74, 75, 77, 78, 79, 81, 86, 87, 89, 92, 93, 94, 95, 100, 103, 104, 106, 107, 109, 110, 112,
  114, 116, 120, 121, 122, 125, 126, 127, 129, 131, 133, 135, 143, 144, 145, 149, 150, 152, 155,
  158, 161, 163, 164, 167, 172, 175, 179, 181, 182, 183, 184, 187, 192, 194, 195, 196, 202, 203,
  204, 207, 208, 209, 212, 214, 221, 227, 228, 230, 234, 239, 241, 242, 243, 244, 245, 248, 254,
  258, 282, 324, 363, 418, 448, 458, 460, 473, 478, 511, 523, 575, 613, 658, 701, 722, 744, 760,
  835, 875, 906, 909, 912, 928,
]);

const CLEAN_APK_BUILD =
  (import.meta as { env?: Record<string, string> }).env?.VITE_CLEAN_APK === "1";

export function pokemonImage(dex: number | undefined): string | undefined {
  if (dex == null || dex < 1 || dex > 1025) return undefined;
  if (!CLEAN_APK_BUILD && LOCAL_POKEMON_IDS.has(dex)) {
    return `./assets/pokemon/${dex}.webp`;
  }
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`;
}

export interface PokedexEntry {
  dex: number;
  name: string;
  gen: number;
  type: string;
}

let pokedexPromise: Promise<PokedexEntry[]> | null = null;
let pokedexCache: PokedexEntry[] | null = null;

function inferGenFromDex(dex: number): number {
  if (dex <= 151) return 1;
  if (dex <= 251) return 2;
  if (dex <= 386) return 3;
  if (dex <= 493) return 4;
  if (dex <= 649) return 5;
  if (dex <= 721) return 6;
  if (dex <= 809) return 7;
  if (dex <= 905) return 8;
  return 9;
}

export function loadPokedex(): Promise<PokedexEntry[]> {
  if (pokedexCache && pokedexCache.length > 0) return Promise.resolve(pokedexCache);
  if (!pokedexPromise) {
    pokedexPromise = fetch("./data/pokedex.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<[number, string, number, string][]>;
      })
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) throw new Error("empty pokedex");
        pokedexCache = rows.map(([dex, name, gen, type]) => ({ dex, name, gen, type }));
        return pokedexCache;
      })
      .catch(async () => {
        // Respaldo online directo desde PokeAPI si el archivo local no estuviera disponible
        try {
          const res = await fetch("https://pokeapi.co/api/v2/pokemon?limit=1025");
          if (!res.ok) throw new Error(`PokeAPI HTTP ${res.status}`);
          const data = (await res.json()) as { results?: { name: string }[] };
          const list = (data.results ?? []).map((item, i) => {
            const dex = i + 1;
            const name = item.name.charAt(0).toUpperCase() + item.name.slice(1);
            return { dex, name, gen: inferGenFromDex(dex), type: "normal" };
          });
          if (list.length > 0) {
            pokedexCache = list;
            return list;
          }
        } catch {
          // ignorar fallo sin conexión
        }
        pokedexPromise = null;
        return [];
      });
  }
  return pokedexPromise;
}

export const TYPE_COLORS: Record<string, string> = {
  normal: "#A8A77A",
  fire: "#EE8130",
  water: "#6390F0",
  electric: "#F7D02C",
  grass: "#7AC74C",
  ice: "#96D9D6",
  fighting: "#C22E28",
  poison: "#A33EA1",
  ground: "#E2BF65",
  flying: "#A98FF3",
  psychic: "#F95587",
  bug: "#A6B91A",
  rock: "#B6A136",
  ghost: "#735797",
  dragon: "#6F35FC",
  dark: "#705746",
  steel: "#B7B7CE",
  fairy: "#D685AD",
};

// Registro en memoria de modelos 3D (.glb/.gltf) personalizados por Pokédex ID.
// También se intenta cargar `./models/pokemon/<dex>.glb` si existe en `client/public/models/pokemon/`.
const customModels = new Map<number, string>();
const modelListeners = new Set<() => void>();

export function registerCustomModel(dex: number, url: string) {
  const prev = customModels.get(dex);
  if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
  customModels.set(dex, url);
  for (const cb of modelListeners) cb();
}

export function getCustomModelUrl(dex: number): string | undefined {
  return customModels.get(dex);
}

export function subscribeCustomModels(cb: () => void): () => void {
  modelListeners.add(cb);
  return () => modelListeners.delete(cb);
}
