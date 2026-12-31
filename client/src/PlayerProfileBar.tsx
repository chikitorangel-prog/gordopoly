// Perfil compartido del jugador para los 6 juegos de Gordopoly Arcade:
// Permite elegir nombre, Avatar de Entrenador y Ficha 3D (clásica -1..-6 o cualquiera de los
// 1,025 Pokémon 3D .glb cuando hay un Pack Comunitario instalado) una sola vez o cambiarla
// desde el submenú de cualquier juego.
import { useEffect, useMemo, useState } from "react";
import { TRAINERS, TrainerAvatar, getTrainer } from "./trainers";
import { loadPokedex, pokemonImage, type PokedexEntry } from "./pokemonImages";
import { getInstalledPacks, subscribePacks } from "./packs";

export interface SharedPlayerProfile {
  name: string;
  trainerId: string;
  tokenDex: number; // -1..-6 clásicas, 1..1025 Pokémon 3D
  tokenName: string;
}

const LS_PROFILE_KEY = "gordopoly_shared_profile_v1";

const CLASSIC_TOKENS = [
  { dex: -1, name: "Sombrero", emoji: "🎩" },
  { dex: -2, name: "Auto Deportivo", emoji: "🏎️" },
  { dex: -3, name: "Corona Real", emoji: "👑" },
  { dex: -4, name: "Velero", emoji: "⛵" },
  { dex: -5, name: "Estrella", emoji: "⭐" },
  { dex: -6, name: "Diamante", emoji: "💎" },
];

const FEATURED_PACK_TOKENS = [
  { dex: 25, name: "Pikachu" },
  { dex: 807, name: "Zeraora" },
  { dex: 6, name: "Charizard" },
  { dex: 150, name: "Mewtwo" },
  { dex: 155, name: "Cyndaquil" },
  { dex: 133, name: "Eevee" },
  { dex: 448, name: "Lucario" },
  { dex: 94, name: "Gengar" },
  { dex: 722, name: "Rowlet" },
  { dex: 906, name: "Sprigatito" },
  { dex: 1, name: "Bulbasaur" },
  { dex: 7, name: "Squirtle" },
];

export const BOT_ROSTERS = {
  classic: [
    { name: "Sofía (Bot)", trainerId: "leaf", tokenDex: -2, tokenName: "Auto Deportivo" },
    { name: "Mateo (Bot)", trainerId: "blue", tokenDex: -3, tokenName: "Corona Real" },
    { name: "Valentina (Bot)", trainerId: "dawn", tokenDex: -5, tokenName: "Estrella" },
    { name: "Lucas (Bot)", trainerId: "gold", tokenDex: -4, tokenName: "Velero" },
  ],
  pokemon: [
    { name: "Misty (Bot)", trainerId: "misty", tokenDex: 7, tokenName: "Squirtle" },
    { name: "Brock (Bot)", trainerId: "brock", tokenDex: 4, tokenName: "Charmander" },
    { name: "Cintia (Bot)", trainerId: "cynthia", tokenDex: 448, tokenName: "Lucario" },
    { name: "Azul (Bot)", trainerId: "blue", tokenDex: 133, tokenName: "Eevee" },
  ],
};

export function hasPokemonPackEnabled(): boolean {
  return getInstalledPacks().some((e) => e.enabled && e.pack.id === "pokemon_universe");
}

export function getBotRoster(preferPack = false) {
  return preferPack || hasPokemonPackEnabled() ? BOT_ROSTERS.pokemon : BOT_ROSTERS.classic;
}

export function loadSharedProfile(): SharedPlayerProfile {
  const fallback: SharedPlayerProfile = {
    name: "Jugador 1",
    trainerId: "red",
    tokenDex: -1,
    tokenName: "Sombrero",
  };
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(LS_PROFILE_KEY) : null;
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<SharedPlayerProfile>) };
  } catch {
    return fallback;
  }
}

const listeners = new Set<() => void>();
export function saveSharedProfile(profile: SharedPlayerProfile) {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(LS_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // ignorar
  }
  for (const fn of listeners) fn();
}

