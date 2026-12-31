// Módulo completo de Lotería Mexicana 3D (Cantor animado + Voz opcional + Frijolitos 3D + Editor + Modo TV)
import { useEffect, useMemo, useState } from "react";
import {
  callNextLoteriaCard,
  checkLoteriaWin,
  claimHumanLoteriaWin,
  createLoteriaState,
  markHumanLoteriaCell,
  type LoteriaPattern,
  type LoteriaState,
} from "./loteriaEngine";
import {
  downloadGordoPack,
  getAllLoteriaDecks,
  saveCustomLoteriaDeck,
  subscribePacks,
  type LoteriaCardDef,
  type LoteriaDeckDef,
} from "../packs";
import type { TutorialTopic } from "../Tutorials";
import { Confetti } from "../physical";
import { playSfx } from "../audio";
import { getBotRoster, TokenThumb, useSharedProfile } from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";
import { GameLobbyShell } from "../GameLobbyShell";
import { TabletopStage3D } from "./TabletopStage3D";
import { BoardLoteria3D } from "./BoardLoteria3D";
import { SCENE_BG_OPTIONS, type SceneBg } from "../boardTheme";

const PATTERN_LABELS: Record<LoteriaPattern, { name: string; desc: string }> = {
  linea: { name: "Línea de 4", desc: "Horizontal, vertical o diagonal" },
  cuatro_esquinas: { name: "4 Esquinas", desc: "Las 4 esquinas de tu tabla" },
  centro: { name: "Centro 2×2", desc: "Las 4 casillas del centro" },
  tabla_llena: { name: "Tabla Llena", desc: "Las 16 cartas completas" },
};

function LoteriaCard3D({
  card,
  big = false,
  marked = false,
  callable = false,
  beanColor = "#78350f",
  beanIcon = "🫘",
  onClick,
}: {
  card: LoteriaCardDef;
  big?: boolean;
  marked?: boolean;
  callable?: boolean;
  beanColor?: string;
  beanIcon?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`card-3d relative flex flex-col justify-between overflow-hidden rounded-xl border-2 p-1.5 text-center ${
        big ? "card-foil h-56 w-40 sm:h-64 sm:w-44" : "h-24 w-full sm:h-28"
      } ${callable && !marked ? "card-3d-interactive ring-2 ring-[#ffcb05] cursor-pointer" : ""} ${
        !onClick ? "cursor-default" : ""
      }`}
      style={{
        background: `linear-gradient(160deg, #fffdf5 0%, ${card.color}18 100%)`,
        borderColor: marked ? "#22c55e" : card.color,
        color: "#1b2a4a",
      }}
    >
      <div className="flex items-center justify-between text-[9px] font-black opacity-75">
        <span>#{card.id}</span>
        <span>✦</span>
      </div>
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        {card.imageUrl ? (
          <img
            src={card.imageUrl}
            alt={card.name}
            className={big ? "h-32 w-32 object-contain drop-shadow-md" : "h-12 w-12 sm:h-14 sm:w-14 object-contain drop-shadow-xs"}
            draggable={false}
          />
        ) : (
          <span className={big ? "text-6xl drop-shadow-md" : "text-3xl"}>{card.emoji}</span>
        )}
      </div>
      <div
        className="rounded-md px-1 py-0.5 text-[10px] font-extrabold leading-tight text-white"
        style={{ background: card.color }}
      >
        <span className={big ? "text-sm block" : "block truncate"}>{card.name}</span>
      </div>

      {/* Frijolito / Ficha 3D cerámica al marcar */}
      {marked && (
        <span
          className="domino-3d pointer-events-none absolute left-1/2 top-1/2 z-20 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#ffcb05] text-xl shadow-xl"
          style={{
            background: `radial-gradient(circle at 35% 30%, #ffffff55, ${beanColor})`,
          }}
        >
          {beanIcon}
        </span>
      )}
    </button>
  );
}

