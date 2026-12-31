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
import type { TutorialTopic } from "../Tutorials";
import {
  getBotRoster,
  PlayerIdentityStrip,
  TokenThumb,
  useSharedProfile,
} from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";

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

  // ---------- SUBMENÚ DE CARTAS ----------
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
                onClick={() => onOpenTutorial("poker")}
                className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#0c2d48] px-3.5 py-2 text-xs font-extrabold text-[#7dd3fc]"
              >
                🎓 Tutorial Cartas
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

        {/* Hero Cartas */}
        <section className="relative overflow-hidden rounded-[2rem] border-4 border-[#ef4444] bg-gradient-to-br from-[#0e2d24] via-[#10192e] to-[#2b1025] p-6 text-white shadow-[0_10px_0_#070b16]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-pixel text-[10px] tracking-widest text-[#fca5a5]">SALÓN DE CARTAS</p>
              <h1 className="font-display mt-1 text-4xl font-black text-[#ffcb05]">🃏 GordoCards</h1>
              <p className="mt-1 max-w-lg text-sm font-semibold text-slate-200">
                Elige entre <strong>Póker Texas Hold'em</strong> o <strong>Conquián Clásico Mexicano</strong>. Personaliza tus barajas o carga packs comunitarios al instante.
              </p>
            </div>
            <div className="flex gap-2">
              <PlayingCardView card={{ id: "h1", suit: "spades", rank: 14, label: "A" }} skin={activeSkin} small />
              <PlayingCardView card={{ id: "h2", suit: "hearts", rank: 13, label: "K" }} skin={activeSkin} small />
              <PlayingCardView skin={activeSkin} faceDown small />
            </div>
          </div>

          <div className="mt-4">
            <PlayerIdentityStrip profile={profile} onChange={setProfile} />
          </div>

          {/* Configuración rápida */}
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
        </section>

        {/* Modos de Juego + Editor */}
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
      </div>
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
      <div className={tvMode ? "fixed inset-0 z-50 flex flex-col bg-[#071612] p-4 text-white" : "mx-auto max-w-5xl space-y-3 pb-10"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setTvMode(false); setView("submenu"); }}
              className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              ← Menú Cartas
            </button>
            <span className="font-display text-lg font-extrabold text-[var(--text)]">
              {tvMode ? "" : `♠️ Póker · Mano #${poker.round}`}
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
                  {s.backIcon} {s.name}
                </option>
              ))}
            </select>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => onOpenTutorial("poker")}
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

        {/* Tapete principal 3D de casino con riel de madera y foco cenital */}
        {poker.winnerIds.includes(human.id) && poker.street === "showdown" && <Confetti />}
        <div
          className="table-stage-3d wood-rail-3d relative flex flex-1 flex-col justify-between overflow-hidden rounded-[2rem] p-4 text-white sm:p-6"
          style={{
            background: `radial-gradient(ellipse at 50% 38%, ${activeSkin.feltColor} 0%, ${activeSkin.feltAccent} 78%, #070f10 100%)`,
            minHeight: tvMode ? "calc(100vh - 96px)" : "490px",
          }}
        >
          {/* Rivales arriba con Avatar y Ficha */}
          <div className="flex flex-wrap justify-center gap-2.5">
            {poker.players.slice(1).map((p, idx) => {
              const meta = bots[idx % bots.length]!;
              const isTurn = poker.street !== "showdown" && activePlayer?.id === p.id;
              const isWin = poker.winnerIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex flex-col items-center rounded-2xl border-2 px-3 py-2 backdrop-blur-xs transition ${
                    p.folded
                      ? "border-white/10 bg-black/25 opacity-45"
                      : isWin
                        ? "border-[#ffcb05] bg-amber-500/25 shadow-[0_0_20px_rgba(255,203,5,0.4)]"
                        : isTurn
                          ? "border-[#38bdf8] bg-black/55 scale-105"
                          : "border-white/15 bg-black/40"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    <TrainerAvatar trainerId={meta.trainerId} size={24} />
                    <TokenThumb dex={meta.tokenDex} size={20} />
                    <span>{meta.name}</span>
                    <span className="rounded-full bg-[#ffcb05] px-2 py-0.5 text-[10px] text-[#1b2a4a]">
                      ${p.chips}
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    {p.hand.map((c) => (
                      <PlayingCardView
                        key={c.id}
                        card={c}
                        skin={activeSkin}
                        faceDown={poker.street !== "showdown" || p.folded}
                        small
                      />
                    ))}
                  </div>
                  {p.lastAction && (
                    <span className="mt-1 text-[10px] font-bold text-[#7dd3fc]">{p.lastAction}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Centro: Bote 3D con fichas apiladas + 5 Cartas Comunitarias */}
          <div className="my-4 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <PokerChipStack amount={poker.pot} />
              <span className="rounded-full border border-white/20 bg-black/50 px-3.5 py-1.5 font-pixel text-[9px] uppercase text-[#7dd3fc]">
                {poker.street}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {[0, 1, 2, 3, 4].map((slot) => {
                const c = poker.community[slot];
                return c ? (
                  <PlayingCardView key={c.id} card={c} skin={activeSkin} />
                ) : (
                  <div
                    key={slot}
                    className="h-24 w-16 sm:h-28 sm:w-20 rounded-xl border-2 border-dashed border-white/20 bg-black/15"
                  />
                );
              })}
            </div>

            {poker.winSummary && (
              <div className="event-pop rounded-2xl border-2 border-[#ffcb05] bg-[#10192e]/95 px-5 py-2.5 text-center font-display text-lg font-extrabold text-[#ffcb05] shadow-xl">
                {poker.winSummary}
              </div>
            )}
          </div>

          {/* Mano del jugador humano (en modo TV se oculta para no revelar en pantalla) */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="flex items-center gap-3">
              <div className="flex gap-2">
                {human.hand.map((c) => (
                  <PlayingCardView
                    key={c.id}
                    card={c}
                    skin={activeSkin}
                    faceDown={tvMode && poker.street !== "showdown"}
                    highlight={poker.winnerIds.includes(human.id)}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2.5 rounded-2xl border border-white/20 bg-black/45 px-3.5 py-2 text-left">
                <div className="relative flex items-center">
                  <TrainerAvatar trainerId={profile.trainerId} size={38} ringColor="#ffcb05" />
                  <span className="-ml-2 mt-4">
                    <TokenThumb dex={profile.tokenDex} size={22} />
                  </span>
                </div>
                <div>
                  <p className="font-display text-base font-extrabold">{human.name}</p>
                  <p className="font-pixel text-[11px] text-[#ffcb05]">${human.chips}</p>
                  {!tvMode && (
                    <p className="mt-0.5 text-xs font-bold text-emerald-300">✨ {myEval.name}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Controles de apuesta */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {poker.street === "showdown" ? (
                poker.matchWinnerId ? (
                  <button
                    type="button"
                    onClick={startPoker}
                    className="retro-btn rounded-2xl border-2 border-[#ffcb05] bg-[#e3350d] px-6 py-2.5 font-display text-lg font-extrabold text-white"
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
                    className="retro-btn rounded-2xl border-2 border-[#ffcb05] bg-[#16a34a] px-6 py-2.5 font-display text-lg font-extrabold text-white"
                  >
                    ▶ Repartir siguiente mano
                  </button>
                )
              ) : isMyTurn ? (
                <>
                  <button
                    type="button"
                    onClick={() => setPoker(applyPokerAction(poker, toCall === 0 ? "check" : "call"))}
                    className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-4 py-2 text-sm font-extrabold text-white"
                  >
                    {toCall === 0 ? "✓ Pasar" : `✓ Igualar $${Math.min(toCall, human.chips)}`}
                  </button>
                  {human.chips > toCall && (
                    <button
                      type="button"
                      onClick={() => setPoker(applyPokerAction(poker, "raise", poker.minRaise * 2))}
                      className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#d97706] px-4 py-2 text-sm font-extrabold text-white"
                    >
                      ⬆ Subir +${poker.minRaise * 2}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPoker(applyPokerAction(poker, "allin"))}
                    className="retro-btn rounded-xl border-2 border-purple-300 bg-[#7e22ce] px-4 py-2 text-sm font-extrabold text-white"
                  >
                    🔥 All-In
                  </button>
                  <button
                    type="button"
                    onClick={() => setPoker(applyPokerAction(poker, "fold"))}
                    className="retro-btn rounded-xl border-2 border-red-300 bg-[#b91c1c] px-4 py-2 text-sm font-extrabold text-white"
                  >
                    ✕ Retirarse
                  </button>
                </>
              ) : (
                <p className="rounded-full bg-black/45 px-4 py-1.5 text-xs font-bold text-white/80">
                  Turno de {activePlayer?.name}…
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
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
      <div className={tvMode ? "fixed inset-0 z-50 flex flex-col bg-[#081a12] p-4 text-white" : "mx-auto max-w-5xl space-y-3 pb-10"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setTvMode(false); setView("submenu"); }}
              className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              ← Menú Cartas
            </button>
            <span className="font-display text-lg font-extrabold text-[var(--text)]">
              {tvMode ? "" : `🎴 Conquián · Mazo: ${conquian.deck.length}`}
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
                  {s.backIcon} {s.name}
                </option>
              ))}
            </select>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => onOpenTutorial("conquian")}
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

        {/* Mesa 3D de Conquián con marco de madera */}
        {conquian.winnerId === human.id && conquian.step === "finished" && <Confetti />}
        <div
          className="table-stage-3d wood-rail-3d relative flex flex-1 flex-col justify-between gap-4 rounded-[2rem] p-4 text-white sm:p-5"
          style={{
            background: `radial-gradient(ellipse at 50% 38%, ${activeSkin.feltColor} 0%, ${activeSkin.feltAccent} 78%, #071014 100%)`,
            minHeight: tvMode ? "calc(100vh - 96px)" : "520px",
          }}
        >
          {/* Rivales y sus jugadas bajadas */}
          <div className="flex flex-wrap justify-center gap-3">
            {conquian.players.slice(1).map((p) => (
              <div
                key={p.id}
                className={`rounded-2xl border-2 px-3 py-2 ${
                  actor.id === p.id ? "border-[#ffcb05] bg-black/55" : "border-white/15 bg-black/35"
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-xs font-extrabold">
                  <span>{p.name}</span>
                  <span className="text-[#ffcb05]">Bajadas: {meldedCount(p)}/9</span>
                </div>
                <p className="text-[10px] text-white/70">En mano: {p.hand.length} cartas</p>
                {p.melds.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {p.melds.map((m) => (
                      <div key={m.id} className="flex -space-x-4">
                        {m.cards.map((c) => (
                          <PlayingCardView key={c.id} card={c} skin={activeSkin} small />
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Centro: Mazo + Carta Volteada + Descarte */}
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  disabled={!isMyTurn || conquian.step !== "draw"}
                  onClick={() => {
                    if (sfxOn) playSfx("card");
                    setConquian(conquianDrawDeck(conquian));
                  }}
                  className={isMyTurn && conquian.step === "draw" ? "ring-4 ring-[#ffcb05] rounded-xl transition hover:scale-105" : ""}
                >
                  <PlayingCardView skin={activeSkin} faceDown />
                </button>
                <span className="text-[11px] font-extrabold text-white/85">Mazo ({conquian.deck.length})</span>
              </div>

              {conquian.revealedCard && (
                <div className="flex flex-col items-center gap-1">
                  <PlayingCardView
                    card={conquian.revealedCard}
                    skin={activeSkin}
                    selected={selectedIds.has(conquian.revealedCard.id)}
                    highlight
                    onClick={() => toggleCard(conquian.revealedCard!.id)}
                  />
                  <span className="rounded-full bg-[#ffcb05] px-2 py-0.5 text-[10px] font-black text-[#1b2a4a]">
                    EN JUEGO
                  </span>
                </div>
              )}

              <div className="flex flex-col items-center gap-1">
                {topDiscard ? (
                  <PlayingCardView
                    card={topDiscard}
                    skin={activeSkin}
                    highlight={canSteal}
                    onClick={canSteal ? () => setConquian(conquianStealDiscard(conquian)) : undefined}
                  />
                ) : (
                  <div className="flex h-24 w-16 sm:h-28 sm:w-20 items-center justify-center rounded-xl border-2 border-dashed border-white/25 text-xs text-white/40">
                    Vacío
                  </div>
                )}
                <span className="text-[11px] font-extrabold text-white/85">Descarte</span>
              </div>
            </div>

            {conquian.winReason && (
              <div className="event-pop rounded-2xl border-2 border-[#ffcb05] bg-[#10192e]/95 px-5 py-2.5 text-center font-display text-xl font-extrabold text-[#ffcb05]">
                {conquian.winReason}
              </div>
            )}

            <p className="rounded-full bg-black/45 px-4 py-1 text-xs font-bold text-slate-200">
              {conquian.log[0]}
            </p>
          </div>

          {/* Jugadas bajadas del jugador + Mano + Controles */}
          <div className="space-y-2.5">
            {human.melds.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-black/25 p-2">
                <span className="font-pixel text-[9px] text-[#ffcb05]">TUS BAJADAS ({meldedCount(human)}/9):</span>
                {human.melds.map((m) => (
                  <div key={m.id} className="flex -space-x-3">
                    {m.cards.map((c) => (
                      <PlayingCardView key={c.id} card={c} skin={activeSkin} small />
                    ))}
                  </div>
                ))}
              </div>
            )}

            {!tvMode && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {human.hand.map((c) => (
                  <PlayingCardView
                    key={c.id}
                    card={c}
                    skin={activeSkin}
                    selected={selectedIds.has(c.id)}
                    onClick={isMyTurn ? () => toggleCard(c.id) : undefined}
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {conquian.step === "finished" ? (
                <button
                  type="button"
                  onClick={startConquian}
                  className="retro-btn rounded-2xl border-2 border-[#ffcb05] bg-[#16a34a] px-6 py-2.5 font-display text-lg font-extrabold text-white"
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
                    className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#e3350d] px-5 py-2 text-sm font-extrabold text-white"
                  >
                    🃏 Sacar carta del mazo
                  </button>
                  {canSteal && topDiscard && (
                    <button
                      type="button"
                      onClick={() => setConquian(conquianStealDiscard(conquian))}
                      className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-4 py-2 text-sm font-extrabold text-white"
                    >
                      🔥 Tomar {topDiscard.label} del descarte
                    </button>
                  )}
                </>
              ) : isMyTurn && conquian.step === "decide" ? (
                <>
                  {availableMelds.slice(0, 3).map((meld, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (sfxOn) playSfx("buy");
                        setConquian(conquianMeldCards(conquian, meld.map((c) => c.id)));
                        setSelectedIds(new Set());
                      }}
                      className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-3.5 py-2 text-xs font-extrabold text-white"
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
                      className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#0284c7] px-3.5 py-2 text-xs font-extrabold text-white"
                    >
                      📌 Pegar {conquian.revealedCard?.label} a {m.cards.map((c) => c.label).join("-")}
                    </button>
                  ))}
                  {selectedIds.size >= 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        setConquian(conquianMeldCards(conquian, [...selectedIds]));
                        setSelectedIds(new Set());
                      }}
                      className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#d97706] px-3.5 py-2 text-xs font-extrabold text-white"
                    >
                      ✓ Bajar selección ({selectedIds.size})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (sfxOn) playSfx("card");
                      setConquian(conquianPassRevealed(conquian));
                      setSelectedIds(new Set());
                    }}
                    className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    ⏭ Pasar carta
                  </button>
                </>
              ) : isMyTurn && conquian.step === "discard" ? (
                <p className="rounded-full border border-[#ffcb05] bg-[#ffcb05]/20 px-4 py-1.5 text-xs font-extrabold text-[#ffcb05]">
                  👆 Toca una carta de tu mano para descartarla y terminar tu turno
                </p>
              ) : (
                <p className="rounded-full bg-black/45 px-4 py-1.5 text-xs font-bold text-white/80">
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
