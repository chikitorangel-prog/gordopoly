// Componentes "físicos": tarjetas de título, carta de mazo, billetes y mini-tarjetas,
// recreados como los impresos de las ediciones reales.
import type { BoardDef, SpaceDef } from "../../server/src/boards";
import { pokemonImage } from "./pokemonImages";
import { boardTheme } from "./boardTheme";

export function PokeballMark({ size = 16 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="relative inline-block shrink-0 overflow-hidden rounded-full border border-black/50 align-[-2px]"
      style={{
        width: size,
        height: size,
        background: "linear-gradient(to bottom,#e3350d 0 46%,#222 46% 54%,#fff 54% 100%)",
      }}
    >
      <span
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/60 bg-white"
        style={{ width: size * 0.34, height: size * 0.34 }}
      />
    </span>
  );
}

function bandColor(board: BoardDef, space: SpaceDef): string {
  if (space.group) return board.groups.find((g) => g.id === space.group)?.color ?? "#9db1cc";
  if (space.kind === "railroad") return "#1b2a4a";
  if (space.kind === "utility") return "#7a6a2f";
  return "#2a75bb";
}

function RentRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline gap-1.5 ${strong ? "font-extrabold" : "font-semibold"}`}>
      <span>{label}</span>
      <span aria-hidden className="flex-1 border-b-2 border-dotted border-black/30" />
      <span>{value}</span>
    </div>
  );
}

/** Tarjeta de título de propiedad, como la impresa en la caja. */
export function DeedCard({
  board,
  space,
  ownerName,
  mortgaged,
  level,
  compact,
}: {
  board: BoardDef;
  space: SpaceDef;
  ownerName?: string;
  mortgaged?: boolean;
  level?: number;
  compact?: boolean;
}) {
  const theme = boardTheme(board);
  const color = bandColor(board, space);
  const img = pokemonImage(space.dex);
  const cur = board.currencySymbol ?? "₽";
  const paper = theme.bandOuter ? "#f2fbf0" : "#fffdf2";
  const title =
    space.kind === "location"
      ? "TARJETA DE UBICACIÓN"
      : space.kind === "railroad"
        ? board.id === "gordopolyClassic"
          ? "TÍTULO · ESTACIÓN"
          : "TÍTULO · POKÉ BALL"
        : space.kind === "utility"
          ? "TÍTULO · SERVICIO"
          : "TÍTULO DE PROPIEDAD";
  return (
    <div
      className="deed-in paper-grain relative mx-auto w-full max-w-[320px] rounded-[10px] border-2 border-black/70 p-1.5 shadow-[0_14px_30px_rgba(10,20,40,0.35)]"
      style={{ background: paper, color: "#1b2a4a" }}
      role="img"
      aria-label={`Tarjeta de ${space.name}${ownerName ? `, de ${ownerName}` : ""}`}
    >
      <div className="rounded-[7px] border border-black/50 px-3 pb-3 pt-2">
        <p className="text-center text-[10px] font-extrabold tracking-[0.22em]">{title}</p>
        <div
          className="mt-1.5 rounded-md border-2 border-black/60 px-2 py-1.5 text-center"
          style={{ background: color }}
        >
          {space.sub && (
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.55)]">
              {space.sub}
            </p>
          )}
          <p className="font-display text-xl font-extrabold leading-tight text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
            {theme.dexNumber && space.dex ? `#${space.dex} ` : ""}
            {space.name}
          </p>
        </div>

        <div className="relative flex items-center justify-center py-1">
          {img ? (
            <img
              src={img}
              alt=""
              className={compact ? "h-20 w-20 object-contain" : "h-28 w-28 object-contain"}
              draggable={false}
            />
          ) : (
            <span className="py-3">
              <PokeballMark size={64} />
            </span>
          )}
          {mortgaged && (
            <span className="stamp-in absolute rotate-[-14deg] rounded border-[3px] border-[#c0272d] px-2 py-0.5 font-display text-lg font-extrabold tracking-widest text-[#c0272d] opacity-90">
              HIPOTECADA
            </span>
          )}
          {level != null && level > 0 && (
            <span className="absolute bottom-0 right-0 rounded-full bg-[#1b2a4a] px-2 py-0.5 text-[11px] font-extrabold text-white">
              {level === 5 ? board.hotelName : `${level} ${board.houseName}${level > 1 ? "s" : ""}`}
            </span>
          )}
        </div>

        {board.mode === "catch" ? (
          <div className="space-y-1 text-sm">
            <RentRow label="Costo de exploración" value={`${space.price ?? 0} Poké Balls`} strong />
            <RentRow label="Cuota si pierdes la batalla" value={`${space.price ?? 0} Poké Balls`} />
            <p className="pt-1 text-center text-xs font-semibold opacity-75">
              Completa los 8 tipos para ganar. Con el set completo nadie te la puede quitar.
            </p>
          </div>
        ) : space.kind === "property" && space.rents ? (
          <div className="space-y-1 text-sm">
            <RentRow label="Renta" value={`${cur}${space.rents[0]}`} strong />
            <RentRow label="Con grupo completo" value={`${cur}${(space.rents[0] ?? 0) * 2}`} />
            <RentRow label={`Con 1 ${board.houseName}`} value={`${cur}${space.rents[1]}`} />
            <RentRow label={`Con 2 ${board.houseName}s`} value={`${cur}${space.rents[2]}`} />
            <RentRow label={`Con 3 ${board.houseName}s`} value={`${cur}${space.rents[3]}`} />
            <RentRow label={`Con 4 ${board.houseName}s`} value={`${cur}${space.rents[4]}`} />
            <RentRow label={`Con ${board.hotelName}`} value={`${cur}${space.rents[5]}`} strong />
            <div className="mt-2 border-t border-black/25 pt-1.5">
              <RentRow label={`${board.houseName} cuesta`} value={`${cur}${space.houseCost ?? 0}`} />
              <RentRow label="Valor hipotecario" value={`${cur}${Math.floor((space.price ?? 0) / 2)}`} />
            </div>
          </div>
        ) : space.kind === "railroad" ? (
          <div className="space-y-1 text-sm">
            <RentRow label="Renta con 1 estación" value={`${cur}25`} />
            <RentRow label="Con 2" value={`${cur}50`} />
            <RentRow label="Con 3" value={`${cur}100`} />
            <RentRow label="Con 4" value={`${cur}200`} strong />
            <div className="mt-2 border-t border-black/25 pt-1.5">
              <RentRow label="Valor hipotecario" value={`${cur}${Math.floor((space.price ?? 0) / 2)}`} />
            </div>
          </div>
        ) : (
          <div className="space-y-1 text-sm">
            <p className="text-center font-semibold">
              Renta: 4 veces los dados.
              <br />
              Con los dos servicios: 10 veces.
            </p>
            <div className="mt-2 border-t border-black/25 pt-1.5">
              <RentRow label="Valor hipotecario" value={`${cur}${Math.floor((space.price ?? 0) / 2)}`} />
            </div>
          </div>
        )}

        {space.kind === "property" && (
          <p className="mt-2 text-center text-[10px] font-semibold leading-snug opacity-70">
            Si un jugador posee todo el grupo de color, la renta sin construcciones se duplica.
          </p>
        )}
        <p className="mt-2.5 flex items-center justify-between border-t border-black/25 pt-1.5 text-[11px] font-extrabold uppercase tracking-wide opacity-80">
          <span>{theme.editionLabel}</span>
          <span>{ownerName ? `Dueño: ${ownerName}` : space.price != null ? `Precio ${cur}${space.price}` : ""}</span>
        </p>
        <p className="mt-1 text-center text-[8.5px] font-semibold uppercase tracking-wider opacity-50">
          Gordopoly 3D · Motor Modular
        </p>
      </div>
    </div>
  );
}

