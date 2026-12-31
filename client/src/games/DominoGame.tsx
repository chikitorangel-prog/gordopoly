// Módulo completo de Dominó Doble-6 para Gordopoly Arcade:
// - Submenú propio (Clásico a 100 pts, Ronda Rápida, Reglas, Editor de Fichas, Modo TV)
// - Fichas 3D biseladas con puntos clásicos O emblemas comunitarios (ej. Dominó Pokémon Doble-6)
// - Optimizado para celular (cadena adaptable) y pantalla grande Android TV (16:9)
import { useEffect, useMemo, useState } from "react";
import {
  createDominoState,
  dominoBotStep,
  drawFromBoneyard,
  getPlayableEnds,
  handPipSum,
  passDominoTurn,
  playDominoTile,
  playerHasPlayableTile,
  startDominoRound,
  type DominoState,
  type DominoTile,
} from "./dominoEngine";
import {
  downloadGordoPack,
  getAllDominoSkins,
  saveCustomDominoSkin,
  subscribePacks,
  type DominoPipSkin,
  type DominoSkinDef,
} from "../packs";
import { playSfx } from "../audio";
import { Confetti } from "../physical";
import type { TutorialTopic } from "../Tutorials";
import {
  getBotRoster,
  PlayerIdentityStrip,
  TokenThumb,
  useSharedProfile,
} from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";

const PIP_LAYOUT: Record<number, [number, number][]> = {
  0: [],
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
};

function DominoHalf({
  value,
  skin,
  compact = false,
}: {
  value: number;
  skin: DominoSkinDef;
  compact?: boolean;
}) {
  const pipSkin = skin.pips[value] ?? skin.pips[0];
  const size = compact ? "h-9 w-9 sm:h-11 sm:w-11" : "h-12 w-12 sm:h-14 sm:w-14";

  if (skin.style === "themed_badges") {
    return (
      <div className={`relative flex items-center justify-center ${size}`}>
        <span
          aria-hidden
          className="absolute inset-1 rounded-lg border border-black/10"
          style={{
            background: `radial-gradient(circle at 35% 30%, #ffffff, ${pipSkin.color}22)`,
          }}
        />
        {pipSkin.imageUrl ? (
          <img
            src={pipSkin.imageUrl}
            alt={pipSkin.label}
            className={
              compact
                ? "relative z-10 h-7 w-7 sm:h-9 sm:w-9 object-contain drop-shadow-[0_3px_3px_rgba(0,0,0,0.3)]"
                : "relative z-10 h-10 w-10 sm:h-11 sm:w-11 object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.35)]"
            }
            draggable={false}
          />
        ) : (
          <span className={compact ? "relative z-10 text-lg" : "relative z-10 text-2xl"}>
            {pipSkin.emoji ?? value}
          </span>
        )}
        <span
          className="absolute bottom-0.5 right-0.5 z-20 flex h-4 w-4 items-center justify-center rounded-full border border-white/80 text-[9px] font-black text-white shadow"
          style={{ background: pipSkin.color }}
        >
          {value}
        </span>
      </div>
    );
  }

  const coords = PIP_LAYOUT[value] ?? [];
  return (
    <div className={`relative grid grid-cols-3 grid-rows-3 place-items-center p-1.5 ${size}`}>
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const active = coords.some(([pr, pc]) => pr === r && pc === c);
          return (
            <span
              key={`${r}-${c}`}
              className="rounded-full"
              style={{
                width: compact ? 7 : 9,
                height: compact ? 7 : 9,
                background: active ? pipSkin.color : "transparent",
                boxShadow: active
                  ? "inset 0 2px 2px rgba(0,0,0,0.58), 0 1px 0 rgba(255,255,255,0.65)"
                  : "none",
              }}
            />
          );
        }),
      )}
    </div>
  );
}