function LoteriaDeckEditor({
  initialDeck,
  onSave,
  onBack,
}: {
  initialDeck: LoteriaDeckDef;
  onSave: (deck: LoteriaDeckDef) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<LoteriaDeckDef>(() => ({
    ...JSON.parse(JSON.stringify(initialDeck)),
    id: initialDeck.isCustom ? initialDeck.id : `loteria_${Date.now().toString(36).slice(-4)}`,
    name: initialDeck.isCustom ? initialDeck.name : `${initialDeck.name} Custom`,
    isCustom: true,
  }));
  const [msg, setMsg] = useState("");

  const updateCard = (id: number, patch: Partial<LoteriaCardDef>) => {
    setDraft((d) => ({
      ...d,
      cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#ffcb05]/50 bg-[#10192e] p-4 text-white">
        <div>
          <p className="font-pixel text-[9px] text-[#ffcb05]">EDITOR DE LOTERÍA</p>
          <h2 className="font-display text-2xl font-extrabold">🎨 Personalizar Cartas de Lotería</h2>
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
                description: `Baraja de Lotería Mexicana (${draft.cards.length} cartas): ${draft.name}.`,
                icon: draft.beanIcon || "🎺",
                accentColor: draft.beanColor,
                tags: ["loteria"],
                loteriaDecks: [draft],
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
              saveCustomLoteriaDeck(draft);
              onSave(draft);
              setMsg("✅ Baraja de Lotería guardada.");
            }}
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

      <div className="grid gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-3">
        <label className="block sm:col-span-2">
          <span className="text-xs font-extrabold text-[var(--dim)]">Nombre de tu Lotería</span>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
        <label className="block">
          <span className="text-xs font-extrabold text-[var(--dim)]">Ícono Frijolito / Ficha</span>
          <input
            value={draft.beanIcon}
            maxLength={3}
            onChange={(e) => setDraft({ ...draft, beanIcon: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
      </div>

      <div className="max-h-[420px] space-y-2 overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
        {draft.cards.map((c) => (
          <div key={c.id} className="grid items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-2 sm:grid-cols-12">
            <span className="font-pixel text-center text-[9px] text-[var(--dim)] sm:col-span-1">#{c.id}</span>
            <input
              value={c.emoji}
              maxLength={3}
              onChange={(e) => updateCard(c.id, { emoji: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1 py-1 text-center text-sm sm:col-span-1"
            />
            <input
              value={c.name}
              onChange={(e) => updateCard(c.id, { name: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)] sm:col-span-3"
            />
            <input
              value={c.verse}
              onChange={(e) => updateCard(c.id, { verse: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)] sm:col-span-4"
            />
            <input
              value={c.imageUrl ?? ""}
              placeholder="URL imagen opcional"
              onChange={(e) => updateCard(c.id, { imageUrl: e.target.value.trim() || undefined })}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)] sm:col-span-3"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoteriaGame({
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
  const [decks, setDecks] = useState<LoteriaDeckDef[]>(() => getAllLoteriaDecks());
  useEffect(() => subscribePacks(() => setDecks(getAllLoteriaDecks())), []);

  const [view, setView] = useState<"submenu" | "play" | "editor">("submenu");
  const [tvMode, setTvMode] = useState(false);
  const [sceneBg, setSceneBg] = useState<SceneBg>("stadium");
  const [deckId, setDeckId] = useState<string>(decks[0]?.id ?? "loteria_mexicana_clasica");
  const [autoSpeedMs, setAutoSpeedMs] = useState<number>(3500); // 0 = manual
  const [voiceOn, setVoiceOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [game, setGame] = useState<LoteriaState | null>(null);

  const activeDeck = useMemo(() => decks.find((d) => d.id === deckId) ?? decks[0]!, [decks, deckId]);

  // Cantor automático
  useEffect(() => {
    if (view !== "play" || !game || game.winnerId || paused || autoSpeedMs <= 0) return;
    if (game.queue.length === 0) return;
    const t = setTimeout(() => {
      if (sfxOn) playSfx("card");
      setGame((cur) => (cur ? callNextLoteriaCard(cur, activeDeck.cards) : cur));
    }, autoSpeedMs);
    return () => clearTimeout(t);
  }, [view, game, paused, autoSpeedMs, activeDeck.cards, sfxOn]);

  // Voz opcional del Cantor
  const currentCardId = game?.called[game.called.length - 1];
  const currentCard = currentCardId != null ? activeDeck.cards.find((c) => c.id === currentCardId) : undefined;
  useEffect(() => {
    if (!voiceOn || !currentCard || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(`${currentCard.name}. ${currentCard.verse}`);
      u.lang = "es-MX";
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch {
      // ignorar si el navegador bloquea voz
    }
  }, [voiceOn, currentCard]);

  useEffect(() => {
    if (!tvMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") setTvMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tvMode]);

  const start = (pat: LoteriaPattern) => {
    setPaused(false);
    const st = createLoteriaState(activeDeck, pat, 3, profile.name);
    // Cantar la primera carta inmediatamente
    setGame(callNextLoteriaCard(st, activeDeck.cards));
    if (sfxOn) playSfx("card");
    setView("play");
  };

  if (view === "submenu") {
    return (
      <GameLobbyShell
        badge="SUBMENÚ · FIESTA MEXICANA 3D"
        title="🎺 Lotería Mexicana 3D"
        subtitle="Cantor animado con voz en español, frijolitos 3D y Modo Cantor en Android TV para toda la familia."
        accentColor="#f97316"
        sceneBg={sceneBg}
        onSceneBg={setSceneBg}
        profile={profile}
        onProfileChange={setProfile}
        onBackToHub={onBackToHub}
        onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("loteria") : undefined}
        onOpenPacks={onOpenPacks}
        stage3D={
          <TabletopStage3D
            kind="loteria"
            feltColor={activeDeck.feltColor}
            accentColor="#f59e0b"
            tokenDex={profile.tokenDex}
            sceneBg={sceneBg}
            title={activeDeck.name}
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
              <span className="text-[11px] font-extrabold text-slate-300">Baraja de Lotería ({decks.length})</span>
              <select
                value={activeDeck.id}
                onChange={(e) => setDeckId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-[#ffcb05]"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.beanIcon} {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold text-slate-300">Velocidad del Cantor</span>
              <select
                value={autoSpeedMs}
                onChange={(e) => setAutoSpeedMs(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-white"
              >
                <option value={5000}>Lento (5 seg)</option>
                <option value={3500}>Normal (3.5 seg)</option>
                <option value={2200}>Rápido (2.2 seg)</option>
                <option value={0}>Manual (tú cantas)</option>
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-200 sm:col-span-3">
              <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} />
              🗣️ Activar voz del Cantor en español (lee cada carta y verso)
            </label>
          </div>
        }
        modesSection={
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.entries(PATTERN_LABELS) as [LoteriaPattern, { name: string; desc: string }][]).map(
              ([pat, info]) => (
                <button
                  key={pat}
                  type="button"
                  onClick={() => start(pat)}
                  className="retro-card flex flex-col justify-between rounded-2xl border-[3px] border-[#f59e0b] bg-[#10192e] p-4 text-left text-white"
                >
                  <div>
                    <p className="font-pixel text-[8px] text-[#ffcb05]">MODO</p>
                    <h2 className="font-display mt-1 text-xl font-extrabold">{info.name}</h2>
                    <p className="mt-1 text-xs text-slate-300">{info.desc}</p>
                  </div>
                  <span className="font-pixel mt-4 text-[9px] text-amber-300">JUGAR ▶</span>
                </button>
              ),
            )}
            <button
              type="button"
              onClick={() => setView("editor")}
              className="retro-card flex flex-col justify-between rounded-2xl border-[3px] border-[#38bdf8] bg-[#10192e] p-4 text-left text-white"
            >
              <div>
                <p className="font-pixel text-[8px] text-[#38bdf8]">CREADOR</p>
                <h2 className="font-display mt-1 text-xl font-extrabold text-sky-200">🎨 Editor</h2>
                <p className="mt-1 text-xs text-slate-300">Crea tu propia Lotería con fotos/versos y exporta <code>.json</code>.</p>
              </div>
              <span className="font-pixel mt-4 text-[9px] text-[#38bdf8]">EDITAR ▶</span>
            </button>
          </div>
        }
      />
    );
  }

  if (view === "editor") {
    return (
      <LoteriaDeckEditor
        initialDeck={activeDeck}
        onSave={(d) => {
          setDecks(getAllLoteriaDecks());
          setDeckId(d.id);
        }}
        onBack={() => setView("submenu")}
      />
    );
  }

  if (view === "play" && game) {
    const human = game.players[0]!;
    const calledSet = new Set(game.called);
    const markedSet = new Set(human.marked);
    const canShoutBuenas = !game.winnerId && checkLoteriaWin(human.tabla, markedSet, game.pattern);

    return (
      <div className={tvMode ? "fixed inset-0 z-50 flex flex-col bg-[#1b0810] p-4 text-white" : "mx-auto max-w-5xl space-y-3 pb-10"}>
        {game.winnerId === human.id && <Confetti />}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { setTvMode(false); setView("submenu"); }}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-white"
          >
            ← Menú Lotería
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#10192e] p-1">
              {SCENE_BG_OPTIONS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setSceneBg(bg.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                    sceneBg === bg.id ? "bg-[#2a75bb] text-white" : "text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {bg.icon} {bg.label}
                </button>
              ))}
            </div>
            <span className="rounded-xl bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-[#ffcb05]">
              Modo: {PATTERN_LABELS[game.pattern].name} · Quedan {game.queue.length}
            </span>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => onOpenTutorial("loteria")}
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
              📺 {tvMode ? "Salir TV" : "Modo Cantor TV"}
            </button>
          </div>
        </div>

        {/* Fiesta 3D Real Three.js de Lotería con Carta Gigante flotando, papel picado y frijolitos 3D */}
        <BoardLoteria3D
          state={game}
          deck={activeDeck}
          currentCard={currentCard ?? null}
          sceneBg={sceneBg}
          playerTokens={[
            profile.tokenDex,
            ...getBotRoster(activeDeck.id.includes("pokemon"))
              .slice(0, Math.max(0, game.players.length - 1))
              .map((b) => b.tokenDex),
          ]}
          className={tvMode ? "h-[380px] sm:h-[440px]" : "h-[380px] sm:h-[440px]"}
        />

        <div
          className="grid gap-5 rounded-3xl border-2 border-[#ffcb05]/30 p-4 text-white shadow-xl sm:p-5 lg:grid-cols-[240px_1fr]"
          style={{
            background: `linear-gradient(180deg, ${activeDeck.feltColor}ee, ${activeDeck.feltAccent}f5)`,
          }}
        >
          {/* Columna izquierda: El Cantor (Carta 3D actual + controles) */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/35 p-4 text-center">
            <p className="font-pixel text-[9px] text-[#ffcb05]">📣 CARTA CANTADA ({game.called.length})</p>
            {currentCard && <LoteriaCard3D key={currentCard.id} card={currentCard} big />}
            {currentCard && (
              <p className="text-xs font-bold italic text-amber-200">“{currentCard.verse}”</p>
            )}

            <div className="flex w-full flex-col gap-2">
              {game.winnerId ? (
                <button
                  type="button"
                  onClick={() => start(game.pattern)}
                  className="retro-btn w-full rounded-xl border-2 border-[#ffcb05] bg-[#16a34a] py-2.5 font-display text-lg font-extrabold text-white"
                >
                  🔄 Nueva Tabla
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={game.queue.length === 0}
                    onClick={() => {
                      if (sfxOn) playSfx("card");
                      setGame(callNextLoteriaCard(game, activeDeck.cards));
                    }}
                    className="retro-btn w-full rounded-xl border-2 border-[#fde047] bg-[#e3350d] py-2 text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    🎺 ¡Siguiente carta!
                  </button>
                  {autoSpeedMs > 0 && (
                    <button
                      type="button"
                      onClick={() => setPaused((p) => !p)}
                      className="rounded-xl border border-white/20 bg-white/10 py-1.5 text-xs font-bold"
                    >
                      {paused ? "▶ Reanudar automático" : "⏸ Pausar Cantor"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Columna derecha: En TV muestra historial gigante de cantadas; en Celular/PC muestra tu Tabla 4×4 */}
          {tvMode ? (
            <div className="flex flex-col justify-between gap-3">
              <div>
                <p className="font-pixel text-[10px] text-[#ffcb05]">HISTORIAL DE CARTAS CANTADAS (SALÓN TV)</p>
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {[...game.called].reverse().slice(0, 18).map((cid) => {
                    const cd = activeDeck.cards.find((x) => x.id === cid);
                    return cd ? <LoteriaCard3D key={cid} card={cd} /> : null;
                  })}
                </div>
              </div>
              <p className="rounded-xl bg-black/45 px-4 py-2 text-center text-sm font-bold text-amber-200">
                {game.log[0]}
              </p>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrainerAvatar trainerId={profile.trainerId} size={32} ringColor="#ffcb05" />
                  <TokenThumb dex={profile.tokenDex} size={22} />
                  <p className="font-display text-lg font-extrabold text-[#ffcb05]">
                    Tabla de {profile.name} ({human.marked.length}/16)
                  </p>
                </div>
                <div className="flex gap-2 text-xs font-bold text-white/80">
                  {game.players.slice(1).map((b) => (
                    <span key={b.id} className="rounded-full bg-black/40 px-2.5 py-0.5">
                      {b.name}: {b.marked.length}/16
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 rounded-2xl border-2 border-[#ffcb05]/40 bg-[#fffbeb]/10 p-2.5">
                {human.tabla.map((cid) => {
                  const cd = activeDeck.cards.find((x) => x.id === cid);
                  if (!cd) return null;
                  const isCalled = calledSet.has(cid);
                  const isMarked = markedSet.has(cid);
                  return (
                    <LoteriaCard3D
                      key={cid}
                      card={cd}
                      marked={isMarked}
                      callable={isCalled}
                      beanColor={activeDeck.beanColor}
                      beanIcon={activeDeck.beanIcon}
                      onClick={
                        isCalled && !isMarked
                          ? () => {
                              if (sfxOn) playSfx("dice");
                              setGame(markHumanLoteriaCell(game, cid));
                            }
                          : undefined
                      }
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-amber-100">{game.log[0]}</p>
                {canShoutBuenas && (
                  <button
                    type="button"
                    onClick={() => {
                      if (sfxOn) playSfx("win");
                      setGame(claimHumanLoteriaWin(game));
                    }}
                    className="retro-btn pulse-glow-gold rounded-2xl border-[3px] border-[#fde047] bg-gradient-to-r from-[#16a34a] to-[#eab308] px-6 py-2.5 font-display text-xl font-black text-white"
                  >
                    🎺 ¡LOTERÍA / ¡BUENAS!!
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
