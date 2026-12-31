// Módulo completo de Ocho Loco / GordoUno 3D (Cartas holográficas 3D + Editor + Modo TV)
import { useEffect, useMemo, useState } from "react";
import {
  canPlayOchoCard,
  createOchoState,
  drawOchoCard,
  ochoBotStep,
  playOchoCard,
  type OchoCard,
  type OchoColor,
  type OchoState,
} from "./ochoEngine";
import {
  downloadGordoPack,
  getAllOchoSkins,
  saveCustomOchoSkin,
  subscribePacks,
  type OchoSkinDef,
} from "../packs";
import type { TutorialTopic } from "../Tutorials";
import { Confetti } from "../physical";
import { playSfx } from "../audio";
import {
  getBotRoster,
  TokenThumb,
  useSharedProfile,
} from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";
import { GameLobbyShell } from "../GameLobbyShell";
import { TabletopStage3D } from "./TabletopStage3D";
import { BoardCards3D } from "./BoardCards3D";
import { GamePlayHUD } from "./GamePlayHUD";
import type { SceneBg } from "../boardTheme";

function OchoCardView({
  card,
  skin,
  playable = false,
  faceDown = false,
  small = false,
  onClick,
}: {
  card?: OchoCard;
  skin: OchoSkinDef;
  playable?: boolean;
  faceDown?: boolean;
  small?: boolean;
  onClick?: () => void;
}) {
  const sizeCls = small ? "h-16 w-12 rounded-xl text-xs" : "h-26 w-18 sm:h-30 sm:w-21 rounded-2xl text-sm";

  if (faceDown || !card) {
    return (
      <div
        className={`card-3d relative flex shrink-0 items-center justify-center overflow-hidden border-[3px] border-white/85 ${sizeCls}`}
        style={{ background: `linear-gradient(145deg, ${skin.backBg}, #090d1a)` }}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#ffcb05] bg-black/35 font-display text-xl font-black text-[#ffcb05]">
          {skin.backIcon}
        </span>
      </div>
    );
  }

  const colDef = card.color === "wild" ? null : skin.colors.find((c) => c.id === card.color);
  const bg = colDef
    ? `linear-gradient(155deg, ${colDef.hex} 0%, ${colDef.darkHex} 100%)`
    : "conic-gradient(from 45deg, #ef4444, #eab308, #16a34a, #2563eb, #ef4444)";
  const centerImg =
    card.color === "wild"
      ? card.kind === "wild4"
        ? skin.wild4ImageUrl
        : skin.wildImageUrl
      : colDef?.imageUrl;

  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`card-3d relative flex shrink-0 flex-col justify-between overflow-hidden border-[3px] border-white p-1.5 text-white ${sizeCls} ${
        card.color === "wild" || card.kind !== "num" || centerImg ? "card-foil" : ""
      } ${playable ? "card-3d-interactive ring-2 ring-[#ffcb05] cursor-pointer" : "cursor-default"}`}
      style={{ background: bg }}
    >
      <span className="font-display relative z-10 text-left text-xs font-black leading-none drop-shadow">{card.label}</span>
      <span className="relative z-10 mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/65 bg-black/25 font-display text-2xl font-black drop-shadow">
        {centerImg ? (
          <img
            src={centerImg}
            alt={colDef?.name ?? card.label}
            className="h-11 w-11 object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]"
            draggable={false}
          />
        ) : card.color === "wild" && card.kind === "wild" ? (
          skin.wildIcon
        ) : (
          card.label
        )}
      </span>
      <span className="relative z-10 flex items-center justify-between text-[10px] font-black leading-none">
        <span>{colDef?.icon ?? skin.wildIcon}</span>
        <span>{card.label}</span>
      </span>
    </button>
  );
}