/** Mini tarjeta para la mano de propiedades de un jugador. */
export function MiniDeed({
  board,
  space,
  mortgaged,
  level,
  onClick,
}: {
  board: BoardDef;
  space: SpaceDef;
  mortgaged?: boolean;
  level?: number;
  onClick?: () => void;
}) {
  const color = bandColor(board, space);
  const img = pokemonImage(space.dex);
  const inner = (
    <>
      <span className="block h-2.5 w-full rounded-t-[5px]" style={{ background: color }} />
      <span className="flex flex-1 items-center justify-center px-0.5">
        {img ? (
          <img src={img} alt="" className="h-9 w-9 object-contain" draggable={false} />
        ) : (
          <PokeballMark size={26} />
        )}
      </span>
      <span className="block px-0.5 text-center text-[9px] font-extrabold leading-tight text-[#1b2a4a]">
        {space.name}
        {level === 5 ? " ★" : level && level > 0 ? ` ·${level}` : ""}
      </span>
      {space.price != null && (
        <span className="block pb-1 text-center text-[8.5px] font-bold leading-tight text-[#35507a]">
          {board.mode === "catch" ? `×${space.price}` : `${board.currencySymbol ?? "₽"}${space.price}`}
        </span>
      )}
      {mortgaged && (
        <span className="absolute inset-0 flex items-center justify-center rounded-[7px] bg-white/55">
          <span className="rotate-[-16deg] rounded border-2 border-[#c0272d] px-1 text-[8px] font-extrabold tracking-wider text-[#c0272d]">
            HIP.
          </span>
        </span>
      )}
    </>
  );
  const cls =
    "relative flex h-[76px] w-[58px] shrink-0 flex-col overflow-hidden rounded-[7px] border border-black/50 bg-[#fffdf2] shadow-[0_3px_8px_rgba(10,20,40,0.25)] transition hover:-translate-y-1";
  return onClick ? (
    <button type="button" onClick={onClick} className={cls} aria-label={`Ver tarjeta de ${space.name}`} title={space.name}>
      {inner}
    </button>
  ) : (
    <span className={cls} title={space.name}>
      {inner}
    </span>
  );
}

