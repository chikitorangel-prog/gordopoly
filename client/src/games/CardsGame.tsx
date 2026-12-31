// Módulo completo de Cartas para Gordopoly Arcade:
// - Submenú propio (Póker Texas Hold'em, Conquián Clásico 40 cartas, Reglas, Editor de Barajas, Modo TV)
// - Compatible con Skins base y Packs Comunitarios (.gordopack.json, ej. Baraja Pokémon)
// - Optimizado para celular (sin scroll excesivo) y pantalla 16:9 Android TV
import { useEffect, useMemo, useState } from "react";
import {
  applyPokerAction,
  canLayOffConquian,
  conquianBotStep,
  conquianDiscard,
  conquianDrawDeck,
  conquianLayOffRevealed,
  conquianMeldCards,
  conquianPassRevealed,
  conquianStealDiscard,
  createConquianState,
  createPokerState,
  evaluatePokerHand,
  findPossibleMelds,
  meldedCount,
  pokerBotStep,
  startPokerHand,
  type ConquianState,
  type PlayingCardData,
  type PokerState,
} from "./cardsEngine";
import {
  downloadGordoPack,
  getAllCardSkins,
  saveCustomCardSkin,
  subscribePacks,
  type CardSkinDef,
} from "../packs";
import { playSfx } from "../audio";
import { Confetti } from "../physical";
import { BoardCards3D } from "./BoardCards3D";
import { GamePlayHUD } from "./GamePlayHUD";
import type { TutorialTopic } from "../Tutorials";
import {
  getBotRoster,
  TokenThumb,
  useSharedProfile,
} from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";
import { GameLobbyShell } from "../GameLobbyShell";
import { TabletopStage3D } from "./TabletopStage3D";
import type { SceneBg } from "../boardTheme";

function PokerChipStack({ amount }: { amount: number }) {
  const chips = [
    { color: "#dc2626", offset: 0 },
    { color: "#2563eb", offset: -4 },
    { color: "#eab308", offset: -8 },
  ];
  return (
    <div className="flex items-center gap-3 rounded-full border-2 border-[#ffcb05]/70 bg-black/60 px-5 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.45)]">
      <div className="relative h-8 w-8 shrink-0" aria-hidden>
        {chips.map((ch, i) => (
          <span
            key={i}
            className="poker-chip-3d absolute left-0 flex h-8 w-8 items-center justify-center text-[10px] font-black text-white"
            style={{ background: ch.color, top: ch.offset }}
          >
            {i === 2 ? "$" : ""}
          </span>
        ))}
      </div>
      <div className="text-left">
        <span className="font-pixel block text-[10px] text-[#ffcb05]">BOTE: ${amount}</span>
      </div>
    </div>
  );
}