function OchoSkinEditor({
  initialSkin,
  onSave,
  onBack,
}: {
  initialSkin: OchoSkinDef;
  onSave: (skin: OchoSkinDef) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<OchoSkinDef>(() => ({
    ...JSON.parse(JSON.stringify(initialSkin)),
    id: initialSkin.isCustom ? initialSkin.id : `ocho_${Date.now().toString(36).slice(-4)}`,
    name: initialSkin.isCustom ? initialSkin.name : `${initialSkin.name} Custom`,
    isCustom: true,
  }));
  const [msg, setMsg] = useState("");

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#ffcb05]/50 bg-[#10192e] p-4 text-white">
        <div>
          <p className="font-pixel text-[9px] text-[#ffcb05]">EDITOR DE OCHO LOCO</p>
          <h2 className="font-display text-2xl font-extrabold">🎨 Personalizar Baraja Ocho</h2>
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
                description: `Baraja de Ocho Loco: ${draft.name}.`,
                icon: draft.wildIcon || "🌈",
                accentColor: draft.colors[0].hex,
                tags: ["ocho"],
                ochoSkins: [draft],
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
              saveCustomOchoSkin(draft);
              onSave(draft);
              setMsg("✅ Baraja guardada.");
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

      <div
        className="wood-rail-3d flex flex-wrap items-center justify-center gap-3 rounded-3xl p-6"
        style={{ background: `radial-gradient(circle, ${draft.feltColor}, ${draft.feltAccent})` }}
      >
        <OchoCardView skin={draft} faceDown />
        {draft.colors.map((c, i) => (
          <OchoCardView key={c.id} card={{ id: `pv${i}`, color: c.id, kind: "num", value: i + 5, label: String(i + 5) }} skin={draft} />
        ))}
        <OchoCardView card={{ id: "pvw", color: "wild", kind: "wild4", label: "+4" }} skin={draft} />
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
          <span className="text-xs font-extrabold text-[var(--dim)]">Ícono Comodín</span>
          <input
            value={draft.wildIcon}
            maxLength={4}
            onChange={(e) => setDraft({ ...draft, wildIcon: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
          />
        </label>
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
          {draft.colors.map((col, idx) => (
            <div key={col.id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-2">
              <input
                type="color"
                value={col.hex}
                onChange={(e) => {
                  const colors = [...draft.colors] as OchoSkinDef["colors"];
                  colors[idx] = { ...col, hex: e.target.value };
                  setDraft({ ...draft, colors });
                }}
                className="h-8 w-8 cursor-pointer rounded"
              />
              <input
                value={col.icon}
                maxLength={3}
                onChange={(e) => {
                  const colors = [...draft.colors] as OchoSkinDef["colors"];
                  colors[idx] = { ...col, icon: e.target.value };
                  setDraft({ ...draft, colors });
                }}
                className="w-12 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-center text-sm"
              />
              <input
                value={col.name}
                onChange={(e) => {
                  const colors = [...draft.colors] as OchoSkinDef["colors"];
                  colors[idx] = { ...col, name: e.target.value };
                  setDraft({ ...draft, colors });
                }}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OchoGame({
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
  const [skins, setSkins] = useState<OchoSkinDef[]>(() => getAllOchoSkins());
  useEffect(() => subscribePacks(() => setSkins(getAllOchoSkins())), []);

  const [view, setView] = useState<"submenu" | "play" | "editor">("submenu");
  const [tvMode, setTvMode] = useState(false);
  const [sceneBg, setSceneBg] = useState<SceneBg>("stadium");
  const [skinId, setSkinId] = useState<string>(skins[0]?.id ?? "ocho_classic");
  const [playerCount, setPlayerCount] = useState(4);
  const [game, setGame] = useState<OchoState | null>(null);
  const bots = useMemo(() => getBotRoster(skinId.includes("pokemon") || profile.tokenDex > 0), [skinId, profile.tokenDex]);

  const activeSkin = useMemo(() => skins.find((s) => s.id === skinId) ?? skins[0]!, [skins, skinId]);

  useEffect(() => {
    if (view !== "play" || !game || game.winnerId) return;
    const actor = game.players[game.turnIdx];
    if (!actor?.isBot) return;
    const t = setTimeout(() => {
      if (sfxOn) playSfx("card");
      setGame((cur) => (cur ? ochoBotStep(cur) : cur));
    }, 900);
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

  const start = () => {
    setGame(createOchoState(playerCount, profile.name));
    if (sfxOn) playSfx("card");
    setView("play");
  };

  if (view === "submenu") {
    return (
      <GameLobbyShell
        badge="SUBMENÚ · CARTAS DE ACCIÓN 3D"
        title="🌈 Ocho Loco (GordoUno) 3D"
        subtitle="Combina colores o números con cartas 3D holográficas, +2, +4, Reversa y Salto sobre mesa 3D con tu figura animada."
        accentColor="#ec4899"
        sceneBg={sceneBg}
        onSceneBg={setSceneBg}
        profile={profile}
        onProfileChange={setProfile}
        onBackToHub={onBackToHub}
        onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("ocho") : undefined}
        onOpenPacks={onOpenPacks}
        stage3D={
          <TabletopStage3D
            kind="ocho"
            feltColor={activeSkin.feltColor}
            accentColor="#ec4899"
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
              <span className="text-[11px] font-extrabold text-slate-300">Baraja ({skins.length})</span>
              <select
                value={activeSkin.id}
                onChange={(e) => setSkinId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#16213a] px-3 py-2 text-sm font-bold text-[#ffcb05]"
              >
                {skins.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.wildIcon} {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
        modesSection={
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={start}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#ec4899] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#db2777] px-4 py-1.5 font-pixel text-[9px]">PARTIDA RÁPIDA</div>
              <div className="p-5">
                <h2 className="font-display text-2xl font-extrabold text-pink-200">🔥 ¡Jugar Ocho Loco!</h2>
                <p className="mt-1 text-xs text-slate-300">7 cartas iniciales, comodines de color, +2, +4 y bots veloces.</p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#ffcb05]">EMPEZAR ▶</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("editor")}
              className="retro-card flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-[#38bdf8] bg-[#10192e] text-left text-white"
            >
              <div className="bg-[#0284c7] px-4 py-1.5 font-pixel text-[9px]">CREAR BARAJA</div>
              <div className="p-5">
                <h2 className="font-display text-2xl font-extrabold text-sky-200">🎨 Editor de Colores</h2>
                <p className="mt-1 text-xs text-slate-300">Personaliza los 4 colores, íconos y comodines y exporta en <code>.gordopack.json</code>.</p>
                <span className="font-pixel mt-4 inline-block text-[10px] text-[#38bdf8]">EDITAR ▶</span>
              </div>
            </button>
          </div>
        }
      />
    );
  }

  if (view === "editor") {
    return (
      <OchoSkinEditor
        initialSkin={activeSkin}
        onSave={(s) => {
          setSkins(getAllOchoSkins());
          setSkinId(s.id);
        }}
        onBack={() => setView("submenu")}
      />
    );
  }

  if (view === "play" && game) {
    const human = game.players[0]!;
    const actor = game.players[game.turnIdx]!;
    const isMyTurn = !game.winnerId && actor.id === human.id;
    const topCard = game.discard[game.discard.length - 1]!;
    const activeColDef = activeSkin.colors.find((c) => c.id === game.activeColor) ?? activeSkin.colors[0];

    return (
      <>
        {game.winnerId === human.id && <Confetti />}
        <GamePlayHUD
          backLabel="Ocho Loco"
          onBack={() => { setTvMode(false); setView("submenu"); }}
          statusPill={`${activeColDef.icon} ${activeColDef.name} · Carta ${topCard.label} · ${game.direction === 1 ? "↻" : "↺"}`}
          sceneBg={sceneBg}
          onSceneBg={setSceneBg}
          skinOptions={skins.map((s) => ({ id: s.id, label: `${s.wildIcon} ${s.name}` }))}
          activeSkinId={activeSkin.id}
          onSkinChange={setSkinId}
          onOpenTutorial={onOpenTutorial ? () => onOpenTutorial("ocho") : undefined}
          tvMode={tvMode}
          onToggleTv={() => setTvMode((v) => !v)}
          accentBg={activeSkin.feltAccent}
          stage3D={
            <BoardCards3D
              mode="ocho"
              state={game}
              skin={activeSkin}
              sceneBg={sceneBg}
              playerTokens={[
                profile.tokenDex,
                ...game.players.slice(1).map((_p, i) => bots[i % bots.length]!.tokenDex),
              ]}
              className="h-full w-full"
            />
          }
          stageOverlay={
            <div className="pointer-events-none absolute inset-x-3 bottom-2 flex justify-center">
              <span className="rounded-xl bg-black/70 px-3 py-1 text-[11px] font-bold text-slate-200 backdrop-blur-xs">
                {game.log[0]}
              </span>
            </div>
          }
          bottomDock={
            tvMode ? undefined : (
              <div className="space-y-1.5">
                {/* Rivales en 1 fila compacta */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {game.players.slice(1).map((p, idx) => {
                    const meta = bots[idx % bots.length]!;
                    return (
                      <div
                        key={p.id}
                        className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1 ${
                          actor.id === p.id && !game.winnerId ? "border-[#ffcb05] bg-white/15" : "border-white/10 bg-[#10192e]"
                        }`}
                      >
                        <TrainerAvatar trainerId={meta.trainerId} size={22} />
                        <TokenThumb dex={meta.tokenDex} size={14} />
                        <span className="max-w-[58px] truncate text-[10px] font-extrabold">{meta.name}</span>
                        <span className="font-pixel text-[9px] text-[#ffcb05]">🃏{p.hand.length}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Selector de color cuando juegas Comodín */}
                {game.pendingWildCardId && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#ffcb05] bg-[#10192e] p-2">
                    <span className="font-pixel text-[8px] text-[#ffcb05]">COLOR:</span>
                    {activeSkin.colors.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          if (sfxOn) playSfx("buy");
                          setGame(playOchoCard(game, game.pendingWildCardId!, c.id as OchoColor));
                        }}
                        className="retro-btn rounded-lg border border-white px-2.5 py-1 text-[11px] font-extrabold text-white"
                        style={{ background: c.hex }}
                      >
                        {c.icon} {c.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Mano de cartas táctil horizontal */}
                <div className="flex items-center gap-1.5 overflow-x-auto py-1 sm:justify-center">
                  {human.hand.map((card) => {
                    const ok = isMyTurn && !game.pendingWildCardId && canPlayOchoCard(game, card);
                    return (
                      <div key={card.id} className="shrink-0">
                        <OchoCardView
                          card={card}
                          skin={activeSkin}
                          playable={ok}
                          onClick={
                            ok
                              ? () => {
                                  if (sfxOn) playSfx("card");
                                  setGame(playOchoCard(game, card.id));
                                }
                              : undefined
                          }
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-center">
                  {game.winnerId ? (
                    <button
                      type="button"
                      onClick={start}
                      className="retro-btn w-full rounded-xl border-2 border-[#ffcb05] bg-[#16a34a] py-2 font-display text-base font-extrabold text-white"
                    >
                      🔄 Jugar otra vez
                    </button>
                  ) : isMyTurn ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (sfxOn) playSfx("card");
                        setGame(drawOchoCard(game));
                      }}
                      className="retro-btn w-full rounded-xl border border-white/25 bg-[#1e2948] py-2 text-xs font-extrabold text-white"
                    >
                      🃏 Robar del mazo ({game.deck.length})
                    </button>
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