/** Carta de mazo que se voltea al robarla, como en la mesa. */
export function DeckCardFlip({
  board,
  deckName,
  text,
  seatName,
}: {
  board: BoardDef;
  deckName: string;
  text: string;
  seatName?: string;
}) {
  const theme = boardTheme(board);
  const isChance = deckName === board.chanceName;
  const back = `#${(isChance ? theme.deckColors[0] : theme.deckColors[1]).toString(16).padStart(6, "0")}`;
  const face = (
    <div className="paper-grain flex h-full flex-col rounded-[12px] border-2 border-black/60 bg-[#fffdf2] p-4 text-[#1b2a4a] shadow-[0_18px_40px_rgba(10,20,40,0.45)]">
      <div
        className="rounded-lg border border-black/40 px-3 py-2 text-center"
        style={{ background: back }}
      >
        <p className="font-display text-lg font-extrabold uppercase leading-tight text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]">
          {deckName}
        </p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
        <span
          className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-black/25"
          style={{ background: `radial-gradient(circle at 50% 38%, #ffffff, ${back}55)` }}
          aria-hidden
        >
          <PokeballMark size={52} />
        </span>
        <p className="font-display text-xl font-bold leading-snug">{text}</p>
        {seatName && <p className="text-sm font-extrabold opacity-70">— {seatName}</p>}
      </div>
      <p className="text-center text-[10px] font-extrabold uppercase tracking-[0.22em] opacity-60">
        {theme.editionLabel} · toca para cerrar
      </p>
    </div>
  );
  const backFace = (
    <div
      className="flex h-full flex-col items-center justify-center gap-3 rounded-[12px] border-2 border-black/60 p-4 shadow-[0_18px_40px_rgba(10,20,40,0.45)]"
      style={{ background: `repeating-linear-gradient(45deg, ${back} 0 14px, rgba(0,0,0,0.14) 14px 28px)` }}
    >
      <span className="rounded-full bg-white/95 p-3 shadow">
        <PokeballMark size={64} />
      </span>
      <p className="font-display text-center text-xl font-extrabold uppercase leading-tight text-white [text-shadow:0_2px_4px_rgba(0,0,0,0.6)]">
        {deckName}
      </p>
      <p className="font-display text-sm font-extrabold tracking-widest text-white/90">MONOPOLY · Pokémon</p>
    </div>
  );
  return (
    <div className="card-flip-scene mx-auto h-[340px] w-[260px]" role="img" aria-label={`Carta ${deckName}: ${text}`}>
      <div className="card-flip-inner relative h-full w-full">
        <div className="card-face absolute inset-0">{backFace}</div>
        <div className="card-face card-face-front absolute inset-0">{face}</div>
      </div>
    </div>
  );
}

