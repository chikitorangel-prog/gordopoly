// Menú de réplica: ver el tablero, las fichas, las tarjetas y las piezas
// de cada edición física por separado y en detalle.
import { useState } from "react";
import {
  BOARDS,
  getBoard,
  type BoardDef,
  type BoardId,
  type SpaceDef,
} from "../../server/src/boards";
import { pokemonImage } from "./pokemonImages";
import { Board3D, boardTheme } from "./Board3D";
import { BILL_DEFS, DeedCard, DeedCardBack, MiniDeed, PokeballMark, PrintedBill } from "./physical";
import { PrintedBoard } from "./PrintedBoard";

type Tab = "tablero" | "fichas" | "tarjetas" | "piezas";

// Contenido de la caja según Bulbapedia y los reglamentos de cada edición.
const BOX_CONTENTS: Record<string, string[]> = {
  kanto2014: [
    "1 tablero con el mapa de Kanto y sus 8 gimnasios",
    "6 fichas de metal coleccionables (10 en la exclusiva de GameStop)",
    "28 tarjetas de título de propiedad",
    "16 cartas del Profesor Oak y 16 de Batalla de Entrenador",
    "32 Poké Marts esculpidos y 12 Centros Pokémon esculpidos",
    "Billetes Pokémon en 7 denominaciones",
    "2 dados (azul y rojo)",
    "Reglamento",
  ],
  johto2016: [
    "1 tablero con el mapa de Johto y sus 8 gimnasios",
    "6 fichas de metal coleccionables",
    "28 tarjetas de título de propiedad",
    "16 cartas del Profesor Elm y 16 de Batalla de Entrenador",
    "32 Poké Marts esculpidos y 12 Centros Pokémon esculpidos",
    "Billetes Pokémon: ₽500 naranja, ₽100 café, ₽50 morado, ₽20 verde, ₽10 azul, ₽5 rosa, ₽1 blanco",
    "2 dados (azul y rojo)",
    "Reglamento",
  ],
  edition2024: [
    "1 tablero de ubicaciones por tipo",
    "4 fichas de plástico: Pikachu, Sprigatito, Fuecoco y Quaxly",
    "48 fichas de Pokémon salvajes (6 por tipo)",
    "90 Poké Balls de cartón",
    "1 dado numerado y 1 dado de captura",
    "Cartas de Aventura y de Desafío",
    "4 registros de tipos, uno por jugador",
    "Reglamento",
  ],
  kanto1999: [
    "1 tablero a todo color con el mapa anime de Kanto",
    "6 fichas coleccionables (edición pintada o edición pewter)",
    "28 tarjetas de título Pokémon con nombre y número",
    "16 cartas del Profesor Oak y 16 de Batalla de Entrenador (Ash)",
    "32 Centros Pokémon azules translúcidos y 12 Poké Marts rojos",
    "Billetes Pokémon en 7 denominaciones",
    "2 dados (1 rojo y 1 blanco)",
    "Charolas plásticas para el banco y las piezas",
    "Reglamento con reglas opcionales Pokémon Power",
  ],
  johto2001: [
    "1 tablero a todo color con el mapa anime de Johto",
    "6 fichas pintadas: Pikachu, Chikorita, Cyndaquil, Totodile, Bellossom y Marill",
    "28 tarjetas de título Pokémon con nombre y número",
    "16 cartas del Profesor Elm y 16 de Ash",
    "32 Centros Pokémon azules translúcidos y 12 Poké Marts rojos",
    "Billetes Pokémon en 7 denominaciones",
    "2 dados (1 rojo y 1 blanco)",
    "Charolas plásticas para el banco y las piezas",
    "Reglamento con reglas opcionales Pokémon Power",
  ],
};

export type TokenFinish = "metal" | "pewter" | "painted" | "plastic";

function finishOf(board: BoardDef, setName: string): TokenFinish {
  if (/pewter/i.test(setName)) return "pewter";
  if (/metal/i.test(setName)) return "metal";
  if (/plástico/i.test(setName)) return "plastic";
  return boardTheme(board).tokenStyle;
}

