// Vista física limpia: el tablero impreso cenital, sin entorno inventado.
// Casillas rectangulares como las del tablero real (esquinas cuadradas),
// texto orientado hacia cada lado, centro con el mapa y los mazos, y zoom
// con botones, arrastre, rueda y pellizco para leer casilla por casilla.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { BoardDef, SpaceDef } from "../../server/src/boards";
import { pokemonImage } from "./pokemonImages";
import { boardTheme, centerArtworkDataUrl } from "./Board3D";
import { PokeballMark } from "./physical";

function BallVariant({ name, size }: { name: string; size: string }) {
  const top = name.includes("Super")
    ? "#2a75bb"
    : name.includes("Ultra")
      ? "#2b2b2b"
      : name.includes("Master")
        ? "#7b4bb7"
        : "#e3350d";
  return (
    <span
      aria-hidden
      className="relative inline-block shrink-0 overflow-hidden rounded-full border border-black/50"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(to bottom, ${top} 0 46%, #1b2a4a 46% 54%, #fff 54% 100%)`,
      }}
    >
      <span className="absolute left-1/2 top-1/2 h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/60 bg-white" />
      {name.includes("Ultra") && (
        <>
          <span className="absolute left-[14%] top-[8%] h-[34%] w-[16%] bg-[#ffcb05]" />
          <span className="absolute right-[14%] top-[8%] h-[34%] w-[16%] bg-[#ffcb05]" />
        </>
      )}
      {name.includes("Master") && (
        <span className="absolute inset-x-0 top-[6%] text-center font-display text-[1.6cqw] font-extrabold leading-none text-white">
          M
        </span>
      )}
    </span>
  );
}

type Side = "bottom" | "left" | "top" | "right" | "corner";