export interface BillDef {
  value: number;
  bg: string;
  bg2: string;
  ink: string;
  foil: string;
  name: string;
  dex: number;
  motto: string;
  serial: string;
}

// Denominaciones y colores fieles a los billetes impresos, con emblema Pokémon,
// banda metálica y guilloché ornamental.
export const BILL_DEFS: BillDef[] = [
  { value: 500, bg: "#f5a542", bg2: "#e88424", ink: "#4a2400", foil: "#ffd86b", name: "Naranja", dex: 150, motto: "LIGA MAESTRA", serial: "PKM-500-A150" },
  { value: 100, bg: "#e2d0ae", bg2: "#cdb58a", ink: "#3f2e12", foil: "#f7e3a1", name: "Café claro", dex: 149, motto: "ALTO MANDO", serial: "PKM-100-B149" },
  { value: 50, bg: "#be98d1", bg2: "#9f72b8", ink: "#2e1640", foil: "#e7d2f7", name: "Morado", dex: 94, motto: "TESORO KANTO", serial: "PKM-050-C094" },
  { value: 20, bg: "#a7dba8", bg2: "#81c484", ink: "#133a18", foil: "#d8f7d9", name: "Verde claro", dex: 1, motto: "BANCO POKÉMON", serial: "PKM-020-D001" },
  { value: 10, bg: "#a7ccf0", bg2: "#7fb1e3", ink: "#122f52", foil: "#d8ecff", name: "Azul claro", dex: 7, motto: "BANCO POKÉMON", serial: "PKM-010-E007" },
  { value: 5, bg: "#f5bac9", bg2: "#e894aa", ink: "#521428", foil: "#ffe0e8", name: "Rosa", dex: 4, motto: "BANCO POKÉMON", serial: "PKM-005-F004" },
  { value: 1, bg: "#fdfcf7", bg2: "#ebe6d5", ink: "#1b2a4a", foil: "#ffe680", name: "Blanco", dex: 25, motto: "MONEDA OFICIAL", serial: "PKM-001-G025" },
];

/** El fajo de billetes de un jugador, por denominación. */
export function BillStack({ amount, currency = "₽" }: { amount: number; currency?: string }) {
  let rest = Math.max(0, amount);
  const parts: (BillDef & { count: number })[] = [];
  for (const bill of BILL_DEFS) {
    const count = Math.floor(rest / bill.value);
    if (count > 0) {
      parts.push({ ...bill, count });
      rest -= count * bill.value;
    }
  }
  if (parts.length === 0) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1" aria-label={`Billetes: ${parts.map((p) => `${p.count} de ${currency}${p.value}`).join(", ")}`}>
      {parts.map((p) => {
        const emblem = pokemonImage(p.dex);
        return (
          <span
            key={p.value}
            className="relative inline-flex items-center gap-1 overflow-hidden rounded-[5px] border border-black/45 px-1.5 py-0.5 text-[11px] font-extrabold shadow-sm"
            style={{
              background: `linear-gradient(135deg, ${p.bg}, ${p.bg2})`,
              color: p.ink,
            }}
            title={`${p.count} billete(s) de ${currency}${p.value} (${p.name})`}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-[1.5px] rounded-[3px] border border-current/35"
            />
            {emblem ? (
              <img src={emblem} alt="" className="relative h-3.5 w-3.5 object-contain" draggable={false} />
            ) : (
              <PokeballMark size={12} />
            )}
            <span className="relative">{currency}{p.value}</span>
            {p.count > 1 && <span className="relative opacity-75">×{p.count}</span>}
          </span>
        );
      })}
    </div>
  );
}