function PlayingCardView({
  card,
  skin,
  faceDown = false,
  selected = false,
  highlight = false,
  small = false,
  onClick,
}: {
  card?: PlayingCardData;
  skin: CardSkinDef;
  faceDown?: boolean;
  selected?: boolean;
  highlight?: boolean;
  small?: boolean;
  onClick?: () => void;
}) {
  const sizeCls = small
    ? "h-16 w-12 rounded-lg text-xs"
    : "h-26 w-18 sm:h-30 sm:w-21 rounded-xl text-sm";

  if (faceDown || !card) {
    return (
      <div
        className={`card-3d relative flex shrink-0 items-center justify-center overflow-hidden border-2 ${sizeCls}`}
        style={{
          background: `repeating-linear-gradient(45deg, ${skin.backBg} 0 8px, ${skin.backBg}cc 8px 16px)`,
          borderColor: skin.backPatternColor,
        }}
      >
        <div
          className="flex h-[78%] w-[78%] items-center justify-center rounded-lg border-2 text-lg shadow-inner"
          style={{
            borderColor: skin.backPatternColor,
            background: "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.22), rgba(0,0,0,0.34))",
          }}
        >
          <span className="drop-shadow">{skin.backIcon}</span>
        </div>
      </div>
    );
  }

  const suit = skin.suits.find((s) => s.id === card.suit) ?? skin.suits[0];
  const art = skin.faceArt?.[card.label];
  const isFoil =
    Boolean(art?.imageUrl) ||
    card.label === "A" ||
    card.label === "K" ||
    card.label === "Q" ||
    card.label === "12" ||
    highlight;

  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`card-3d relative flex shrink-0 flex-col justify-between overflow-hidden border-2 p-1.5 text-left ${sizeCls} ${
        isFoil ? "card-foil" : ""
      } ${selected ? "card-3d-selected ring-4 ring-[#ffcb05]" : ""} ${
        highlight && !selected ? "ring-2 ring-emerald-400 pulse-glow-gold" : ""
      } ${onClick ? "card-3d-interactive cursor-pointer" : "cursor-default"}`}
      style={{
        background: `linear-gradient(155deg, #ffffff 0%, ${suit.bgTint || skin.cardBg} 58%, ${suit.bgTint || skin.cardBg} 100%)`,
        borderColor: selected ? "#ffcb05" : skin.cardBorder,
        color: suit.color,
      }}
    >
      {/* Marco interior grabado estilo naipe de colección */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[3px] rounded-[7px] border border-current/20"
      />
      <div className="relative z-10 flex items-center justify-between leading-none font-extrabold">
        <span className="font-display">{card.label}</span>
        <span className="text-[11px]">{suit.symbol}</span>
      </div>
      <div className="relative z-10 flex flex-1 items-center justify-center overflow-hidden">
        {art?.imageUrl ? (
          <img
            src={art.imageUrl}
            alt={art.label ?? card.label}
            className={
              small
                ? "h-8 w-8 object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.3)]"
                : "h-12 w-12 sm:h-14 sm:w-14 object-contain drop-shadow-[0_5px_6px_rgba(0,0,0,0.34)]"
            }
            draggable={false}
          />
        ) : (
          <span className={small ? "text-xl drop-shadow-xs" : "text-3xl drop-shadow-sm"}>
            {art?.emoji ?? suit.symbol}
          </span>
        )}
      </div>
      <div className="relative z-10 flex items-center justify-between leading-none font-extrabold opacity-85">
        <span className="max-w-[70%] truncate text-[9px]">{art?.label ?? ""}</span>
        <span className="font-display text-[11px]">{card.label}</span>
      </div>
    </button>
  );
}