function PrintedTile({
  board,
  space,
  side,
  unit,
  onTile,
}: {
  board: BoardDef;
  space: SpaceDef;
  side: Side;
  unit: number;
  onTile: (space: SpaceDef) => void;
}) {
  const theme = boardTheme(board);
  const img = pokemonImage(space.dex);
  const color = space.group
    ? board.groups.find((g) => g.id === space.group)?.color
    : undefined;
  const isProp = space.kind === "property" || space.kind === "location";
  const rotate = side === "left" ? 90 : side === "right" ? -90 : side === "top" ? 180 : 0;
  const corner = side === "corner";
  const innerW = corner ? unit * 1.55 : unit * 1.55;
  const innerH = corner ? unit * 1.55 : unit;
  const bg =
    space.kind === "chance"
      ? "#2a9db8"
      : space.kind === "adventure"
        ? "#7b4bb7"
        : space.kind === "community"
          ? "#e3350d"
          : space.kind === "challenge"
            ? "#f7922c"
            : space.kind === "tax"
              ? "#35507a"
              : theme.tileBg;
  const lightText = ["chance", "adventure", "community", "challenge", "tax"].includes(space.kind);

  return (
    <button
      type="button"
      onClick={() => onTile(space)}
      aria-label={`Casilla ${space.name}${space.price != null ? `, precio ${space.price}` : ""}`}
      className="relative block h-full min-h-0 w-full overflow-hidden border border-[#1b2a4a]/70 p-0"
      style={{ background: bg }}
    >
      <span
        className="absolute left-1/2 top-1/2 flex flex-col items-center overflow-hidden"
        style={{
          width: `${innerW}cqw`,
          height: `${innerH}cqw`,
          transform: `translate(-50%,-50%) rotate(${rotate}deg)`,
          color: lightText ? "#ffffff" : "#1b2a4a",
        }}
      >
        {color && isProp && !theme.bandOuter && (
          <span
            className="block w-full shrink-0 border-b border-black/40"
            style={{ height: "17%", background: color }}
            aria-hidden
          />
        )}
        <span className="flex min-h-0 w-full flex-1 flex-col items-center justify-start px-[0.3cqw] pt-[0.35cqw]">
          {space.kind === "go" ? (
            <>
              <span className="text-center text-[1.35cqw] font-bold leading-tight">
                {board.mode === "catch" ? "Cobra 2 Poké Balls" : "Cobra ₽200 al pasar"}
              </span>
              <span className="font-display text-[3.4cqw] font-extrabold leading-none text-[#e3350d]">
                SALIDA
              </span>
              <span className="text-[4.2cqw] font-extrabold leading-none text-[#e3350d]" aria-hidden>
                ➜
              </span>
            </>
          ) : space.kind === "jail" ? (
            <>
              <span className="text-[1.3cqw] font-bold leading-tight">Solo de visita</span>
              <span
                className="relative mt-[0.4cqw] block h-[6.2cqw] w-[6.2cqw] border-[0.35cqw] border-[#1b2a4a] bg-[#f7922c]"
                aria-hidden
              >
                {[18, 38, 58, 78].map((x) => (
                  <span
                    key={x}
                    className="absolute top-0 h-full w-[0.55cqw] bg-[#1b2a4a]"
                    style={{ left: `${x}%` }}
                  />
                ))}
                <span className="absolute left-1/2 top-[16%] flex h-[2.4cqw] w-[2.4cqw] -translate-x-1/2 items-center justify-center rounded-full border border-[#1b2a4a] bg-white text-[1.4cqw]">
                  🙂
                </span>
              </span>
              <span className="font-display mt-[0.3cqw] text-[2.2cqw] font-extrabold leading-none">
                CÁRCEL
              </span>
            </>
          ) : space.kind === "gotojail" ? (
            <>
              <span className="text-[4.6cqw] leading-none" aria-hidden>
                👮
              </span>
              <span className="font-display text-center text-[2cqw] font-extrabold leading-[1.05]">
                VE A LA
                <br />
                CÁRCEL
              </span>
            </>
          ) : space.kind === "free" ? (
            <>
              <span className="font-display text-center text-[1.7cqw] font-extrabold leading-[1.05]">
                ESTACIONAMIENTO
              </span>
              <span className="text-[4.8cqw] leading-none" aria-hidden>
                🚗
              </span>
              <span className="font-display text-[2.2cqw] font-extrabold leading-none">LIBRE</span>
            </>
          ) : (
            <>
              {space.sub && isProp && (
                <span className="w-full truncate text-center text-[1.15cqw] font-bold uppercase leading-tight text-[#35507a]">
                  {space.sub}
                </span>
              )}
              <span className="w-full text-center font-display text-[1.62cqw] font-extrabold leading-[1.04]">
                {theme.dexNumber && space.dex && isProp ? `#${space.dex} ` : ""}
                {space.name}
              </span>
              <span className="flex min-h-0 w-full flex-1 items-center justify-center">
                {space.kind === "railroad" && !space.dex ? (
                  <BallVariant name={space.name} size="4.6cqw" />
                ) : img ? (
                  theme.ovalArt && (isProp || space.kind === "utility") ? (
                    <span
                      className="flex items-center justify-center overflow-hidden rounded-[50%] border border-[#1b2a4a]/40"
                      style={{
                        width: "6.4cqw",
                        height: "5.2cqw",
                        background: "radial-gradient(circle at 50% 38%, #ffffff, #cfe0ee)",
                      }}
                    >
                      <img src={img} alt="" className="h-[4.8cqw] w-[4.8cqw] object-contain" draggable={false} />
                    </span>
                  ) : (
                    <img src={img} alt="" className="max-h-full w-[5.6cqw] object-contain" draggable={false} />
                  )
                ) : space.kind === "chance" || space.kind === "adventure" ? (
                  <span className="font-display text-[4.6cqw] font-extrabold leading-none">?</span>
                ) : space.kind === "tax" ? (
                  <span className="font-display text-[4.2cqw] font-extrabold leading-none text-[#ffcb05]">₽</span>
                ) : (
                  <PokeballMark size={26} />
                )}
              </span>
              {space.price != null && (isProp || space.kind === "railroad" || space.kind === "utility") && (
                <span className="pb-[0.35cqw] text-[1.45cqw] font-extrabold leading-none">
                  {board.mode === "catch" ? `×${space.price} Poké Balls` : `₽${space.price}`}
                </span>
              )}
              {space.kind === "tax" && space.sub && (
                <span className="pb-[0.35cqw] text-[1.35cqw] font-bold leading-none">{space.sub}</span>
              )}
            </>
          )}
        </span>
        {color && isProp && theme.bandOuter && (
          <span
            className="block w-full shrink-0 border-t border-black/40"
            style={{ height: "17%", background: color }}
            aria-hidden
          />
        )}
      </span>
    </button>
  );
}