export function useSharedProfile(): [SharedPlayerProfile, (p: SharedPlayerProfile) => void] {
  const [profile, setProfile] = useState<SharedPlayerProfile>(loadSharedProfile);
  useEffect(() => {
    const sync = () => setProfile(loadSharedProfile());
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  const update = (next: SharedPlayerProfile) => {
    setProfile(next);
    saveSharedProfile(next);
  };
  return [profile, update];
}

export function TokenThumb({ dex, size = 32 }: { dex: number; size?: number }) {
  if (dex < 0) {
    const cl = CLASSIC_TOKENS.find((c) => c.dex === dex);
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/25 bg-[#16213a]"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.56) }}
      >
        {cl?.emoji ?? "♟️"}
      </span>
    );
  }
  const img = pokemonImage(dex);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/30 bg-white/95 p-0.5 shadow-xs"
      style={{ width: size, height: size }}
    >
      {img && <img src={img} alt="" className="h-full w-full object-contain" draggable={false} />}
    </span>
  );
}

/** Selector compacto reutilizable para elegir Avatar + Ficha 3D en cualquier juego */
export function PlayerIdentityStrip({
  profile,
  onChange,
}: {
  profile: SharedPlayerProfile;
  onChange: (next: SharedPlayerProfile) => void;
}) {
  const [packActive, setPackActive] = useState<boolean>(() => hasPokemonPackEnabled());
  const [openPicker, setOpenPicker] = useState<"none" | "trainer" | "token">("none");
  const [dexQuery, setDexQuery] = useState("");
  const [pokedex, setPokedex] = useState<PokedexEntry[] | null>(null);

  useEffect(() => subscribePacks(() => setPackActive(hasPokemonPackEnabled())), []);

  useEffect(() => {
    if (openPicker === "token" && packActive && !pokedex) {
      void loadPokedex().then(setPokedex);
    }
  }, [openPicker, packActive, pokedex]);

  const filteredDex = useMemo(() => {
    if (!pokedex || !dexQuery.trim()) return [];
    const q = dexQuery.trim().toLowerCase();
    return pokedex
      .filter((p) => p.name.toLowerCase().includes(q) || String(p.dex) === q)
      .slice(0, 24);
  }, [pokedex, dexQuery]);

  return (
    <div className="space-y-2.5 rounded-2xl border border-white/15 bg-black/35 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center">
            <TrainerAvatar trainerId={profile.trainerId} size={42} ringColor="#ffcb05" />
            <span className="-ml-2.5 mt-4">
              <TokenThumb dex={profile.tokenDex} size={26} />
            </span>
          </div>
          <div>
            <p className="text-xs font-extrabold text-white">
              {profile.name} · <span className="text-[#ffcb05]">{profile.tokenName}</span>
            </p>
            <p className="text-[10px] font-semibold text-slate-300">
              Avatar: {getTrainer(profile.trainerId).name}
              {profile.tokenDex > 0 ? ` · Figura 3D #${profile.tokenDex}` : " · Ficha 3D Clásica"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setOpenPicker((v) => (v === "trainer" ? "none" : "trainer"))}
            className="rounded-xl border border-white/20 bg-[#16213a] px-2.5 py-1 text-[11px] font-extrabold text-white hover:border-[#ffcb05]"
          >
            🧢 Cambiar Avatar
          </button>
          <button
            type="button"
            onClick={() => setOpenPicker((v) => (v === "token" ? "none" : "token"))}
            className="rounded-xl border border-[#ffcb05]/70 bg-[#1e2948] px-2.5 py-1 text-[11px] font-extrabold text-[#ffcb05] hover:bg-[#ffcb05] hover:text-[#121a30]"
          >
            ♟️ Cambiar Ficha 3D
          </button>
        </div>
      </div>

      {openPicker === "trainer" && (
        <div className="grid grid-cols-4 gap-1.5 pt-1 sm:grid-cols-7">
          {TRAINERS.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => {
                onChange({ ...profile, trainerId: tr.id });
                setOpenPicker("none");
              }}
              className={`flex flex-col items-center rounded-xl border-2 p-1.5 transition ${
                profile.trainerId === tr.id
                  ? "border-[#ffcb05] bg-white/15"
                  : "border-white/10 bg-[#0b1122] hover:border-white/35"
              }`}
            >
              <TrainerAvatar trainerId={tr.id} size={36} />
              <span className="mt-1 truncate text-[10px] font-bold text-white">{tr.name}</span>
            </button>
          ))}
        </div>
      )}

      {openPicker === "token" && (
        <div className="space-y-2.5 pt-1">
          <div>
            <p className="mb-1 text-[10px] font-extrabold uppercase text-slate-300">Fichas 3D Clásicas</p>
            <div className="flex flex-wrap gap-1.5">
              {CLASSIC_TOKENS.map((tk) => (
                <button
                  key={tk.dex}
                  type="button"
                  onClick={() => {
                    onChange({ ...profile, tokenDex: tk.dex, tokenName: tk.name });
                    setOpenPicker("none");
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-1 text-xs font-bold ${
                    profile.tokenDex === tk.dex
                      ? "border-[#ffcb05] bg-[#ffcb05]/20 text-[#ffcb05]"
                      : "border-white/15 bg-[#0b1122] text-white"
                  }`}
                >
                  <span>{tk.emoji}</span>
                  <span>{tk.name}</span>
                </button>
              ))}
            </div>
          </div>

          {packActive && (
            <div className="space-y-2 border-t border-white/10 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-extrabold uppercase text-[#ffcb05]">
                  ⚡ Figuras 3D del Pack Comunitario (1–1025)
                </p>
                <input
                  type="search"
                  value={dexQuery}
                  onChange={(e) => setDexQuery(e.target.value)}
                  placeholder="Buscar por nombre o # (ej. Zeraora, 149)..."
                  className="w-56 rounded-lg border border-white/20 bg-[#16213a] px-2.5 py-1 text-xs text-white placeholder:text-slate-400"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(dexQuery.trim() ? filteredDex : FEATURED_PACK_TOKENS).map((pk) => {
                  const img = pokemonImage(pk.dex);
                  return (
                    <button
                      key={pk.dex}
                      type="button"
                      onClick={() => {
                        onChange({ ...profile, tokenDex: pk.dex, tokenName: pk.name });
                        setOpenPicker("none");
                      }}
                      className={`flex items-center gap-1.5 rounded-xl border-2 px-2 py-1 text-xs font-bold ${
                        profile.tokenDex === pk.dex
                          ? "border-[#ffcb05] bg-[#ffcb05]/20 text-[#ffcb05]"
                          : "border-white/15 bg-[#0b1122] text-white hover:border-white/40"
                      }`}
                    >
                      {img && <img src={img} alt="" className="h-6 w-6 object-contain" />}
                      <span>{pk.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