// ---------- Editor de Barajas personalizado ----------
function CardDeckEditor({
  initialSkin,
  onSave,
  onBack,
}: {
  initialSkin: CardSkinDef;
  onSave: (skin: CardSkinDef) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<CardSkinDef>(() => ({
    ...JSON.parse(JSON.stringify(initialSkin)),
    id: initialSkin.isCustom ? initialSkin.id : `deck_${Date.now().toString(36).slice(-4)}`,
    name: initialSkin.isCustom ? initialSkin.name : `${initialSkin.name} Custom`,
    isCustom: true,
  }));
  const [msg, setMsg] = useState("");

  const previewCards: PlayingCardData[] = [
    { id: "p1", suit: "spades", rank: 14, label: "A" },
    { id: "p2", suit: "hearts", rank: 13, label: "K" },
    { id: "p3", suit: "diamonds", rank: 12, label: "Q" },
    { id: "p4", suit: "clubs", rank: 11, label: "J" },
  ];

  const handleSave = () => {
    saveCustomCardSkin(draft);
    onSave(draft);
    setMsg("✅ Baraja guardada y activada.");
  };

  const handleExport = () => {
    downloadGordoPack({
      format: "gordopack",
      version: 1,
      id: `pack_${draft.id}`,
      name: draft.name,
      author: draft.author || "Comunidad Gordopoly",
      description: `Baraja personalizada para Póker y Conquián: ${draft.name}.`,
      icon: draft.backIcon || "🃏",
      accentColor: draft.cardBorder,
      tags: ["cartas"],
      cardSkins: [draft],
    });
    setMsg("📦 Archivo .gordopack.json descargado.");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#ffcb05]/50 bg-[#10192e] p-4 text-white">
        <div>
          <p className="font-pixel text-[9px] text-[#ffcb05]">EDITOR DE BARAJAS</p>
          <h2 className="font-display text-2xl font-extrabold">🎨 Personalizar Cartas</h2>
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
            💾 Guardar baraja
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

      {/* Vista previa en vivo sobre el tapete */}
      <div
        className="flex flex-wrap items-center justify-center gap-3 rounded-3xl border-4 border-amber-900/60 p-6 shadow-inner"
        style={{ background: `radial-gradient(circle, ${draft.feltColor}, ${draft.feltAccent})` }}
      >
        <PlayingCardView skin={draft} faceDown />
        {previewCards.map((c) => (
          <PlayingCardView key={c.id} card={c} skin={draft} />
        ))}
      </div>

      <div className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-extrabold text-[var(--dim)]">Nombre de la baraja</span>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
        <label className="block">
          <span className="text-xs font-extrabold text-[var(--dim)]">Ícono del reverso (emoji o símbolo)</span>
          <input
            value={draft.backIcon}
            maxLength={4}
            onChange={(e) => setDraft({ ...draft, backIcon: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          {(
            [
              ["feltColor", "Tapete"],
              ["cardBg", "Fondo carta"],
              ["cardBorder", "Borde carta"],
              ["backBg", "Reverso"],
              ["backPatternColor", "Detalle reverso"],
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
          <p className="mb-2 text-xs font-extrabold text-[var(--dim)]">Los 4 palos de la baraja:</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {draft.suits.map((suit, idx) => (
              <div
                key={suit.id}
                className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-2"
              >
                <input
                  type="color"
                  value={suit.color}
                  onChange={(e) => {
                    const suits = [...draft.suits] as CardSkinDef["suits"];
                    suits[idx] = { ...suit, color: e.target.value };
                    setDraft({ ...draft, suits });
                  }}
                  className="h-8 w-8 shrink-0 cursor-pointer rounded"
                />
                <input
                  value={suit.symbol}
                  maxLength={3}
                  onChange={(e) => {
                    const suits = [...draft.suits] as CardSkinDef["suits"];
                    suits[idx] = { ...suit, symbol: e.target.value };
                    setDraft({ ...draft, suits });
                  }}
                  className="w-12 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-center text-sm font-bold text-[var(--text)]"
                />
                <input
                  value={suit.name}
                  onChange={(e) => {
                    const suits = [...draft.suits] as CardSkinDef["suits"];
                    suits[idx] = { ...suit, name: e.target.value };
                    setDraft({ ...draft, suits });
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Componente principal de Cartas ----------
export function CardsGame({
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
  const [skins, setSkins] = useState<CardSkinDef[]>(() => getAllCardSkins());
  useEffect(() => subscribePacks(() => setSkins(getAllCardSkins())), []);

  const [view, setView] = useState<"submenu" | "poker" | "conquian" | "editor" | "rules">("submenu");
  const [tvMode, setTvMode] = useState(false);
  const [sceneBg, setSceneBg] = useState<SceneBg>("stadium");
  const [skinId, setSkinId] = useState<string>(skins[0]?.id ?? "classic_casino");
  const [playerCount, setPlayerCount] = useState(4);
  const bots = useMemo(() => getBotRoster(skinId.includes("pokemon") || profile.tokenDex > 0), [skinId, profile.tokenDex]);

  const [poker, setPoker] = useState<PokerState | null>(null);
  const [conquian, setConquian] = useState<ConquianState | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const activeSkin = useMemo(
    () => skins.find((s) => s.id === skinId) ?? skins[0]!,
    [skins, skinId],
  );

  // Bots automáticos en Póker
  useEffect(() => {
    if (view !== "poker" || !poker || poker.street === "showdown") return;
    const actor = poker.players[poker.turnIdx];
    if (!actor?.isBot) return;
    const t = setTimeout(() => {
      if (sfxOn) playSfx("card");
      setPoker((cur) => (cur ? pokerBotStep(cur) : cur));
    }, 850);
    return () => clearTimeout(t);
  }, [view, poker, sfxOn]);

  // Bots automáticos en Conquián
  useEffect(() => {
    if (view !== "conquian" || !conquian || conquian.step === "finished") return;
    const actor = conquian.players[conquian.turnIdx];
    if (!actor?.isBot) return;
    const t = setTimeout(() => {
      if (sfxOn) playSfx("card");
      setConquian((cur) => (cur ? conquianBotStep(cur) : cur));
    }, 900);
    return () => clearTimeout(t);
  }, [view, conquian, sfxOn]);

  // Atajo Esc para salir de TV
  useEffect(() => {
    if (!tvMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") setTvMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tvMode]);

  const startPoker = () => {
    const pkSkin = skins.find((s) => s.id === skinId) ?? skins[0]!;
    setSkinId(pkSkin.id);
    setPoker(createPokerState(playerCount, profile.name, 1000));
    if (sfxOn) playSfx("card");
    setView("poker");
  };

  const startConquian = () => {
    if (skinId === "classic_casino") {
      const preferred = skins.find((s) => s.id === "pokemon_conquian_kanto") ?? skins.find((s) => s.id === "spanish_classic");
      if (preferred) setSkinId(preferred.id);
    }
    setConquian(createConquianState(Math.min(3, Math.max(2, playerCount)), profile.name));
    setSelectedIds(new Set());
    if (sfxOn) playSfx("card");
    setView("conquian");
  };

  // ---------- SUBMENÚ UNIFICADO DE CARTAS 3D ----------
  if (view === "submenu") {
    return (
      <GameLobbyShell
        badge="SUBMENÚ · SALÓN DE CARTAS 3D"
        title="🃏 Cartas 3D · Póker y Conquián"
        subtitle="Mesa 3D de casino con cartas holográficas, pilas de fichas y tu figura 3D animada. Juega Póker Texas Hold'em o Conquián Mexicano de 40 cartas."
        accentColor="#f59e0b"
        sceneBg={sceneBg}
        onSceneBg={setSceneBg}
        profile={profile}
        onProfileChange={setProfile}
        onBackToHub={onBackToHub}
        onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("poker") : undefined}
        onOpenPacks={onOpenPacks}
        extraActions={
          <button
            type="button"
            onClick={() => setView("rules")}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3.5 py-2 text-xs font-extrabold text-white"
          >
            📖 Reglas
          </button>
        }
        stage3D={
          <TabletopStage3D
            kind="cards"
            feltColor={activeSkin.feltColor}
            accentColor="#ffcb05"
            tokenDex={profile.tokenDex}
            sceneBg={sceneBg}
            title={activeSkin.name}
            className="aspect-[16/9]"
          />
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
              <span className="text-[11px] font-extrabold text-slate-300">Jugadores en mesa</span>
              <select
                value={playerCount}
                onChange={(e) => setPlayerCount(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-white"
              >
                <option value={2}>2 jugadores (1 vs 1)</option>
                <option value={3}>3 jugadores</option>
                <option value={4}>4 jugadores (Póker)</option>
                <option value={5}>5 jugadores (Póker)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Baraja / Skin ({skins.length})</span>
              <select
                value={activeSkin.id}
                onChange={(e) => setSkinId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-[#ffcb05]"
              >
                {skins.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.backIcon} {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
        modesSection={
          <div className="grid gap-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={startPoker}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#ef4444] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#dc2626] px-4 py-1.5 font-pixel text-[9px]">MODO 01 · CASINO</div>
              <div className="p-4">
                <h2 className="font-display text-2xl font-extrabold text-[#fecaca]">♠️ Póker Hold'em</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Ciegas, Flop, Turn, River y Showdown con evaluador oficial de manos, apuestas, All-In y bots.
                </p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">JUGAR PÓKER ▶</span>
              </div>
            </button>

            <button
              type="button"
              onClick={startConquian}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#f59e0b] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#d97706] px-4 py-1.5 font-pixel text-[9px]">MODO 02 · CLÁSICO 40</div>
              <div className="p-4">
                <h2 className="font-display text-2xl font-extrabold text-[#fde68a]">🎴 Conquián Mexicano</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Baraja de 40 cartas (1–7, 10–12). Forma tercias y corridas, pega cartas y gana bajando tus 9 cartas.
                </p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">JUGAR CONQUIÁN ▶</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("editor")}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#38bdf8] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#0284c7] px-4 py-1.5 font-pixel text-[9px]">CREAR BARAJA</div>
              <div className="p-4">
                <h2 className="font-display text-2xl font-extrabold text-[#bae6fd]">🎨 Editor de Cartas</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Cambia palos, colores, tapete y reverso para crear tus propias barajas y exportarlas en <code>.gordopack.json</code>.
                </p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#38bdf8]">EDITAR BARAJA ▶</span>
              </div>
            </button>
          </div>
        }
      />
    );
  }

  if (view === "editor") {
    return (
      <CardDeckEditor
        initialSkin={activeSkin}
        onSave={(s) => {
          setSkins(getAllCardSkins());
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
          <h2 className="font-display text-2xl font-extrabold text-[var(--text)]">📖 Reglas de Cartas</h2>
          <button
            type="button"
            onClick={() => setView("submenu")}
            className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-extrabold text-[var(--text)]"
          >
            ← Volver
          </button>
        </div>
        <div className="space-y-3 text-sm text-[var(--text)]">
          <h3 className="font-display text-lg font-extrabold text-[var(--accent)]">♠️ Póker Texas Hold'em</h3>
          <p>
            Cada jugador recibe 2 cartas privadas y se reparten hasta 5 cartas comunitarias (Flop 3, Turn 1, River 1). Forma la mejor mano de 5 cartas (de Escalera Real hasta Carta Alta) apostando, igualando, subiendo o yendo All-In.
          </p>
          <h3 className="font-display text-lg font-extrabold text-amber-600">🎴 Conquián Clásico Mexicano</h3>
          <p>
            Se juega con baraja de 40 cartas (del 1 al 7 y 10, 11, 12 — sin ochos ni nueves, por lo que el 7 conecta directo con el 10). Cada jugador recibe 8 cartas. En tu turno volteas una carta del mazo (o tomas el último descarte si te sirve para bajar):
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Tercia:</strong> 3 o 4 cartas del mismo número y palos distintos.</li>
            <li><strong>Corrida:</strong> 3 o más cartas consecutivas del mismo palo (ej. 6-7-10 o 10-11-12).</li>
            <li><strong>Pegar:</strong> agrega la carta volteada a una jugada que ya tengas bajada.</li>
            <li><strong>Victoria:</strong> gana quien logre bajar exactamente <strong>9 cartas</strong> sobre la mesa.</li>
          </ul>
        </div>
      </div>
    );
  }

  // ---------- MESA DE PÓKER TEXAS HOLD'EM ----------
  if (view === "poker" && poker) {
    const human = poker.players[0]!;
    const activePlayer = poker.players[poker.turnIdx];
    const isMyTurn = poker.street !== "showdown" && activePlayer?.id === human.id && !human.folded && !human.allIn;
    const toCall = Math.max(0, poker.currentBet - human.bet);
    const myEval = evaluatePokerHand([...human.hand, ...poker.community]);

    return (
      <>
        {poker.winnerIds.includes(human.id) && poker.street === "showdown" && <Confetti />}
        <GamePlayHUD
          backLabel="Cartas"
          onBack={() => { setTvMode(false); setView("submenu"); }}
          statusPill={`♠️ Mano #${poker.round} · Bote $${poker.pot} · ${poker.street.toUpperCase()}`}
          sceneBg={sceneBg}
          onSceneBg={setSceneBg}
          skinOptions={skins.map((s) => ({ id: s.id, label: `${s.backIcon} ${s.name}` }))}
          activeSkinId={activeSkin.id}
          onSkinChange={setSkinId}
          onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("poker") : undefined}
          tvMode={tvMode}
          onToggleTv={() => setTvMode((v) => !v)}
          accentBg={activeSkin.feltAccent}
          stage3D={
            <BoardCards3D
              mode="poker"
              state={poker}
              deck={activeSkin}
              sceneBg={sceneBg}
              playerTokens={[
                profile.tokenDex,
                ...poker.players.slice(1).map((_p, i) => bots[i % bots.length]!.tokenDex),
              ]}
              className="h-full w-full"
            />
          }
          stageOverlay={
            poker.winSummary ? (
              <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex justify-center">
                <div className="event-pop rounded-xl border-2 border-[#ffcb05] bg-[#10192e]/95 px-4 py-1.5 text-center font-display text-sm font-extrabold text-[#ffcb05] shadow-xl sm:text-base">
                  {poker.winSummary}
                </div>
              </div>
            ) : undefined
          }
          bottomDock={
            tvMode ? undefined : (
              <div className="space-y-2">
                {/* Rivales + Bote en una sola fila compacta */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {poker.players.slice(1).map((p, idx) => {
                    const meta = bots[idx % bots.length]!;
                    const isTurn = poker.street !== "showdown" && activePlayer?.id === p.id;
                    const isWin = poker.winnerIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1 ${
                          p.folded
                            ? "border-white/10 bg-black/25 opacity-45"
                            : isWin
                              ? "border-[#ffcb05] bg-amber-500/25"
                              : isTurn
                                ? "border-[#38bdf8] bg-white/15"
                                : "border-white/10 bg-[#10192e]"
                        }`}
                      >
                        <TrainerAvatar trainerId={meta.trainerId} size={22} />
                        <TokenThumb dex={meta.tokenDex} size={14} />
                        <div className="leading-tight">
                          <p className="max-w-[58px] truncate text-[10px] font-extrabold">{meta.name}</p>
                          <p className="text-[9px] font-bold text-[#ffcb05]">
                            ${p.chips}{p.lastAction ? ` · ${p.lastAction}` : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div className="ml-auto shrink-0">
                    <PokerChipStack amount={poker.pot} />
                  </div>
                </div>

                {/* Tu mano + tu stack/jugada en 1 fila */}
                <div className="flex items-center justify-center gap-2.5">
                  <div className="flex gap-1.5">
                    {human.hand.map((c) => (
                      <PlayingCardView
                        key={c.id}
                        card={c}
                        skin={activeSkin}
                        small
                        highlight={poker.winnerIds.includes(human.id)}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#10192e] px-2.5 py-1.5 text-left">
                    <TrainerAvatar trainerId={profile.trainerId} size={30} ringColor="#ffcb05" />
                    <div className="leading-tight">
                      <p className="text-xs font-extrabold">{human.name} · <span className="text-[#ffcb05]">${human.chips}</span></p>
                      <p className="text-[11px] font-bold text-emerald-300">✨ {myEval.name}</p>
                    </div>
                  </div>
                </div>

                {/* Controles de apuesta en zona de pulgar */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {poker.street === "showdown" ? (
                    poker.matchWinnerId ? (
                      <button
                        type="button"
                        onClick={startPoker}
                        className="retro-btn w-full rounded-xl border-2 border-[#ffcb05] bg-[#e3350d] py-2 font-display text-base font-extrabold text-white"
                      >
                        🔄 Nueva partida de Póker
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (sfxOn) playSfx("card");
                          setPoker((cur) => (cur ? startPokerHand(cur) : cur));
                        }}
                        className="retro-btn w-full rounded-xl border-2 border-[#ffcb05] bg-[#16a34a] py-2 font-display text-base font-extrabold text-white"
                      >
                        ▶ Repartir siguiente mano
                      </button>
                    )
                  ) : isMyTurn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPoker(applyPokerAction(poker, toCall === 0 ? "check" : "call"))}
                        className="retro-btn flex-1 rounded-xl border border-emerald-300 bg-[#16a34a] px-2.5 py-2 text-xs font-extrabold text-white"
                      >
                        {toCall === 0 ? "✓ Pasar" : `✓ $${Math.min(toCall, human.chips)}`}
                      </button>
                      {human.chips > toCall && (
                        <button
                          type="button"
                          onClick={() => setPoker(applyPokerAction(poker, "raise", poker.minRaise * 2))}
                          className="retro-btn flex-1 rounded-xl border border-[#ffcb05] bg-[#d97706] px-2.5 py-2 text-xs font-extrabold text-white"
                        >
                          ⬆ +${poker.minRaise * 2}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPoker(applyPokerAction(poker, "allin"))}
                        className="retro-btn rounded-xl border border-purple-300 bg-[#7e22ce] px-2.5 py-2 text-xs font-extrabold text-white"
                      >
                        🔥 All-In
                      </button>
                      <button
                        type="button"
                        onClick={() => setPoker(applyPokerAction(poker, "fold"))}
                        className="retro-btn rounded-xl border border-red-300 bg-[#b91c1c] px-2.5 py-2 text-xs font-extrabold text-white"
                      >
                        ✕ Salir
                      </button>
                    </>
                  ) : (
                    <p className="text-[11px] font-bold text-slate-300">Turno de {activePlayer?.name}…</p>
                  )}
                </div>
              </div>
            )
          }
        />
      </>
    );
  }

  // ---------- MESA DE CONQUIÁN CLÁSICO MEXICANO ----------
  if (view === "conquian" && conquian) {
    const human = conquian.players[0]!;
    const actor = conquian.players[conquian.turnIdx]!;
    const isMyTurn = conquian.step !== "finished" && actor.id === human.id;
    const topDiscard = conquian.discard[conquian.discard.length - 1];

    const availableMelds =
      isMyTurn && conquian.step === "decide"
        ? findPossibleMelds([
            ...human.hand,
            ...(conquian.revealedCard ? [conquian.revealedCard] : []),
          ])
        : [];

    const layOffTargets =
      isMyTurn && conquian.step === "decide" && conquian.revealedCard
        ? human.melds.filter((m) => canLayOffConquian(conquian.revealedCard!, m))
        : [];

    const canSteal =
      isMyTurn &&
      conquian.step === "draw" &&
      Boolean(topDiscard) &&
      (findPossibleMelds([...human.hand, topDiscard!], topDiscard!.id).length > 0 ||
        human.melds.some((m) => canLayOffConquian(topDiscard!, m)));

    const toggleCard = (id: string) => {
      if (isMyTurn && conquian.step === "discard") {
        if (sfxOn) playSfx("card");
        setConquian(conquianDiscard(conquian, id));
        setSelectedIds(new Set());
        return;
      }
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    };

    return (
      <>
        {conquian.winnerId === human.id && conquian.step === "finished" && <Confetti />}
        <GamePlayHUD
          backLabel="Cartas"
          onBack={() => { setTvMode(false); setView("submenu"); }}
          statusPill={`🎴 Conquián · Mazo ${conquian.deck.length} · Bajadas ${meldedCount(human)}/9`}
          sceneBg={sceneBg}
          onSceneBg={setSceneBg}
          skinOptions={skins.map((s) => ({ id: s.id, label: `${s.backIcon} ${s.name}` }))}
          activeSkinId={activeSkin.id}
          onSkinChange={setSkinId}
          onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("conquian") : undefined}
          tvMode={tvMode}
          onToggleTv={() => setTvMode((v) => !v)}
          accentBg={activeSkin.feltAccent}
          stage3D={
            <BoardCards3D
              mode="conquian"
              state={conquian}
              deck={activeSkin}
              sceneBg={sceneBg}
              playerTokens={[
                profile.tokenDex,
                ...conquian.players.slice(1).map((_p, i) => bots[i % bots.length]!.tokenDex),
              ]}
              className="h-full w-full"
            />
          }
          stageOverlay={
            <div className="pointer-events-none absolute inset-x-3 bottom-2 flex flex-col items-center gap-1">
              {conquian.winReason && (
                <div className="event-pop rounded-xl border-2 border-[#ffcb05] bg-[#10192e]/95 px-4 py-1.5 text-center font-display text-base font-extrabold text-[#ffcb05] shadow-xl">
                  {conquian.winReason}
                </div>
              )}
              <span className="rounded-xl bg-black/70 px-3 py-1 text-[11px] font-bold text-slate-200 backdrop-blur-xs">
                {conquian.log[0]}
              </span>
            </div>
          }
          bottomDock={
            tvMode ? undefined : (
              <div className="space-y-1.5">
                {/* Rivales + Carta Revelada/Descarte compacta en 1 fila */}
                <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
                  <div className="flex items-center gap-1.5">
                    {conquian.players.slice(1).map((p) => (
                      <div
                        key={p.id}
                        className={`shrink-0 rounded-xl border px-2.5 py-1 text-[10px] font-extrabold ${
                          actor.id === p.id ? "border-[#ffcb05] bg-white/15" : "border-white/10 bg-[#10192e]"
                        }`}
                      >
                        {p.name}: <span className="text-[#ffcb05]">{meldedCount(p)}/9</span> · 🃏{p.hand.length}
                      </div>
                    ))}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-extrabold">
                    {conquian.revealedCard && (
                      <button
                        type="button"
                        onClick={() => toggleCard(conquian.revealedCard!.id)}
                        className={`rounded-lg border px-2 py-1 ${
                          selectedIds.has(conquian.revealedCard.id)
                            ? "border-[#ffcb05] bg-[#ffcb05] text-[#10192e]"
                            : "border-[#ffcb05]/70 bg-amber-500/20 text-[#ffcb05]"
                        }`}
                      >
                        ★ En juego: {conquian.revealedCard.label}
                      </button>
                    )}
                    {topDiscard && (
                      <span className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-slate-200">
                        Descarte: {topDiscard.label}
                      </span>
                    )}
                  </div>
                </div>

                {/* Mano del jugador horizontal desplazable */}
                <div className="flex items-center gap-1.5 overflow-x-auto py-1 sm:justify-center">
                  {human.hand.map((c) => (
                    <div key={c.id} className="shrink-0">
                      <PlayingCardView
                        card={c}
                        skin={activeSkin}
                        small
                        selected={selectedIds.has(c.id)}
                        onClick={isMyTurn ? () => toggleCard(c.id) : undefined}
                      />
                    </div>
                  ))}
                </div>

                {/* Botones de acción en zona de pulgar */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {conquian.step === "finished" ? (
                    <button
                      type="button"
                      onClick={startConquian}
                      className="retro-btn w-full rounded-xl border-2 border-[#ffcb05] bg-[#16a34a] py-2 font-display text-base font-extrabold text-white"
                    >
                      🔄 Jugar otra mano de Conquián
                    </button>
                  ) : isMyTurn && conquian.step === "draw" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (sfxOn) playSfx("card");
                          setConquian(conquianDrawDeck(conquian));
                        }}
                        className="retro-btn flex-1 rounded-xl border border-[#ffcb05] bg-[#e3350d] px-3 py-2 text-xs font-extrabold text-white"
                      >
                        🃏 Robar del mazo
                      </button>
                      {canSteal && topDiscard && (
                        <button
                          type="button"
                          onClick={() => setConquian(conquianStealDiscard(conquian))}
                          className="retro-btn flex-1 rounded-xl border border-emerald-300 bg-[#16a34a] px-3 py-2 text-xs font-extrabold text-white"
                        >
                          🔥 Tomar {topDiscard.label}
                        </button>
                      )}
                    </>
                  ) : isMyTurn && conquian.step === "decide" ? (
                    <>
                      {availableMelds.slice(0, 2).map((meld, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (sfxOn) playSfx("buy");
                            setConquian(conquianMeldCards(conquian, meld.map((c) => c.id)));
                            setSelectedIds(new Set());
                          }}
                          className="retro-btn rounded-xl border border-emerald-300 bg-[#16a34a] px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                        >
                          ✨ Bajar {meld.map((c) => c.label).join("-")}
                        </button>
                      ))}
                      {layOffTargets.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (sfxOn) playSfx("buy");
                            setConquian(conquianLayOffRevealed(conquian, m.id));
                          }}
                          className="retro-btn rounded-xl border border-[#38bdf8] bg-[#0284c7] px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                        >
                          📌 Pegar {conquian.revealedCard?.label}
                        </button>
                      ))}
                      {selectedIds.size >= 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setConquian(conquianMeldCards(conquian, [...selectedIds]));
                            setSelectedIds(new Set());
                          }}
                          className="retro-btn rounded-xl border border-[#ffcb05] bg-[#d97706] px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                        >
                          ✓ Bajar ({selectedIds.size})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (sfxOn) playSfx("card");
                          setConquian(conquianPassRevealed(conquian));
                          setSelectedIds(new Set());
                        }}
                        className="retro-btn rounded-xl border border-white/25 bg-[#1e2948] px-3 py-1.5 text-[11px] font-extrabold text-white"
                      >
                        ⏭ Pasar
                      </button>
                    </>
                  ) : isMyTurn && conquian.step === "discard" ? (
                    <p className="rounded-full border border-[#ffcb05] bg-[#ffcb05]/20 px-3 py-1 text-[11px] font-extrabold text-[#ffcb05]">
                      👆 Toca una carta para descartar
                    </p>
                  ) : (
                    <p className="text-[11px] font-bold text-slate-300">Turno de {actor.name}…</p>
                  )}
                </div>
              </div>
            )
          }
        />
      </>
    );
  }

  return null;
}
