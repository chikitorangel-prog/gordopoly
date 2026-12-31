// Modo Visor Android TV (16:9 pantalla completa para reuniones).
// Pensado para la tele de la sala mientras cada persona juega desde su celular:
// - Tablero 3D gigante con cámara cinematográfica automática
// - Marcador lateral de jugadores con dinero, propiedades y turno activo
// - Banner de eventos en vivo + código QR de Wi-Fi para unirse al instante
// - Compatible con control remoto Android TV / D-pad / teclado (← → Enter Esc M Q)
import { useEffect, useState } from "react";
import type { BoardDef, GameState } from "../../server/src/boards";
import { Board3D, type CameraMode } from "./Board3D";
import { TrainerAvatar } from "./trainers";
import { tokenIconOrImg } from "./Pickers";
import { fetchNetworkInfo, type NetworkInfo } from "./space-runtime";
import type { AppSettings } from "./MainMenu";

export function TvView({
  board,
  state,
  settings,
  onExit,
  onToggleMusic,
}: {
  board: BoardDef;
  state: GameState | null;
  settings: AppSettings;
  onExit: () => void;
  onToggleMusic: () => void;
}) {
  const [cam, setCam] = useState<CameraMode>("orbit");
  const [showQr, setShowQr] = useState(true);
  const [net, setNet] = useState<NetworkInfo | null>(null);
  const [remSec, setRemSec] = useState<number | null>(null);

  useEffect(() => {
    void fetchNetworkInfo().then(setNet);
  }, []);

  // Temporizador de partida por tiempo en TV
  useEffect(() => {
    if (!state?.endsAt) {
      setRemSec(null);
      return;
    }
    const target = Date.parse(state.endsAt);
    const tick = () => setRemSec(Math.max(0, Math.ceil((target - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [state?.endsAt]);

  // Atajos de control remoto Android TV / teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") {
        e.preventDefault();
        onExit();
      } else if (e.key === "v" || e.key === "V" || e.key === "Enter" || e.key === " ") {
        setCam((c) => (c === "orbit" ? "top" : "orbit"));
      } else if (e.key === "q" || e.key === "Q") {
        setShowQr((v) => !v);
      } else if (e.key === "m" || e.key === "M") {
        onToggleMusic();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit, onToggleMusic]);

  const curSym = board.currencySymbol ?? "₽";
  const currentSeat = state && state.phase === "playing" ? state.seats[state.current] : undefined;
  const winnerSeat = state?.winnerSeatId ? state.seats.find((s) => s.id === state.winnerSeatId) : undefined;
  const recentLogs = state ? state.log.slice(-3).reverse() : [];
  const joinUrl =
    net?.recommended || (typeof window !== "undefined" ? window.location.origin : "http://localhost:3001");
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=148x148&margin=4&data=${encodeURIComponent(joinUrl)}`;

  const ownedCount = (seatId: string) =>
    state ? Object.values(state.owners).filter((o) => o === seatId).length : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#060d1f] text-white select-none">
      {/* Tablero 3D ocupando el 100% de la TV */}
      <Board3D
        board={board}
        state={state}
        onTile={() => {}}
        cameraMode={cam}
        sceneBg={settings.sceneBg}
        quality="high"
        tokenFinish={settings.tokenFinish}
        showTileFigures={settings.showTileFigures}
        cinematicCam={true}
        preview={!state || state.phase === "lobby"}
        className="h-full w-full rounded-none border-0"
      />

      {/* Barra superior flotante */}
      <div className="pointer-events-none fixed inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0b152c]/82 px-4 py-2.5 shadow-xl backdrop-blur-md">
          <span className="rounded-xl bg-[#ffcb05] px-2.5 py-1 font-display text-sm font-black tracking-wider text-[#1b2a4a]">
            GORDOPOLY TV
          </span>
          <div>
            <p className="font-display text-base font-extrabold leading-tight">{board.title}</p>
            <p className="text-[11px] font-semibold text-white/70">
              {state?.phase === "playing"
                ? `En juego · ${state.seats.filter((s) => !s.bankrupt).length} activos`
                : state?.phase === "finished"
                  ? "Partida finalizada"
                  : "Esperando jugadores desde sus celulares…"}
            </p>
          </div>
          {remSec != null && (
            <span
              className={`ml-2 rounded-xl px-3 py-1 font-mono text-base font-black ${
                remSec <= 60 ? "bg-[#e3350d]" : "bg-white/15"
              }`}
            >
              ⏱️ {String(Math.floor(remSec / 60)).padStart(2, "0")}:{String(remSec % 60).padStart(2, "0")}
            </span>
          )}
        </div>

        {/* Indicador central de turno activo */}
        {currentSeat && !winnerSeat && (
          <div
            className="flex items-center gap-3 rounded-2xl border-2 bg-[#0b152c]/88 px-5 py-2.5 shadow-2xl backdrop-blur-md"
            style={{ borderColor: currentSeat.color }}
          >
            <TrainerAvatar trainerId={currentSeat.trainerId} size={44} ringColor={currentSeat.color} />
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#ffcb05]">Turno actual</p>
              <p className="font-display text-xl font-extrabold leading-tight">{currentSeat.name}</p>
            </div>
            {state?.lastDice && (
              <div className="ml-2 flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1 font-display text-lg font-black">
                🎲 {state.lastDice[0]}
                {state.lastDice[1] > 0 ? ` + ${state.lastDice[1]}` : ""}
              </div>
            )}
          </div>
        )}

        {/* Controles rápidos (control remoto / mouse) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCam((c) => (c === "orbit" ? "top" : "orbit"))}
            className="rounded-xl border border-white/20 bg-[#0b152c]/82 px-3 py-2 text-xs font-extrabold backdrop-blur-md hover:bg-white/15"
          >
            🎥 {cam === "orbit" ? "Vista 3D" : "Cenital"}
          </button>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="rounded-xl border border-white/20 bg-[#0b152c]/82 px-3 py-2 text-xs font-extrabold backdrop-blur-md hover:bg-white/15"
          >
            📱 QR
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className="rounded-xl border border-white/20 bg-[#0b152c]/82 px-3 py-2 text-xs font-extrabold backdrop-blur-md hover:bg-white/15"
          >
            {settings.music ? "🎵 Música Sí" : "🔇 Música No"}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl bg-[#e3350d] px-3.5 py-2 text-xs font-extrabold text-white shadow hover:brightness-110"
          >
            ← Salir TV
          </button>
        </div>
      </div>

      {/* Marcador lateral izquierdo */}
      {state && state.seats.length > 0 && (
        <aside className="pointer-events-none fixed left-4 top-24 w-64 space-y-2">
          {state.seats.map((seat, idx) => {
            const isTurn = state.phase === "playing" && state.current === idx && !seat.bankrupt;
            const icon = tokenIconOrImg(seat.tokenDex);
            return (
              <div
                key={seat.id}
                className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 shadow-lg backdrop-blur-md transition ${
                  seat.bankrupt
                    ? "border-white/10 bg-[#0b152c]/50 opacity-45 grayscale"
                    : isTurn
                      ? "scale-[1.03] border-[#ffcb05] bg-[#13254a]/92"
                      : "border-white/15 bg-[#0b152c]/78"
                }`}
              >
                <TrainerAvatar trainerId={seat.trainerId} size={36} ringColor={seat.color} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate font-display text-sm font-extrabold">{seat.name}</span>
                    {seat.kind === "bot" && (
                      <span className="rounded bg-white/15 px-1 text-[9px] font-bold">BOT</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-white/80">
                    <span className="text-[#ffcb05]">
                      {board.mode === "catch" ? `🔴 ${seat.money}` : `${curSym}${seat.money.toLocaleString()}`}
                    </span>
                    <span>🏠 {ownedCount(seat.id)}</span>
                  </div>
                </div>
                {icon.emoji ? (
                  <span className="text-xl">{icon.emoji}</span>
                ) : icon.img ? (
                  <img src={icon.img} alt="" className="h-8 w-8 object-contain" />
                ) : null}
              </div>
            );
          })}
        </aside>
      )}

      {/* Banner gigante de ganador */}
      {winnerSeat && (
        <div className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 flex justify-center px-4">
          <div className="flex flex-col items-center gap-2 rounded-3xl border-4 border-[#ffcb05] bg-[#0b152c]/95 px-10 py-6 text-center shadow-2xl">
            <span className="text-5xl">🏆</span>
            <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#ffcb05]">
              ¡Campeón de Gordopoly!
            </p>
            <p className="font-display text-4xl font-black">{winnerSeat.name}</p>
            {state?.winReason && <p className="text-sm font-semibold text-white/80">{state.winReason}</p>}
          </div>
        </div>
      )}

      {/* Ticker inferior de eventos en vivo */}
      {recentLogs.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 left-4 max-w-xl space-y-1">
          {recentLogs.map((item, i) => (
            <div
              key={item.id}
              className={`rounded-xl border border-white/15 bg-[#0b152c]/82 px-3.5 py-1.5 text-xs font-bold backdrop-blur-md ${
                i === 0 ? "text-sm text-white" : "text-white/65"
              }`}
            >
              {item.text}
            </div>
          ))}
        </div>
      )}

      {/* Tarjeta QR de invitación Wi-Fi en esquina inferior derecha */}
      {showQr && (
        <div className="fixed bottom-4 right-4 flex items-center gap-3 rounded-2xl border border-white/20 bg-[#0b152c]/88 p-3 shadow-2xl backdrop-blur-md">
          <div className="h-24 w-24 overflow-hidden rounded-xl bg-white p-1">
            <img
              src={qrSrc}
              alt={`QR ${joinUrl}`}
              className="h-full w-full object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <div className="max-w-[180px]">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#ffcb05]">
              Únete con tu celular
            </p>
            <p className="mt-1 break-all font-mono text-[11px] font-bold text-white">{joinUrl}</p>
            <p className="mt-1 text-[10px] text-white/60">Pulsa Q para ocultar QR · Esc para salir</p>
          </div>
        </div>
      )}
    </div>
  );
}
