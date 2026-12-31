// Módulo completo de Serpientes y Escaleras 3D (Diorama Three.js Real + Pokémon 3D + Editor + Modo TV)
import { useEffect, useMemo, useState } from "react";
import { createSnakesState, rollSnakesTurn, type SnakesState } from "./snakesEngine";
import { BoardSnakes3D } from "./BoardSnakes3D";
import {
  downloadGordoPack,
  getAllSnakesSkins,
  saveCustomSnakesSkin,
  subscribePacks,
  type SnakesSkinDef,
} from "../packs";
import { SCENE_BG_OPTIONS, type SceneBg, type TokenFinishPref } from "../boardTheme";
import type { TutorialTopic } from "../Tutorials";
import { Confetti } from "../physical";
import { playPokemonCry, playSfx } from "../audio";
import {
  getBotRoster,
  TokenThumb,
  useSharedProfile,
} from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";
import { GameLobbyShell } from "../GameLobbyShell";

function SnakesSkinEditor({
  initialSkin,
  onSave,
  onBack,
}: {
  initialSkin: SnakesSkinDef;
  onSave: (skin: SnakesSkinDef) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<SnakesSkinDef>(() => ({
    ...JSON.parse(JSON.stringify(initialSkin)),
    id: initialSkin.isCustom ? initialSkin.id : `snakes_${Date.now().toString(36).slice(-4)}`,
    name: initialSkin.isCustom ? initialSkin.name : `${initialSkin.name} Custom`,
    isCustom: true,
  }));
  const [msg, setMsg] = useState("");

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#ffcb05]/50 bg-[#10192e] p-4 text-white">
        <div>
          <p className="font-pixel text-[9px] text-[#ffcb05]">EDITOR 3D DE SERPIENTES</p>
          <h2 className="font-display text-2xl font-extrabold">🎨 Personalizar Tablero 3D</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              downloadGordoPack({
                format: "gordopack",
                version: 1,
                id: `pack_${draft.id}`,
                name: draft.name,
                author: draft.author || "Comunidad Gordopoly",
                description: `Tema 3D para Serpientes y Escaleras: ${draft.name}.`,
                icon: "🐍",
                accentColor: draft.snakePrimary,
                tags: ["serpientes"],
                snakesSkins: [draft],
              });
              setMsg("📦 Archivo .gordopack.json descargado.");
            }}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#1e2948] px-3 py-1.5 text-xs font-extrabold"
          >
            ⬇️ Exportar .gordopack.json
          </button>
          <button
            type="button"
            onClick={() => {
              saveCustomSnakesSkin(draft);
              onSave(draft);
              setMsg("✅ Tema 3D guardado.");
            }}
            className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-4 py-1.5 text-xs font-extrabold"
          >
            💾 Guardar tema
          </button>
          <button
            type="button"
            onClick={onBack}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#1e2948] px-3 py-1.5 text-xs font-extrabold"
          >
            ← Volver
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-300">
          {msg}
        </div>
      )}

      <div className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-xs font-extrabold text-[var(--dim)]">Nombre del tema 3D</span>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
        {(
          [
            ["tileA", "Casilla A"],
            ["tileB", "Casilla B"],
            ["tileAccent", "Casilla Meta 👑"],
            ["frameColor", "Marco 3D"],
            ["ladderColor", "Escaleras 3D"],
            ["snakePrimary", "Serpientes 3D"],
            ["snakeStripe", "Anillos Serpiente"],
            ["feltBg", "Fondo Escena"],
          ] as const
        ).map(([field, label]) => (
          <label
            key={field}
            className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-xs font-extrabold text-[var(--text)]"
          >
            <span>{label}</span>
            <input
              type="color"
              value={draft[field]}
              onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
              className="h-8 w-12 cursor-pointer rounded"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function SnakesGame({
  onBackToHub,
  onOpenPacks,
  onOpenTutorial,
  tokenFinish = "plastic",
  sfxOn = true,
}: {
  onBackToHub: () => void;
  onOpenPacks: () => void;
  onOpenTutorial?: (topic: TutorialTopic) => void;
  tokenFinish?: TokenFinishPref;
  sfxOn?: boolean;
}) {
  const [profile, setProfile] = useSharedProfile();
  const [skins, setSkins] = useState<SnakesSkinDef[]>(() => getAllSnakesSkins());
  useEffect(() => subscribePacks(() => setSkins(getAllSnakesSkins())), []);

  const [view, setView] = useState<"submenu" | "play" | "editor">("submenu");
  const [tvMode, setTvMode] = useState(false);
  const [skinId, setSkinId] = useState<string>(skins[0]?.id ?? "snakes_jungle");
  const [sceneBg, setSceneBg] = useState<SceneBg>("stadium");
  const [playerCount, setPlayerCount] = useState(4);
  const [exactFinish, setExactFinish] = useState(false);
  const [game, setGame] = useState<SnakesState | null>(null);

  const activeSkin = useMemo(() => skins.find((s) => s.id === skinId) ?? skins[0]!, [skins, skinId]);

  useEffect(() => {
    if (view !== "play" || !game || game.winnerId) return;
    const actor = game.players[game.turnIdx];
    if (!actor?.isBot) return;
    const t = setTimeout(() => {
      if (sfxOn) playSfx("dice");
      setGame((cur) => (cur ? rollSnakesTurn(cur) : cur));
    }, 1250);
    return () => clearTimeout(t);
  }, [view, game, sfxOn]);

  useEffect(() => {
    if (!tvMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") setTvMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tvMode]);

  const start = (mode: "classic_100" | "express_49") => {
    const preferPack = activeSkin.id.includes("pokemon") || profile.tokenDex > 0;
    const bots = getBotRoster(preferPack);
    setGame(
      createSnakesState(mode, playerCount, profile.name, exactFinish, {
        name: profile.name,
        trainerId: profile.trainerId,
        tokenDex: profile.tokenDex,
        tokenName: profile.tokenName,
      }, bots),
    );
    setView("play");
  };

  const previewState = useMemo(
    () =>
      createSnakesState(
        "express_49",
        2,
        profile.name,
        false,
        {
          name: profile.name,
          trainerId: profile.trainerId,
          tokenDex: profile.tokenDex,
          tokenName: profile.tokenName,
        },
        getBotRoster(activeSkin.id.includes("pokemon") || profile.tokenDex > 0),
      ),
    [profile.name, profile.trainerId, profile.tokenDex, profile.tokenName, activeSkin.id],
  );

  if (view === "submenu") {
    return (
      <GameLobbyShell
        badge="SUBMENÚ · DIORAMA 3D EN VIVO"
        title="🐍 Serpientes y Escaleras 3D"
        subtitle="Mismo motor 3D de Monopoly con cielo 360°, montañas nevadas, dado 3D físico, Arbok/serpientes 3D reales y tus figuras animadas."
        accentColor="#22c55e"
        sceneBg={sceneBg}
        onSceneBg={setSceneBg}
        profile={profile}
        onProfileChange={setProfile}
        onBackToHub={onBackToHub}
        onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("serpientes") : undefined}
        onOpenPacks={onOpenPacks}
        stage3D={
          <div className="relative">
            <BoardSnakes3D
              state={previewState}
              skin={activeSkin}
              sceneBg={sceneBg}
              tokenFinish={tokenFinish}
              preview
              className="aspect-[16/9]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#081022]/85 to-transparent p-3 pt-8">
              <p className="font-display text-lg font-extrabold text-white drop-shadow">{activeSkin.name}</p>
              <p className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-bold text-white">
                Arrastra para girar 3D 🔄
              </p>
            </div>
          </div>
        }
        configSection={
          <div className="grid gap-3 rounded-2xl border border-white/15 bg-black/35 p-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Tu nombre</span>
              <input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Jugadores</span>
              <select
                value={playerCount}
                onChange={(e) => setPlayerCount(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-white"
              >
                <option value={2}>2 jugadores</option>
                <option value={3}>3 jugadores</option>
                <option value={4}>4 jugadores</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Tema 3D ({skins.length})</span>
              <select
                value={activeSkin.id}
                onChange={(e) => setSkinId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-[#ffcb05]"
              >
                {skins.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-200 sm:col-span-3">
              <input type="checkbox" checked={exactFinish} onChange={(e) => setExactFinish(e.target.checked)} />
              🎯 Rebote al pasarse de la meta (llegada exacta)
            </label>
          </div>
        }
        modesSection={
          <div className="grid gap-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => start("express_49")}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#22c55e] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#16a34a] px-4 py-1.5 font-pixel text-[9px]">MODO 01 · EXPRÉS</div>
              <div className="p-4">
                <h2 className="font-display text-2xl font-extrabold text-emerald-200">⚡ Tablero 49 (7×7)</h2>
                <p className="mt-1 text-xs text-slate-300">Partidas veloces con 4 escaleras y 4 serpientes 3D reales.</p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">JUGAR 49 ▶</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => start("classic_100")}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#f59e0b] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#d97706] px-4 py-1.5 font-pixel text-[9px]">MODO 02 · CLÁSICO</div>
              <div className="p-4">
                <h2 className="font-display text-2xl font-extrabold text-amber-200">👑 Tablero 100 (10×10)</h2>
                <p className="mt-1 text-xs text-slate-300">La gran aventura clásica de 100 casillas con 7 escaleras y 8 serpientes 3D.</p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">JUGAR 100 ▶</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("editor")}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#38bdf8] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#0284c7] px-4 py-1.5 font-pixel text-[9px]">CREAR TEMA 3D</div>
              <div className="p-4">
                <h2 className="font-display text-2xl font-extrabold text-sky-200">🎨 Editor 3D</h2>
                <p className="mt-1 text-xs text-slate-300">Personaliza colores de casillas, serpientes y escaleras y exporta en <code>.gordopack.json</code>.</p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#38bdf8]">EDITAR TEMA ▶</span>
              </div>
            </button>
          </div>
        }
      />
    );
  }

  if (view === "editor") {
    return (
      <SnakesSkinEditor
        initialSkin={activeSkin}
        onSave={(s) => {
          setSkins(getAllSnakesSkins());
          setSkinId(s.id);
        }}
        onBack={() => setView("submenu")}
      />
    );
  }

  if (view === "play" && game) {
    const actor = game.players[game.turnIdx]!;
    const isMyTurn = !game.winnerId && !actor.isBot;

    return (
      <div className={tvMode ? "fixed inset-0 z-50 flex flex-col bg-[#060e1c] p-4 text-white" : "mx-auto max-w-6xl space-y-3 pb-10"}>
        {game.winnerId === "sn0" && <Confetti />}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { setTvMode(false); setView("submenu"); }}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-white"
          >
            ← Menú Serpientes
          </button>
          <div className="flex flex-wrap items-center gap-1.5">
            {SCENE_BG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSceneBg(opt.id)}
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                  sceneBg === opt.id
                    ? "bg-[#2a75bb] text-white"
                    : "border border-white/15 bg-[#10192e] text-slate-300"
                }`}
              >
                {opt.icon} {opt.label}
              </button>
            ))}
            <select
              value={activeSkin.id}
              onChange={(e) => setSkinId(e.target.value)}
              className="rounded-xl border border-white/20 bg-[#10192e] px-2.5 py-1.5 text-xs font-bold text-[#ffcb05]"
            >
              {skins.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => onOpenTutorial("serpientes")}
                className="retro-btn rounded-xl border-2 border-[#ffcb05]/70 bg-[#1e2948] px-3 py-1.5 text-xs font-extrabold text-[#ffcb05]"
              >
                🎓 Guía
              </button>
            )}
            <button
              type="button"
              onClick={() => setTvMode((v) => !v)}
              className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#0c2d48] px-3 py-1.5 text-xs font-extrabold text-[#7dd3fc]"
            >
              📺 {tvMode ? "Salir TV" : "Modo TV"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="relative">
            <BoardSnakes3D
              state={game}
              skin={activeSkin}
              sceneBg={sceneBg}
              tokenFinish={tokenFinish}
              className={tvMode ? "h-[calc(100vh-110px)]" : "aspect-[5/4]"}
            />
            {game.lastEvent && (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
                <span className="rounded-2xl border-2 border-[#ffcb05]/80 bg-[#0b1329]/90 px-4 py-2 text-center text-xs font-extrabold text-white shadow-xl backdrop-blur-xs sm:text-sm">
                  {game.lastEvent.text}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-3xl border-2 border-white/15 bg-[#10192e] p-4 text-white shadow-xl">
            <div className="space-y-2">
              <p className="font-pixel text-[9px] text-[#ffcb05]">POSICIONES (META {game.maxTile})</p>
              {game.players.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-2.5 py-2 ${
                    !game.winnerId && game.turnIdx === idx
                      ? "border-[#ffcb05] bg-white/10"
                      : "border-white/10 bg-[#0b1122]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="relative flex shrink-0 items-center">
                      <TrainerAvatar trainerId={p.trainerId} size={34} ringColor={p.color} />
                      <span className="-ml-2 mt-3">
                        <TokenThumb dex={p.tokenDex} size={20} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{p.name}</p>
                      <p className="truncate text-[10px] text-slate-400">{p.tokenName}</p>
                    </div>
                  </div>
                  <span className="font-pixel shrink-0 text-[11px] text-[#ffcb05]">#{p.pos}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 text-center">
              {game.lastDie != null && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-[#0b1122] px-4 py-2 font-display text-2xl font-black text-[#ffcb05]">
                  🎲 {game.lastDie}
                </div>
              )}

              {game.winnerId ? (
                <button
                  type="button"
                  onClick={() => start(game.mode)}
                  className="retro-btn w-full rounded-2xl border-2 border-[#ffcb05] bg-[#16a34a] px-4 py-3 font-display text-lg font-extrabold text-white"
                >
                  🔄 Jugar otra vez
                </button>
              ) : isMyTurn ? (
                <button
                  type="button"
                  onClick={() => {
                    if (sfxOn) playSfx("dice");
                    if (actor.tokenDex > 0) playPokemonCry(actor.tokenDex);
                    setGame(rollSnakesTurn(game));
                  }}
                  className="retro-btn w-full rounded-2xl border-2 border-[#fde047] bg-gradient-to-b from-[#f97316] to-[#dc2626] px-4 py-3.5 font-display text-xl font-black text-white"
                >
                  🎲 ¡Tirar dado!
                </button>
              ) : (
                <p className="rounded-xl bg-black/35 py-2.5 text-xs font-bold text-slate-300">
                  Turno de {actor.name}…
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