/** Reverso impreso de la tarjeta de título: el lado hipotecario. */
export function DeedCardBack({ board, space }: { board: BoardDef; space: SpaceDef }) {
  const theme = boardTheme(board);
  const color = bandColor(board, space);
  const img = pokemonImage(space.dex);
  return (
    <div
      className="deed-in paper-grain relative mx-auto w-full max-w-[320px] rounded-[10px] border-2 border-black/70 bg-[#e8e2d2] p-1.5 text-[#1b2a4a] shadow-[0_14px_30px_rgba(10,20,40,0.35)]"
      role="img"
      aria-label={`Reverso hipotecario de ${space.name}`}
    >
      <div className="rounded-[7px] border border-black/50 px-4 py-5 text-center">
        <p className="text-[10px] font-extrabold tracking-[0.22em]">HIPOTECADA</p>
        <div className="mx-auto mt-2 h-2.5 w-24 rounded-full" style={{ background: color }} aria-hidden />
        <p className="font-display mt-2 text-xl font-extrabold leading-tight">
          {theme.dexNumber && space.dex ? `#${space.dex} ` : ""}
          {space.name}
        </p>
        {img && <img src={img} alt="" className="mx-auto mt-1 h-20 w-20 object-contain opacity-70 grayscale" draggable={false} />}
        <p className="mt-2 text-sm font-semibold leading-snug">
          Valor hipotecario
          <span className="font-display block text-3xl font-extrabold">
            {board.currencySymbol ?? "₽"}{Math.floor((space.price ?? 0) / 2)}
          </span>
        </p>
        <p className="mt-2 text-xs font-semibold leading-snug opacity-75">
          Para levantar la hipoteca paga el valor hipotecario más 10% de interés.
          Mientras esté hipotecada no cobra renta.
        </p>
        <p className="mt-4 border-t border-black/25 pt-2 text-[10px] font-extrabold uppercase tracking-wider opacity-70">
          {theme.editionLabel} · Pokémon © Nintendo
        </p>
      </div>
    </div>
  );
}

