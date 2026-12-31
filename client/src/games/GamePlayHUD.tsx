// Shell móvil-primero sin scroll (100dvh) para jugar cómodamente en celular vertical,
// horizontal (paisaje), escritorio y Android TV:
// - Barra superior ultra-compacta de 1 sola línea (← Menú | Estado | 📺 TV | ⚙️ Opciones)
// - Menú ⚙️ flotante sobre el tablero (nunca empuja el 3D hacia abajo): Cielo 360°, Tema/Baraja y Guía
// - Escenario 3D ocupando el máximo espacio central de borde a borde
// - Dock inferior fijo en zona de pulgares (jugadores en 1 fila + controles/mano sin scroll)
import { useState, type ReactNode } from "react";
import { SCENE_BG_OPTIONS, type SceneBg } from "../boardTheme";

export interface SkinOption {
  id: string;
  label: string;
}

export function GamePlayHUD({
  backLabel,
  onBack,
  statusPill,
  sceneBg,
  onSceneBg,
  skinOptions,
  activeSkinId,
  onSkinChange,
  onOpenTutorial,
  tvMode,
  onToggleTv,
  tvButtonLabel,
  stage3D,
  bottomDock,
  stageOverlay,
  accentBg = "#070e1d",
}: {
  backLabel: string;
  onBack: () => void;
  statusPill: ReactNode;
  sceneBg: SceneBg;
  onSceneBg: (bg: SceneBg) => void;
  skinOptions?: SkinOption[];
  activeSkinId?: string;
  onSkinChange?: (id: string) => void;
  onOpenTutorial?: () => void;
  tvMode: boolean;
  onToggleTv: () => void;
  tvButtonLabel?: string;
  stage3D: ReactNode;
  bottomDock?: ReactNode;
  stageOverlay?: ReactNode;
  accentBg?: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden text-white select-none"
      style={{
        background: accentBg,
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
    >
      {/* Barra superior ultra-compacta de 1 sola fila (~44px) */}
      <header className="relative z-30 flex shrink-0 items-center justify-between gap-1.5 border-b border-white/10 bg-[#0b1326]/95 px-2.5 py-1.5 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          className="retro-btn shrink-0 rounded-xl border border-white/20 bg-[#16213a] px-2.5 py-1 text-[11px] font-extrabold text-white"
        >
          ← <span className="hidden xs:inline sm:inline">{backLabel}</span>
        </button>

        <div className="min-w-0 flex-1 truncate text-center text-[11px] font-extrabold text-[#ffcb05] sm:text-xs">
          {statusPill}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* En escritorio mostramos selector rápido de cielo inline */}
          <div className="hidden items-center gap-1 rounded-xl border border-white/15 bg-[#10192e] p-0.5 md:flex">
            {SCENE_BG_OPTIONS.map((bg) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => onSceneBg(bg.id)}
                className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold transition ${
                  sceneBg === bg.id ? "bg-[#2a75bb] text-white" : "text-slate-300 hover:bg-white/10"
                }`}
              >
                {bg.icon} {bg.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleTv}
            title={tvMode ? "Salir de Modo TV" : tvButtonLabel || "Modo TV"}
            className={`retro-btn rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${
              tvMode
                ? "border-[#ffcb05] bg-[#d97706] text-white"
                : "border-[#38bdf8]/70 bg-[#0c2d48] text-[#7dd3fc]"
            }`}
          >
            📺 <span className="hidden sm:inline">{tvMode ? "Salir TV" : tvButtonLabel || "TV"}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label="Opciones de mesa"
            className={`retro-btn rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${
              drawerOpen
                ? "border-[#ffcb05] bg-[#ffcb05] text-[#10192e]"
                : "border-white/25 bg-[#16213a] text-white"
            }`}
          >
            ⚙️
          </button>
        </div>

        {/* Panel flotante de opciones (Cielo 360°, Tema/Baraja, Guía) — no empuja el tablero */}
        {drawerOpen && (
          <div className="absolute right-2.5 top-full z-50 mt-1.5 w-72 max-w-[calc(100vw-1.25rem)] space-y-3 rounded-2xl border-2 border-[#ffcb05]/70 bg-[#0e172d]/98 p-3.5 shadow-2xl backdrop-blur-md">
            <div>
              <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                Fondo 360° de la mesa
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {SCENE_BG_OPTIONS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => onSceneBg(bg.id)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
                      sceneBg === bg.id
                        ? "border-[#38bdf8] bg-[#2a75bb] text-white"
                        : "border-white/15 bg-[#16213a] text-slate-200"
                    }`}
                  >
                    {bg.icon} {bg.label}
                  </button>
                ))}
              </div>
            </div>

            {skinOptions && skinOptions.length > 0 && onSkinChange && (
              <div>
                <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                  Tema / Baraja activa
                </p>
                <select
                  value={activeSkinId}
                  onChange={(e) => onSkinChange(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-[#16213a] px-2.5 py-2 text-xs font-bold text-[#ffcb05]"
                >
                  {skinOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex gap-2">
              {onOpenTutorial && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenTutorial();
                  }}
                  className="retro-btn flex-1 rounded-xl border border-[#ffcb05]/70 bg-[#1e2948] py-1.5 text-xs font-extrabold text-[#ffcb05]"
                >
                  🎓 Guía
                </button>
              )}
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex-1 rounded-xl border border-white/20 bg-white/10 py-1.5 text-xs font-extrabold text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Escenario 3D central de borde a borde */}
      <div className="relative min-h-0 flex-1 w-full">
        {stage3D}
        {stageOverlay}
      </div>

      {/* Zona de pulgar fija abajo (jugadores compactos + controles / mano sin scroll) */}
      {bottomDock && (
        <div
          className="relative z-20 shrink-0 border-t border-white/15 bg-[#0b1326]/95 backdrop-blur-md"
          style={{
            paddingBottom: "max(0.5rem, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div className="mx-auto max-w-5xl px-2.5 pt-2">{bottomDock}</div>
        </div>
      )}
    </div>
  );
}