function DominoTileView({
  tile,
  skin,
  horizontal = true,
  playable = false,
  selected = false,
  compact = false,
  onClick,
}: {
  tile: DominoTile;
  skin: DominoSkinDef;
  horizontal?: boolean;
  playable?: boolean;
  selected?: boolean;
  compact?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`domino-3d inline-flex shrink-0 items-center justify-center rounded-xl border-2 ${
        horizontal ? "flex-row" : "flex-col"
      } ${selected ? "domino-3d-selected ring-4 ring-[#ffcb05]" : ""} ${
        playable && !selected ? "domino-3d-playable ring-2 ring-emerald-400 cursor-pointer" : ""
      } ${!onClick ? "cursor-default" : ""}`}
      style={{
        background: `linear-gradient(145deg, ${skin.tileBg}, ${skin.tileBg}ee)`,
        borderColor: selected ? "#ffcb05" : playable ? "#4ade80" : skin.tileBorder,
      }}
      title={`Ficha ${tile.a} | ${tile.b}`}
    >
      <DominoHalf value={tile.a} skin={skin} compact={compact} />
      {/* Ranura grabada + remache metálico dorado central de ficha profesional */}
      <span
        className={`relative flex items-center justify-center ${
          horizontal ? "h-8 w-[2px]" : "h-[2px] w-10"
        }`}
        style={{ background: skin.dividerColor }}
      >
        <span
          aria-hidden
          className="absolute h-2 w-2 rounded-full border border-amber-900/60"
          style={{
            background: "radial-gradient(circle at 35% 30%, #fef08a, #d97706 70%, #78350f)",
            boxShadow: "0 1px 2px rgba(0,0,0,0.45)",
          }}
        />
      </span>
      <DominoHalf value={tile.b} skin={skin} compact={compact} />
    </button>
  );
}