const FINISH_INFO: Record<TokenFinish, { label: string; desc: string; filter: string; base: string; backdrop: string }> = {
  metal: {
    label: "Metal plateado pulido",
    desc: "Pieza fundida en metal plateado con sombreado de alto contraste y base grabada.",
    filter: "grayscale(1) contrast(1.22) brightness(0.96) saturate(0.2)",
    base: "linear-gradient(180deg,#e6edf5,#9aa7b8 55%,#5f6c7d)",
    backdrop: "linear-gradient(180deg,#1e293b,#0b1120)",
  },
  pewter: {
    label: "Pewter gris mate",
    desc: "Variante pewter de 1999: metal gris oscuro satinado, distinta de la pintada.",
    filter: "grayscale(1) contrast(1.16) brightness(0.76)",
    base: "linear-gradient(180deg,#8b929c,#5d646e 55%,#3f454e)",
    backdrop: "linear-gradient(180deg,#1c2128,#0b0d11)",
  },
  painted: {
    label: "Pintada a mano 3D",
    desc: "Figura pintada a todo color con acabado brillante tipo Escarlata sobre base redonda.",
    filter: "saturate(1.2) contrast(1.08)",
    base: "linear-gradient(180deg,#ffffff,#cfd8e3 55%,#9fb0c2)",
    backdrop: "linear-gradient(180deg,#bfe0f7,#eaf6ff 55%,#cdeac8)",
  },
  plastic: {
    label: "Plástico brillante (Escarlata)",
    desc: "Figura 3D de plástico satinado a todo color con reflejo limpio y registro de tipos.",
    filter: "saturate(1.24) contrast(1.08) brightness(1.02)",
    base: "linear-gradient(180deg,#ffffff,#d7e2ee 55%,#a9bccd)",
    backdrop: "linear-gradient(180deg,#ffe9b8,#fff7e0 55%,#d8f3c8)",
  },
};

function TokenPedestal({
  board,
  dex,
  name,
  setName,
  big,
  turn = 0,
}: {
  board: BoardDef;
  dex: number;
  name: string;
  setName: string;
  big?: boolean;
  turn?: number;
}) {
  const img = pokemonImage(dex);
  const finish = finishOf(board, setName);
  const info = FINISH_INFO[finish];
  const dark = finish === "metal" || finish === "pewter";
  const squeeze = Math.max(0.16, Math.abs(Math.cos((turn * Math.PI) / 180)));
  const layers = [10, 7.5, 5, 2.5];
  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex items-end justify-center overflow-hidden rounded-2xl border border-black/35 shadow-inner ${
          big ? "h-72 w-72 max-w-full" : "h-40 w-full"
        }`}
        style={{ background: info.backdrop }}
      >
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[22%]"
          style={{
            background: dark
              ? "linear-gradient(180deg,rgba(255,255,255,0.14),rgba(0,0,0,0.55))"
              : "linear-gradient(180deg,rgba(255,255,255,0.35),rgba(60,90,50,0.28))",
          }}
        />
        <span aria-hidden className="absolute bottom-[13%] h-4 w-28 rounded-[50%] bg-black/40 blur-[3px]" />
        {/* Base redonda de la pieza, con aro y placa grabada */}
        <span
          aria-hidden
          className="absolute bottom-[11%] flex h-5 w-32 items-center justify-center rounded-[50%] border border-black/50 shadow"
          style={{ background: info.base }}
        >
          <span
            className={`font-display text-[9px] font-extrabold uppercase tracking-[0.18em] ${
              dark ? "text-[#2b3444]" : "text-[#35507a]"
            }`}
          >
            {name}
          </span>
        </span>
        {img && (
          <span
            className={`relative mb-[15%] block ${big ? "h-56 w-56" : "h-32 w-32"}`}
            style={{ transform: `scaleX(${squeeze})` }}
            aria-hidden
          >
            {layers.map((off) => (
              <img
                key={off}
                src={img}
                alt=""
                className="absolute inset-0 h-full w-full object-contain"
                style={{
                  transform: `translateX(${off}px)`,
                  filter: `${info.filter} brightness(0.42)`,
                  opacity: 0.9,
                }}
                draggable={false}
              />
            ))}
            <img
              src={img}
              alt={`Ficha ${name}, ${info.label.toLowerCase()}`}
              className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_12px_rgba(10,20,40,0.4)]"
              style={{ filter: info.filter }}
              draggable={false}
            />
          </span>
        )}
        <span
          aria-hidden
          className="token-shine pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
        <span
          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
            dark ? "bg-white/15 text-white" : "bg-black/10 text-[#1b2a4a]"
          }`}
        >
          {finish === "metal" ? "Metal" : finish === "pewter" ? "Pewter" : finish === "plastic" ? "Plástico" : "Pintada"}
        </span>
      </div>
      <p className="font-display mt-2 text-center text-base font-extrabold leading-tight text-[var(--text)]">
        #{dex} {name}
      </p>
      <p className="text-center text-xs font-bold text-[var(--dim)]">{info.label}</p>
      {big && <p className="mt-1 max-w-64 text-center text-xs font-semibold text-[var(--dim)]">{info.desc}</p>}
    </div>
  );
}

