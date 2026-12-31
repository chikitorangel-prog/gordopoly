// Menú Principal Retro Arcade Multi-Juego de Gordopoly + Opciones + Compartir APK / Wi-Fi.
// Pantalla inicial limpia con los 3 juegos de mesa (Monopoly 3D, Cartas y Dominó) + Packs Comunitarios.
// 0 menciones a franquicias externas en la app base.
import { useEffect, useState } from "react";
import type { BoardDef, GameState } from "../../server/src/boards";
import type { QualityMode, SceneBg, TokenFinishPref } from "./boardTheme";
import {
  fetchNetworkInfo,
  getActiveBackend,
  getConnectionMode,
  getServerUrl,
  setConnectionMode,
  setServerUrl,
  type ConnectionMode,
  type NetworkInfo,
} from "./space-runtime";

export interface AppSettings {
  sfx: boolean;
  cries: boolean;
  music: boolean;
  cinematicCam: boolean;
  shakeToRoll: boolean;
  tokenFinish: TokenFinishPref;
  quality: QualityMode;
  sceneBg: SceneBg;
  showTileFigures: boolean;
}

export function ShareApkModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const [net, setNet] = useState<NetworkInfo | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [apkUrl, setApkUrl] = useState(() => {
    try {
      return localStorage.getItem("gordopoly_apk_url") || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    void fetchNetworkInfo().then(setNet);
  }, []);

  const currentOrigin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3001";
  const joinUrl = net?.recommended || currentOrigin;
  const tvUrl = `${joinUrl}${joinUrl.includes("?") ? "&" : "?"}tv=1`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(joinUrl)}`;

  const copyText = (label: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2200);
  };

  const nativeShare = async (title: string, text: string, url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // usuario canceló
      }
    }
    copyText("Enlace", `${text} ${url}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Compartir Gordopoly APK e Invitar por Wi-Fi"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border-[3px] border-[#ffcb05] bg-[#121a30] p-5 text-white shadow-[0_12px_0_#070a14]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-pixel text-[10px] tracking-widest text-[#ffcb05]">MULTIJUGADOR WI-FI + APK</p>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
              📲 Compartir APK e Invitar
            </h2>
            <p className="text-xs font-semibold text-slate-300">
              Cada jugador usa su celular y pueden proyectar la mesa en Android TV.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-3 py-1 text-sm font-extrabold text-white"
          >
            ✕
          </button>
        </div>

        {copied && (
          <div className="mt-3 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-center text-xs font-extrabold text-emerald-200">
            ✅ {copied} copiado al portapapeles
          </div>
        )}

        <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border-2 border-[#38bdf8]/40 bg-[#0b1122] p-4 sm:flex-row">
          <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#ffcb05] bg-white p-1.5 shadow-sm">
            <img
              src={qrSrc}
              alt={`Código QR para entrar a ${joinUrl}`}
              className="h-full w-full object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
            <p className="font-pixel text-[9px] uppercase tracking-wider text-[#38bdf8]">
              🌐 SALA EN RED WI-FI
            </p>
            <p className="break-all rounded-xl border border-white/15 bg-[#16203a] px-2.5 py-1.5 font-mono text-xs font-bold text-[#ffcb05]">
              {joinUrl}
            </p>
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <button
                type="button"
                onClick={() => void nativeShare("Gordopoly Arcade", "¡Únete a nuestra mesa de Gordopoly!", joinUrl)}
                className="retro-btn rounded-xl border-2 border-[#ff8a65] bg-[#e3350d] px-3 py-1.5 text-xs font-extrabold text-white"
              >
                📤 Compartir
              </button>
              <button
                type="button"
                onClick={() => copyText("Enlace Wi-Fi", joinUrl)}
                className="retro-btn rounded-xl border-2 border-white/20 bg-[#1e2b4d] px-3 py-1.5 text-xs font-bold text-white"
              >
                📋 Copiar
              </button>
              <button
                type="button"
                onClick={() => copyText("Enlace Android TV", tvUrl)}
                className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#133252] px-3 py-1.5 text-xs font-extrabold text-[#7dd3fc]"
              >
                📺 Link TV
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5 rounded-2xl border-2 border-emerald-400/35 bg-[#0b1122] p-4">
          <p className="font-pixel text-[9px] uppercase tracking-wider text-emerald-400">
            🤖 COMPARTIR APK ANDROID
          </p>
          <p className="text-xs text-slate-300">
            La APK base (sin contenido extra) se compila en la nube con <strong>GitHub Actions + Capacitor</strong>. Pega aquí el enlace de descarga de tu último Release o Artifact para enviarlo:
          </p>
          <div className="flex gap-2">
            <input
              type="url"
              value={apkUrl}
              onChange={(e) => {
                setApkUrl(e.target.value);
                try {
                  localStorage.setItem("gordopoly_apk_url", e.target.value);
                } catch {
                  // ignorar
                }
              }}
              placeholder="https://github.com/chikitorangel-prog/gordopoly/releases/latest"
              className="min-w-0 flex-1 rounded-xl border-2 border-white/15 bg-[#16203a] px-3 py-2 text-xs font-semibold text-white placeholder:text-slate-400"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void nativeShare(
                  "Descargar Gordopoly Arcade (APK)",
                  "Instala Gordopoly en tu celular o Android TV y juguemos Monopoly, Póker, Conquián y Dominó:",
                  apkUrl.trim() || joinUrl,
                )
              }
              className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-3.5 py-2 text-xs font-extrabold text-white"
            >
              📲 Compartir APK ahora
            </button>
            {apkUrl.trim() && (
              <a
                href={apkUrl.trim()}
                target="_blank"
                rel="noreferrer"
                className="retro-btn rounded-xl border-2 border-white/20 bg-[#1e2b4d] px-3 py-2 text-xs font-extrabold text-white"
              >
                ⬇️ Descargar APK
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function OptionsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onClose: () => void;
}) {
  const [connMode, setConn] = useState<ConnectionMode>(() => getConnectionMode());
  const [srvUrl, setSrv] = useState(() => getServerUrl());
  const [savedNet, setSavedNet] = useState(false);

  const patch = (p: Partial<AppSettings>) => onChange({ ...settings, ...p });

  const saveNetwork = () => {
    setConnectionMode(connMode);
    setServerUrl(srvUrl);
    setSavedNet(true);
    setTimeout(() => setSavedNet(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Opciones de Gordopoly"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl border-[3px] border-[#38bdf8] bg-[#121a30] p-5 text-white shadow-[0_12px_0_#070a14]">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-pixel text-[9px] tracking-widest text-[#38bdf8]">CONFIGURACIÓN</p>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-white">⚙️ Opciones de Gordopoly</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-3 py-1 text-sm font-extrabold text-white"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2 rounded-2xl border-2 border-white/15 bg-[#0b1122] p-3.5">
          <p className="font-pixel text-[9px] uppercase tracking-wider text-[#ffcb05]">🔊 AUDIO E INMERSIÓN</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["sfx", "🔔 Efectos de sonido (dados, cartas)"],
                ["cries", "⚡ Voces y sonidos de figuras"],
                ["music", "🎵 Música chiptune de mesa"],
                ["cinematicCam", "🎬 Cámara dinámica en 3D"],
                ["shakeToRoll", "📱 Agitar celular para tirar dados"],
                ["showTileFigures", "♟️ Mini-figuritas 3D en casillas"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#16203a] px-3 py-2 text-xs font-bold text-slate-100"
              >
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => patch({ [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl border-2 border-white/15 bg-[#0b1122] p-3.5 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-extrabold text-slate-300">✨ Acabado de figuras 3D</span>
            <select
              value={settings.tokenFinish}
              onChange={(e) => patch({ tokenFinish: e.target.value as TokenFinishPref })}
              className="mt-1 w-full rounded-xl border-2 border-white/15 bg-[#16203a] px-3 py-2 text-xs font-extrabold text-white"
            >
              <option value="plastic">Plástico 3D (vivo y animado)</option>
              <option value="metal">Metalizado (coleccionable)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-slate-300">⚡ Rendimiento gráfico</span>
            <select
              value={settings.quality}
              onChange={(e) => patch({ quality: e.target.value as QualityMode })}
              className="mt-1 w-full rounded-xl border-2 border-white/15 bg-[#16203a] px-3 py-2 text-xs font-extrabold text-white"
            >
              <option value="auto">Automático (recomendado)</option>
              <option value="high">Alto (PC / Android TV)</option>
              <option value="mobile">Ligero (batería celular)</option>
            </select>
          </label>
        </div>

        <div className="space-y-2.5 rounded-2xl border-2 border-white/15 bg-[#0b1122] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-pixel text-[9px] uppercase tracking-wider text-emerald-400">
              🌐 RED / MODO OFFLINE
            </p>
            <span className="rounded-full border border-white/15 bg-[#16203a] px-2.5 py-0.5 text-[10px] font-extrabold text-[#38bdf8]">
              Activo: {getActiveBackend() === "offline" ? "📱 Offline Local" : "🌐 Servidor LAN"}
            </span>
          </div>
          <select
            value={connMode}
            onChange={(e) => setConn(e.target.value as ConnectionMode)}
            className="w-full rounded-xl border-2 border-white/15 bg-[#16203a] px-3 py-2 text-xs font-bold text-white"
          >
            <option value="auto">Automático (LAN si hay servidor, Offline si no)</option>
            <option value="server">Siempre Servidor LAN (Celulares + Android TV)</option>
            <option value="offline">Siempre Offline Local (sin Wi-Fi / en el teléfono)</option>
          </select>
          <label className="block">
            <span className="text-[11px] font-bold text-slate-300">
              URL del servidor anfitrión (opcional, ej. http://192.168.1.50:3001)
            </span>
            <input
              type="url"
              value={srvUrl}
              onChange={(e) => setSrv(e.target.value)}
              placeholder="Vacío = mismo servidor actual"
              className="mt-1 w-full rounded-xl border-2 border-white/15 bg-[#16203a] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-400"
            />
          </label>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={saveNetwork}
              className="retro-btn rounded-xl border-2 border-[#7dd3fc] bg-[#0284c7] px-4 py-1.5 text-xs font-extrabold text-white"
            >
              💾 Aplicar conexión
            </button>
            {savedNet && (
              <span className="text-xs font-extrabold text-emerald-400">✅ Conexión actualizada</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const RETRO_PARADE = [
  { icon: "🎲", label: "Monopoly 3D", color: "#ef4444", delay: "0s" },
  { icon: "🃏", label: "Cartas", color: "#f59e0b", delay: "0.22s" },
  { icon: "🁣", label: "Dominó", color: "#10b981", delay: "0.44s" },
  { icon: "🎩", label: "Sombrero", color: "#38bdf8", delay: "0.66s" },
  { icon: "👑", label: "Corona", color: "#facc15", delay: "0.88s" },
  { icon: "💎", label: "Tesoro", color: "#a855f7", delay: "1.1s" },
  { icon: "📺", label: "Android TV", color: "#06b6d4", delay: "1.32s" },
];

const STARS = [
  { left: "6%", top: "14%", size: 4, delay: "0s" },
  { left: "18%", top: "26%", size: 3, delay: "0.7s" },
  { left: "30%", top: "10%", size: 5, delay: "1.4s" },
  { left: "50%", top: "8%", size: 3, delay: "0.3s" },
  { left: "68%", top: "14%", size: 4, delay: "1.1s" },
  { left: "82%", top: "22%", size: 5, delay: "0.5s" },
  { left: "92%", top: "12%", size: 3, delay: "1.7s" },
  { left: "86%", top: "42%", size: 4, delay: "0.9s" },
];

export function MainMenu({
  state,
  boards,
  installedPacksCount,
  onSelectMonopoly,
  onSelectCards,
  onSelectDomino,
  onSelectSnakes,
  onSelectOcho,
  onSelectLoteria,
  onPacks,
  onShare,
  onOptions,
  onTutorials,
}: {
  state: GameState | null;
  boards: BoardDef[];
  installedPacksCount: number;
  onSelectMonopoly: () => void;
  onSelectCards: () => void;
  onSelectDomino: () => void;
  onSelectSnakes: () => void;
  onSelectOcho: () => void;
  onSelectLoteria: () => void;
  onPacks: () => void;
  onShare: () => void;
  onOptions: () => void;
  onTutorials: () => void;
}) {
  const hasActiveMonopoly = Boolean(state && (state.phase === "playing" || state.phase === "lobby"));
  const backend = getActiveBackend();

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* GABINETE RETRO ARCADE: SALA DE JUEGOS DE MESA */}
      <section className="relative overflow-hidden rounded-[2rem] border-4 border-[#ffcb05] bg-[#0a0f24] shadow-[0_12px_0_#050814,0_22px_50px_rgba(0,0,0,0.45)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 28%, rgba(239,68,68,0.28) 0%, rgba(168,85,247,0.22) 38%, rgba(10,15,36,0.96) 76%)",
          }}
        />
        {STARS.map((s, i) => (
          <span
            key={i}
            aria-hidden
            className="retro-star pointer-events-none absolute bg-[#fff7c2]"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
              boxShadow: "0 0 8px #ffcb05",
            }}
          />
        ))}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-[-18%] bottom-[-36%] h-[58%] overflow-hidden opacity-55"
        >
          <div className="retro-grid-floor h-[200%] w-full" />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#070b1a] via-[#070b1a]/70 to-transparent"
        />
        <div aria-hidden className="retro-scanlines pointer-events-none absolute inset-0 opacity-65" />

        {/* Barra de estado consola */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#ffcb05]/30 bg-black/45 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#4ade80]" />
            <span className="font-pixel text-[9px] tracking-wider text-emerald-300">
              {backend === "offline" ? "OFFLINE LISTO" : "WI-FI LAN ACTIVA"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-pixel text-[9px] text-[#ffcb05]">JUEGOS: 06</span>
            <span className="font-pixel text-[9px] text-[#38bdf8]">
              PACKS: {String(installedPacksCount).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={onTutorials}
              className="rounded-lg border border-[#ffcb05]/70 bg-[#ffcb05]/15 px-2.5 py-1 font-pixel text-[8px] text-[#ffcb05] transition hover:bg-[#ffcb05] hover:text-[#121a30]"
            >
              🎓 TUTORIALES
            </button>
          </div>
        </div>

        {/* Título + Desfile animado */}
        <div className="relative z-10 flex flex-col items-center px-5 pb-6 pt-6 text-center sm:px-8 sm:pt-8">
          <p className="retro-blink font-pixel text-[10px] tracking-[0.2em] text-[#38bdf8] sm:text-xs">
            ★ COLECCIÓN DE JUEGOS DE MESA · 1P – 6P ★
          </p>

          <div className="retro-float relative mt-3.5 inline-block">
            <div className="relative overflow-hidden rounded-2xl border-4 border-[#fff6cc] bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] px-7 py-3 shadow-[0_10px_0_#450a0a,0_0_38px_rgba(239,68,68,0.55)] sm:px-11 sm:py-4">
              <span
                aria-hidden
                className="token-shine pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
              <h1
                className="font-display relative text-4xl font-black tracking-wider text-[#ffcb05] sm:text-6xl"
                style={{
                  textShadow:
                    "0 4px 0 #7c2d12, 0 7px 0 #1e1b4b, -2px -2px 0 #7c2d12, 2px -2px 0 #7c2d12",
                }}
              >
                GORDOPOLY
              </h1>
            </div>
            <span className="font-pixel absolute -bottom-3 right-3 rounded-lg border-2 border-[#1b2a4a] bg-[#ffcb05] px-2.5 py-1 text-[9px] text-[#1b2a4a] shadow-[0_3px_0_#1b2a4a]">
              ARCADE HUB
            </span>
          </div>

          <p className="mt-5 max-w-xl text-sm font-bold leading-relaxed text-slate-200 sm:text-base">
            Elige tu juego de mesa favorito para celular o <span className="text-[#ffcb05]">Android TV</span>. Cada juego incluye sus modos, editor visual y soporte para{" "}
            <span className="text-[#7dd3fc]">Packs Comunitarios (.gordopack.json)</span>.
          </p>

          {/* Fila retro animada */}
          <div
            aria-hidden
            className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-white/15 bg-black/45 px-3 py-2 backdrop-blur-xs"
          >
            {RETRO_PARADE.map((item) => (
              <div
                key={item.label}
                className="retro-hop flex h-10 w-10 items-center justify-center rounded-xl border-2 text-xl shadow-md"
                style={{
                  animationDelay: item.delay,
                  borderColor: item.color,
                  background: `linear-gradient(180deg, ${item.color}33, #0f172a)`,
                }}
                title={item.label}
              >
                {item.icon}
              </div>
            ))}
          </div>
        </div>

        {/* Marquee inferior */}
        <div className="relative z-10 overflow-hidden border-t-2 border-[#ffcb05]/35 bg-[#ffcb05] py-1.5 text-[#121a30]">
          <div className="retro-marquee flex w-max gap-8 whitespace-nowrap font-pixel text-[9px] tracking-widest">
            <span>★ MONOPOLY 3D ★ PÓKER & CONQUIÁN ★ DOMINÓ 3D ★ SERPIENTES Y ESCALERAS 3D ★ OCHO LOCO ★ LOTERÍA MEXICANA</span>
            <span>★ MODO CELULAR + ANDROID TV ★ PACKS COMUNITARIOS .GORDOPACK.JSON</span>
            <span>★ MONOPOLY 3D ★ PÓKER & CONQUIÁN ★ DOMINÓ 3D ★ SERPIENTES Y ESCALERAS 3D ★ OCHO LOCO ★ LOTERÍA MEXICANA</span>
            <span>★ MODO CELULAR + ANDROID TV ★ PACKS COMUNITARIOS .GORDOPACK.JSON</span>
          </div>
        </div>
      </section>

      {/* SELECTOR PRINCIPAL DE 6 JUEGOS DE MESA (REJILLA 3×2 RETRO) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          onClick={onSelectMonopoly}
          className="retro-card group flex flex-col justify-between overflow-hidden rounded-3xl border-[3px] border-[#ef4444] bg-[#10192e] text-left text-white"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#dc2626] to-[#f97316] px-4 py-2">
            <span className="font-pixel text-[9px] tracking-wider">JUEGO 01 · TABLERO 3D</span>
            <span className="text-xl">🎲</span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="font-display text-3xl font-black text-[#ffcb05]">Monopoly 3D</h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                Compra propiedades, negocia, construye en 3D y gana por bancarrota, dinero, grupos o contrarreloj. Incluye Studio de tableros y Modo TV.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#fde047]">
                  {boards.length} tableros
                </span>
                {hasActiveMonopoly && (
                  <span className="rounded-md bg-emerald-500/25 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                    ● Partida activa
                  </span>
                )}
              </div>
            </div>
            <span className="font-pixel mt-5 inline-block text-[10px] text-[#ff8a65] transition-transform group-hover:translate-x-1">
              ENTRAR A MONOPOLY ▶
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectCards}
          className="retro-card group flex flex-col justify-between overflow-hidden rounded-3xl border-[3px] border-[#f59e0b] bg-[#10192e] text-left text-white"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#d97706] to-[#eab308] px-4 py-2">
            <span className="font-pixel text-[9px] tracking-wider text-[#121a30]">JUEGO 02 · BARAJA</span>
            <span className="text-xl">🃏</span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="font-display text-3xl font-black text-[#fde047]">Cartas</h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                Juega <strong>Póker Texas Hold'em</strong> con apuestas y evaluador real o <strong>Conquián Clásico Mexicano</strong> de 40 cartas. Con Editor de Barajas y Modo TV.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  ♠️ Póker
                </span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  🎴 Conquián
                </span>
              </div>
            </div>
            <span className="font-pixel mt-5 inline-block text-[10px] text-[#fbbf24] transition-transform group-hover:translate-x-1">
              ENTRAR A CARTAS ▶
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectDomino}
          className="retro-card group flex flex-col justify-between overflow-hidden rounded-3xl border-[3px] border-[#10b981] bg-[#10192e] text-left text-white"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#059669] to-[#14b8a6] px-4 py-2">
            <span className="font-pixel text-[9px] tracking-wider">JUEGO 03 · DOBLE-6</span>
            <span className="text-xl">🁣</span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="font-display text-3xl font-black text-[#6ee7b7]">Dominó</h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                Dominó Doble-6 clásico a 100 puntos o Ronda Rápida (2 a 4 jugadores con pozo y cierre). Incluye Editor de Fichas y Modo TV.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  🏆 100 pts
                </span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  ⚡ Rápida
                </span>
              </div>
            </div>
            <span className="font-pixel mt-5 inline-block text-[10px] text-[#34d399] transition-transform group-hover:translate-x-1">
              ENTRAR A DOMINÓ ▶
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectSnakes}
          className="retro-card group flex flex-col justify-between overflow-hidden rounded-3xl border-[3px] border-[#22c55e] bg-[#10192e] text-left text-white"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#15803d] to-[#65a30d] px-4 py-2">
            <span className="font-pixel text-[9px] tracking-wider">JUEGO 04 · TABLERO 3D</span>
            <span className="text-xl">🐍</span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="font-display text-3xl font-black text-[#86efac]">Serpientes 3D</h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                Tablero 3D real con escaleras de madera y serpientes esculpidas (49 Exprés o 100 Clásico), cámara libre y Modo TV.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-lime-200">⚡ 49</span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-lime-200">👑 100</span>
              </div>
            </div>
            <span className="font-pixel mt-5 inline-block text-[10px] text-[#4ade80] transition-transform group-hover:translate-x-1">
              ENTRAR A SERPIENTES ▶
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectOcho}
          className="retro-card group flex flex-col justify-between overflow-hidden rounded-3xl border-[3px] border-[#ec4899] bg-[#10192e] text-left text-white"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#db2777] to-[#9333ea] px-4 py-2">
            <span className="font-pixel text-[9px] tracking-wider">JUEGO 05 · ACCIÓN 3D</span>
            <span className="text-xl">🌈</span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="font-display text-3xl font-black text-[#f9a8d4]">Ocho Loco</h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                Cartas 3D holográficas de colores con +2, +4, Reversa, Salto y Comodines. Incluye Editor de Barajas y Modo TV.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-pink-200">+2 / +4</span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-pink-200">⇄ Reversa</span>
              </div>
            </div>
            <span className="font-pixel mt-5 inline-block text-[10px] text-[#f472b6] transition-transform group-hover:translate-x-1">
              ENTRAR A OCHO LOCO ▶
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectLoteria}
          className="retro-card group flex flex-col justify-between overflow-hidden rounded-3xl border-[3px] border-[#f97316] bg-[#10192e] text-left text-white"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#c2410c] to-[#eab308] px-4 py-2">
            <span className="font-pixel text-[9px] tracking-wider">JUEGO 06 · FIESTA 3D</span>
            <span className="text-xl">🎺</span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="font-display text-3xl font-black text-[#fed7aa]">Lotería Mexicana</h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                Cantor con voz opcional, frijolitos 3D, 4 modos (Línea, Esquinas, Centro, Tabla Llena), Editor y Modo Cantor TV.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">📣 Cantor</span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">📺 Sala TV</span>
              </div>
            </div>
            <span className="font-pixel mt-5 inline-block text-[10px] text-[#fb923c] transition-transform group-hover:translate-x-1">
              ENTRAR A LOTERÍA ▶
            </span>
          </div>
        </button>
      </section>

      {/* BARRA INFERIOR DE PLATAFORMA: PACKS, TUTORIALES, COMPARTIR APK Y OPCIONES */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={onPacks}
          className="retro-card flex items-center gap-3 rounded-2xl border-[3px] border-[#a855f7] bg-[#10192e] p-3.5 text-left text-white"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-600/30 text-2xl">
            📦
          </span>
          <div className="min-w-0">
            <p className="font-pixel text-[8px] text-[#d8b4fe]">CONTENIDO EXTRA</p>
            <p className="font-display text-base font-extrabold leading-tight">Packs Comunitarios</p>
            <p className="text-[11px] text-slate-300">Instala temas .json</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onTutorials}
          className="retro-card flex items-center gap-3 rounded-2xl border-[3px] border-[#ffcb05] bg-[#10192e] p-3.5 text-left text-white"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/25 text-2xl">
            🎓
          </span>
          <div className="min-w-0">
            <p className="font-pixel text-[8px] text-[#ffcb05]">GUÍA PASO A PASO</p>
            <p className="font-display text-base font-extrabold leading-tight">Tutoriales</p>
            <p className="text-[11px] text-slate-300">Reglas, TV y crear packs</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="retro-card flex items-center gap-3 rounded-2xl border-[3px] border-[#22c55e] bg-[#10192e] p-3.5 text-left text-white"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600/30 text-2xl">
            📲
          </span>
          <div className="min-w-0">
            <p className="font-pixel text-[8px] text-[#86efac]">INVITAR / APK</p>
            <p className="font-display text-base font-extrabold leading-tight">Compartir APK</p>
            <p className="text-[11px] text-slate-300">QR Wi-Fi y Android TV</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOptions}
          className="retro-card flex items-center gap-3 rounded-2xl border-[3px] border-[#38bdf8] bg-[#10192e] p-3.5 text-left text-white"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600/30 text-2xl">
            ⚙️
          </span>
          <div className="min-w-0">
            <p className="font-pixel text-[8px] text-[#7dd3fc]">AJUSTES</p>
            <p className="font-display text-base font-extrabold leading-tight">Opciones y Red</p>
            <p className="text-[11px] text-slate-300">Audio, 3D y LAN/Offline</p>
          </div>
        </button>
      </section>
    </div>
  );
}