// ---------- Editor de Fichas de Dominó ----------
function DominoSkinEditor({
  initialSkin,
  onSave,
  onBack,
}: {
  initialSkin: DominoSkinDef;
  onSave: (skin: DominoSkinDef) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<DominoSkinDef>(() => ({
    ...JSON.parse(JSON.stringify(initialSkin)),
    id: initialSkin.isCustom ? initialSkin.id : `domino_${Date.now().toString(36).slice(-4)}`,
    name: initialSkin.isCustom ? initialSkin.name : `${initialSkin.name} Custom`,
    isCustom: true,
  }));
  const [msg, setMsg] = useState("");

  const updatePip = (idx: number, patch: Partial<DominoPipSkin>) => {
    const pips = [...draft.pips] as DominoSkinDef["pips"];
    pips[idx] = { ...pips[idx]!, ...patch };
    setDraft({ ...draft, pips });
  };

  const handleSave = () => {
    saveCustomDominoSkin(draft);
    onSave(draft);
    setMsg("✅ Tema de fichas de Dominó guardado.");
  };

  const handleExport = () => {
    downloadGordoPack({
      format: "gordopack",
      version: 1,
      id: `pack_${draft.id}`,
      name: draft.name,
      author: draft.author || "Comunidad Gordopoly",
      description: `Tema personalizado de Dominó Doble-6: ${draft.name}.`,
      icon: "🁣",
      accentColor: draft.tileBorder,
      tags: ["domino"],
      dominoSkins: [draft],
    });
    setMsg("📦 Archivo .gordopack.json descargado.");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#ffcb05]/50 bg-[#10192e] p-4 text-white">
        <div>
          <p className="font-pixel text-[9px] text-[#ffcb05]">EDITOR DE DOMINÓ</p>
          <h2 className="font-display text-2xl font-extrabold">🎨 Personalizar Fichas</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#1e2948] px-3 py-1.5 text-xs font-extrabold"
          >
            ⬇️ Exportar .gordopack.json
          </button>
          <button
            type="button"
            onClick={handleSave}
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

      {/* Vista previa */}
      <div
        className="flex flex-wrap items-center justify-center gap-3 rounded-3xl border-4 border-amber-900/60 p-6 shadow-inner"
        style={{ background: `radial-gradient(circle, ${draft.feltColor}, ${draft.feltAccent})` }}
      >
        <DominoTileView tile={{ id: "pv1", a: 0, b: 1 }} skin={draft} />
        <DominoTileView tile={{ id: "pv2", a: 2, b: 3 }} skin={draft} />
        <DominoTileView tile={{ id: "pv3", a: 4, b: 5 }} skin={draft} />
        <DominoTileView tile={{ id: "pv4", a: 6, b: 6 }} skin={draft} horizontal={false} />
      </div>

      <div className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-extrabold text-[var(--dim)]">Nombre del tema</span>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
        <label className="block">
          <span className="text-xs font-extrabold text-[var(--dim)]">Estilo de caras</span>
          <select
            value={draft.style}
            onChange={(e) => setDraft({ ...draft, style: e.target.value as DominoSkinDef["style"] })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          >
            <option value="classic_dots">Puntos clásicos de colores</option>
            <option value="themed_badges">Íconos / Imágenes temáticas + número</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          {(
            [
              ["feltColor", "Mesa"],
              ["tileBg", "Ficha"],
              ["tileBorder", "Borde"],
              ["dividerColor", "Línea central"],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex items-center gap-2 text-xs font-extrabold text-[var(--dim)]">
              {label}:
              <input
                type="color"
                value={draft[field]}
                onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded"
              />
            </label>
          ))}
        </div>

        <div className="sm:col-span-2">
          <p className="mb-2 text-xs font-extrabold text-[var(--dim)]">Personaliza los números 0 a 6:</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {draft.pips.map((pip, idx) => (
              <div
                key={pip.value}
                className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-2"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1b2a4a] text-xs font-black text-white">
                  {pip.value}
                </span>
                <input
                  type="color"
                  value={pip.color}
                  onChange={(e) => updatePip(idx, { color: e.target.value })}
                  className="h-8 w-8 shrink-0 cursor-pointer rounded"
                />
                <input
                  value={pip.emoji ?? ""}
                  maxLength={3}
                  placeholder="⚡"
                  onChange={(e) => updatePip(idx, { emoji: e.target.value })}
                  className="w-12 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-center text-sm"
                />
                <input
                  value={pip.imageUrl ?? ""}
                  placeholder="URL imagen opcional (PNG/WebP)"
                  onChange={(e) => updatePip(idx, { imageUrl: e.target.value.trim() || undefined })}
                  className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Componente principal de Dominó ----------
export function DominoGame({
  onBackToHub,
  onOpenPacks,
  onOpenTutorial,
  sfxOn = true,
}: {
  onBackToHub: () => void;
  onOpenPacks: () => void;
  onOpenTutorial?: (topic: TutorialTopic) => void;
  sfxOn?: boolean;
}) {
  const [profile, setProfile] = useSharedProfile();
  const [skins, setSkins] = useState<DominoSkinDef[]>(() => getAllDominoSkins());
  useEffect(() => subscribePacks(() => setSkins(getAllDominoSkins())), []);

  const [view, setView] = useState<"submenu" | "play" | "editor" | "rules">("submenu");
  const [tvMode, setTvMode] = useState(false);
  const [skinId, setSkinId] = useState<string>(skins[0]?.id ?? "classic_ivory");
  const [playerCount, setPlayerCount] = useState(4);
  const [domino, setDomino] = useState<DominoState | null>(null);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const bots = useMemo(() => getBotRoster(skinId.includes("pokemon") || profile.tokenDex > 0), [skinId, profile.tokenDex]);

  const activeSkin = useMemo(
    () => skins.find((s) => s.id === skinId) ?? skins[0]!,
    [skins, skinId],
  );

  // Turnos automáticos de bots
  useEffect(() => {
    if (view !== "play" || !domino || domino.status !== "playing") return;
    const actor = domino.players[domino.turnIdx];
    if (!actor?.isBot) return;
    const t = setTimeout(() => {
      if (sfxOn) playSfx("dice");
      setDomino((cur) => (cur ? dominoBotStep(cur) : cur));
    }, 850);
    return () => clearTimeout(t);
  }, [view, domino, sfxOn]);

  useEffect(() => {
    if (!tvMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") setTvMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tvMode]);

  const startGame = (mode: "classic_100" | "quick") => {
    setDomino(createDominoState(mode, playerCount, profile.name));
    setSelectedTileId(null);
    if (sfxOn) playSfx("dice");
    setView("play");
  };

  if (view === "submenu") {
    return (
      <div className="mx-auto max-w-5xl space-y-5 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-4 py-2 text-xs font-extrabold text-white"
          >
            ← Juegos de Mesa
          </button>
          <div className="flex flex-wrap gap-2">
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => onOpenTutorial("domino")}
                className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#0c2d48] px-3.5 py-2 text-xs font-extrabold text-[#7dd3fc]"
              >
                🎓 Tutorial Dominó
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPacks}
              className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#1e2948] px-3.5 py-2 text-xs font-extrabold text-[#ffcb05]"
            >
              📦 Packs Comunitarios
            </button>
            <button
              type="button"
              onClick={() => setView("rules")}
              className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3.5 py-2 text-xs font-extrabold text-white"
            >
              📖 Reglas
            </button>
          </div>
        </div>

        {/* Hero Dominó */}
        <section className="relative overflow-hidden rounded-[2rem] border-4 border-[#10b981] bg-gradient-to-br from-[#064e3b] via-[#10192e] to-[#0f172a] p-6 text-white shadow-[0_10px_0_#070b16]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-pixel text-[10px] tracking-widest text-emerald-300">MESA DE DOMINÓ DOBLE-6</p>
              <h1 className="font-display mt-1 text-4xl font-black text-[#ffcb05]">🁣 GordoDominó</h1>
              <p className="mt-1 max-w-lg text-sm font-semibold text-slate-200">
                El clásico Dominó Doble-6 con fichas táctiles, pozo, juego trancado y editor visual para crear tus propios estilos o instalar packs comunitarios.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <DominoTileView tile={{ id: "d1", a: 6, b: 6 }} skin={activeSkin} compact />
              <DominoTileView tile={{ id: "d2", a: 6, b: 3 }} skin={activeSkin} compact />
            </div>
          </div>

          <div className="mt-4">
            <PlayerIdentityStrip profile={profile} onChange={setProfile} />
          </div>

          <div className="mt-3 grid gap-3 rounded-2xl border border-white/15 bg-black/35 p-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Tu nombre</span>
              <input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Jugadores en mesa</span>
              <select
                value={playerCount}
                onChange={(e) => setPlayerCount(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-white"
              >
                <option value={2}>2 jugadores (con pozo de 14)</option>
                <option value={3}>3 jugadores (con pozo de 7)</option>
                <option value={4}>4 jugadores (mesa completa)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Tema de Fichas ({skins.length})</span>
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
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => startGame("classic_100")}
            className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#10b981] bg-[#10192e] text-left text-white"
          >
            <div className="bg-[#059669] px-4 py-1.5 font-pixel text-[9px]">MODO 01 · TORNEO</div>
            <div className="p-4">
              <h2 className="font-display text-2xl font-extrabold text-emerald-200">🏆 Clásico a 100 pts</h2>
              <p className="mt-1 text-xs text-slate-300">
                Rondas acumulativas: suma los puntos sobrantes de tus rivales hasta alcanzar 100 puntos.
              </p>
              <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">JUGAR A 100 PTS ▶</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => startGame("quick")}
            className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#f59e0b] bg-[#10192e] text-left text-white"
          >
            <div className="bg-[#d97706] px-4 py-1.5 font-pixel text-[9px]">MODO 02 · EXPRÉS</div>
            <div className="p-4">
              <h2 className="font-display text-2xl font-extrabold text-amber-200">⚡ Ronda Rápida</h2>
              <p className="mt-1 text-xs text-slate-300">
                Una sola ronda relámpago de 7 fichas: el primero en cerrar la mano o ganar el trancado triunfa.
              </p>
              <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">PARTIDA RÁPIDA ▶</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setView("editor")}
            className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#38bdf8] bg-[#10192e] text-left text-white"
          >
            <div className="bg-[#0284c7] px-4 py-1.5 font-pixel text-[9px]">CREAR FICHAS</div>
            <div className="p-4">
              <h2 className="font-display text-2xl font-extrabold text-sky-200">🎨 Editor de Fichas</h2>
              <p className="mt-1 text-xs text-slate-300">
                Diseña tus propias fichas con puntos de color, emojis o imágenes PNG para cada número del 0 al 6.
              </p>
              <span className="font-pixel mt-4 inline-block text-[10px] text-[#38bdf8]">EDITAR FICHAS ▶</span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (view === "editor") {
    return (
      <DominoSkinEditor
        initialSkin={activeSkin}
        onSave={(s) => {
          setSkins(getAllDominoSkins());
          setSkinId(s.id);
        }}
        onBack={() => setView("submenu")}
      />
    );
  }

  if (view === "rules") {
    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold text-[var(--text)]">📖 Reglas del Dominó Doble-6</h2>
          <button
            type="button"
            onClick={() => setView("submenu")}
            className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-extrabold text-[var(--text)]"
          >
            ← Volver
          </button>
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm text-[var(--text)]">
          <li>Se reparten <strong>7 fichas</strong> a cada jugador (de las 28 fichas del 0|0 al 6|6). Las sobrantes forman el <strong>pozo</strong>.</li>
          <li>Inicia el jugador que tenga la <strong>mula (doble) más alta</strong>.</li>
          <li>En tu turno, coloca una ficha que coincida con cualquiera de los <strong>dos extremos libres</strong> de la cadena.</li>
          <li>Si no tienes ficha compatible, robas del pozo (o pasas turno si el pozo está vacío).</li>
          <li>Gana la ronda quien coloque su última ficha (<strong>¡Dominó!</strong>) o, si se tranca el juego, quien tenga menos puntos en su mano.</li>
        </ul>
      </div>
    );
  }

  if (view === "play" && domino) {
    const human = domino.players[0]!;
    const actor = domino.players[domino.turnIdx]!;
    const isMyTurn = domino.status === "playing" && actor.id === human.id;
    const hasPlayable = isMyTurn && playerHasPlayableTile(domino, human);
    const selectedTile = selectedTileId ? human.hand.find((t) => t.id === selectedTileId) : undefined;
    const selectedEnds = selectedTile ? getPlayableEnds(domino, selectedTile) : [];

    const handleTileClick = (tile: DominoTile) => {
      if (!isMyTurn) return;
      const ends = getPlayableEnds(domino, tile);
      if (ends.length === 0) return;
      if (ends.length === 1) {
        if (sfxOn) playSfx("dice");
        setDomino(playDominoTile(domino, tile.id, ends[0]!));
        setSelectedTileId(null);
      } else {
        setSelectedTileId(selectedTileId === tile.id ? null : tile.id);
      }
    };

    return (
      <div className={tvMode ? "fixed inset-0 z-50 flex flex-col bg-[#061512] p-4 text-white" : "mx-auto max-w-5xl space-y-3 pb-10"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setTvMode(false); setView("submenu"); }}
              className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              ← Menú Dominó
            </button>
            <span className="font-display text-lg font-extrabold text-[var(--text)]">
              {tvMode ? "" : `🁣 Ronda #${domino.round} · Pozo: ${domino.boneyard.length}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
                onClick={() => onOpenTutorial("domino")}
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

        {/* Mesa 3D de Dominó con riel de madera y foco cálido */}
        {domino.matchWinnerId === human.id && domino.status === "match_over" && <Confetti />}
        <div
          className="table-stage-3d wood-rail-3d relative flex flex-1 flex-col justify-between gap-4 rounded-[2rem] p-4 text-white sm:p-5"
          style={{
            background: `radial-gradient(ellipse at 50% 38%, ${activeSkin.feltColor} 0%, ${activeSkin.feltAccent} 78%, #071210 100%)`,
            minHeight: tvMode ? "calc(100vh - 96px)" : "510px",
          }}
        >
          {/* Marcador de jugadores con Avatar y Ficha */}
          <div className="flex flex-wrap justify-center gap-2.5">
            {domino.players.map((p, idx) => {
              const isTurn = domino.status === "playing" && actor.id === p.id;
              const isHuman = idx === 0;
              const meta = isHuman ? profile : bots[(idx - 1) % bots.length]!;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2.5 rounded-2xl border-2 px-3 py-2 transition ${
                    isTurn ? "scale-105 border-[#ffcb05] bg-black/60" : "border-white/15 bg-black/35"
                  }`}
                >
                  <div className="relative flex items-center">
                    <TrainerAvatar trainerId={meta.trainerId} size={32} />
                    <span className="-ml-2 mt-3">
                      <TokenThumb dex={meta.tokenDex} size={18} />
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold">{isHuman ? p.name : meta.name}</p>
                    <p className="text-[11px] font-bold text-white/75">
                      🁣 {p.hand.length} fichas
                      {domino.status !== "playing" ? ` (${handPipSum(p.hand)} pts)` : ""}
                    </p>
                  </div>
                  <span className="rounded-xl bg-[#ffcb05] px-2.5 py-1 font-pixel text-[10px] text-[#1b2a4a]">
                    {p.score}
                    {domino.mode === "classic_100" ? "/100" : ""}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Cadena de fichas colocadas sobre la mesa */}
          <div className="flex flex-col items-center gap-3">
            {domino.leftEnd != null && domino.rightEnd != null && (
              <div className="flex items-center gap-4 rounded-full border border-white/20 bg-black/45 px-4 py-1 text-xs font-extrabold">
                <span>⬅ Extremo Izq: <strong className="text-[#ffcb05]">{domino.leftEnd}</strong></span>
                <span>•</span>
                <span>Extremo Der: <strong className="text-[#ffcb05]">{domino.rightEnd}</strong> ➡</span>
              </div>
            )}

            <div className="flex max-h-[260px] w-full flex-wrap items-center justify-center gap-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-black/20 p-3">
              {domino.chain.length === 0 ? (
                <p className="py-8 text-sm font-bold text-white/60">
                  Mesa lista — coloca la primera ficha para comenzar la cadena
                </p>
              ) : (
                domino.chain.map((tile) => (
                  <DominoTileView
                    key={tile.id}
                    tile={tile}
                    skin={activeSkin}
                    horizontal={tile.a !== tile.b}
                    compact
                  />
                ))
              )}
            </div>

            {domino.summary && (
              <div className="event-pop rounded-2xl border-2 border-[#ffcb05] bg-[#10192e]/95 px-5 py-2.5 text-center font-display text-xl font-extrabold text-[#ffcb05]">
                {domino.summary}
              </div>
            )}

            <p className="rounded-full bg-black/45 px-4 py-1 text-xs font-bold text-slate-200">
              {domino.log[0]}
            </p>
          </div>

          {/* Mano del jugador humano + acciones */}
          <div className="space-y-2.5">
            {selectedTile && selectedEnds.length === 2 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (sfxOn) playSfx("dice");
                    setDomino(playDominoTile(domino, selectedTile.id, "left"));
                    setSelectedTileId(null);
                  }}
                  className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#0284c7] px-4 py-2 text-xs font-extrabold text-white"
                >
                  ⬅ Colocar a la Izquierda ({domino.leftEnd})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (sfxOn) playSfx("dice");
                    setDomino(playDominoTile(domino, selectedTile.id, "right"));
                    setSelectedTileId(null);
                  }}
                  className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#16a34a] px-4 py-2 text-xs font-extrabold text-white"
                >
                  Colocar a la Derecha ({domino.rightEnd}) ➡
                </button>
              </div>
            )}

            {!tvMode && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {human.hand.map((tile) => {
                  const canPlay = isMyTurn && getPlayableEnds(domino, tile).length > 0;
                  return (
                    <DominoTileView
                      key={tile.id}
                      tile={tile}
                      skin={activeSkin}
                      horizontal={false}
                      playable={canPlay}
                      selected={selectedTileId === tile.id}
                      onClick={canPlay ? () => handleTileClick(tile) : undefined}
                    />
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {domino.status === "round_over" ? (
                <button
                  type="button"
                  onClick={() => setDomino(startDominoRound(domino))}
                  className="retro-btn rounded-2xl border-2 border-[#ffcb05] bg-[#16a34a] px-6 py-2.5 font-display text-lg font-extrabold text-white"
                >
                  ▶ Siguiente Ronda
                </button>
              ) : domino.status === "match_over" ? (
                <button
                  type="button"
                  onClick={() => startGame(domino.mode)}
                  className="retro-btn rounded-2xl border-2 border-[#ffcb05] bg-[#e3350d] px-6 py-2.5 font-display text-lg font-extrabold text-white"
                >
                  🔄 Nueva Partida de Dominó
                </button>
              ) : isMyTurn && !hasPlayable ? (
                domino.boneyard.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (sfxOn) playSfx("card");
                      setDomino(drawFromBoneyard(domino));
                    }}
                    className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#d97706] px-5 py-2 text-sm font-extrabold text-white"
                  >
                    🁣 Robar del pozo ({domino.boneyard.length} restantes)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDomino(passDominoTurn(domino))}
                    className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-5 py-2 text-sm font-extrabold text-white"
                  >
                    ⏭ Sin jugadas — Pasar turno
                  </button>
                )
              ) : isMyTurn ? (
                <p className="rounded-full bg-emerald-500/20 px-4 py-1 text-xs font-extrabold text-emerald-200">
                  ✨ Toca una ficha iluminada en verde para colocarla
                </p>
              ) : (
                <p className="rounded-full bg-black/45 px-4 py-1 text-xs font-bold text-white/80">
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
