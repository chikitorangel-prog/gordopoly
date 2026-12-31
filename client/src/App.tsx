import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, useSpaceViewer } from "./space-runtime";
import { api, type ApiResponse } from "./api";

const FIELDS = {
  createGame: { name: { maxLength: 24, required: true } },
  joinGame: { name: { maxLength: 24, required: true } },
  addLocal: { name: { maxLength: 24, required: true } },
} as const;
import {
  getAllBoards,
  getBoard,
  registerCustomBoard,
  type BoardDef,
  type BoardId,
  type GameRules,
  type GameState,
  type Seat,
  type SpaceDef,
} from "../../server/src/boards";
import {
  botActor,
  buildingsOn,
  groupSpaces,
  laprasOptions,
  netWorth,
  ownsGroup,
  powerText,
  rentFor,
} from "../../server/src/engine";
import { pokemonImage } from "./pokemonImages";
import {
  boardTheme,
  type CameraMode,
  type QualityMode,
  type SceneBg,
  type TokenFinishPref,
} from "./boardTheme";
import { BillStack, Confetti, DeckCardFlip, DeedCard, MiniDeed } from "./physical";
import {
  ActiveRulesBanner,
  AllPokemonPicker,
  RulesConfigPanel,
  SceneControlsBar,
  tokenIconOrImg,
  TrainerPicker,
} from "./Pickers";
import { getTrainer, TrainerAvatar } from "./trainers";
import { MainMenu, OptionsModal, ShareApkModal, type AppSettings } from "./MainMenu";
import { Studio } from "./Studio";
import { TvView } from "./TvView";
import { PacksHub } from "./PacksHub";
import { TutorialModal, type TutorialTopic } from "./Tutorials";
import { GameLobbyShell } from "./GameLobbyShell";
import { getInstalledPacks, subscribePacks, syncInstalledPackBoards } from "./packs";
import { playPokemonCry, playSfx, setBackgroundMusic, useShakeToRoll } from "./audio";

const Board3D = lazy(() => import("./Board3D").then((m) => ({ default: m.Board3D })));
const ReplicaGallery = lazy(() => import("./Gallery").then((m) => ({ default: m.ReplicaGallery })));
const CardsGame = lazy(() => import("./games/CardsGame").then((m) => ({ default: m.CardsGame })));
const DominoGame = lazy(() => import("./games/DominoGame").then((m) => ({ default: m.DominoGame })));
const SnakesGame = lazy(() => import("./games/SnakesGame").then((m) => ({ default: m.SnakesGame })));
const OchoGame = lazy(() => import("./games/OchoGame").then((m) => ({ default: m.OchoGame })));
const LoteriaGame = lazy(() => import("./games/LoteriaGame").then((m) => ({ default: m.LoteriaGame })));

function Board3DFallback({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex items-center justify-center rounded-3xl border-4 border-[#1b2a4a] bg-[#0f192d] text-center text-sm font-bold text-white/80 shadow-2xl ${className}`}
    >
      Cargando tablero 3D…
    </div>
  );
}

type GameResponse = ApiResponse<typeof api, "getState">;

function getClientId(): string {
  try {
    const existing = localStorage.getItem("poke-monopoly-client");
    if (existing) return existing;
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem("poke-monopoly-client", id);
    return id;
  } catch {
    return "anon";
  }
}

export function Pokeball({ size = 16 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="relative inline-block shrink-0 overflow-hidden rounded-full border border-black/50 align-[-2px]"
      style={{ width: size, height: size, background: "linear-gradient(to bottom,#e3350d 0 46%,#222 46% 54%,#fff 54% 100%)" }}
    >
      <span
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/60 bg-white"
        style={{ width: size * 0.34, height: size * 0.34 }}
      />
    </span>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
};

export function Die({
  value,
  rolling,
  bg = "#ffffff",
  pip = "#1b2a4a",
  size = 44,
}: {
  value: number;
  rolling?: boolean;
  bg?: string;
  pip?: string;
  size?: number;
}) {
  const pips = PIPS[value] ?? [];
  return (
    <span
      aria-label={`Dado: ${value}`}
      className={`relative inline-block shrink-0 rounded-[22%] border-2 border-black/30 shadow-[0_6px_14px_rgba(10,20,40,0.35)] ${rolling ? "dice-tumble" : ""}`}
      style={{ width: size, height: size, background: bg }}
    >
      {pips.map(([r, c], i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            width: size * 0.2,
            height: size * 0.2,
            background: pip,
            left: `${18 + c * 27}%`,
            top: `${18 + r * 27}%`,
            transform: "translate(-50%,-50%)",
          }}
        />
      ))}
    </span>
  );
}

// Sonidos de mesa sintetizados: dados, carta, caja registradora, martillo.
let audioCtx: AudioContext | null = null;
function playSound(kind: "dice" | "card" | "cash" | "gavel" | "jail" | "win") {
  try {
    audioCtx ??= new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const tone = (freq: number, start: number, dur: number, type: OscillatorType, gain = 0.06) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(gain, now + start);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };
    const noise = (start: number, dur: number, gain = 0.05, freq = 1800) => {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, now + start);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start(now + start);
    };
    if (kind === "dice") {
      for (let i = 0; i < 5; i++) noise(i * 0.09, 0.05, 0.07, 2400 - i * 260);
      tone(180, 0.48, 0.09, "triangle", 0.05);
    } else if (kind === "card") {
      noise(0, 0.28, 0.045, 3200);
      tone(880, 0.3, 0.12, "sine", 0.04);
    } else if (kind === "cash") {
      tone(1320, 0, 0.1, "square", 0.025);
      tone(1760, 0.09, 0.16, "square", 0.025);
      noise(0.02, 0.12, 0.03, 5200);
    } else if (kind === "gavel") {
      tone(140, 0, 0.12, "triangle", 0.11);
      noise(0, 0.06, 0.08, 900);
    } else if (kind === "jail") {
      tone(392, 0, 0.18, "square", 0.035);
      tone(330, 0.16, 0.18, "square", 0.035);
      tone(262, 0.32, 0.3, "square", 0.04);
      noise(0.05, 0.2, 0.05, 2600);
    } else if (kind === "win") {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.32, "triangle", 0.06));
    }
  } catch {
    // sin audio, sin problema
  }
}

function moneyText(board: BoardDef, amount: number): string {
  return board.mode === "catch" ? `${amount}` : `${board.currencySymbol ?? "₽"}${amount}`;
}

function seatMoney(board: BoardDef, seat: Seat): string {
  return board.mode === "catch" ? `${seat.money} Poké Balls` : `${board.currencySymbol ?? "₽"}${seat.money}`;
}

function groupColor(board: BoardDef, space: SpaceDef): string | undefined {
  if (!space.group) return undefined;
  return board.groups.find((g) => g.id === space.group)?.color;
}

function spaceIcon(space: SpaceDef): string {
  switch (space.kind) {
    case "go": return "➜";
    case "jail": return "▦";
    case "gotojail": return "🚔";
    case "free": return "P";
    case "chance": return "?";
    case "community": return "♥";
    case "adventure": return "?";
    case "challenge": return "★";
    case "tax": return "₽";
    case "railroad": return "";
    case "lapras": return "";
    default: return "";
  }
}

interface BoardViewProps {
  board: BoardDef;
  state: GameState;
  onTile: (space: SpaceDef) => void;
  highlightSpaces?: Set<number>;
}