function DeckBack({ board, which }: { board: BoardDef; which: "chance" | "community" }) {
  const theme = boardTheme(board);
  const color = `#${(which === "chance" ? theme.deckColors[0] : theme.deckColors[1])
    .toString(16)
    .padStart(6, "0")}`;
  const name = which === "chance" ? board.chanceName : board.communityName;
  const pikachu = pokemonImage(25);
  return (
    <div className="relative h-56 w-40" role="img" aria-label={`Reverso de carta ${name}, mazo de 16`}>
      {[10, 6, 3].map((off) => (
        <span
          key={off}
          aria-hidden
          className="absolute inset-0 rounded-xl border border-black/40 bg-[#f7f2e2]"
          style={{ transform: `translate(${off}px, ${off}px)` }}
        />
      ))}
      <div
        className="paper-grain relative flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-black/60 p-3 shadow-[0_12px_24px_rgba(10,20,40,0.35)]"
        style={{
          background: `repeating-linear-gradient(45deg, ${color} 0 14px, rgba(0,0,0,0.16) 14px 28px)`,
        }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-2 rounded-lg border-2 border-white/85" />
        {pikachu ? (
          <img src={pikachu} alt="" className="h-24 w-24 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.4)]" draggable={false} />
        ) : (
          <span className="rounded-full bg-white/95 p-2.5 shadow">
            <PokeballMark size={52} />
          </span>
        )}
        <p className="font-display text-center text-lg font-extrabold uppercase leading-tight text-white [text-shadow:0_2px_4px_rgba(0,0,0,0.65)]">
          {name}
        </p>
        <p className="text-[10px] font-extrabold tracking-[0.22em] text-white/90">
          MONOPOLY · Pokémon · {theme.editionLabel}
        </p>
      </div>
    </div>
  );
}

export function ReplicaGallery({
  initialBoardId,
  onClose,
}: {
  initialBoardId: BoardId;
  onClose: () => void;
}) {
  const [boardId, setBoardId] = useState<BoardId>(initialBoardId);
  const [tab, setTab] = useState<Tab>("tablero");
  const [detail, setDetail] = useState<SpaceDef | null>(null);
  const [bigToken, setBigToken] = useState<{ dex: number; name: string; setName: string } | null>(null);
  const [boardView, setBoardView] = useState<"printed" | "mesa">("printed");
  const [deedBack, setDeedBack] = useState(false);
  const [billBack, setBillBack] = useState<Set<number>>(new Set());
  const [tokenTurn, setTokenTurn] = useState(0);
  const board = getBoard(boardId);
  const theme = boardTheme(board);
  const ownable = board.spaces.filter(
    (s) => s.kind === "property" || s.kind === "railroad" || s.kind === "utility" || s.kind === "location",
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: "tablero", label: "🗺️ Tablero" },
    { id: "fichas", label: "♟️ Fichas" },
    { id: "tarjetas", label: "🃏 Tarjetas" },
    { id: "piezas", label: "💵 Billetes y piezas" },
  ];

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto bg-[var(--bg)]"
      role="dialog"
      aria-modal="true"
      aria-label="Menú de réplica: componentes de cada edición física"
    >
      <div className="mx-auto max-w-5xl px-3 pb-16 pt-4 sm:px-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-[var(--text)]">
              Réplica 1:1 · componentes
            </h2>
            <p className="text-sm font-semibold text-[var(--dim)]">
              El tablero, las fichas, las tarjetas y las piezas de cada edición física, por separado y en detalle.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú de réplica"
            className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-extrabold text-[var(--text)] shadow-sm"
          >
            ✕ Cerrar
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Edición física">
          {BOARDS.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={b.id === boardId}
              onClick={() => {
                setBoardId(b.id);
                setDetail(null);
                setBigToken(null);
                setDeedBack(false);
              }}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold shadow-sm transition ${
                b.id === boardId
                  ? "bg-[var(--accent)] text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              {b.short}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Componente a ver">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-2xl px-4 py-2.5 font-display text-base font-extrabold shadow-sm transition ${
                tab === t.id
                  ? "bg-[var(--accent2)] text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <p className="mt-4 font-display text-xl font-extrabold text-[var(--text)]">
          {board.title} <span className="text-base font-bold text-[var(--dim)]">· {board.publisher} · {board.year}</span>
        </p>

        {tab === "tablero" && (
          <div className="mt-3 space-y-4">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Vista del tablero">
              <button
                type="button"
                aria-pressed={boardView === "printed"}
                onClick={() => setBoardView("printed")}
                className={`rounded-2xl px-4 py-2.5 font-display text-base font-extrabold shadow-sm transition ${
                  boardView === "printed"
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                }`}
              >
                🖨️ Tablero impreso
              </button>
              <button
                type="button"
                aria-pressed={boardView === "mesa"}
                onClick={() => setBoardView("mesa")}
                className={`rounded-2xl px-4 py-2.5 font-display text-base font-extrabold shadow-sm transition ${
                  boardView === "mesa"
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                }`}
              >
                🎲 Mesa 3D limpia
              </button>
            </div>
            {boardView === "printed" ? (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
                <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                  Vista física limpia, cenital
                </h3>
                <p className="mb-3 text-sm font-semibold text-[var(--dim)]">
                  El tablero tal como se ve impreso sobre la mesa: casillas rectangulares, texto orientado a
                  cada lado, mapa de {theme.region === "kanto" ? "Kanto" : theme.region === "johto" ? "Johto" : "Paldea"}{" "}
                  en el centro con el banner MONOPOLY diagonal y los mazos en su sitio. Sin pasto ni Poké Ball
                  flotante; acerca con zoom para leer casilla por casilla.
                </p>
                <PrintedBoard board={board} onTile={(space) => { setDetail(space); setDeedBack(false); }} />
              </section>
            ) : (
              <Board3D
                key={board.id}
                board={board}
                state={null}
                preview
                onTile={(space) => { setDetail(space); setDeedBack(false); }}
                className="aspect-[5/4]"
                overlay={
                  <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-xs font-bold text-white">
                    Mesa limpia · gira solo · arrastra y pellizca para acercar
                  </p>
                }
              />
            )}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-display text-lg font-extrabold text-[var(--text)]">Grupos y precios impresos</h3>
              <ul className="mt-2 space-y-2">
                {board.groups.map((g) => {
                  const spaces = ownable.filter((s) => s.group === g.id);
                  if (spaces.length === 0) return null;
                  return (
                    <li key={g.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                      <span
                        className="rounded px-2 py-0.5 font-extrabold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.5)]"
                        style={{ background: g.color }}
                      >
                        {g.name}
                      </span>
                      {spaces.map((s) => (
                        <button
                          key={s.index}
                          type="button"
                          onClick={() => { setDetail(s); setDeedBack(false); }}
                          className="rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 font-bold text-[var(--text)]"
                        >
                          {theme.dexNumber && s.dex ? `#${s.dex} ` : ""}
                          {s.name} · {board.mode === "catch" ? `${s.price} Poké Balls` : `₽${s.price}`}
                        </button>
                      ))}
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}

        {tab === "fichas" && (
          <div className="mt-3 space-y-5">
            <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm font-semibold text-[var(--text)]">
              {board.tokenNote} Toca una ficha para verla en grande.
            </p>
            {board.tokenSets.map((set) => (
              <section key={set.name}>
                <h3 className="font-display text-lg font-extrabold text-[var(--text)]">{set.name}</h3>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {set.dexes.map((dex) => {
                    const token = board.tokens.find((t) => t.dex === dex);
                    if (!token) return null;
                    return (
                      <button
                        key={dex}
                        type="button"
                        onClick={() => { setBigToken({ dex, name: token.name, setName: set.name }); setTokenTurn(0); }}
                        aria-label={`Ver ficha ${token.name} en grande`}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm transition hover:-translate-y-0.5"
                      >
                        <TokenPedestal board={board} dex={dex} name={token.name} setName={set.name} />
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === "tarjetas" && (
          <div className="mt-3 space-y-5">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                Mazos de cartas (16 + 16)
              </h3>
              <div className="mt-3 flex flex-wrap justify-center gap-4">
                <DeckBack board={board} which="chance" />
                <DeckBack board={board} which="community" />
                <div className="paper-grain flex h-56 w-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#7a6a2f] bg-[#fff8dc] p-3 text-center shadow-[0_12px_24px_rgba(10,20,40,0.3)]">
                  <span className="text-4xl" aria-hidden>🗝️</span>
                  <p className="font-display text-base font-extrabold uppercase leading-tight text-[#5c4d14]">
                    Sal de la cárcel gratis
                  </p>
                  <p className="text-[11px] font-bold text-[#5c4d14]/80">
                    Guárdala hasta necesitarla o véndela en un intercambio.
                  </p>
                </div>
              </div>
            </section>
            <section>
              <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                {board.mode === "catch" ? "Tarjetas de ubicación" : "Las 28 tarjetas de título"}
              </h3>
              <p className="text-sm font-semibold text-[var(--dim)]">Toca una para leerla completa, como en la mano.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {ownable.map((s) => (
                  <MiniDeed key={s.index} board={board} space={s} onClick={() => { setDetail(s); setDeedBack(false); }} />
                ))}
              </div>
            </section>
            {board.mode === "catch" && board.wild && (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                  Fichas de Pokémon salvajes (48)
                </h3>
                {board.groups.map((g) => (
                  <div key={g.id} className="mt-3">
                    <p className="font-extrabold" style={{ color: g.color }}>
                      Tipo {g.name}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {(board.wild?.[g.id] ?? []).map((w) => {
                        const img = pokemonImage(w.dex);
                        return (
                          <span
                            key={w.dex}
                            className="flex w-[74px] flex-col items-center rounded-xl border-2 bg-white p-1.5 shadow-sm"
                            style={{ borderColor: g.color }}
                          >
                            {img && <img src={img} alt={w.name} className="h-12 w-12 object-contain" draggable={false} />}
                            <span className="text-center text-[10px] font-extrabold leading-tight text-[#1b2a4a]">
                              {w.name}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}

        {tab === "piezas" && (
          <div className="mt-3 space-y-4">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-display text-lg font-extrabold text-[var(--text)]">Contenido de la caja</h3>
              <ul className="mt-2 space-y-1.5 text-sm font-semibold text-[var(--text)]">
                {(BOX_CONTENTS[board.id] ?? []).map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden>✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <a
                href={board.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block font-bold text-[var(--accent2)] underline"
              >
                Ver la edición física en Bulbapedia
              </a>
            </section>

            {board.mode === "classic" ? (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                  Billetes Pokémon (7 denominaciones)
                </h3>
                <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
                  Toca un billete para voltearlo y ver su reverso impreso.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {BILL_DEFS.map((bill) => (
                    <button
                      key={bill.value}
                      type="button"
                      aria-label={`Voltear billete de ₽${bill.value}`}
                      aria-pressed={billBack.has(bill.value)}
                      onClick={() =>
                        setBillBack((prev) => {
                          const next = new Set(prev);
                          if (next.has(bill.value)) next.delete(bill.value);
                          else next.add(bill.value);
                          return next;
                        })
                      }
                      className="block w-full text-left transition hover:-translate-y-0.5"
                    >
                      <PrintedBill bill={bill} back={billBack.has(bill.value)} />
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-sm font-semibold text-[var(--dim)]">
                  Reparto inicial de ₽1500 por jugador: 2 de ₽500, 2 de ₽100, 2 de ₽50, 6 de ₽20, 5 de ₽10, 5 de ₽5
                  y 5 de ₽1.
                </p>
              </section>
            ) : (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="font-display text-lg font-extrabold text-[var(--text)]">Poké Balls de cartón (90)</h3>
                <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
                  Sin billetes: pagas con Poké Balls. Cada jugador empieza con 20 y cobra 2 al pasar por la SALIDA.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden>
                  {Array.from({ length: 20 }, (_, i) => (
                    <PokeballMark key={i} size={30} />
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-display text-lg font-extrabold text-[var(--text)]">Dados y construcciones</h3>
              <div className="mt-3 flex flex-wrap items-center gap-6">
                <span className="flex items-center gap-2">
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-[14px] border-2 border-black/30 font-display text-2xl font-extrabold shadow"
                    style={{ background: theme.diceBg[0], color: theme.dicePips[0] }}
                    aria-label="Dado uno"
                  >
                    ●●
                  </span>
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-[14px] border-2 border-black/30 font-display text-2xl font-extrabold shadow"
                    style={{ background: theme.diceBg[1], color: theme.dicePips[1] }}
                    aria-label="Dado dos"
                  >
                    {board.mode === "catch" ? <PokeballMark size={34} /> : "●●●"}
                  </span>
                  <span className="text-sm font-bold text-[var(--dim)]">
                    {board.mode === "catch"
                      ? "Dado numerado + dado de captura"
                      : board.id === "kanto1999" || board.id === "johto2001"
                        ? "1 rojo y 1 blanco"
                        : "Azul y rojo"}
                  </span>
                </span>
                {board.mode === "classic" && (
                  <>
                    <span className="flex items-end gap-2">
                      <span className="flex gap-1" aria-hidden>
                        {[0, 1, 2].map((i) => (
                          <span key={i} className="flex flex-col items-center">
                            <span
                              className="block h-0 w-0 border-x-[13px] border-b-[16px] border-x-transparent"
                              style={{ borderBottomColor: `#${theme.houseRoof.toString(16).padStart(6, "0")}` }}
                            />
                            <span
                              className="block h-5 w-6 rounded-[3px] border border-black/35"
                              style={{
                                background: `#${theme.houseColor.toString(16).padStart(6, "0")}`,
                                opacity: theme.houseTranslucent ? 0.8 : 1,
                              }}
                            />
                          </span>
                        ))}
                      </span>
                      <span className="text-sm font-bold text-[var(--dim)]">32 {board.houseName}s</span>
                    </span>
                    <span className="flex items-end gap-2">
                      <span className="flex flex-col items-center" aria-hidden>
                        <span
                          className="block h-0 w-0 border-x-[20px] border-b-[18px] border-x-transparent"
                          style={{ borderBottomColor: `#${theme.hotelRoof.toString(16).padStart(6, "0")}` }}
                        />
                        <span
                          className="flex h-8 w-10 items-center justify-center rounded-[3px] border border-black/35 text-[10px] font-extrabold text-white"
                          style={{ background: `#${theme.hotelColor.toString(16).padStart(6, "0")}` }}
                        >
                          ✚
                        </span>
                      </span>
                      <span className="text-sm font-bold text-[var(--dim)]">12 {board.hotelName}s</span>
                    </span>
                  </>
                )}
              </div>
              {board.mode === "classic" && (board.id === "kanto1999" || board.id === "johto2001") && (
                <p className="mt-3 text-sm font-semibold text-[var(--dim)]">
                  Dato de coleccionista: en las ediciones viejitas los colores van invertidos — Centros azules
                  translúcidos y Poké Marts rojos.
                </p>
              )}
            </section>
          </div>
        )}
      </div>

      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={`Tarjeta de ${detail.name}`}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="font-display text-2xl font-extrabold text-[var(--text)]">{detail.name}</h3>
              <button
                type="button"
                aria-label="Cerrar tarjeta"
                onClick={() => setDetail(null)}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 font-bold text-[var(--dim)]"
              >
                ✕
              </button>
            </div>
            {(detail.kind === "property" ||
              detail.kind === "railroad" ||
              detail.kind === "utility" ||
              detail.kind === "location") ? (
              <>
              {deedBack ? (
                <DeedCardBack board={board} space={detail} />
              ) : (
                <DeedCard board={board} space={detail} />
              )}
              <button
                type="button"
                aria-pressed={deedBack}
                onClick={() => setDeedBack((v) => !v)}
                className="mt-3 w-full rounded-xl border-2 border-[var(--accent2)] bg-[var(--surface)] px-4 py-2.5 font-display text-base font-extrabold text-[var(--accent2)]"
              >
                🔄 Voltear tarjeta {deedBack ? "(ver frente)" : "(ver reverso hipotecario)"}
              </button>
              </>
            ) : (
              <p className="text-sm font-semibold leading-relaxed text-[var(--text)]">
                {detail.sub ?? "Casilla especial del tablero."}
                {detail.taxAmount ? ` Pagas ₽${detail.taxAmount}.` : ""}
              </p>
            )}
          </div>
        </div>
      )}

      {bigToken && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Ficha ${bigToken.name} en grande`}
        >
          <div className="deed-in max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--surface)] p-5 shadow-2xl">
            <TokenPedestal
              board={board}
              dex={bigToken.dex}
              name={bigToken.name}
              setName={bigToken.setName}
              big
              turn={tokenTurn}
            />
            <label className="mt-3 block text-center text-xs font-extrabold uppercase tracking-wide text-[var(--dim)]" htmlFor="token-turn">
              Gira la pieza
            </label>
            <input
              id="token-turn"
              type="range"
              min={-80}
              max={80}
              value={tokenTurn}
              onChange={(e) => setTokenTurn(Number(e.target.value))}
              aria-label={`Girar ficha ${bigToken.name}`}
              className="mt-1 w-full"
            />
            <button
              type="button"
              onClick={() => setBigToken(null)}
              className="mt-3 w-full rounded-xl bg-[var(--accent)] px-4 py-2.5 font-display text-base font-extrabold text-white"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