export function PrintedBoard({
  board,
  onTile,
}: {
  board: BoardDef;
  onTile: (space: SpaceDef) => void;
}) {
  const total = board.spaces.length;
  const side = total / 4;
  const unit = 100 / (side - 1 + 3.1);
  const [centerUrl, setCenterUrl] = useState("");
  const [scale, setScale] = useState(1);
  const [origin, setOrigin] = useState("50% 50%");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number; moved: number } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    setCenterUrl(centerArtworkDataUrl(board));
    setScale(1);
    setPan({ x: 0, y: 0 });
    setOrigin("50% 50%");
  }, [board]);

  const clampScale = (v: number) => Math.min(4, Math.max(1, v));
  const zoomBy = (factor: number) =>
    setScale((s) => {
      const next = clampScale(s * factor);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  const focus = (o: string, s: number) => {
    setOrigin(o);
    setScale(s);
    setPan({ x: 0, y: 0 });
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        dist: Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0)),
        scale,
        moved: 0,
      };
    } else {
      gesture.current = { dist: 0, scale, moved: 0 };
    }
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0));
      if (gesture.current.dist > 0) {
        setScale(clampScale(gesture.current.scale * (dist / gesture.current.dist)));
        gesture.current.moved += 4;
      }
    } else if (scale > 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      gesture.current.moved += Math.abs(dx) + Math.abs(dy);
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
    }
  };
  const endPointer = (e: ReactPointerEvent) => {
    if ((gesture.current?.moved ?? 0) > 8) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 60);
    }
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) gesture.current = null;
  };

  const posOf = (index: number): { row: number; col: number; side: Side } => {
    const n = side;
    if (index === 0) return { row: n, col: n, side: "corner" };
    if (index === n) return { row: n, col: 0, side: "corner" };
    if (index === 2 * n) return { row: 0, col: 0, side: "corner" };
    if (index === 3 * n) return { row: 0, col: n, side: "corner" };
    if (index < n) return { row: n, col: n - index, side: "bottom" };
    if (index < 2 * n) return { row: n - (index - n), col: 0, side: "left" };
    if (index < 3 * n) return { row: 0, col: index - 2 * n, side: "top" };
    return { row: index - 3 * n, col: n, side: "right" };
  };

  const deckColors = boardTheme(board).deckColors;
  const deckStyle = (i: number) => ({
    background: `#${(deckColors[i] ?? 0x2a75bb).toString(16).padStart(6, "0")}`,
  });

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Zoom del tablero impreso">
        <button
          type="button"
          aria-label="Alejar tablero"
          onClick={() => zoomBy(1 / 1.35)}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-extrabold text-[var(--text)] shadow-sm"
        >
          −
        </button>
        <span className="min-w-14 text-center text-sm font-extrabold text-[var(--dim)]" aria-live="polite">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          aria-label="Acercar tablero"
          onClick={() => zoomBy(1.35)}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-extrabold text-[var(--text)] shadow-sm"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => focus("50% 50%", 1)}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-extrabold text-[var(--text)] shadow-sm"
        >
          ⤢ Todo el tablero
        </button>
        <span className="mx-1 hidden h-6 w-px bg-[var(--border)] sm:block" aria-hidden />
        {(
          [
            ["Centro", "50% 50%", 1.7],
            ["Abajo", "50% 100%", 2.2],
            ["Izquierda", "0% 50%", 2.2],
            ["Arriba", "50% 0%", 2.2],
            ["Derecha", "100% 50%", 2.2],
          ] as [string, string, number][]
        ).map(([label, o, s]) => (
          <button
            key={label}
            type="button"
            aria-label={`Acercar lado ${label.toLowerCase()} del tablero`}
            onClick={() => focus(o, s)}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-bold text-[var(--text)] shadow-sm"
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mb-2 text-xs font-semibold text-[var(--dim)]">
        Pellizca o usa + para acercar, arrastra para moverte y toca una casilla para ver su tarjeta.
      </p>
      <div
        className="relative mx-auto w-full max-w-[820px] touch-none select-none overflow-hidden rounded-[10px] border-4 border-[#1b2a4a] shadow-[0_18px_40px_rgba(20,30,55,0.35)]"
        style={{ aspectRatio: "1 / 1", background: "#e9e2d4", containerType: "inline-size" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onWheel={(e) => {
          if (e.ctrlKey || scale > 1) zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
        }}
        role="group"
        aria-label={`Tablero impreso ${board.title} con zoom`}
      >
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: `1.55fr repeat(${side - 1}, 1fr) 1.55fr`,
            gridTemplateRows: `1.55fr repeat(${side - 1}, 1fr) 1.55fr`,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: origin,
            transition: pointers.current.size === 0 ? "transform 0.25s ease" : undefined,
          }}
        >
          {/* Centro impreso: mapa de la región + banner + mazos */}
          <div
            className="relative overflow-hidden"
            style={{ gridRow: `2 / ${side + 1}`, gridColumn: `2 / ${side + 1}` }}
          >
            {centerUrl && (
              <img src={centerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            )}
            <span aria-hidden className="absolute inset-y-0 left-1/2 w-[0.35cqw] bg-black/15" />
            <span aria-hidden className="absolute inset-x-0 top-1/2 h-[0.35cqw] bg-black/15" />
            {[
              { name: board.chanceName, i: 0, cls: "left-[6%] top-[58%] -rotate-[38deg]" },
              { name: board.communityName, i: 1, cls: "right-[6%] top-[16%] -rotate-[38deg]" },
            ].map((deck) => (
              <span
                key={deck.name}
                aria-hidden
                className={`absolute flex h-[26%] w-[19%] flex-col items-center justify-center gap-[0.5cqw] rounded-[0.8cqw] border-[0.35cqw] border-white/90 p-[0.6cqw] text-center shadow-[0.7cqw_0.9cqw_0_rgba(20,30,55,0.35)] ${deck.cls}`}
                style={deckStyle(deck.i)}
              >
                <PokeballMark size={30} />
                <span className="font-display text-[1.7cqw] font-extrabold uppercase leading-[1.05] text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]">
                  {deck.name}
                </span>
              </span>
            ))}
          </div>
          {board.spaces.map((space) => {
            const { row, col, side: s } = posOf(space.index);
            return (
              <div key={space.index} className="relative min-h-0" style={{ gridRow: row + 1, gridColumn: col + 1 }}>
                <div className="absolute inset-0">
                  <PrintedTile
                    board={board}
                    space={space}
                    side={s}
                    unit={unit}
                    onTile={(sp) => {
                      if (!suppressClick.current) onTile(sp);
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