/** Billete Pokémon de colección impreso, frente o reverso, con guilloché SVG, banda holográfica, logos y emblema. */
export function PrintedBill({ bill, back = false }: { bill: BillDef; back?: boolean }) {
  const emblem = pokemonImage(bill.dex);
  const corner = (cls: string) => (
    <span
      className={`font-display absolute z-10 flex items-center justify-center rounded-full border border-current/55 bg-white/55 px-2 py-0.5 text-[13px] font-extrabold leading-none shadow-xs ${cls}`}
      aria-hidden
    >
      ₽{bill.value}
    </span>
  );
  return (
    <div
      className="bill-guilloche relative flex h-36 w-full items-center justify-between overflow-hidden rounded-[10px] border-2 border-black/55 px-5 shadow-[0_12px_26px_rgba(10,20,40,0.34)]"
      style={{
        background: `radial-gradient(ellipse at 50% 45%, ${bill.bg}, ${bill.bg2})`,
        color: bill.ink,
      }}
      role="img"
      aria-label={`Billete de ₽${bill.value} ${bill.name.toLowerCase()}${back ? ", reverso" : ""}`}
    >
      {/* Marco ornamental guilloché SVG + marca de agua Poké Ball */}
      <svg
        aria-hidden
        viewBox="0 0 360 144"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <rect x="5" y="5" width="350" height="134" rx="7" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.55" />
        <rect x="10" y="10" width="340" height="124" rx="5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 3" opacity="0.45" />
        {/* Rosetas ornamentales de fondo */}
        <circle cx="180" cy="72" r="56" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 4" opacity="0.28" />
        <circle cx="180" cy="72" r="48" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.22" />
        {/* Marca de agua Poké Ball lateral */}
        <g opacity="0.11" stroke="currentColor" fill="none" strokeWidth="3">
          <circle cx="62" cy="72" r="30" />
          <line x1="32" y1="72" x2="92" y2="72" />
          <circle cx="62" cy="72" r="9" />
          <circle cx="298" cy="72" r="30" />
          <line x1="268" y1="72" x2="328" y2="72" />
          <circle cx="298" cy="72" r="9" />
        </g>
        {/* Esquinas decorativas */}
        <path d="M12 28 Q24 24 28 12" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
        <path d="M348 28 Q336 24 332 12" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
        <path d="M12 116 Q24 120 28 132" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
        <path d="M348 116 Q336 120 332 132" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
      </svg>

      {/* Banda vertical metálica / seguridad */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-2 right-[27%] w-3 opacity-55"
        style={{
          background: `linear-gradient(180deg, transparent, ${bill.foil}, #ffffff, ${bill.foil}, transparent)`,
        }}
      />

      {corner("left-3 top-2.5")}
      {corner("right-3 top-2.5")}
      {corner("bottom-2.5 left-3")}
      {corner("bottom-2.5 right-3")}

      {back ? (
        <>
          <span className="relative z-10 flex flex-col items-center gap-1 pl-2">
            <PokeballMark size={42} />
            <span className="text-[8.5px] font-extrabold uppercase tracking-[0.2em] opacity-80">
              {bill.motto}
            </span>
          </span>
          <span className="relative z-10 text-center">
            <span className="inline-block rounded-md border border-current/45 bg-white/40 px-3 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.24em]">
              Banco Pokémon
            </span>
            <span className="font-display mt-1 block text-5xl font-extrabold leading-none tracking-tight">
              ₽{bill.value}
            </span>
            <span className="mt-0.5 block text-[9.5px] font-extrabold uppercase tracking-[0.22em] opacity-80">
              MONOPOLY · POKÉMON
            </span>
          </span>
          <span className="relative z-10 flex flex-col items-center gap-1 pr-2">
            <PokeballMark size={42} />
            <span className="font-mono text-[8px] font-bold opacity-70">{bill.serial}</span>
          </span>
        </>
      ) : (
        <>
          <span className="relative z-10 pl-1 text-left">
            <span className="inline-flex items-center gap-1 rounded bg-current/10 px-1.5 py-0.5">
              <PokeballMark size={13} />
              <span className="text-[8.5px] font-extrabold uppercase tracking-[0.18em]">
                Banco Pokémon
              </span>
            </span>
            <span className="font-display mt-1 block text-[14px] font-extrabold uppercase leading-[1.05] tracking-wide">
              Monopoly
              <br />
              Pokémon
            </span>
            <span className="mt-1 block font-mono text-[8px] font-bold tracking-wider opacity-70">
              {bill.serial}
            </span>
          </span>

          {/* Medallón central con Pokémon de la denominación */}
          <span
            className="relative z-10 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-[2.5px] border-current/65 shadow-inner"
            style={{
              background: `radial-gradient(circle at 45% 32%, #ffffff 0%, ${bill.foil}88 65%, ${bill.bg2}cc 100%)`,
            }}
            aria-hidden
          >
            {emblem ? (
              <img
                src={emblem}
                alt=""
                className="h-20 w-20 object-contain drop-shadow-[0_4px_5px_rgba(0,0,0,0.28)]"
                draggable={false}
              />
            ) : (
              <PokeballMark size={48} />
            )}
          </span>

          <span className="relative z-10 pr-1 text-right">
            <span className="block text-[8.5px] font-extrabold uppercase tracking-[0.2em] opacity-75">
              {bill.motto}
            </span>
            <span className="font-display block text-4xl font-extrabold leading-none tracking-tight">
              ₽{bill.value}
            </span>
            <span className="mt-0.5 block text-[9.5px] font-extrabold uppercase tracking-widest opacity-80">
              {bill.name}
            </span>
          </span>
        </>
      )}
    </div>
  );
}

/** Confeti de victoria. */
export function Confetti() {
  const colors = ["#e3350d", "#ffcb05", "#2a75bb", "#3fae4a", "#b48ec7", "#f39c3c"];
  const pieces = Array.from({ length: 60 }, (_, i) => {
    const left = (i * 37) % 100;
    const delay = ((i * 13) % 20) / 10;
    const dur = 2.6 + ((i * 7) % 14) / 10;
    const size = 6 + ((i * 11) % 7);
    return { left, delay, dur, size, color: colors[i % colors.length], round: i % 3 === 0 };
  });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-[-4vh]"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            background: p.color,
            borderRadius: p.round ? "50%" : 2,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
          }}
        />
      ))}
    </div>
  );
}
