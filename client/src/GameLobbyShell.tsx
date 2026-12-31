// Shell de Submenú Unificado AAA para los 6 juegos de Gordopoly Arcade:
// Garantiza que Monopoly 3D, Cartas, Dominó, Serpientes 3D, Ocho Loco y Lotería tengan
// EXACTAMENTE el mismo nivel de acabado, navegación, escenario 3D en vivo, selector de fondo
// 360°, selector de Entrenador/Ficha 3D y tarjetas de modo con calidad consola.
import type { ReactNode } from "react";
import { SCENE_BG_OPTIONS, type SceneBg } from "./boardTheme";
import { PlayerIdentityStrip, type SharedPlayerProfile } from "./PlayerProfileBar";

export function GameLobbyShell({
  badge,
  title,
  subtitle,
  accentColor,
  stage3D,
  sceneBg,
  onSceneBg,
  profile,
  onProfileChange,
  onBackToHub,
  onOpenTutorial,
  onOpenPacks,
  extraActions,
  configSection,
  modesSection,
}: {
  badge: string;
  title: string;
  subtitle: string;
  accentColor: string;
  stage3D: ReactNode;
  sceneBg?: SceneBg;
  onSceneBg?: (bg: SceneBg) => void;
  profile?: SharedPlayerProfile;
  onProfileChange?: (next: SharedPlayerProfile) => void;
  onBackToHub: () => void;
  onOpenTutorial?: () => void;
  onOpenPacks: () => void;
  extraActions?: ReactNode;
  configSection?: ReactNode;
  modesSection: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* Barra superior idéntica en todos los juegos */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToHub}
          className="retro-btn rounded-xl border-2 border-white/25 bg-[#10192e] px-4 py-2 text-xs font-extrabold text-white"
        >
          ← Juegos de Mesa
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {extraActions}
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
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

      {/* Gabinete principal con encabezado + vista previa 3D en vivo */}
      <section
        className="overflow-hidden rounded-[2rem] border-[3px] bg-[#10192e] p-4 text-white shadow-[0_12px_0_#070b16] sm:p-6"
        style={{ borderColor: accentColor }}
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-pixel text-[9px] tracking-widest" style={{ color: accentColor }}>
              {badge}
            </p>
            <h1 className="font-display mt-1 text-3xl font-black text-[#ffcb05] sm:text-4xl">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-xs font-semibold text-slate-300 sm:text-sm">
              {subtitle}
            </p>
          </div>
          {sceneBg && onSceneBg && (
            <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/15 bg-black/35 p-1">
              {SCENE_BG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSceneBg(opt.id)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition ${
                    sceneBg === opt.id
                      ? "bg-[#2a75bb] text-white shadow-xs"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {opt.icon} {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Vista previa 3D interactiva */}
        {stage3D}

        {/* Perfil unificado (Avatar + Ficha 3D) y configuración de la mesa */}
        <div className="mt-4 space-y-3">
          {profile && onProfileChange && (
            <PlayerIdentityStrip profile={profile} onChange={onProfileChange} />
          )}
          {configSection}
        </div>
      </section>

      {/* Modos de juego + Editor */}
      {modesSection}
    </div>
  );
}