export function BoardView({ board, state, onTile, highlightSpaces }: BoardViewProps) {
  const theme = boardTheme(board);
  const total = board.spaces.length;
  const side = total / 4;
  const grid = side + 1;
  const current = state.seats[state.current];
  const lastLog = state.log[state.log.length - 1];

  const posOf = (index: number): { row: number; col: number } => {
    const n = side;
    if (index < n) return { row: n, col: n - index };
    if (index < 2 * n) return { row: n - (index - n), col: 0 };
    if (index < 3 * n) return { row: 0, col: index - 2 * n };
    return { row: index - 3 * n, col: n };
  };

  return (
    <div
      className="relative mx-auto grid w-full max-w-[760px] select-none overflow-hidden rounded-2xl border-4 border-[#1b2a4a] shadow-lg"
      style={{
        gridTemplateColumns: `repeat(${grid}, minmax(0,1fr))`,
        gridTemplateRows: `repeat(${grid}, minmax(0,1fr))`,
        aspectRatio: "1 / 1",
        background: theme.tileBg,
      }}
      role="grid"
      aria-label={`Tablero ${board.title}`}
    >
      {/* Centro del tablero */}
      <div
        className="relative flex flex-col items-center justify-center gap-1 overflow-hidden p-2 text-center"
        style={{
          background:
            theme.mapStyle === "anime"
              ? "linear-gradient(160deg,#3d7bd6 0%,#7cc24e 38%,#a8dd7a 62%,#1d4e9e 115%)"
              : theme.mapStyle === "satellite"
                ? "linear-gradient(160deg,#7fb2d9 0%,#9db98a 40%,#7d9c66 65%,#4a86b8 115%)"
                : "linear-gradient(160deg,#8fd0f2 0%,#b5e48c 45%,#76c442 70%,#4aa3dd 115%)",
          gridRow: `2 / ${grid}`,
          gridColumn: `2 / ${grid}`,
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[10px] border-black/10 opacity-60"
          style={{ background: "linear-gradient(to bottom, rgba(227,53,13,.16) 0 46%, rgba(0,0,0,.12) 46% 54%, rgba(255,255,255,.35) 54% 100%)" }}
        />
        <p className="font-display relative -rotate-6 rounded-sm bg-[#e3350d] px-3 py-1 text-[clamp(13px,3.4vw,26px)] font-extrabold leading-none tracking-wide text-white shadow">
          MONOPOLY
        </p>
        <p className="font-display relative -rotate-6 text-[clamp(15px,4vw,32px)] font-extrabold leading-none text-[#ffcb05] [text-shadow:2px_2px_0_#2a75bb,-1px_-1px_0_#2a75bb]">
          Pokémon
        </p>
        <p className="font-display relative text-[clamp(11px,2.8vw,20px)] font-extrabold leading-none text-white [text-shadow:1px_1px_0_rgba(27,42,74,0.8)]">
          {theme.editionLabel}
        </p>
        <p className="relative text-[clamp(9px,2vw,13px)] font-semibold text-[#35507a]">
          {board.year} · {board.publisher}
        </p>
        {state.phase === "playing" && current && (
          <p className="relative mt-1 rounded-full px-3 py-0.5 text-[clamp(10px,2.4vw,15px)] font-bold text-white" style={{ background: current.color }}>
            Turno de {current.name}
          </p>
        )}
        {state.lastDice && (
          <div className="relative mt-1 flex items-center gap-2">
            <Die value={state.lastDice[0]} rolling />
            {state.lastDice[1] > 0 && <Die value={state.lastDice[1]} rolling />}
          </div>
        )}
        {lastLog && (
          <p className="relative mt-1 line-clamp-3 max-w-[92%] text-[clamp(9px,2.2vw,14px)] leading-snug text-[#1b2a4a]">
            {lastLog.text}
          </p>
        )}
        <div className="relative mt-1 hidden gap-2 sm:flex">
          <span className="rounded-md border-2 border-dashed border-[#2a75bb] bg-white/70 px-2 py-1 text-[11px] font-bold text-[#2a75bb]">
            {board.chanceName}
          </span>
          <span className="rounded-md border-2 border-dashed border-[#e3350d] bg-white/70 px-2 py-1 text-[11px] font-bold text-[#e3350d]">
            {board.communityName}
          </span>
        </div>
      </div>

      {board.spaces.map((space) => {
        const { row, col } = posOf(space.index);
        const ownerId = state.owners[String(space.index)];
        const owner = ownerId ? state.seats.find((s) => s.id === ownerId) : undefined;
        const level = buildingsOn(state, space.index);
        const mortgaged = state.mortgaged[String(space.index)];
        const here = state.seats.filter((s) => !s.bankrupt && s.pos === space.index);
        const img = pokemonImage(space.dex);
        const color = groupColor(board, space);
        const highlighted = highlightSpaces?.has(space.index);
        return (
          <button
            key={space.index}
            type="button"
            onClick={() => onTile(space)}
            aria-label={`Casilla ${space.name}${space.price ? `, precio ${space.price}` : ""}${owner ? `, de ${owner.name}` : ""}`}
            className={`relative flex min-h-0 flex-col items-center overflow-hidden border border-[#1b2a4a]/35 p-0 text-[#1b2a4a] ${
              highlighted ? "z-10 outline outline-3 outline-[#ffcb05]" : ""
            }`}
            style={{ gridRow: row + 1, gridColumn: col + 1, background: theme.tileBg }}
          >
            {color && (space.kind === "property" || space.kind === "location") && !theme.bandOuter ? (
              <span className="block h-[18%] min-h-[5px] w-full shrink-0 border-b border-black/25" style={{ background: color }} />
            ) : (
              <span className="block h-[6%] w-full shrink-0" />
            )}
            {img ? (
              <img src={img} alt="" className="pointer-events-none min-h-0 w-[72%] flex-1 object-contain" draggable={false} />
            ) : space.kind === "railroad" ? (
              <span className="flex flex-1 items-center"><Pokeball size={22} /></span>
            ) : (
              <span className="font-display flex flex-1 items-center text-[clamp(12px,3vw,22px)] font-extrabold text-[#2a75bb]">
                {spaceIcon(space)}
              </span>
            )}
            <span className="w-full px-[1px] text-center text-[clamp(5px,1.55vw,10px)] font-bold leading-[1.05]">
              {theme.dexNumber && space.dex && space.kind === "property"
                ? `#${space.dex} ${space.name}`
                : space.name}
            </span>
            {space.price != null && (space.kind === "property" || space.kind === "railroad" || space.kind === "utility" || space.kind === "location") && (
              <span className="pb-[2px] text-[clamp(5px,1.5vw,10px)] font-semibold leading-none text-[#35507a]">
                {board.mode === "catch" ? (
                  <span className="inline-flex items-center gap-[2px]"><Pokeball size={9} />×{space.price}</span>
                ) : (
                  `₽${space.price}`
                )}
              </span>
            )}
            {level > 0 && (
              <span className="absolute left-[2px] top-[20%] flex gap-[1px]" aria-label={level === 5 ? board.hotelName : `${level} construcciones`}>
                {level === 5 ? (
                  <span className="block h-[9px] w-[13px] rounded-[2px] border border-black/40 bg-[#e3350d]" />
                ) : (
                  Array.from({ length: level }).map((_, i) => (
                    <span key={i} className="block h-[8px] w-[8px] rounded-[2px] border border-black/40 bg-[#2a75bb]" />
                  ))
                )}
              </span>
            )}
            {mortgaged && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[clamp(5px,1.6vw,10px)] font-extrabold tracking-wide text-white">
                HIPOTECA
              </span>
            )}
            {owner && (
              <span className="absolute inset-x-0 bottom-0 h-[4px]" style={{ background: owner.color }} aria-hidden />
            )}
            {color && (space.kind === "property" || space.kind === "location") && theme.bandOuter && (
              <span className="mt-auto block h-[14%] min-h-[5px] w-full shrink-0 border-t border-black/25" style={{ background: color }} />
            )}
            {here.length > 0 && (
              <span className="absolute inset-x-0 bottom-[3px] flex flex-wrap items-end justify-center gap-[1px] px-[1px]">
                {here.map((seat) => {
                  const tokenImg = pokemonImage(seat.tokenDex);
                  const isCurrent = current?.id === seat.id && state.phase === "playing";
                  return (
                    <span
                      key={seat.id}
                      title={`${seat.name} (${seat.tokenName})`}
                      className={`block overflow-hidden rounded-full border-2 bg-white shadow ${isCurrent ? "token-current" : ""}`}
                      style={{
                        borderColor: seat.color,
                        width: "clamp(15px,4.2vw,30px)",
                        height: "clamp(15px,4.2vw,30px)",
                      }}
                    >
                      {tokenImg && <img src={tokenImg} alt={seat.tokenName} className="h-full w-full object-contain" draggable={false} />}
                    </span>
                  );
                })}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Lobby ----------

function BoardCard({
  board,
  selected,
  onSelect,
  disabled,
}: {
  board: BoardDef;
  selected: boolean;
  onSelect?: () => void;
  disabled?: boolean;
}) {
  const previewProps = board.spaces.filter((s) => s.kind === "property" || s.kind === "location");
  return (
    <div
      className={`rounded-2xl border-2 p-3 text-left transition ${
        selected ? "border-[var(--accent)] bg-[var(--accent)]/5" : "border-[var(--border)] bg-[var(--surface)]"
      }`}
    >
      <button
        type="button"
        disabled={disabled || !onSelect}
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Tablero ${board.title}`}
        className="block w-full text-left disabled:cursor-default"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-display text-lg font-extrabold leading-tight text-[var(--text)]">{board.short}</span>
          <span className="shrink-0 rounded-full bg-[var(--accent2)] px-2 py-0.5 text-xs font-bold text-white">
            {board.minPlayers}–{board.maxPlayers} jugadores
          </span>
        </span>
        <span className="mt-0.5 block text-xs font-semibold text-[var(--dim)]">
          {board.title} · {board.publisher}
        </span>
        <span className="mt-1.5 block text-sm leading-snug text-[var(--text)]">{board.description}</span>
        <span className="mt-2 flex flex-wrap gap-1">
          {board.groups.map((g) => (
            <span
              key={g.id}
              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
              style={{ background: g.color, color: g.darkText ? "#1b2a4a" : "#fff" }}
            >
              {g.name.replace("Gimnasio de ", "").replace("Gimnasio del ", "").replace("Tipo ", "")}
            </span>
          ))}
        </span>
        {board.tokenSets.map((set) => (
          <span key={set.name} className="mt-2 block">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--dim)]">
              {set.name}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-1">
              {set.dexes.map((dex) => {
                const token = board.tokens.find((t) => t.dex === dex);
                const icon = tokenIconOrImg(dex);
                if (!token) return null;
                if (icon.emoji) {
                  return (
                    <span
                      key={dex}
                      title={token.name}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-alt)] text-xl"
                    >
                      {icon.emoji}
                    </span>
                  );
                }
                return icon.img ? (
                  <img
                    key={dex}
                    src={icon.img}
                    alt={token.name}
                    title={token.name}
                    className="h-10 w-10 object-contain drop-shadow-sm"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                ) : null;
              })}
            </span>
          </span>
        ))}
        <span className="mt-1 block text-xs leading-snug text-[var(--dim)]">{board.tokenNote}</span>
        <span className="mt-2 flex -space-x-1">
          {previewProps.slice(0, 10).map((s) => {
            const img = pokemonImage(s.dex);
            return img ? (
              <img key={s.index} src={img} alt="" className="h-9 w-9 rounded-full border border-[var(--border)] bg-white object-contain" draggable={false} />
            ) : null;
          })}
        </span>
      </button>
      <a
        href={board.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-block py-1 text-xs font-semibold text-[var(--accent2)] underline"
      >
        Ver la edición física en Bulbapedia
      </a>
    </div>
  );
}

function RulesPanel({ board }: { board: BoardDef }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed text-[var(--text)]">
      {board.mode === "classic" ? (
        <>
          <p>
            <strong>Objetivo:</strong> ser el último entrenador en pie. Todos empiezan con ₽1500 en la SALIDA;
            cada vuelta completa paga ₽200.
          </p>
          <p>
            Tira dos dados y avanza. Si caes en un Pokémon libre puedes comprarlo; si no quieres, sale a
            subasta entre todos. Si es de un rival, le pagas la renta de su tarjeta. Con dobles tiras otra vez,
            pero tres dobles seguidos te mandan a la cárcel.
          </p>
          <p>
            Junta todo un grupo de color (un gimnasio) para cobrar el doble de renta base y construir{" "}
            {board.houseName}s y luego un {board.hotelName}, siempre parejo en el grupo. Las Poké Balls
            cobran ₽25/50/100/200 según cuántas tengas; los servicios cobran 4× los dados (10× si tienes los dos).
          </p>
          <p>
            Las cartas de {board.chanceName} y {board.communityName} traen sorpresas. En la cárcel sales con
            dobles, pagando ₽50 o con carta. Si debes más de lo que tienes, hipoteca propiedades (recibes la
            mitad), vende construcciones o declara bancarrota. También puedes proponer intercambios en
            cualquier momento.
          </p>
          <p>
            <strong>Pokémon Power (dobles):</strong> al sacar dobles en tableros clásicos (si está activo)
            puedes elegir un poder en vez de tirar otra vez: <strong>1+1</strong> Descanso de Clefairy (+₽200),{" "}
            <strong>2+2</strong> Teletransporte de Mewtwo a cualquier casilla, <strong>3+3</strong> Drenadoras (+₽50
            de cada rival), <strong>4+4</strong> carta de {board.chanceName}, <strong>5+5</strong> carta de{" "}
            {board.communityName}, <strong>6+6</strong> reto por una propiedad rival sin grupo completo.
          </p>
        </>
      ) : (
        <>
          <p>
            <strong>Objetivo:</strong> capturar un Pokémon de cada uno de los 8 tipos o ser el último con
            Poké Balls. Empiezas con 20 Poké Balls y la SALIDA paga 2.
          </p>
          <p>
            Tira un dado y avanza. Al caer en una ubicación libre la tomas pagando su costo y exploras: tira el
            dado de captura; si sale Poké Ball, capturas un Pokémon salvaje de ese tipo. Si falla, puedes
            reintentar pagando 1 Poké Ball cada vez.
          </p>
          <p>
            Si la ubicación es tuya exploras gratis. Si es de un rival, eliges: pagarle el costo de exploración
            o batallar (cada quien tira un dado y suma 1 por cada Pokémon capturado, más su compañero; si
            ganas te quedas la ubicación, salvo que tenga el set completo de ese color; si pierdes pagas la
            cuota de batalla).
          </p>
          <p>
            Lapras te deja navegar a cualquier casilla hasta el siguiente Lapras. De la cárcel sales pagando 1
            Poké Ball, con carta o sacando 6. Puedes vender ubicaciones al banco e intercambiar con rivales.
            Si terminas tu turno sin Poké Balls, quedas fuera.
          </p>
        </>
      )}
      <p className="text-xs text-[var(--dim)]">
        Tablero, propiedades, fichas y reglas especiales recreados de la edición física. Los textos de las
        cartas son equivalentes a los del Monopoly clásico con la ambientación de cada mazo.
      </p>
    </div>
  );
}

// ---------- App ----------

function loadSavedSettings(): AppSettings {
  const defaults: AppSettings = {
    sfx: true,
    cries: true,
    music: false,
    cinematicCam: true,
    shakeToRoll: true,
    tokenFinish: "plastic",
    quality: "auto",
    sceneBg: "stadium",
    showTileFigures: true,
  };
  try {
    const raw = localStorage.getItem("gordopoly_settings");
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const finish: TokenFinishPref = parsed.tokenFinish === "metal" ? "metal" : "plastic";
    return { ...defaults, ...parsed, tokenFinish: finish };
  } catch {
    return defaults;
  }
}

export function App() {
  const clientId = useMemo(getClientId, []);
  const queryClient = useQueryClient();
  const viewer = useSpaceViewer();
  const [screen, setScreen] = useState<
    "menu" | "monopoly_menu" | "play" | "studio" | "tv" | "cards" | "domino" | "snakes" | "ocho" | "loteria" | "packs"
  >(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get("tv") === "1") return "tv";
      if (p.get("studio") === "1") return "studio";
      if (p.get("game") === "cards") return "cards";
      if (p.get("game") === "domino") return "domino";
      if (p.get("game") === "snakes") return "snakes";
      if (p.get("game") === "ocho") return "ocho";
      if (p.get("game") === "loteria") return "loteria";
      if (p.get("packs") === "1") return "packs";
    } catch {
      // ignorar
    }
    return "menu";
  });
  const [packRev, setPackRev] = useState(0);
  useEffect(
    () =>
      subscribePacks(() => {
        syncInstalledPackBoards();
        setPackRev((n) => n + 1);
      }),
    [],
  );
  const installedPacksCount = useMemo(
    () => getInstalledPacks().filter((p) => p.enabled).length,
    [packRev],
  );
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    try {
      localStorage.setItem("gordopoly_settings", JSON.stringify(next));
    } catch {
      // ignorar
    }
  };
  const [showShareModal, setShowShareModal] = useState(false);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [tutorialTopic, setTutorialTopic] = useState<TutorialTopic | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [selectedBoard, setSelectedBoard] = useState<BoardId>("gordopolyClassic");
  const [name, setName] = useState("");
  const [trainerId, setTrainerId] = useState("red");
  const [tokenDex, setTokenDex] = useState(-1);
  const [tokenName, setTokenName] = useState("Sombrero");
  const [localName, setLocalName] = useState("");
  const [localTrainerId, setLocalTrainerId] = useState("misty");
  const [localToken, setLocalToken] = useState(-2);
  const [localTokenName, setLocalTokenName] = useState("Auto Deportivo");
  const sceneBg = settings.sceneBg;
  const setSceneBg = (bg: SceneBg) => updateSettings({ ...settings, sceneBg: bg });
  const tokenFinish = settings.tokenFinish;
  const setTokenFinish = (f: TokenFinishPref) => updateSettings({ ...settings, tokenFinish: f });
  const quality = settings.quality;
  const setQuality = (q: QualityMode) => updateSettings({ ...settings, quality: q });
  const showTileFigures = settings.showTileFigures;
  const setShowTileFigures = (v: boolean) => updateSettings({ ...settings, showTileFigures: v });
  const soundOn = settings.sfx;
  const setSoundOn = (v: boolean | ((cur: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(settings.sfx) : v;
    updateSettings({ ...settings, sfx: next });
  };
  const [draftRules, setDraftRules] = useState<GameRules>({
    startMoney: 1500,
    winMoneyTarget: 0,
    winPropsTarget: 0,
    winGroupsTarget: 0,
    timeLimitMinutes: 0,
    freeParkingPot: false,
    exactGoBonus: false,
    powerDoubles: true,
  });
  const [detailSpace, setDetailSpace] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [dismissedCardSeq, setDismissedCardSeq] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const [bidAmount, setBidAmount] = useState("");
  const [nameError, setNameError] = useState("");
  const [localNameError, setLocalNameError] = useState("");
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [tokenSetSel, setTokenSetSel] = useState<Record<string, number>>({});
  const [cameraMode, setCameraMode] = useState<CameraMode>("orbit");
  const [showGallery, setShowGallery] = useState(false);
  const soundRef = useRef(true);
  soundRef.current = settings.sfx;
  const criesRef = useRef(true);
  criesRef.current = settings.cries;
  const botTriggerRef = useRef<number>(-1);
  const [gameEvent, setGameEvent] = useState<{
    id: number;
    kind: "dice" | "sold" | "build" | "turn" | "jail";
    title: string;
    sub?: string;
    dice?: [number, number];
    color?: string;
    tokenDex?: number;
  } | null>(null);
  const prevSnapRef = useRef<{
    version: number;
    owners: Record<string, string>;
    buildings: Record<string, number>;
    currentId: string | null;
    diceKey: string;
    jailed: Record<string, boolean>;
  } | null>(null);

  useEffect(() => {
    setBackgroundMusic(settings.music);
    return () => setBackgroundMusic(false);
  }, [settings.music]);

  const gameQuery = useQuery({
    queryKey: ["game", clientId],
    queryFn: () => api.getState({ clientId }),
  });
  const data = gameQuery.data;

  // Sincronizar escenarios comunitarios cargados del servidor/offline
  const customBoards = useMemo(() => {
    const list = (data?.customBoards ?? []) as BoardDef[];
    for (const cb of list) {
      if (cb?.id) registerCustomBoard(cb);
    }
    return list;
  }, [data?.customBoards]);
  const allBoards = useMemo(() => {
    syncInstalledPackBoards();
    return getAllBoards();
  }, [customBoards, packRev]);

  const state = (data?.state ?? null) as GameState | null;
  const viewOnly = data?.role === "view";
  const board = state ? getBoard(state.boardId) : getBoard(selectedBoard);
  const isHost = data?.isHost ?? false;
  const mySeatIds = useMemo(() => new Set(data?.mySeatIds ?? []), [data?.mySeatIds]);
  const mySeats = state ? state.seats.filter((s) => mySeatIds.has(s.id)) : [];
  const seated = mySeats.some((s) => s.kind === "human");

  useEffect(() => {
    if (!name && viewer?.you?.name) setName(viewer.you.name);
  }, [viewer?.you?.name, name]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const mutation = useMutation({
    mutationFn: async (fn: () => Promise<GameResponse>) => fn(),
    onSuccess: (res) => {
      queryClient.setQueryData(["game", clientId], res);
      if (res.error) setToast(res.error);
    },
    onError: (error) => setToast(error instanceof Error ? error.message : "Algo falló, intenta otra vez."),
  });
  const call = (fn: () => Promise<GameResponse>) => mutation.mutate(fn);
  const busy = mutation.isPending;

  const doAct = (seatId: string, action: Parameters<typeof api.act>[0]["action"]) =>
    call(() => api.act({ clientId, seatId, action }));

  // Los bots avanzan paso a paso; un solo cliente presente los dispara.
  const actor = state ? botActor(state) : undefined;
  const hostPresent = viewer?.present?.some((p) => p.owner) ?? false;
  const amBotDriver = isHost || !hostPresent;
  useEffect(() => {
    if (!state || state.phase !== "playing" || !actor || actor.kind !== "bot" || !amBotDriver) return;
    if (botTriggerRef.current === state.version) return;
    botTriggerRef.current = state.version;
    const version = state.version;
    const t = setTimeout(() => {
      void api
        .botStep({ clientId, version })
        .then((res) => queryClient.setQueryData(["game", clientId], res))
        .catch(() => undefined);
    }, 1000);
    return () => clearTimeout(t);
  }, [state, actor, amBotDriver, clientId, queryClient]);

  // Animaciones de mesa: dados, venta, construcción, cárcel y cambio de turno.
  useEffect(() => {
    if (!state || state.phase !== "playing") {
      prevSnapRef.current = null;
      return;
    }
    const currentSeat = state.seats[state.current];
    const diceKey = state.lastDice
      ? `${state.lastDiceSeatId}:${state.lastDice[0]}-${state.lastDice[1]}:${state.version}`
      : "";
    const snap = {
      version: state.version,
      owners: { ...state.owners },
      buildings: { ...state.buildings },
      currentId: currentSeat?.id ?? null,
      diceKey,
      jailed: Object.fromEntries(state.seats.map((x) => [x.id, x.inJail])),
    };
    const prev = prevSnapRef.current;
    prevSnapRef.current = snap;
    if (!prev || prev.version === state.version) return;
    const seatName = (id?: string | null) => state.seats.find((x) => x.id === id);
    let ev: typeof gameEvent = null;
    const newOwnerKey = Object.keys(state.owners).find((k) => !prev.owners[k]);
    const builtKey = Object.keys(state.buildings).find(
      (k) => (state.buildings[k] ?? 0) > (prev.buildings[k] ?? 0),
    );
    const jailedSeat = state.seats.find((x) => x.inJail && !prev.jailed[x.id]);
    if (state.lastDice && diceKey !== prev.diceKey && state.lastDiceSeatId) {
      const roller = seatName(state.lastDiceSeatId);
      ev = {
        id: state.version,
        kind: "dice",
        title: roller ? `🎲 ${roller.name} tiró` : "🎲 Tirada",
        dice: state.lastDice,
        color: roller?.color,
        tokenDex: roller?.tokenDex,
      };
    } else if (newOwnerKey) {
      const space = board.spaces[Number(newOwnerKey)];
      const owner = seatName(state.owners[newOwnerKey]);
      if (space && owner) {
        ev = {
          id: state.version,
          kind: "sold",
          title: "¡VENDIDO!",
          sub: `${space.name} es de ${owner.name}`,
          color: owner.color,
          tokenDex: owner.tokenDex,
        };
      }
    } else if (builtKey) {
      const space = board.spaces[Number(builtKey)];
      const level = state.buildings[builtKey] ?? 0;
      if (space) {
        ev = {
          id: state.version,
          kind: "build",
          title: level === 5 ? `⭐ ${board.hotelName}` : `🏠 ${board.houseName} nuevo`,
          sub: `en ${space.name} (${level === 5 ? "máximo" : `${level} de 4`})`,
        };
      }
    } else if (jailedSeat) {
      ev = {
        id: state.version,
        kind: "jail",
        title: "🚔 ¡A la cárcel!",
        sub: jailedSeat.name,
        color: jailedSeat.color,
        tokenDex: jailedSeat.tokenDex,
      };
    } else if (currentSeat && prev.currentId && currentSeat.id !== prev.currentId) {
      ev = {
        id: state.version,
        kind: "turn",
        title: `Turno de ${currentSeat.name}`,
        color: currentSeat.color,
        tokenDex: currentSeat.tokenDex,
      };
    }
    if (ev) {
      setGameEvent(ev);
      if (soundRef.current) {
        playSound(
          ev.kind === "dice" ? "dice" : ev.kind === "sold" ? "cash" : ev.kind === "jail" ? "jail" : ev.kind === "build" ? "gavel" : "card",
        );
        playSfx(
          ev.kind === "dice" ? "dice" : ev.kind === "sold" ? "buy" : ev.kind === "jail" ? "jail" : ev.kind === "build" ? "build" : "card",
        );
      }
      if (criesRef.current && ev.kind === "sold" && newOwnerKey) {
        const boughtSpace = board.spaces[Number(newOwnerKey)];
        if (boughtSpace?.dex && boughtSpace.dex > 0) playPokemonCry(boughtSpace.dex);
      }
      if (criesRef.current && ev.kind === "dice" && ev.tokenDex && ev.tokenDex > 0) {
        playPokemonCry(ev.tokenDex);
      }
      const t = setTimeout(() => setGameEvent((cur) => (cur?.id === ev?.id ? null : cur)), 2150);
      return () => clearTimeout(t);
    }
  }, [state, board]);

  // La carta robada se cierra sola tras unos segundos.
  useEffect(() => {
    if (!state?.lastCard || state.lastCard.seq <= dismissedCardSeq) return;
    if (soundRef.current) playSound("card");
    const seq = state.lastCard.seq;
    const t = setTimeout(() => setDismissedCardSeq(seq), 5200);
    return () => clearTimeout(t);
  }, [state?.lastCard, dismissedCardSeq]);

  const takenTokens = new Set(state?.seats.map((s) => s.tokenDex) ?? []);
  const lobbyBoard = state ? board : getBoard(selectedBoard);
  const galleryNode = showGallery ? (
    <Suspense fallback={null}>
      <ReplicaGallery initialBoardId={lobbyBoard.id} onClose={() => setShowGallery(false)} />
    </Suspense>
  ) : null;
  const galleryButton = (
    <button
      type="button"
      onClick={() => setShowGallery(true)}
      className="mt-3 w-full rounded-2xl border-2 border-[var(--accent2)] bg-[var(--surface)] px-4 py-3 font-display text-base font-extrabold text-[var(--accent2)] shadow-sm"
    >
      🔍 Ver la réplica 1:1 · tablero, fichas, tarjetas y piezas
    </button>
  );
  const tokenSetIndex = Math.min(
    tokenSetSel[lobbyBoard.id] ?? 0,
    Math.max(0, lobbyBoard.tokenSets.length - 1),
  );
  const activeTokenDexes = new Set(lobbyBoard.tokenSets[tokenSetIndex]?.dexes ?? []);
  const activeTokens = lobbyBoard.tokens.filter((t) => activeTokenDexes.has(t.dex));
  // Agitar celular para tirar dados cuando es tu turno
  const canRollNow = Boolean(
    screen === "play" &&
      state &&
      state.phase === "playing" &&
      !state.pending &&
      state.turnPhase === "roll" &&
      !viewOnly &&
      !busy &&
      state.seats[state.current] &&
      mySeatIds.has(state.seats[state.current]!.id),
  );
  useShakeToRoll(settings.shakeToRoll, canRollNow, () => {
    const cur = state?.seats[state.current];
    if (cur) doAct(cur.id, { type: "roll" });
  });

  const effectiveToken =
    ((tokenDex >= 1 && tokenDex <= 1025) || (tokenDex <= -1 && tokenDex >= -6)) && !takenTokens.has(tokenDex)
      ? tokenDex
      : (activeTokens.find((t) => !takenTokens.has(t.dex))?.dex ?? activeTokens[0]?.dex ?? 25);
  const effectiveTokenName =
    effectiveToken === tokenDex
      ? tokenName
      : (lobbyBoard.tokens.find((t) => t.dex === effectiveToken)?.name ?? `Ficha #${effectiveToken}`);
  const effectiveLocalToken =
    ((localToken >= 1 && localToken <= 1025) || (localToken <= -1 && localToken >= -6)) && !takenTokens.has(localToken)
      ? localToken
      : (activeTokens.find((t) => !takenTokens.has(t.dex))?.dex ?? 25);
  const effectiveLocalTokenName =
    effectiveLocalToken === localToken
      ? localTokenName
      : (lobbyBoard.tokens.find((t) => t.dex === effectiveLocalToken)?.name ?? `Ficha #${effectiveLocalToken}`);
  const onTokenSetChange = (index: number) =>
    setTokenSetSel((prev) => ({ ...prev, [lobbyBoard.id]: index }));

  const presentNames = viewer?.present?.map((p) => p.name).filter(Boolean) as string[] | undefined;

  const header = (
    <>
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {toast && (
        <div
          role="alert"
          className="fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto max-w-md rounded-xl bg-[#1b2a4a] px-4 py-3 text-center text-sm font-semibold text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </>
  );

  if (gameQuery.isPending) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
        {header}
        <Pokeball size={44} />
        <p className="mt-3 font-semibold text-[var(--dim)]">Cargando la partida…</p>
      </div>
    );
  }
  if (gameQuery.error) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
        {header}
        <p className="font-semibold text-[var(--text)]">No se pudo cargar la partida.</p>
        <button
          type="button"
          onClick={() => void gameQuery.refetch()}
          className="mt-3 rounded-xl bg-[var(--accent)] px-5 py-2.5 font-bold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const modals = (
    <>
      {showShareModal && <ShareApkModal onClose={() => setShowShareModal(false)} />}
      {showOptionsModal && (
        <OptionsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowOptionsModal(false)}
        />
      )}
      {tutorialTopic && (
        <TutorialModal initialTopic={tutorialTopic} onClose={() => setTutorialTopic(null)} />
      )}
    </>
  );

  const topQuickNav = (
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setScreen("menu")}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-display text-sm font-extrabold text-[var(--text)] shadow-xs hover:border-[var(--accent)]"
        >
          🏠 Juegos
        </button>
        <button
          type="button"
          onClick={() => setScreen("monopoly_menu")}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--text)] hover:border-[var(--accent)]"
        >
          🎲 Submenú
        </button>
        <button
          type="button"
          onClick={() => setScreen("studio")}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--text)] hover:border-emerald-500"
        >
          🛠️ Studio
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setScreen("packs")}
          className="rounded-xl border border-purple-500/60 bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-purple-600 dark:text-purple-300"
        >
          📦 Packs
        </button>
        <button
          type="button"
          onClick={() => setScreen("tv")}
          className="rounded-xl border border-[var(--accent2)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--accent2)]"
        >
          📺 Modo TV
        </button>
        <button
          type="button"
          onClick={() => setShowShareModal(true)}
          className="rounded-xl bg-[#16a34a] px-3 py-1.5 text-xs font-extrabold text-white shadow-xs"
        >
          📲 APK
        </button>
        <button
          type="button"
          onClick={() => setShowOptionsModal(true)}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--text)]"
        >
          ⚙️
        </button>
      </div>
    </div>
  );

  if (screen === "cards") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <Suspense fallback={<Board3DFallback className="mx-auto mt-10 h-64 max-w-2xl" />}>
          <CardsGame
            onBackToHub={() => setScreen("menu")}
            onOpenPacks={() => setScreen("packs")}
            onOpenTutorial={(t) => setTutorialTopic(t)}
            sfxOn={settings.sfx}
          />
        </Suspense>
      </div>
    );
  }

  if (screen === "domino") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <Suspense fallback={<Board3DFallback className="mx-auto mt-10 h-64 max-w-2xl" />}>
          <DominoGame
            onBackToHub={() => setScreen("menu")}
            onOpenPacks={() => setScreen("packs")}
            onOpenTutorial={(t) => setTutorialTopic(t)}
            sfxOn={settings.sfx}
          />
        </Suspense>
      </div>
    );
  }

  if (screen === "snakes") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <Suspense fallback={<Board3DFallback className="mx-auto mt-10 h-64 max-w-2xl" />}>
          <SnakesGame
            onBackToHub={() => setScreen("menu")}
            onOpenPacks={() => setScreen("packs")}
            onOpenTutorial={(t) => setTutorialTopic(t)}
            tokenFinish={settings.tokenFinish}
            sfxOn={settings.sfx}
          />
        </Suspense>
      </div>
    );
  }

  if (screen === "ocho") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <Suspense fallback={<Board3DFallback className="mx-auto mt-10 h-64 max-w-2xl" />}>
          <OchoGame
            onBackToHub={() => setScreen("menu")}
            onOpenPacks={() => setScreen("packs")}
            onOpenTutorial={(t) => setTutorialTopic(t)}
            sfxOn={settings.sfx}
          />
        </Suspense>
      </div>
    );
  }

  if (screen === "loteria") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <Suspense fallback={<Board3DFallback className="mx-auto mt-10 h-64 max-w-2xl" />}>
          <LoteriaGame
            onBackToHub={() => setScreen("menu")}
            onOpenPacks={() => setScreen("packs")}
            onOpenTutorial={(t) => setTutorialTopic(t)}
            sfxOn={settings.sfx}
          />
        </Suspense>
      </div>
    );
  }

  if (screen === "packs") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <PacksHub
          onBack={() => setScreen("menu")}
          onBoardsChanged={() => setPackRev((n) => n + 1)}
          onOpenTutorial={() => setTutorialTopic("packs")}
        />
      </div>
    );
  }

  if (screen === "tv") {
    return (
      <>
        {header}
        <TvView
          board={board}
          state={state}
          settings={settings}
          onExit={() => setScreen("monopoly_menu")}
          onToggleMusic={() => updateSettings({ ...settings, music: !settings.music })}
        />
      </>
    );
  }

  if (screen === "studio") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {modals}
        <Studio
          customBoards={customBoards}
          onSaveBoard={async (b) => {
            const res = await api.saveCustomBoard({ clientId, board: b });
            queryClient.setQueryData(["game", clientId], res);
            if (res.error) throw new Error(res.error);
          }}
          onDeleteBoard={async (boardId) => {
            const res = await api.deleteCustomBoard({ clientId, boardId });
            queryClient.setQueryData(["game", clientId], res);
            if (res.error) setToast(res.error);
          }}
          onPlayBoard={(boardId) => {
            setSelectedBoard(boardId);
            const chosen = getBoard(boardId);
            const first = chosen.tokens[0];
            if (first) {
              setTokenDex(first.dex);
              setTokenName(first.name);
            }
            if (state && state.phase === "lobby" && isHost) {
              call(() => api.setBoard({ clientId, boardId }));
            }
            setScreen("play");
          }}
          onBack={() => setScreen("monopoly_menu")}
        />
      </div>
    );
  }

  if (screen === "monopoly_menu") {
    const hasMatch = Boolean(state && (state.phase === "playing" || state.phase === "lobby"));
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-4 sm:px-4">
        {header}
        {galleryNode}
        {modals}
        <GameLobbyShell
          badge="SUBMENÚ · TABLERO 3D"
          title="🎲 Monopoly 3D"
          subtitle={`Tableros disponibles: ${allBoards.length} (${allBoards.map((b) => b.short).join(", ")}). Configura reglas, metas de victoria, contrarreloj o diseña tu tablero en Studio.`}
          accentColor="#ef4444"
          sceneBg={sceneBg}
          onSceneBg={setSceneBg}
          onBackToHub={() => setScreen("menu")}
          onOpenTutorial={() => setTutorialTopic("monopoly")}
          onOpenPacks={() => setScreen("packs")}
          stage3D={
            <Suspense fallback={<Board3DFallback className="aspect-[16/9]" />}>
              <Board3D
                board={board}
                state={state}
                sceneBg={sceneBg}
                quality={quality}
                tokenFinish={tokenFinish}
                showTileFigures={showTileFigures}
                preview
                onTile={() => undefined}
                className="aspect-[16/9]"
                overlay={
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#081022]/85 to-transparent p-3 pt-8">
                    <p className="font-display text-lg font-extrabold text-white drop-shadow">{board.title}</p>
                    <p className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-bold text-white">
                      Arrastra para girar 3D 🔄
                    </p>
                  </div>
                }
              />
            </Suspense>
          }
          configSection={
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setScreen("play")}
                className="retro-btn flex-1 rounded-2xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#f97316] to-[#dc2626] px-6 py-3.5 font-display text-xl font-extrabold text-white"
              >
                {hasMatch ? `▶ Continuar partida (${state?.seats.length ?? 0} jug.)` : "▶ Nueva partida 3D"}
              </button>
              <button
                type="button"
                onClick={() => setScreen("tv")}
                className="retro-btn rounded-2xl border-[3px] border-[#7dd3fc] bg-[#0284c7] px-5 py-3.5 font-display text-lg font-extrabold text-white"
              >
                📺 Visor Android TV
              </button>
            </div>
          }
          modesSection={
            <div className="grid gap-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setScreen("studio")}
                className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#22c55e] bg-[#10192e] text-left text-white"
              >
                <div className="bg-[#16a34a] px-4 py-1.5 font-pixel text-[9px]">EDITOR DE TABLEROS</div>
                <div className="p-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#86efac]">🛠️ Gordopoly Studio</h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Edita casillas, precios, moneda, colores y fichas 3D, o importa escenarios <code>.json</code>.
                  </p>
                  <span className="font-pixel mt-4 inline-block text-[10px] text-[#4ade80]">ABRIR STUDIO ▶</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowGallery(true)}
                className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#a855f7] bg-[#10192e] text-left text-white"
              >
                <div className="bg-[#7e22ce] px-4 py-1.5 font-pixel text-[9px]">COLECCIÓN 1:1</div>
                <div className="p-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#e9d5ff]">🔍 Galería y Billetes</h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Revisa tableros en detalle, tarjetas de propiedad, figuras 3D y billetes impresos.
                  </p>
                  <span className="font-pixel mt-4 inline-block text-[10px] text-[#c084fc]">EXPLORAR ▶</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen("packs")}
                className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#ffcb05] bg-[#10192e] text-left text-white"
              >
                <div className="bg-[#d97706] px-4 py-1.5 font-pixel text-[9px]">MÁS TABLEROS</div>
                <div className="p-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#fde047]">📦 Packs Comunitarios</h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Instala packs de la comunidad para desbloquear nuevos mundos, fichas 3D y modos especiales.
                  </p>
                  <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">VER PACKS ▶</span>
                </div>
              </button>
            </div>
          }
        />
      </div>
    );
  }

  if (screen === "menu") {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-3 pt-5 sm:px-4">
        {header}
        {galleryNode}
        {modals}
        <MainMenu
          state={state}
          boards={allBoards}
          installedPacksCount={installedPacksCount}
          onSelectMonopoly={() => setScreen("monopoly_menu")}
          onSelectCards={() => setScreen("cards")}
          onSelectDomino={() => setScreen("domino")}
          onSelectSnakes={() => setScreen("snakes")}
          onSelectOcho={() => setScreen("ocho")}
          onSelectLoteria={() => setScreen("loteria")}
          onPacks={() => setScreen("packs")}
          onShare={() => setShowShareModal(true)}
          onOptions={() => setShowOptionsModal(true)}
          onTutorials={() => setTutorialTopic("hub")}
        />
      </div>
    );
  }

  // ---------- Sin partida: crear ----------
  if (!state) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        {header}
        {galleryNode}
        {modals}
        {topQuickNav}
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-4">
          <h1 className="font-display text-3xl font-extrabold leading-tight text-[var(--text)]">
            Elige tu escenario de Gordopoly
          </h1>
          <p className="mt-1 text-[var(--dim)]">
            Juega en los tableros base de Gordopoly, diseña el tuyo en Studio o instala Packs Comunitarios para desbloquear nuevos universos.
          </p>
          {galleryButton}

          <Suspense fallback={<Board3DFallback className="mt-4 aspect-[4/3] sm:aspect-[16/9]" />}>
            <Board3D
              board={lobbyBoard}
              state={null}
              sceneBg={sceneBg}
              quality={quality}
              tokenFinish={tokenFinish}
              showTileFigures={showTileFigures}
              preview
              onTile={() => undefined}
              className="mt-4 aspect-[4/3] sm:aspect-[16/9]"
              onFallback={() => setViewMode("2d")}
              overlay={
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#0f192d]/80 to-transparent p-3 pt-8">
                  <p className="font-display text-lg font-extrabold leading-tight text-white drop-shadow">
                    {lobbyBoard.title}
                  </p>
                  <p className="shrink-0 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white">
                    Arrastra para girar 🔄
                  </p>
                </div>
              }
            />
          </Suspense>
          <SceneControlsBar
            sceneBg={sceneBg}
            onSceneBg={setSceneBg}
            tokenFinish={tokenFinish}
            onTokenFinish={setTokenFinish}
            quality={quality}
            onQuality={setQuality}
            showTileFigures={showTileFigures}
            onShowTileFigures={setShowTileFigures}
          />

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {allBoards.map((b) => (
              <BoardCard
                key={b.id}
                board={b}
                selected={selectedBoard === b.id}
                onSelect={() => {
                  setSelectedBoard(b.id);
                  const first = b.tokens[0];
                  setTokenDex(first?.dex ?? 25);
                  setTokenName(first?.name ?? "Pikachu");
                }}
              />
            ))}
          </div>

          <section className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xl font-extrabold text-[var(--text)]">Tu entrenador y ficha 3D</h2>
            <label className="mt-3 block text-sm font-bold text-[var(--text)]" htmlFor="player-name">
              Tu nombre
            </label>
            <input
              id="player-name"
              {...FIELDS.createGame.name}
              value={name}
              onChange={(e) => { setName(e.target.value); setNameError(""); }}
              placeholder="Ej. Mario"
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)]"
            />
            {nameError && <p className="mt-1 text-sm font-semibold text-[var(--accent)]">{nameError}</p>}

            <p className="mb-2 mt-4 text-sm font-bold text-[var(--text)]">
              Avatar de entrenador ({getTrainer(trainerId).title})
            </p>
            <TrainerPicker value={trainerId} onChange={setTrainerId} />

            <p className="mb-2 mt-4 text-sm font-bold text-[var(--text)]">Tu Pokémon (ficha 3D)</p>
            <AllPokemonPicker
              board={lobbyBoard}
              value={effectiveToken}
              valueName={effectiveTokenName}
              onChange={(dex, pName) => { setTokenDex(dex); setTokenName(pName); }}
              taken={takenTokens}
              setIndex={tokenSetIndex}
              onSetChange={onTokenSetChange}
            />
            <p className="mt-2 text-xs leading-snug text-[var(--dim)]">{lobbyBoard.tokenNote}</p>
            <p className="mb-2 mt-4 text-sm font-bold text-[var(--text)]">⚙️ Reglas y metas de victoria</p>
            <RulesConfigPanel board={lobbyBoard} rules={draftRules} onChange={setDraftRules} />

            <button
              type="button"
              disabled={busy || viewOnly}
              onClick={() => {
                if (!name.trim()) {
                  setNameError("Escribe tu nombre para crear la partida.");
                  return;
                }
                call(() =>
                  api.createGame({
                    clientId,
                    boardId: selectedBoard,
                    name: name.trim(),
                    tokenDex: effectiveToken,
                    tokenName: effectiveTokenName,
                    trainerId,
                    rules: draftRules,
                  }),
                );
              }}
              className="font-display mt-5 w-full rounded-2xl bg-[var(--accent)] px-5 py-3.5 text-lg font-extrabold text-white shadow disabled:opacity-50"
            >
              Crear partida en {lobbyBoard.short}
            </button>
            {viewOnly && <p className="mt-2 text-center text-sm text-[var(--dim)]">Tu acceso es de solo lectura.</p>}
          </section>

          <section className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xl font-extrabold text-[var(--text)]">Cómo se juega en {lobbyBoard.short}</h2>
            <div className="mt-2">
              <RulesPanel board={lobbyBoard} />
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ---------- Lobby ----------
  if (state.phase === "lobby") {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        {header}
        {galleryNode}
        {modals}
        {topQuickNav}
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-4">
          <h1 className="font-display text-3xl font-extrabold leading-tight text-[var(--text)]">
            Sala de espera
          </h1>
          {galleryButton}
          <p className="mt-1 text-[var(--dim)]">
            {board.title} · {state.seats.length} de {board.maxPlayers} jugadores. Invita jugadores en tu red Wi-Fi,
            agrega bots o jugadores locales en este mismo dispositivo.
          </p>
          {presentNames && presentNames.length > 0 && (
            <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
              En la sala ahora: {presentNames.join(", ")}
            </p>
          )}

          <Suspense fallback={<Board3DFallback className="mt-4 aspect-[4/3] sm:aspect-[16/9]" />}>
            <Board3D
              board={board}
              state={state}
              sceneBg={sceneBg}
              quality={quality}
              tokenFinish={tokenFinish}
              showTileFigures={showTileFigures}
              preview
              onTile={() => undefined}
              className="mt-4 aspect-[4/3] sm:aspect-[16/9]"
              onFallback={() => setViewMode("2d")}
              overlay={
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#0f192d]/80 to-transparent p-3 pt-8">
                  <p className="font-display text-lg font-extrabold leading-tight text-white drop-shadow">
                    {board.title}
                  </p>
                  <p className="shrink-0 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white">
                    Arrastra para girar 🔄
                  </p>
                </div>
              }
            />
          </Suspense>
          <SceneControlsBar
            sceneBg={sceneBg}
            onSceneBg={setSceneBg}
            tokenFinish={tokenFinish}
            onTokenFinish={setTokenFinish}
            quality={quality}
            onQuality={setQuality}
            showTileFigures={showTileFigures}
            onShowTileFigures={setShowTileFigures}
          />

          <section className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xl font-extrabold text-[var(--text)]">Jugadores</h2>
            <ul className="mt-3 space-y-2">
              {state.seats.map((seat) => {
                const img = pokemonImage(seat.tokenDex);
                const mine = mySeatIds.has(seat.id);
                return (
                  <li
                    key={seat.id}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <div className="relative flex shrink-0 items-center">
                      <TrainerAvatar trainerId={seat.trainerId} size={46} ringColor={seat.color} />
                      <span
                        className="-ml-3 mt-4 block h-8 w-8 overflow-hidden rounded-full border-2 bg-white shadow"
                        style={{ borderColor: seat.color }}
                      >
                        {img && <img src={img} alt="" className="h-full w-full object-contain" draggable={false} />}
                      </span>
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-[var(--text)]">
                        {seat.name}
                        {mine && seat.kind === "human" ? " (tú)" : ""}
                      </span>
                      <span className="block text-xs font-semibold text-[var(--dim)]">
                        {getTrainer(seat.trainerId).name} · {seat.tokenName} (#{seat.tokenDex})
                        {seat.kind === "bot" ? " · bot" : seat.kind === "local" ? " · en este dispositivo" : ""}
                      </span>
                    </span>
                    {(isHost || mine) && !viewOnly && (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Quitar a ${seat.name}`}
                        onClick={() => call(() => api.removeSeat({ clientId, seatId: seat.id }))}
                        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-bold text-[var(--accent)]"
                      >
                        Quitar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            {!seated && !viewOnly && (
              <div className="mt-4 border-t border-[var(--border)] pt-4">
                <h3 className="font-display text-lg font-extrabold text-[var(--text)]">Únete a la partida</h3>
                <label className="mt-2 block text-sm font-bold text-[var(--text)]" htmlFor="join-name">
                  Tu nombre
                </label>
                <input
                  id="join-name"
                  {...FIELDS.joinGame.name}
                  value={name}
                  onChange={(e) => { setName(e.target.value); setNameError(""); }}
                  placeholder="Ej. Mario"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)]"
                />
                {nameError && <p className="mt-1 text-sm font-semibold text-[var(--accent)]">{nameError}</p>}
                <p className="mb-2 mt-3 text-sm font-bold text-[var(--text)]">Avatar de entrenador</p>
                <TrainerPicker value={trainerId} onChange={setTrainerId} />
                <p className="mb-2 mt-3 text-sm font-bold text-[var(--text)]">Tu ficha Pokémon</p>
                <AllPokemonPicker
                  board={board}
                  value={effectiveToken}
                  valueName={effectiveTokenName}
                  onChange={(dex, pName) => { setTokenDex(dex); setTokenName(pName); }}
                  taken={takenTokens}
                  setIndex={tokenSetIndex}
                  onSetChange={onTokenSetChange}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!name.trim()) {
                      setNameError("Escribe tu nombre para unirte.");
                      return;
                    }
                    call(() =>
                      api.joinGame({
                        clientId,
                        name: name.trim(),
                        tokenDex: effectiveToken,
                        tokenName: effectiveTokenName,
                        trainerId,
                      }),
                    );
                  }}
                  className="font-display mt-4 w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-lg font-extrabold text-white disabled:opacity-50"
                >
                  Sentarme a jugar
                </button>
              </div>
            )}

            {isHost && !viewOnly && (
              <div className="mt-4 space-y-3 border-t border-[var(--border)] pt-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || state.seats.length >= board.maxPlayers}
                    onClick={() => call(() => api.addBot({ clientId }))}
                    className="rounded-xl border-2 border-[var(--accent2)] px-4 py-2 font-bold text-[var(--accent2)] disabled:opacity-40"
                  >
                    + Agregar bot
                  </button>
                  <button
                    type="button"
                    disabled={busy || state.seats.length < board.minPlayers}
                    onClick={() => call(() => api.startGame({ clientId }))}
                    className="font-display flex-1 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-lg font-extrabold text-white disabled:opacity-40"
                  >
                    ¡A jugar!
                  </button>
                </div>
                {state.seats.length < board.minPlayers && (
                  <p className="text-sm text-[var(--dim)]">
                    Faltan jugadores: agrega un bot, un jugador local o espera a que alguien se una.
                  </p>
                )}
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Jugador en este dispositivo (pasa y juega)</h3>
                  <div className="mt-2 flex gap-2">
                    <input
                      aria-label="Nombre del jugador local"
                      {...FIELDS.addLocal.name}
                      value={localName}
                      onChange={(e) => { setLocalName(e.target.value); setLocalNameError(""); }}
                      placeholder="Nombre"
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)]"
                    />
                    <button
                      type="button"
                      disabled={busy || state.seats.length >= board.maxPlayers}
                      onClick={() => {
                        if (!localName.trim()) {
                          setLocalNameError("Escribe el nombre del jugador local.");
                          return;
                        }
                        call(() =>
                          api.addLocal({
                            clientId,
                            name: localName.trim(),
                            tokenDex: effectiveLocalToken,
                            tokenName: effectiveLocalTokenName,
                            trainerId: localTrainerId,
                          }),
                        );
                        setLocalName("");
                      }}
                      className="rounded-xl border-2 border-[var(--accent2)] px-4 py-2 font-bold text-[var(--accent2)] disabled:opacity-40"
                    >
                      Agregar
                    </button>
                  </div>
                  {localNameError && <p className="mt-1 text-sm font-semibold text-[var(--accent)]">{localNameError}</p>}
                  <div className="mt-2 space-y-2">
                    <TrainerPicker value={localTrainerId} onChange={setLocalTrainerId} />
                    <AllPokemonPicker
                      board={board}
                      value={effectiveLocalToken}
                      valueName={effectiveLocalTokenName}
                      onChange={(dex, pName) => { setLocalToken(dex); setLocalTokenName(pName); }}
                      taken={takenTokens}
                      setIndex={tokenSetIndex}
                      onSetChange={onTokenSetChange}
                    />
                  </div>
                </div>
              </div>
            )}
            {!isHost && seated && (
              <p className="mt-4 rounded-xl bg-[var(--surface-alt)] px-3 py-2.5 text-center font-semibold text-[var(--dim)]">
                Esperando a que el anfitrión inicie la partida…
              </p>
            )}
          </section>

          <section className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xl font-extrabold text-[var(--text)]">
              ⚙️ Reglas y condiciones de victoria {isHost && !viewOnly ? "(ajustables)" : ""}
            </h2>
            <div className="mt-2">
              <RulesConfigPanel
                board={board}
                rules={state.rules ?? {}}
                disabled={!isHost || viewOnly || busy}
                onChange={(next) => call(() => api.setRules({ clientId, rules: next }))}
              />
            </div>
          </section>

          <section className="mt-5">
            <h2 className="font-display text-xl font-extrabold text-[var(--text)]">
              Tablero {isHost && !viewOnly ? "(puedes cambiarlo)" : ""}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {allBoards.map((b) => (
                <BoardCard
                  key={b.id}
                  board={b}
                  selected={state.boardId === b.id}
                  disabled={!isHost || viewOnly}
                  onSelect={
                    isHost && !viewOnly
                      ? () => call(() => api.setBoard({ clientId, boardId: b.id }))
                      : undefined
                  }
                />
              ))}
            </div>
          </section>

          <section className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xl font-extrabold text-[var(--text)]">Cómo se juega</h2>
            <div className="mt-2">
              <RulesPanel board={board} />
            </div>
          </section>

          {isHost && !viewOnly && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirmReset) {
                  setConfirmReset(false);
                  call(() => api.hostControl({ clientId, control: "reset" }));
                } else setConfirmReset(true);
              }}
              className="mt-5 w-full rounded-xl border border-[var(--border)] px-4 py-2.5 font-bold text-[var(--accent)]"
            >
              {confirmReset ? "Toca otra vez para borrar la partida" : "Borrar partida"}
            </button>
          )}
        </main>
      </div>
    );
  }

  // ---------- Partida en curso / terminada ----------
  const current = state.seats[state.current];
  const pending = state.pending;
  const actorSeat = actor;
  const actorMine = !!actorSeat && mySeatIds.has(actorSeat.id) && !viewOnly;
  const finished = state.phase === "finished";
  const winner = state.winnerSeatId ? state.seats.find((s) => s.id === state.winnerSeatId) : undefined;

  const highlightSpaces = new Set<number>();
  if (actorMine && pending?.kind === "lapras") {
    laprasOptions(state, pending.from).forEach((i) => highlightSpaces.add(i));
  }
  if (actorMine && pending?.kind === "duel") {
    board.spaces
      .filter(
        (s) =>
          s.kind === "property" &&
          state.owners[String(s.index)] &&
          state.owners[String(s.index)] !== actorSeat?.id,
      )
      .forEach((s) => highlightSpaces.add(s.index));
  }

  const onTile = (space: SpaceDef) => {
    if (actorMine && actorSeat && pending?.kind === "teleport" && space.kind !== "jail") {
      doAct(actorSeat.id, { type: "teleportTo", space: space.index });
      return;
    }
    if (actorMine && actorSeat && pending?.kind === "lapras" && highlightSpaces.has(space.index)) {
      doAct(actorSeat.id, { type: "laprasTo", space: space.index });
      return;
    }
    if (actorMine && actorSeat && pending?.kind === "duel" && highlightSpaces.has(space.index)) {
      doAct(actorSeat.id, { type: "duelTarget", space: space.index });
      return;
    }
    setDetailSpace(space.index);
  };

  const bigButton =
    "font-display rounded-2xl bg-[var(--accent)] px-5 py-3.5 text-lg font-extrabold text-white shadow disabled:opacity-50";
  const altButton =
    "rounded-2xl border-2 border-[var(--accent2)] px-5 py-3 font-bold text-[var(--accent2)] disabled:opacity-50";

  let actionBar: React.ReactNode = null;
  if (finished) {
    actionBar = (
      <div className="text-center">
        <p className="font-display text-2xl font-extrabold text-[var(--text)]">
          🏆 ¡Ganó {winner?.name ?? "nadie"}!
        </p>
        {winner && pokemonImage(winner.tokenDex) && (
          <img src={pokemonImage(winner.tokenDex)} alt={winner.tokenName} className="mx-auto h-28 w-28 object-contain" />
        )}
        <p className="text-[var(--dim)]">{state.winReason}</p>
        {isHost && !viewOnly && (
          <button
            type="button"
            disabled={busy}
            onClick={() => call(() => api.hostControl({ clientId, control: "reset" }))}
            className={`${bigButton} mt-3 w-full`}
          >
            Nueva partida
          </button>
        )}
      </div>
    );
  } else if (pending?.kind === "buy") {
    const space = board.spaces[pending.space] as SpaceDef;
    const buyer = state.seats.find((s) => s.id === pending.seatId);
    actionBar = actorMine && actorSeat ? (
      <div>
        <div className="flex items-start gap-3">
          <MiniDeed board={board} space={space} onClick={() => setDetailSpace(space.index)} />
          <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-extrabold text-[var(--text)]">
          {space.name} está libre por {moneyText(board, space.price ?? 0)}
        </p>
        <p className="text-sm text-[var(--dim)]">
          {space.sub} · tienes {seatMoney(board, actorSeat)}
          {space.rents ? ` · renta base ₽${space.rents[0]}` : ""}
        </p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={busy || actorSeat.money < (space.price ?? 0)}
            onClick={() => doAct(actorSeat.id, { type: "buy" })}
            className={`${bigButton} flex-1`}
          >
            Comprar {space.name}
          </button>
          <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "decline" })} className={altButton}>
            A subasta
          </button>
        </div>
        {actorSeat.money < (space.price ?? 0) && (
          <p className="mt-2 text-sm font-semibold text-[var(--accent)]">
            No te alcanza: hipoteca algo en «Mis propiedades» o mándalo a subasta.
          </p>
        )}
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">
        {buyer?.name} decide si compra {space.name}…
      </p>
    );
  } else if (pending?.kind === "auction") {
    const space = board.spaces[pending.space] as SpaceDef;
    const bidder = pending.bidderId ? state.seats.find((s) => s.id === pending.bidderId) : undefined;
    const turnSeat = state.seats.find((s) => s.id === pending.turnSeatId);
    const step = board.mode === "catch" ? 1 : 10;
    actionBar = (
      <div>
        <div className="flex items-start gap-3">
          <MiniDeed board={board} space={space} onClick={() => setDetailSpace(space.index)} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-extrabold text-[var(--text)]">
              <span key={pending.bid} className="gavel-swing inline-block" aria-hidden>🔨</span> Subasta: {space.name}
            </p>
            <p className="text-sm text-[var(--dim)]">
              {bidder
                ? `Mejor puja: ${moneyText(board, pending.bid)} de ${bidder.name}.`
                : "Todavía nadie puja."}{" "}
              Turno de pujar: {turnSeat?.name}.
            </p>
            <p className="mt-1 flex flex-wrap gap-1">
              {state.seats
                .filter((x) => !x.bankrupt)
                .map((x) => (
                  <span
                    key={x.id}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white ${pending.activeIds.includes(x.id) ? "" : "opacity-35 line-through"}`}
                    style={{ background: x.color }}
                  >
                    {x.name}
                  </span>
                ))}
            </p>
          </div>
        </div>
        {actorMine && actorSeat ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || actorSeat.money < pending.bid + step}
              onClick={() => doAct(actorSeat.id, { type: "bid", amount: pending.bid + step })}
              className={`${bigButton} flex-1`}
            >
              Pujar {moneyText(board, pending.bid + step)}
            </button>
            {board.mode === "classic" && (
              <button
                type="button"
                disabled={busy || actorSeat.money < pending.bid + 50}
                onClick={() => doAct(actorSeat.id, { type: "bid", amount: pending.bid + 50 })}
                className={altButton}
              >
                +₽50
              </button>
            )}
            <span className="flex items-center gap-1">
              <input
                aria-label="Cantidad de tu puja"
                inputMode="numeric"
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder={String(pending.bid + step)}
                className="w-24 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)]"
              />
              <button
                type="button"
                disabled={busy || !bidAmount}
                onClick={() => {
                  doAct(actorSeat.id, { type: "bid", amount: Number(bidAmount) });
                  setBidAmount("");
                }}
                className={altButton}
              >
                Pujar
              </button>
            </span>
            <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "passBid" })} className={altButton}>
              Paso
            </button>
          </div>
        ) : (
          <p className="mt-2 text-center font-semibold text-[var(--dim)]">Esperando la puja de {turnSeat?.name}…</p>
        )}
      </div>
    );
  } else if (pending?.kind === "debt") {
    const debtor = state.seats.find((s) => s.id === pending.seatId);
    actionBar = actorMine && actorSeat ? (
      <div>
        <p className="font-display text-lg font-extrabold text-[var(--accent)]">
          Debes {moneyText(board, pending.amount)} — {pending.reason}
        </p>
        <p className="text-sm text-[var(--dim)]">
          Tienes {seatMoney(board, actorSeat)}.{" "}
          {board.mode === "classic"
            ? "Hipoteca propiedades o vende construcciones en «Mis propiedades» para juntar el dinero."
            : "Vende ubicaciones al banco en «Mis propiedades» para juntar Poké Balls."}
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={busy || actorSeat.money < pending.amount}
            onClick={() => doAct(actorSeat.id, { type: "payDebt" })}
            className={`${bigButton} flex-1`}
          >
            Pagar {moneyText(board, pending.amount)}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => doAct(actorSeat.id, { type: "bankrupt" })}
            className="rounded-2xl border-2 border-[var(--accent)] px-5 py-3 font-bold text-[var(--accent)]"
          >
            Bancarrota
          </button>
        </div>
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">
        {debtor?.name} debe {moneyText(board, pending.amount)} y está juntando el dinero…
      </p>
    );
  } else if (pending?.kind === "power") {
    actionBar = actorMine && actorSeat ? (
      <div>
        <p className="font-display text-lg font-extrabold text-[var(--text)]">
          ✨ Pokémon Power: dobles de {pending.dice}
        </p>
        <p className="text-sm text-[var(--dim)]">{powerText(pending.dice)}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "powerUse" })} className={`${bigButton} flex-1`}>
            Usar poder
          </button>
          <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "powerSkip" })} className={altButton}>
            Mejor tiro otra vez
          </button>
        </div>
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">{actorSeat?.name} decide si usa su Pokémon Power…</p>
    );
  } else if (pending?.kind === "teleport") {
    actionBar = (
      <p className="text-center font-display text-lg font-extrabold text-[var(--text)]">
        {actorMine ? "✨ Toca en el tablero la casilla a la que quieres teletransportarte" : `${actorSeat?.name} se está teletransportando…`}
      </p>
    );
  } else if (pending?.kind === "duel") {
    actionBar = (
      <p className="text-center font-display text-lg font-extrabold text-[var(--text)]">
        {actorMine ? "⚔️ Toca en el tablero la propiedad rival que quieres retar" : `${actorSeat?.name} elige qué propiedad retar…`}
      </p>
    );
  } else if (pending?.kind === "exploreChoice") {
    const space = board.spaces[pending.space] as SpaceDef;
    const owner = state.seats.find((s) => s.id === state.owners[String(space.index)]);
    actionBar = actorMine && actorSeat ? (
      <div>
        <p className="font-display text-lg font-extrabold text-[var(--text)]">
          {space.name} la controla {owner?.name}
        </p>
        <p className="text-sm text-[var(--dim)]">
          Explorar cuesta {space.price} Poké Balls y tiras el dado de captura de {space.sub?.toLowerCase()}.
          Batallar: dado + tus {actorSeat.caught.length} capturados contra dado + {owner?.caught.length ?? 0}{" "}
          de {owner?.name}; si ganas te quedas la ubicación, si pierdes pagas {space.price}.
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "explore" })} className={`${bigButton} flex-1`}>
            Explorar ({space.price} <Pokeball size={14} />)
          </button>
          <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "battle" })} className={altButton}>
            ⚔️ Batallar
          </button>
        </div>
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">
        {actorSeat?.name} decide si explora o batalla en {space.name}…
      </p>
    );
  } else if (pending?.kind === "catch") {
    const space = board.spaces[pending.space] as SpaceDef;
    actionBar = actorMine && actorSeat ? (
      <div>
        <p className="font-display text-lg font-extrabold text-[var(--text)]">
          No capturaste en {space.name}
        </p>
        <p className="text-sm text-[var(--dim)]">
          Te quedan {actorSeat.money} Poké Balls. Reintentar cuesta 1 y el dado acierta la mitad de las veces.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={busy || actorSeat.money < 1}
            onClick={() => doAct(actorSeat.id, { type: "catchReroll" })}
            className={`${bigButton} flex-1`}
          >
            Reintentar (1 <Pokeball size={14} />)
          </button>
          <button type="button" disabled={busy} onClick={() => doAct(actorSeat.id, { type: "catchEnd" })} className={altButton}>
            Dejarlo así
          </button>
        </div>
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">{actorSeat?.name} decide si reintenta la captura…</p>
    );
  } else if (pending?.kind === "lapras") {
    const options = laprasOptions(state, pending.from);
    actionBar = actorMine && actorSeat ? (
      <div>
        <p className="font-display text-lg font-extrabold text-[var(--text)]">Lapras te lleva adelante</p>
        <p className="text-sm text-[var(--dim)]">Toca una casilla resaltada en el tablero o elige aquí:</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {options.map((idx) => (
            <button
              key={idx}
              type="button"
              disabled={busy}
              onClick={() => doAct(actorSeat.id, { type: "laprasTo", space: idx })}
              className="rounded-full border-2 border-[var(--accent2)] px-3 py-1.5 text-sm font-bold text-[var(--accent2)]"
            >
              {board.spaces[idx]?.name}
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={() => doAct(actorSeat.id, { type: "laprasStay" })}
            className="rounded-full border-2 border-[var(--border)] px-3 py-1.5 text-sm font-bold text-[var(--dim)]"
          >
            Quedarme
          </button>
        </div>
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">{actorSeat?.name} navega con Lapras…</p>
    );
  } else if (current && state.turnPhase === "roll") {
    const mine = mySeatIds.has(current.id) && !viewOnly;
    actionBar = mine ? (
      current.inJail ? (
        <div>
          <p className="font-display text-lg font-extrabold text-[var(--text)]">Estás en la cárcel</p>
          <p className="text-sm text-[var(--dim)]">
            {board.mode === "catch"
              ? "Paga 1 Poké Ball, usa una carta o intenta sacar 6 (3 intentos)."
              : "Paga ₽50, usa una carta o intenta sacar dobles (3 intentos)."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => doAct(current.id, { type: "roll" })} className={`${bigButton} flex-1`}>
              🎲 Intentar salir tirando
            </button>
            <button type="button" disabled={busy} onClick={() => doAct(current.id, { type: "jailPay" })} className={altButton}>
              Pagar {board.mode === "catch" ? "1 Poké Ball" : "₽50"}
            </button>
            {current.jailCards > 0 && (
              <button type="button" disabled={busy} onClick={() => doAct(current.id, { type: "jailCard" })} className={altButton}>
                Usar carta ({current.jailCards})
              </button>
            )}
          </div>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => doAct(current.id, { type: "roll" })} className={`${bigButton} w-full`}>
          🎲 Tirar {board.mode === "catch" ? "el dado" : "los dados"} — {current.name}
        </button>
      )
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">
        {current.kind === "bot" ? `🤖 ${current.name} está pensando…` : `Esperando a que ${current.name} tire…`}
      </p>
    );
  } else if (current && state.turnPhase === "post") {
    const mine = mySeatIds.has(current.id) && !viewOnly;
    actionBar = mine ? (
      <div>
        <p className="text-sm text-[var(--dim)]">
          {board.mode === "classic"
            ? "Puedes construir, hipotecar o proponer intercambios antes de terminar."
            : "Puedes proponer intercambios antes de terminar."}
        </p>
        <button type="button" disabled={busy} onClick={() => doAct(current.id, { type: "endTurn" })} className={`${bigButton} mt-2 w-full`}>
          Terminar turno de {current.name}
        </button>
      </div>
    ) : (
      <p className="text-center font-semibold text-[var(--dim)]">
        {current.kind === "bot" ? `🤖 ${current.name} está pensando…` : `${current.name} está cerrando su turno…`}
      </p>
    );
  }

  const detail = detailSpace != null ? board.spaces[detailSpace] : undefined;

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {header}
      {galleryNode}
      {modals}
      {topQuickNav}
      <main className="mx-auto max-w-6xl px-3 pb-10 pt-3 sm:px-4">
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="lg:sticky lg:top-4">
            <div className="mb-2 flex items-center justify-end gap-1.5" role="group" aria-label="Vista del tablero">
              <button
                type="button"
                aria-pressed={viewMode === "3d" && cameraMode === "orbit"}
                onClick={() => { setViewMode("3d"); setCameraMode("orbit"); }}
                className={`rounded-full px-3.5 py-2 text-sm font-extrabold shadow-sm transition ${
                  viewMode === "3d" && cameraMode === "orbit"
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                }`}
              >
                🎲 Vista 3D
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "3d" && cameraMode === "top"}
                onClick={() => { setViewMode("3d"); setCameraMode("top"); }}
                className={`rounded-full px-3.5 py-2 text-sm font-extrabold shadow-sm transition ${
                  viewMode === "3d" && cameraMode === "top"
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                }`}
              >
                ⬇ Cenital
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "2d"}
                onClick={() => setViewMode("2d")}
                className={`rounded-full px-3.5 py-2 text-sm font-extrabold shadow-sm transition ${
                  viewMode === "2d"
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                }`}
              >
                ▦ Tablero 2D
              </button>
              <button
                type="button"
                aria-pressed={soundOn}
                aria-label={soundOn ? "Silenciar sonidos de mesa" : "Activar sonidos de mesa"}
                onClick={() => setSoundOn((v) => !v)}
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-extrabold text-[var(--text)] shadow-sm"
              >
                {soundOn ? "🔊" : "🔇"}
              </button>
              <button
                type="button"
                onClick={() => setShowGallery(true)}
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-extrabold text-[var(--text)] shadow-sm"
              >
                🔍 Réplica
              </button>
            </div>
            <ActiveRulesBanner
              board={board}
              rules={state.rules}
              endsAt={state.endsAt}
              freeParkingPot={state.freeParkingPot}
              onTimeUp={() => void gameQuery.refetch()}
            />
            {viewMode === "3d" ? (
              <>
                <Suspense fallback={<Board3DFallback className="aspect-[1/1] sm:aspect-[5/4]" />}>
                  <Board3D
                    board={board}
                    state={state}
                    onTile={onTile}
                    highlightSpaces={highlightSpaces}
                    cameraMode={cameraMode}
                    sceneBg={sceneBg}
                    quality={quality}
                    tokenFinish={tokenFinish}
                    showTileFigures={showTileFigures}
                    cinematicCam={settings.cinematicCam}
                    className="aspect-[1/1] sm:aspect-[5/4]"
                    onFallback={() => setViewMode("2d")}
                    overlay={
                      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
                        {current && !finished ? (
                          <div
                            className="flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-xs font-extrabold text-white shadow-lg sm:text-sm"
                            style={{ background: current.color }}
                          >
                            <TrainerAvatar trainerId={current.trainerId} size={24} ringColor="#ffffff" />
                            <span className="font-display whitespace-nowrap">Turno de {current.name}</span>
                          </div>
                        ) : (
                          <span />
                        )}
                        <p className="rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold text-white">
                          Gira 3D 🔄
                        </p>
                      </div>
                    }
                  />
                </Suspense>
                {/* Controles de turno inmediatamente debajo del tablero 3D (zona de pulgar en celular) */}
                <div className="mt-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:p-4">
                  {actionBar}
                </div>
                <details className="mt-2 sm:open">
                  <summary className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--dim)] sm:hidden">
                    ⚙️ Fondo 360°, acabado y calidad 3D
                  </summary>
                  <SceneControlsBar
                    sceneBg={sceneBg}
                    onSceneBg={setSceneBg}
                    tokenFinish={tokenFinish}
                    onTokenFinish={setTokenFinish}
                    quality={quality}
                    onQuality={setQuality}
                    showTileFigures={showTileFigures}
                    onShowTileFigures={setShowTileFigures}
                  />
                </details>
              </>
            ) : (
              <>
                <BoardView board={board} state={state} onTile={onTile} highlightSpaces={highlightSpaces} />
                <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
                  {actionBar}
                </div>
              </>
            )}
          </div>

          <div className="space-y-4">
            <PlayersPanel board={board} state={state} mySeatIds={mySeatIds} presentNames={presentNames} onTile={(idx) => setDetailSpace(idx)} />
            {mySeats.length > 0 && !finished && (
              <ManagePanel
                board={board}
                state={state}
                mySeats={mySeats}
                busy={busy}
                viewOnly={viewOnly}
                onAct={doAct}
                onTile={(idx) => setDetailSpace(idx)}
              />
            )}
            {!finished && mySeats.length > 0 && (
              <TradePanel
                board={board}
                state={state}
                mySeats={mySeats}
                busy={busy}
                viewOnly={viewOnly}
                onPropose={(seatId, payload) =>
                  call(() => api.tradePropose({ clientId, seatId, ...payload }))
                }
                onRespond={(seatId, tradeId, accept, cancel) =>
                  call(() => api.tradeRespond({ clientId, seatId, tradeId, accept, cancel }))
                }
              />
            )}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-lg font-extrabold text-[var(--text)]">Registro de la partida</h2>
              <ul className="mt-2 max-h-72 space-y-1.5 overflow-y-auto pr-1 text-sm leading-snug text-[var(--text)]">
                {[...state.log].reverse().map((entry) => (
                  <li key={entry.id} className="flex gap-2 border-b border-[var(--border)]/60 pb-1.5 last:border-0">
                    <span aria-hidden className="shrink-0">
                      {entry.kind === "move"
                        ? "🎲"
                        : entry.kind === "money"
                          ? "💸"
                          : entry.kind === "card"
                            ? "🃏"
                            : entry.kind === "battle"
                              ? "⚔️"
                              : entry.kind === "catch"
                                ? "🔴"
                                : "📌"}
                    </span>
                    <span>{entry.text}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <button
                type="button"
                aria-expanded={showRules}
                onClick={() => setShowRules((v) => !v)}
                className="font-display flex w-full items-center justify-between text-lg font-extrabold text-[var(--text)]"
              >
                Reglas de {board.short}
                <span aria-hidden>{showRules ? "▾" : "▸"}</span>
              </button>
              {showRules && (
                <div className="mt-2">
                  <RulesPanel board={board} />
                  <a href={board.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block py-1 text-sm font-semibold text-[var(--accent2)] underline">
                    La edición física en Bulbapedia
                  </a>
                </div>
              )}
            </section>
            {isHost && !viewOnly && !finished && (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-display text-lg font-extrabold text-[var(--text)]">Anfitrión</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => call(() => api.hostControl({ clientId, control: "skipTurn" }))}
                    className="rounded-xl border-2 border-[var(--accent2)] px-3 py-2 text-sm font-bold text-[var(--accent2)]"
                  >
                    Saltar turno
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => call(() => api.hostControl({ clientId, control: "finishByWorth" }))}
                    className="rounded-xl border-2 border-[var(--accent2)] px-3 py-2 text-sm font-bold text-[var(--accent2)]"
                  >
                    Terminar y contar patrimonio
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (confirmReset) {
                        setConfirmReset(false);
                        call(() => api.hostControl({ clientId, control: "reset" }));
                      } else setConfirmReset(true);
                    }}
                    className="rounded-xl border-2 border-[var(--accent)] px-3 py-2 text-sm font-bold text-[var(--accent)]"
                  >
                    {confirmReset ? "Toca otra vez para borrar" : "Borrar partida"}
                  </button>
                </div>
                <div className="mt-3 space-y-1">
                  {state.seats
                    .filter((s) => !s.bankrupt)
                    .map((seat) => (
                      <div key={seat.id} className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-[var(--text)]">{seat.name}</span>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Retirar a ${seat.name} de la partida`}
                          onClick={() => call(() => api.removeSeat({ clientId, seatId: seat.id }))}
                          className="rounded-lg px-2 py-1 font-bold text-[var(--accent)]"
                        >
                          Retirar
                        </button>
                      </div>
                    ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      {finished && winner && <Confetti />}

      {gameEvent && !finished && (
        <div
          key={gameEvent.id}
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4"
        >
          {gameEvent.kind === "turn" ? (
            <div
              className="banner-slide flex items-center gap-2.5 rounded-full py-2 pl-2 pr-5 shadow-2xl"
              style={{ background: gameEvent.color ?? "#1b2a4a" }}
            >
              {gameEvent.tokenDex != null && pokemonImage(gameEvent.tokenDex) && (
                <img
                  src={pokemonImage(gameEvent.tokenDex)}
                  alt=""
                  className="h-10 w-10 rounded-full border-2 border-white bg-white object-contain"
                  draggable={false}
                />
              )}
              <span className="font-display text-lg font-extrabold text-white">{gameEvent.title}</span>
            </div>
          ) : (
            <div className="event-pop flex flex-col items-center gap-1.5 rounded-3xl border-2 border-black/50 bg-[#fffdf2] px-6 py-4 text-center shadow-2xl">
              {gameEvent.kind === "dice" && gameEvent.dice ? (
                <>
                  <span className="flex gap-2.5">
                    <Die value={gameEvent.dice[0]} rolling bg={boardTheme(board).diceBg[0]} pip={boardTheme(board).dicePips[0]} size={54} />
                    <Die value={gameEvent.dice[1]} rolling bg={boardTheme(board).diceBg[1]} pip={boardTheme(board).dicePips[1]} size={54} />
                  </span>
                  <span className="font-display text-lg font-extrabold text-[#1b2a4a]">
                    {gameEvent.title} {gameEvent.dice[0] + gameEvent.dice[1]}
                    {gameEvent.dice[0] === gameEvent.dice[1] && board.mode === "classic" ? " · ¡dobles!" : ""}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`font-display text-2xl font-extrabold tracking-wide ${gameEvent.kind === "sold" ? "stamp-in text-[#c0272d]" : "text-[#1b2a4a]"}`}
                  >
                    {gameEvent.title}
                  </span>
                  {gameEvent.sub && (
                    <span className="flex items-center gap-2 font-bold text-[#1b2a4a]">
                      {gameEvent.tokenDex != null && pokemonImage(gameEvent.tokenDex) && (
                        <img
                          src={pokemonImage(gameEvent.tokenDex)}
                          alt=""
                          className="h-8 w-8 rounded-full border-2 bg-white object-contain"
                          style={{ borderColor: gameEvent.color ?? "#1b2a4a" }}
                          draggable={false}
                        />
                      )}
                      {gameEvent.sub}
                    </span>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {state.lastCard && state.lastCard.seq > dismissedCardSeq && !finished && (
        <button
          type="button"
          aria-label={`Cerrar carta ${state.lastCard.deck}`}
          onClick={() => setDismissedCardSeq(state.lastCard?.seq ?? 0)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <DeckCardFlip
            key={state.lastCard.seq}
            board={board}
            deckName={state.lastCard.deck}
            text={state.lastCard.text}
            seatName={state.seats.find((x) => x.id === state.lastCard?.seatId)?.name}
          />
        </button>
      )}

      {detail && (
        <SpaceDetail
          board={board}
          state={state}
          space={detail}
          mySeats={mySeats}
          busy={busy}
          viewOnly={viewOnly}
          onClose={() => setDetailSpace(null)}
          onAct={doAct}
        />
      )}
    </div>
  );
}

// ---------- Paneles ----------

function PlayersPanel({
  board,
  state,
  mySeatIds,
  presentNames,
  onTile,
}: {
  board: BoardDef;
  state: GameState;
  mySeatIds: Set<string>;
  presentNames?: string[];
  onTile?: (index: number) => void;
}) {
  const current = state.seats[state.current];
  const prevMoneyRef = useRef<Record<string, number> | null>(null);
  const [moneyDeltas, setMoneyDeltas] = useState<Record<string, number>>({});
  useEffect(() => {
    const now = Object.fromEntries(state.seats.map((x) => [x.id, x.money]));
    const prev = prevMoneyRef.current;
    prevMoneyRef.current = now;
    if (!prev) return;
    const deltas: Record<string, number> = {};
    for (const seat of state.seats) {
      const diff = seat.money - (prev[seat.id] ?? seat.money);
      if (diff !== 0) deltas[seat.id] = diff;
    }
    if (Object.keys(deltas).length === 0) return;
    setMoneyDeltas(deltas);
    const t = setTimeout(() => setMoneyDeltas({}), 1950);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 className="font-display text-lg font-extrabold text-[var(--text)]">Entrenadores</h2>
      {presentNames && presentNames.length > 0 && (
        <p className="text-xs font-semibold text-[var(--dim)]">En la sala: {presentNames.join(", ")}</p>
      )}
      <ul className="mt-2 space-y-2">
        {state.seats.map((seat) => {
          const img = pokemonImage(seat.tokenDex);
          const props = board.spaces.filter((s) => state.owners[String(s.index)] === seat.id);
          const typesCaught = new Set(seat.caught.map((c) => c.typeId));
          return (
            <li
              key={seat.id}
              className={`rounded-xl border-2 px-3 py-2 ${
                current?.id === seat.id && state.phase === "playing"
                  ? "bg-[var(--surface-alt)]"
                  : "border-[var(--border)]"
              } ${seat.bankrupt ? "opacity-45 grayscale" : ""}`}
              style={current?.id === seat.id && state.phase === "playing" ? { borderColor: seat.color } : undefined}
            >
              <div className="flex items-center gap-2.5">
                <div className="relative flex shrink-0 items-center">
                  <TrainerAvatar trainerId={seat.trainerId} size={42} ringColor={seat.color} />
                  <span
                    className="-ml-3 mt-4 block h-7 w-7 overflow-hidden rounded-full border-2 bg-white shadow"
                    style={{ borderColor: seat.color }}
                  >
                    {img && <img src={img} alt="" className="h-full w-full object-contain" draggable={false} />}
                  </span>
                </div>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-[var(--text)]">
                    {seat.name}
                    {mySeatIds.has(seat.id) && seat.kind === "human" ? " (tú)" : ""}
                    {seat.kind === "bot" ? " 🤖" : ""}
                    {seat.inJail ? " · en la cárcel" : ""}
                    {seat.bankrupt ? " · fuera" : ""}
                  </span>
                  <span className="block text-xs font-semibold text-[var(--dim)]">
                    {getTrainer(seat.trainerId).name} · {seat.tokenName} · en {board.spaces[seat.pos]?.name}
                    {seat.jailCards > 0 ? ` · ${seat.jailCards} carta(s) de cárcel` : ""}
                  </span>
                </span>
                <span className="relative text-right">
                  {moneyDeltas[seat.id] != null && (
                    <span
                      key={`${state.version}-${seat.id}`}
                      className={`money-float pointer-events-none absolute -top-1 right-0 font-display text-base font-extrabold ${
                        (moneyDeltas[seat.id] ?? 0) > 0 ? "text-green-600" : "text-[#c0272d]"
                      }`}
                    >
                      {(moneyDeltas[seat.id] ?? 0) > 0 ? "+" : "−"}
                      {board.mode === "catch" ? Math.abs(moneyDeltas[seat.id] ?? 0) : `₽${Math.abs(moneyDeltas[seat.id] ?? 0)}`}
                    </span>
                  )}
                  <span className="font-display block text-lg font-extrabold leading-none text-[var(--text)]">
                    {board.mode === "catch" ? (
                      <span className="inline-flex items-center gap-1"><Pokeball size={15} />{seat.money}</span>
                    ) : (
                      `₽${seat.money}`
                    )}
                  </span>
                  {board.mode === "classic" && !seat.bankrupt && (
                    <span className="text-[11px] font-semibold text-[var(--dim)]">
                      patrimonio ₽{netWorth(state, seat)}
                    </span>
                  )}
                </span>
              </div>
              {board.mode === "classic" && !seat.bankrupt && <BillStack amount={seat.money} />}
              {seat.jailCards > 0 && (
                <div className="mt-2 flex gap-1.5">
                  {Array.from({ length: seat.jailCards }, (_, i) => (
                    <span
                      key={i}
                      className="deed-in inline-flex items-center gap-1.5 rounded-md border-2 border-dashed border-[#7a6a2f] bg-[#fff8dc] px-2 py-1 text-[11px] font-extrabold text-[#5c4d14] shadow-sm"
                      title="Carta para salir de la cárcel gratis"
                    >
                      🗝️ Sal de la cárcel gratis
                    </span>
                  ))}
                </div>
              )}
              {board.mode === "catch" ? (
                <div className="mt-2">
                  <div className="flex flex-wrap gap-1">
                    {board.groups.map((g) => {
                      const mon = seat.caught.find((c) => c.typeId === g.id);
                      const monImg = mon ? pokemonImage(mon.dex) : undefined;
                      return (
                        <span
                          key={g.id}
                          title={mon ? `${mon.name} (${g.name})` : `Falta ${g.name}`}
                          className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 ${
                            mon ? "bg-white" : "bg-[var(--surface-alt)] opacity-40"
                          }`}
                          style={{ borderColor: g.color }}
                        >
                          {monImg ? (
                            <img src={monImg} alt={mon?.name ?? ""} className="h-full w-full object-contain" draggable={false} />
                          ) : (
                            <span className="text-[10px] font-extrabold" style={{ color: g.color }}>?</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[var(--dim)]">
                    {typesCaught.size} de 8 tipos · {seat.caught.length} capturados · {props.length} ubicaciones
                  </p>
                </div>
              ) : (
                props.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5" aria-label={`Tarjetas de ${seat.name}`}>
                    {props.map((sp) => (
                      <MiniDeed
                        key={sp.index}
                        board={board}
                        space={sp}
                        mortgaged={state.mortgaged[String(sp.index)]}
                        level={buildingsOn(state, sp.index)}
                        onClick={onTile ? () => onTile(sp.index) : undefined}
                      />
                    ))}
                  </div>
                )
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type ActFn = (seatId: string, action: Parameters<typeof api.act>[0]["action"]) => void;

function ManagePanel({
  board,
  state,
  mySeats,
  busy,
  viewOnly,
  onAct,
  onTile,
}: {
  board: BoardDef;
  state: GameState;
  mySeats: Seat[];
  busy: boolean;
  viewOnly: boolean;
  onAct: ActFn;
  onTile: (index: number) => void;
}) {
  const [seatId, setSeatId] = useState<string>("");
  const seat = mySeats.find((s) => s.id === seatId) ?? mySeats[0];
  if (!seat) return null;
  const props = board.spaces.filter((s) => state.owners[String(s.index)] === seat.id);
  const smallBtn =
    "rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent2)] disabled:opacity-40";
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold text-[var(--text)]">Mis propiedades</h2>
        {mySeats.length > 1 && (
          <select
            aria-label="Jugador cuyas propiedades gestionar"
            value={seat.id}
            onChange={(e) => setSeatId(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5 text-sm font-bold text-[var(--text)]"
          >
            {mySeats.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="text-sm font-semibold text-[var(--dim)]">
        {seat.name} · {seatMoney(board, seat)}
      </p>
      {props.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--dim)]">
          Todavía no tienes {board.mode === "catch" ? "ubicaciones" : "propiedades"}. Cae en una libre y cómprala.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {props.map((space) => {
            const level = buildingsOn(state, space.index);
            const mortgaged = state.mortgaged[String(space.index)];
            const color = groupColor(board, space);
            const groupComplete = space.group ? ownsGroup(state, seat.id, space.group) : false;
            return (
              <li key={space.index} className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <MiniDeed board={board} space={space} mortgaged={mortgaged} level={level} onClick={() => onTile(space.index)} />
                  <button type="button" onClick={() => onTile(space.index)} className="min-w-0 flex-1 text-left" aria-label={`Ver detalle de ${space.name}`}>
                    <span className="block truncate font-bold text-[var(--text)]">
                      <span className="mr-1.5 inline-block h-3 w-3 rounded-sm align-[-1px]" style={{ background: color ?? "#9db1cc" }} />
                      {space.name}
                      {groupComplete && board.mode === "classic" ? " · grupo completo" : ""}
                      {mortgaged ? " · hipotecada" : ""}
                    </span>
                    <span className="block text-xs font-semibold text-[var(--dim)]">
                      {space.sub} · {board.mode === "catch" ? `costo ${space.price} Poké Balls` : `₽${space.price}`}
                      {level > 0 ? ` · ${level === 5 ? board.hotelName : `${level} ${board.houseName}(s)`}` : ""}
                      {board.mode === "classic" && space.kind === "property"
                        ? ` · renta ₽${rentFor(state, space, 7)}`
                        : ""}
                    </span>
                  </button>
                </div>
                {!viewOnly && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {board.mode === "classic" && space.kind === "property" && groupComplete && level < 5 && !mortgaged && (
                      <button type="button" disabled={busy} className={smallBtn} onClick={() => onAct(seat.id, { type: "build", space: space.index })}>
                        Construir {level === 4 ? board.hotelName : board.houseName} (₽{space.houseCost})
                      </button>
                    )}
                    {board.mode === "classic" && level > 0 && (
                      <button type="button" disabled={busy} className={smallBtn} onClick={() => onAct(seat.id, { type: "sellBuilding", space: space.index })}>
                        Vender construcción (+₽{Math.floor((space.houseCost ?? 0) / 2)})
                      </button>
                    )}
                    {board.mode === "classic" && !mortgaged && (
                      <button type="button" disabled={busy} className={smallBtn} onClick={() => onAct(seat.id, { type: "mortgage", space: space.index })}>
                        Hipotecar (+₽{Math.floor((space.price ?? 0) / 2)})
                      </button>
                    )}
                    {board.mode === "classic" && mortgaged && (
                      <button type="button" disabled={busy} className={smallBtn} onClick={() => onAct(seat.id, { type: "unmortgage", space: space.index })}>
                        Levantar hipoteca (₽{Math.ceil(((space.price ?? 0) / 2) * 1.1)})
                      </button>
                    )}
                    {board.mode === "catch" && (
                      <button type="button" disabled={busy} className={smallBtn} onClick={() => onAct(seat.id, { type: "sellLocation", space: space.index })}>
                        Vender al banco (+{space.price} Poké Balls)
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function TradePanel({
  board,
  state,
  mySeats,
  busy,
  viewOnly,
  onPropose,
  onRespond,
}: {
  board: BoardDef;
  state: GameState;
  mySeats: Seat[];
  busy: boolean;
  viewOnly: boolean;
  onPropose: (
    seatId: string,
    payload: { toSeatId: string; giveProps: number[]; getProps: number[]; giveMoney: number; getMoney: number },
  ) => void;
  onRespond: (seatId: string, tradeId: string, accept: boolean, cancel: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [giveProps, setGiveProps] = useState<number[]>([]);
  const [getProps, setGetProps] = useState<number[]>([]);
  const [giveMoney, setGiveMoney] = useState("0");
  const [getMoney, setGetMoney] = useState("0");

  const from = mySeats.find((s) => s.id === fromId) ?? mySeats[0];
  const rivals = state.seats.filter((s) => !s.bankrupt && s.id !== from?.id);
  const to = rivals.find((s) => s.id === toId) ?? rivals[0];
  const myIncoming = state.trades.filter((t) => mySeats.some((s) => s.id === t.toSeatId));
  const myOutgoing = state.trades.filter((t) => mySeats.some((s) => s.id === t.fromSeatId));

  const propName = (idx: number) => board.spaces[idx]?.name ?? `#${idx}`;
  const describe = (props: number[], money: number) => {
    const parts = props.map(propName);
    if (money > 0) parts.push(moneyText(board, money) + (board.mode === "catch" ? " Poké Balls" : ""));
    return parts.length ? parts.join(", ") : "nada";
  };

  const toggle = (list: number[], setList: (v: number[]) => void, idx: number) =>
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);

  const propCheckboxes = (
    owner: Seat | undefined,
    selected: number[],
    setSelected: (v: number[]) => void,
    label: string,
  ) => {
    if (!owner) return null;
    const props = board.spaces.filter((s) => state.owners[String(s.index)] === owner.id);
    return (
      <fieldset className="mt-2">
        <legend className="text-sm font-bold text-[var(--text)]">{label}</legend>
        {props.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">Sin propiedades.</p>
        ) : (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {props.map((s) => {
              const active = selected.includes(s.index);
              return (
                <button
                  key={s.index}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${label}: ${s.name}`}
                  onClick={() => toggle(selected, setSelected, s.index)}
                  className={`rounded-full border-2 px-3 py-1.5 text-sm font-bold ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                      : "border-[var(--border)] text-[var(--text)]"
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>
    );
  };

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-display flex w-full items-center justify-between text-lg font-extrabold text-[var(--text)]"
      >
        Intercambios
        <span aria-hidden>{open || myIncoming.length > 0 ? "▾" : "▸"}</span>
      </button>

      {myIncoming.map((trade) => {
        const proposer = state.seats.find((s) => s.id === trade.fromSeatId);
        const target = mySeats.find((s) => s.id === trade.toSeatId);
        if (!target) return null;
        return (
          <div key={trade.id} className="mt-3 rounded-xl border-2 border-[var(--yellow)] bg-[var(--surface-alt)] p-3">
            <p className="font-bold text-[var(--text)]">{proposer?.name} te propone un intercambio</p>
            <p className="mt-1 text-sm text-[var(--text)]">
              Te da: <strong>{describe(trade.giveProps, trade.giveMoney)}</strong>
              <br />
              Te pide: <strong>{describe(trade.getProps, trade.getMoney)}</strong>
            </p>
            {!viewOnly && (
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRespond(target.id, trade.id, true, false)}
                  className="flex-1 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-white"
                >
                  Aceptar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRespond(target.id, trade.id, false, false)}
                  className="rounded-xl border-2 border-[var(--border)] px-4 py-2.5 font-bold text-[var(--dim)]"
                >
                  Rechazar
                </button>
              </div>
            )}
          </div>
        );
      })}
      {myOutgoing.map((trade) => {
        const target = state.seats.find((s) => s.id === trade.toSeatId);
        const proposer = mySeats.find((s) => s.id === trade.fromSeatId);
        if (!proposer) return null;
        return (
          <div key={trade.id} className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm">
            <span className="text-[var(--text)]">
              Esperando respuesta de {target?.name}: das {describe(trade.giveProps, trade.giveMoney)} por{" "}
              {describe(trade.getProps, trade.getMoney)}.
            </span>
            {!viewOnly && (
              <button
                type="button"
                disabled={busy}
                aria-label="Cancelar intercambio propuesto"
                onClick={() => onRespond(proposer.id, trade.id, false, true)}
                className="shrink-0 font-bold text-[var(--accent)]"
              >
                Cancelar
              </button>
            )}
          </div>
        );
      })}

      {(open || myIncoming.length > 0) && from && to && !viewOnly && (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {mySeats.length > 1 && (
              <select
                aria-label="Jugador que propone"
                value={from.id}
                onChange={(e) => {
                  setFromId(e.target.value);
                  setGiveProps([]);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-2 font-bold text-[var(--text)]"
              >
                {mySeats.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <label className="text-sm font-bold text-[var(--text)]" htmlFor="trade-rival">
              Intercambiar con
            </label>
            <select
              id="trade-rival"
              value={to.id}
              onChange={(e) => {
                setToId(e.target.value);
                setGetProps([]);
              }}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-2 font-bold text-[var(--text)]"
            >
              {rivals.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.kind === "bot" ? " (bot)" : ""}
                </option>
              ))}
            </select>
          </div>
          {propCheckboxes(from, giveProps, setGiveProps, "Yo doy")}
          {propCheckboxes(to, getProps, setGetProps, "Yo recibo")}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-sm font-bold text-[var(--text)]">
              {board.mode === "catch" ? "Poké Balls que doy" : "Dinero que doy (₽)"}
              <input
                aria-label="Dinero que doy"
                inputMode="numeric"
                value={giveMoney}
                onChange={(e) => setGiveMoney(e.target.value.replace(/[^0-9]/g, "") || "0")}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)]"
              />
            </label>
            <label className="text-sm font-bold text-[var(--text)]">
              {board.mode === "catch" ? "Poké Balls que pido" : "Dinero que pido (₽)"}
              <input
                aria-label="Dinero que pido"
                inputMode="numeric"
                value={getMoney}
                onChange={(e) => setGetMoney(e.target.value.replace(/[^0-9]/g, "") || "0")}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)]"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onPropose(from.id, {
                toSeatId: to.id,
                giveProps,
                getProps,
                giveMoney: Number(giveMoney) || 0,
                getMoney: Number(getMoney) || 0,
              });
              setGiveProps([]);
              setGetProps([]);
              setGiveMoney("0");
              setGetMoney("0");
            }}
            className="font-display mt-3 w-full rounded-2xl bg-[var(--accent2)] px-5 py-3 text-lg font-extrabold text-white disabled:opacity-50"
          >
            Proponer intercambio a {to.name}
          </button>
          {board.mode === "classic" && (
            <p className="mt-2 text-xs text-[var(--dim)]">
              No se pueden intercambiar propiedades de un grupo con construcciones; vende primero las
              construcciones.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function SpaceDetail({
  board,
  state,
  space,
  mySeats,
  busy,
  viewOnly,
  onClose,
  onAct,
}: {
  board: BoardDef;
  state: GameState;
  space: SpaceDef;
  mySeats: Seat[];
  busy: boolean;
  viewOnly: boolean;
  onClose: () => void;
  onAct: ActFn;
}) {
  const ownerId = state.owners[String(space.index)];
  const owner = ownerId ? state.seats.find((s) => s.id === ownerId) : undefined;
  const mine = owner ? mySeats.find((s) => s.id === owner.id) : undefined;
  const level = buildingsOn(state, space.index);
  const mortgaged = state.mortgaged[String(space.index)];
  const img = pokemonImage(space.dex);
  const color = groupColor(board, space);
  const groupMates = space.group ? groupSpaces(board, space.group) : [];
  const wildPool =
    space.typeId && board.wild
      ? board.wild[space.typeId]?.filter((w) => (state.wildRemaining[space.typeId ?? ""] ?? []).includes(w.dex))
      : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={`Detalle de ${space.name}`}>
      <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            {color && <span className="mb-1 block h-2.5 w-24 rounded-full" style={{ background: color }} />}
            <h2 className="font-display text-2xl font-extrabold leading-tight text-[var(--text)]">{space.name}</h2>
            <p className="text-sm font-semibold text-[var(--dim)]">
              {space.sub ?? ""}
              {owner ? ` · de ${owner.name}` : space.price != null ? " · libre" : ""}
              {mortgaged ? " · hipotecada" : ""}
            </p>
          </div>
          <button type="button" aria-label="Cerrar detalle" onClick={onClose} className="rounded-lg border border-[var(--border)] px-3 py-1.5 font-bold text-[var(--dim)]">
            ✕
          </button>
        </div>

        {(space.kind === "property" || space.kind === "railroad" || space.kind === "utility" || space.kind === "location") ? (
          <div className="mt-2">
            <DeedCard
              board={board}
              space={space}
              ownerName={owner?.name}
              mortgaged={mortgaged}
              level={level}
            />
          </div>
        ) : (
          <>
            {img && <img src={img} alt={space.name} className="mx-auto h-40 w-40 object-contain" draggable={false} />}
          </>
        )}

        {space.kind === "location" && (
          <div className="mt-3 text-sm leading-relaxed text-[var(--text)]">
            {wildPool && wildPool.length > 0 && (
              <>
                <p className="mt-2 font-bold">Todavía se pueden capturar aquí:</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {wildPool.map((w) => {
                    const wImg = pokemonImage(w.dex);
                    return (
                      <span key={w.dex} className="flex flex-col items-center text-xs font-bold">
                        {wImg && <img src={wImg} alt="" className="h-12 w-12 object-contain" draggable={false} />}
                        {w.name}
                      </span>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
        {groupMates.length > 1 && board.mode === "classic" && (
          <p className="mt-3 text-sm text-[var(--dim)]">
            Grupo: {groupMates.map((s) => `${s.name}${state.owners[String(s.index)] ? ` (${state.seats.find((x) => x.id === state.owners[String(s.index)])?.name})` : ""}`).join(" · ")}
          </p>
        )}
        {level > 0 && (
          <p className="mt-2 text-sm font-bold text-[var(--text)]">
            Construcciones: {level === 5 ? board.hotelName : `${level} ${board.houseName}(s)`}
          </p>
        )}

        {mine && !viewOnly && (
          <div className="mt-4 flex flex-wrap gap-2">
            {board.mode === "classic" && space.kind === "property" && space.group && ownsGroup(state, mine.id, space.group) && level < 5 && !mortgaged && (
              <button type="button" disabled={busy} onClick={() => onAct(mine.id, { type: "build", space: space.index })} className="rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-white disabled:opacity-50">
                Construir (₽{space.houseCost})
              </button>
            )}
            {board.mode === "classic" && level > 0 && (
              <button type="button" disabled={busy} onClick={() => onAct(mine.id, { type: "sellBuilding", space: space.index })} className="rounded-xl border-2 border-[var(--accent2)] px-4 py-2.5 font-bold text-[var(--accent2)]">
                Vender construcción
              </button>
            )}
            {board.mode === "classic" && !mortgaged && (
              <button type="button" disabled={busy} onClick={() => onAct(mine.id, { type: "mortgage", space: space.index })} className="rounded-xl border-2 border-[var(--accent2)] px-4 py-2.5 font-bold text-[var(--accent2)]">
                Hipotecar
              </button>
            )}
            {board.mode === "classic" && mortgaged && (
              <button type="button" disabled={busy} onClick={() => onAct(mine.id, { type: "unmortgage", space: space.index })} className="rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-white disabled:opacity-50">
                Levantar hipoteca
              </button>
            )}
            {board.mode === "catch" && space.kind === "location" && (
              <button type="button" disabled={busy} onClick={() => onAct(mine.id, { type: "sellLocation", space: space.index })} className="rounded-xl border-2 border-[var(--accent2)] px-4 py-2.5 font-bold text-[var(--accent2)]">
                Vender al banco (+{space.price})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
