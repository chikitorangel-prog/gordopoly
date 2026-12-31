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
  PlayerIdentityStrip,
  TokenThumb,
  useSharedProfile,
} from "../PlayerProfileBar";
import { TrainerAvatar } from "../trainers";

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
                onClick={() => onOpenTutorial("ocho")}
                className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#0c2d48] px-3.5 py-2 text-xs font-extrabold text-[#7dd3fc]"
              >
                🎓 Tutorial
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPacks}
              className="retro-btn rounded-xl border-2 border-[#ffcb05] bg-[#1e2948] px-3.5 py-2 text-xs font-extrabold text-[#ffcb05]"
            >
              📦 Packs Comunitarios
            </button>
          </div>
        </div>

        <section className="rounded-[2rem] border-4 border-[#ec4899] bg-gradient-to-br from-[#3b0764] via-[#10192e] to-[#4c0519] p-6 text-white shadow-[0_10px_0_#070b16]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-pixel text-[10px] tracking-widest text-pink-300">CARTAS DE ACCIÓN 3D</p>
              <h1 className="font-display mt-1 text-4xl font-black text-[#ffcb05]">🌈 Ocho Loco (GordoUno)</h1>
              <p className="mt-1 max-w-lg text-sm font-semibold text-slate-200">
                Combina colores o números, lanza +2, +4, Reversa y Salto, y vacíate la mano antes que nadie. Incluye cartas 3D holográficas y Editor visual.
              </p>
            </div>
            <div className="flex -space-x-3">
              <OchoCardView card={{ id: "s1", color: "red", kind: "draw2", label: "+2" }} skin={activeSkin} small />
              <OchoCardView card={{ id: "s2", color: "wild", kind: "wild4", label: "+4" }} skin={activeSkin} small />
              <OchoCardView card={{ id: "s3", color: "blue", kind: "reverse", label: "⇄" }} skin={activeSkin} small />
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
        </section>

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
      </div>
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
      <div className={tvMode ? "fixed inset-0 z-50 flex flex-col bg-[#070d1e] p-4 text-white" : "mx-auto max-w-5xl space-y-3 pb-10"}>
        {game.winnerId === human.id && <Confetti />}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { setTvMode(false); setView("submenu"); }}
            className="retro-btn rounded-xl border-2 border-white/20 bg-[#10192e] px-3 py-1.5 text-xs font-extrabold text-white"
          >
            ← Menú Ocho Loco
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeSkin.id}
              onChange={(e) => setSkinId(e.target.value)}
              className="rounded-xl border border-white/20 bg-[#10192e] px-2.5 py-1.5 text-xs font-bold text-[#ffcb05]"
            >
              {skins.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.wildIcon} {s.name}
                </option>
              ))}
            </select>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => onOpenTutorial("ocho")}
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

        <div
          className="table-stage-3d wood-rail-3d relative flex flex-1 flex-col justify-between gap-4 rounded-[2rem] p-4 text-white sm:p-6"
          style={{
            background: `radial-gradient(ellipse at 50% 40%, ${activeSkin.feltColor}, ${activeSkin.feltAccent})`,
            minHeight: tvMode ? "calc(100vh - 96px)" : "510px",
          }}
        >
          {/* Rivales con Avatar de Entrenador y Ficha 3D */}
          <div className="flex flex-wrap justify-center gap-2.5">
            {game.players.slice(1).map((p, idx) => {
              const meta = bots[idx % bots.length]!;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2.5 rounded-2xl border-2 px-3 py-2 ${
                    actor.id === p.id && !game.winnerId ? "scale-105 border-[#ffcb05] bg-black/60" : "border-white/15 bg-black/35"
                  }`}
                >
                  <div className="relative flex items-center">
                    <TrainerAvatar trainerId={meta.trainerId} size={34} />
                    <span className="-ml-2 mt-3">
                      <TokenThumb dex={meta.tokenDex} size={20} />
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold">{meta.name}</p>
                    <p className="font-pixel mt-0.5 text-[10px] text-[#ffcb05]">
                      🃏 {p.hand.length} {p.hand.length === 1 ? "¡OCHO!" : "cartas"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Centro: Mazo + Carta Superior + Color Activo + Sentido */}
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-3 rounded-full border-2 bg-black/55 px-4 py-1.5 text-xs font-extrabold" style={{ borderColor: activeColDef.hex }}>
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: activeColDef.hex }} />
              <span>Color activo: {activeColDef.icon} {activeColDef.name}</span>
              <span>· {game.direction === 1 ? "↻ Horario" : "↺ Reversa"}</span>
            </div>

            <div className="flex items-center gap-5">
              <button
                type="button"
                disabled={!isMyTurn || Boolean(game.pendingWildCardId)}
                onClick={() => {
                  if (sfxOn) playSfx("card");
                  setGame(drawOchoCard(game));
                }}
                className={isMyTurn ? "rounded-2xl ring-4 ring-[#ffcb05]/70 transition hover:scale-105" : ""}
              >
                <OchoCardView skin={activeSkin} faceDown />
              </button>
              <OchoCardView card={topCard} skin={activeSkin} />
            </div>

            {/* Selector de color cuando juegas Comodín */}
            {game.pendingWildCardId && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-[#ffcb05] bg-[#10192e]/95 p-3 shadow-2xl">
                <span className="font-pixel text-[9px] text-[#ffcb05]">ELIGE COLOR:</span>
                {activeSkin.colors.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (sfxOn) playSfx("buy");
                      setGame(playOchoCard(game, game.pendingWildCardId!, c.id as OchoColor));
                    }}
                    className="retro-btn rounded-xl border-2 border-white px-3.5 py-1.5 text-xs font-extrabold text-white"
                    style={{ background: c.hex }}
                  >
                    {c.icon} {c.name}
                  </button>
                ))}
              </div>
            )}

            <p className="rounded-full bg-black/45 px-4 py-1 text-xs font-bold text-slate-200">
              {game.log[0]}
            </p>
          </div>

          {/* Mano del jugador humano */}
          <div className="space-y-2.5">
            {!tvMode && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {human.hand.map((card) => {
                  const ok = isMyTurn && !game.pendingWildCardId && canPlayOchoCard(game, card);
                  return (
                    <OchoCardView
                      key={card.id}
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
                  );
                })}
              </div>
            )}

            <div className="flex justify-center gap-2">
              {game.winnerId ? (
                <button
                  type="button"
                  onClick={start}
                  className="retro-btn rounded-2xl border-2 border-[#ffcb05] bg-[#16a34a] px-6 py-2.5 font-display text-lg font-extrabold text-white"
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
                  className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-4 py-2 text-xs font-extrabold text-white"
                >
                  🃏 Robar carta del mazo ({game.deck.length})
                </button>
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
