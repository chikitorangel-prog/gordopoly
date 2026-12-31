import { useEffect, useMemo, useState } from "react";
import type { BoardDef, GameRules } from "../../server/src/boards";
import {
  getCustomModelUrl,
  loadPokedex,
  pokemonImage,
  registerCustomModel,
  TYPE_COLORS,
  type PokedexEntry,
} from "./pokemonImages";
import { TRAINERS, TrainerAvatar } from "./trainers";
import {
  SCENE_BG_OPTIONS,
  type QualityMode,
  type SceneBg,
  type TokenFinishPref,
} from "./boardTheme";

export function TrainerPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (trainerId: string) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-7" role="radiogroup" aria-label="Elige tu avatar de entrenador">
      {TRAINERS.map((tr) => {
        const selected = tr.id === value;
        return (
          <button
            key={tr.id}
            type="button"
            role="radio"
            aria-checked={selected}
            title={tr.title}
            onClick={() => onChange(tr.id)}
            className={`flex flex-col items-center rounded-xl border-2 p-1.5 transition ${
              selected
                ? "border-[var(--accent)] bg-[var(--accent)]/12 shadow-sm"
                : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent2)]"
            }`}
          >
            <TrainerAvatar trainerId={tr.id} size={42} ringColor={selected ? "var(--accent)" : undefined} />
            <span className="mt-1 w-full truncate text-center text-[11px] font-extrabold leading-tight text-[var(--text)]">
              {tr.name}
            </span>
            <span className="text-[9px] font-semibold text-[var(--dim)]">{tr.region}</span>
          </button>
        );
      })}
    </div>
  );
}

const CLASSIC_TOKEN_ICONS: Record<number, string> = {
  [-1]: "🎩",
  [-2]: "🏎️",
  [-3]: "👑",
  [-4]: "⛵",
  [-5]: "⭐",
  [-6]: "💎",
};

export function tokenIconOrImg(dex: number): { img?: string; emoji?: string } {
  if (dex < 0) return { emoji: CLASSIC_TOKEN_ICONS[dex] ?? "♟️" };
  return { img: pokemonImage(dex) };
}

const GEN_LABELS = [
  { gen: 0, label: "Todas" },
  { gen: 1, label: "Gen 1" },
  { gen: 2, label: "Gen 2" },
  { gen: 3, label: "Gen 3" },
  { gen: 4, label: "Gen 4" },
  { gen: 5, label: "Gen 5" },
  { gen: 6, label: "Gen 6" },
  { gen: 7, label: "Gen 7" },
  { gen: 8, label: "Gen 8" },
  { gen: 9, label: "Gen 9" },
];

export function AllPokemonPicker({
  board,
  value,
  valueName,
  onChange,
  taken,
  setIndex,
  onSetChange,
}: {
  board: BoardDef;
  value: number;
  valueName?: string;
  onChange: (dex: number, name: string) => void;
  taken: Set<number>;
  setIndex: number;
  onSetChange: (index: number) => void;
}) {
  const [mode, setMode] = useState<"edition" | "all">("edition");
  const [pokedex, setPokedex] = useState<PokedexEntry[] | null>(null);
  const [loadingDex, setLoadingDex] = useState(false);
  const [query, setQuery] = useState("");
  const [genFilter, setGenFilter] = useState(0);
  const [limit, setLimit] = useState(48);
  const [customFlag, setCustomFlag] = useState(0);

  useEffect(() => {
    if (mode === "all" && !pokedex && !loadingDex) {
      setLoadingDex(true);
      void loadPokedex().then((list) => {
        setPokedex(list);
        setLoadingDex(false);
      });
    }
  }, [mode, pokedex, loadingDex]);

  const filtered = useMemo(() => {
    if (!pokedex) return [];
    const q = query.trim().toLowerCase();
    return pokedex.filter((p) => {
      if (genFilter !== 0 && p.gen !== genFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || String(p.dex) === q || `#${p.dex}` === q;
    });
  }, [pokedex, query, genFilter]);

  const activeSet = board.tokenSets[setIndex] ?? board.tokenSets[0];
  const editionTokens = board.tokens.filter((t) => activeSet?.dexes.includes(t.dex));
  const selectedImg = pokemonImage(value);
  const hasCustomGlb = Boolean(getCustomModelUrl(value)) && customFlag >= 0;

  return (
    <div>
      {/* Pestañas: fichas de la edición física vs los 1,025 Pokémon */}
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode("edition")}
          className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
            mode === "edition"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
          }`}
        >
          ♟️ Fichas de {board.short}
        </button>
        <button
          type="button"
          onClick={() => setMode("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
            mode === "all"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
          }`}
        >
          🌐 Todos los Pokémon (1–1025)
        </button>
      </div>

      {/* Ficha seleccionada actualmente + opción de cargar modelo 3D .glb */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2">
        <div className="flex items-center gap-2.5">
          {value < 0 ? (
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface)] text-2xl shadow-xs">
              {CLASSIC_TOKEN_ICONS[value] ?? "♟️"}
            </span>
          ) : selectedImg ? (
            <img src={selectedImg} alt="" className="h-10 w-10 object-contain" draggable={false} />
          ) : null}
          <div>
            <p className="text-xs font-extrabold text-[var(--text)]">
              Ficha 3D elegida: {value < 0 ? "" : `#${value} `}{valueName || board.tokens.find((t) => t.dex === value)?.name || `Ficha #${value}`}
            </p>
            <p className="text-[11px] font-semibold text-[var(--dim)]">
              {hasCustomGlb
                ? "✅ Modelo 3D .glb personalizado cargado"
                : value < 0
                  ? "Figura clásica 3D esculpida en Plástico 3D o Metalizado"
                  : "Modelo 3D real (.glb) animado en Plástico 3D o Metalizado"}
            </p>
          </div>
        </div>
        <label className="cursor-pointer rounded-lg border border-[var(--accent2)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent2)] hover:bg-[var(--accent2)]/10">
          📦 Cargar .glb 3D
          <input
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const blobUrl = URL.createObjectURL(file);
              registerCustomModel(value, blobUrl);
              setCustomFlag((v) => v + 1);
            }}
          />
        </label>
      </div>

      {mode === "edition" ? (
        <>
          {board.tokenSets.length > 1 && (
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Variante de fichas originales">
              {board.tokenSets.map((set, i) => (
                <button
                  key={set.name}
                  type="button"
                  aria-pressed={i === setIndex}
                  onClick={() => onSetChange(i)}
                  className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
                    i === setIndex
                      ? "bg-[var(--accent2)] text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                  }`}
                >
                  {set.name}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Elige tu ficha Pokémon">
            {editionTokens.map((token) => {
              const img = pokemonImage(token.dex);
              const isTaken = taken.has(token.dex);
              const selected = value === token.dex;
              return (
                <button
                  key={token.dex}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isTaken}
                  onClick={() => onChange(token.dex, token.name)}
                  className={`flex w-[76px] flex-col items-center rounded-xl border-2 p-1.5 transition ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)]/10"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  } ${isTaken ? "opacity-35 grayscale" : ""}`}
                >
                  {token.dex < 0 ? (
                    <span className="flex h-11 w-11 items-center justify-center text-3xl">
                      {CLASSIC_TOKEN_ICONS[token.dex] ?? "♟️"}
                    </span>
                  ) : img ? (
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      className="h-11 w-11 object-contain"
                      draggable={false}
                    />
                  ) : null}
                  <span className="w-full truncate text-center text-xs font-bold leading-tight text-[var(--text)]">
                    {token.name}
                  </span>
                  {isTaken && <span className="text-[10px] text-[var(--dim)]">ocupada</span>}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(48);
              }}
              placeholder="Busca cualquiera (ej. Charizard, Lucario, Rayquaza, #94)..."
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {GEN_LABELS.map((g) => (
              <button
                key={g.gen}
                type="button"
                onClick={() => {
                  setGenFilter(g.gen);
                  setLimit(48);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  genFilter === g.gen
                    ? "bg-[var(--accent2)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          {loadingDex ? (
            <p className="py-4 text-center text-sm font-semibold text-[var(--dim)]">
              Cargando Pokédex completa (1,025 Pokémon)…
            </p>
          ) : (
            <>
              <div className="mt-2 grid max-h-64 grid-cols-4 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-6">
                {filtered.slice(0, limit).map((p) => {
                  const img = pokemonImage(p.dex);
                  const isTaken = taken.has(p.dex);
                  const selected = value === p.dex;
                  return (
                    <button
                      key={p.dex}
                      type="button"
                      disabled={isTaken}
                      onClick={() => onChange(p.dex, p.name)}
                      className={`flex flex-col items-center rounded-xl border-2 p-1.5 transition ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent)]/12"
                          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent2)]"
                      } ${isTaken ? "opacity-35 grayscale" : ""}`}
                    >
                      {img && (
                        <img
                          src={img}
                          alt={p.name}
                          loading="lazy"
                          decoding="async"
                          className="h-11 w-11 object-contain"
                          draggable={false}
                        />
                      )}
                      <span className="w-full truncate text-center text-[11px] font-bold leading-tight text-[var(--text)]">
                        {p.name}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[9px] font-bold text-[var(--dim)]">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ background: TYPE_COLORS[p.type] ?? "#94a3b8" }}
                        />
                        #{p.dex}
                      </span>
                    </button>
                  );
                })}
              </div>
              {filtered.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit((n) => n + 48)}
                  className="mt-2 w-full rounded-xl border border-[var(--border)] py-1.5 text-xs font-extrabold text-[var(--accent2)]"
                >
                  Mostrar más ({filtered.length - limit} restantes)
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function SceneControlsBar({
  sceneBg,
  onSceneBg,
  tokenFinish,
  onTokenFinish,
  quality,
  onQuality,
  showTileFigures,
  onShowTileFigures,
}: {
  sceneBg: SceneBg;
  onSceneBg: (bg: SceneBg) => void;
  tokenFinish: TokenFinishPref;
  onTokenFinish: (f: TokenFinishPref) => void;
  quality: QualityMode;
  onQuality: (q: QualityMode) => void;
  showTileFigures: boolean;
  onShowTileFigures: (v: boolean) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 font-extrabold text-[var(--dim)]">Fondo:</span>
        {SCENE_BG_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSceneBg(opt.id)}
            className={`rounded-full px-2.5 py-1 font-extrabold transition ${
              sceneBg === opt.id
                ? "bg-[var(--accent2)] text-white"
                : "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)]"
            }`}
          >
            {opt.icon} {opt.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={showTileFigures}
          onClick={() => onShowTileFigures(!showTileFigures)}
          className={`rounded-full px-2.5 py-1 font-extrabold transition ${
            showTileFigures
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--dim)]"
          }`}
        >
          ♟️ Figuritas casillas: {showTileFigures ? "Sí" : "No"}
        </button>
        <label className="flex items-center gap-1 font-bold text-[var(--dim)]">
          Acabado:
          <select
            value={tokenFinish}
            onChange={(e) => onTokenFinish(e.target.value as TokenFinishPref)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1 font-extrabold text-[var(--text)]"
          >
            <option value="plastic">Plástico 3D</option>
            <option value="metal">Metalizado</option>
          </select>
        </label>
        <label className="flex items-center gap-1 font-bold text-[var(--dim)]">
          Rendimiento:
          <select
            value={quality}
            onChange={(e) => onQuality(e.target.value as QualityMode)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1 font-extrabold text-[var(--text)]"
          >
            <option value="auto">Auto</option>
            <option value="high">Alto</option>
            <option value="mobile">Ligero (móvil)</option>
          </select>
        </label>
      </div>
    </div>
  );
}

export function RulesConfigPanel({
  board,
  rules,
  disabled,
  onChange,
}: {
  board: BoardDef;
  rules: GameRules;
  disabled?: boolean;
  onChange: (next: GameRules) => void;
}) {
  const isClassic = board.mode === "classic";
  const cur = board.currencySymbol ?? "₽";
  const patch = (p: Partial<GameRules>) => onChange({ ...rules, ...p });

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-3.5 text-sm">
      <div className="grid gap-2.5 sm:grid-cols-2">
        {isClassic && (
          <label className="block">
            <span className="block text-xs font-extrabold text-[var(--dim)]">💰 Ganar al llegar a dinero</span>
            <select
              disabled={disabled}
              value={rules.winMoneyTarget ?? 0}
              onChange={(e) => patch({ winMoneyTarget: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--text)]"
            >
              <option value={0}>Sin meta de dinero (clásico)</option>
              <option value={2500}>Primero en llegar a {cur}2,500</option>
              <option value={3000}>Primero en llegar a {cur}3,000</option>
              <option value={5000}>Primero en llegar a {cur}5,000</option>
              <option value={10000}>Primero en llegar a {cur}10,000</option>
            </select>
          </label>
        )}

        <label className="block">
          <span className="block text-xs font-extrabold text-[var(--dim)]">
            🏠 Ganar por cantidad de {isClassic ? "propiedades" : "ubicaciones"}
          </span>
          <select
            disabled={disabled}
            value={rules.winPropsTarget ?? 0}
            onChange={(e) => patch({ winPropsTarget: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--text)]"
          >
            <option value={0}>Sin meta de propiedades</option>
            <option value={6}>Primero en juntar 6</option>
            <option value={8}>Primero en juntar 8</option>
            <option value={10}>Primero en juntar 10</option>
            <option value={12}>Primero en juntar 12</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-xs font-extrabold text-[var(--dim)]">
            🏅 Ganar por {isClassic ? "gimnasios completos" : "sets de color"}
          </span>
          <select
            disabled={disabled}
            value={rules.winGroupsTarget ?? 0}
            onChange={(e) => patch({ winGroupsTarget: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--text)]"
          >
            <option value={0}>Sin meta de grupos</option>
            <option value={2}>Primero en completar 2</option>
            <option value={3}>Primero en completar 3</option>
            <option value={4}>Primero en completar 4</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-xs font-extrabold text-[var(--dim)]">⏱️ Partida por tiempo (gana mayor patrimonio)</span>
          <select
            disabled={disabled}
            value={rules.timeLimitMinutes ?? 0}
            onChange={(e) => patch({ timeLimitMinutes: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--text)]"
          >
            <option value={0}>Sin límite de tiempo</option>
            <option value={10}>10 minutos</option>
            <option value={15}>15 minutos</option>
            <option value={20}>20 minutos</option>
            <option value={30}>30 minutos</option>
          </select>
        </label>

        {isClassic && (
          <label className="block">
            <span className="block text-xs font-extrabold text-[var(--dim)]">💵 Dinero inicial</span>
            <select
              disabled={disabled}
              value={rules.startMoney ?? board.startMoney}
              onChange={(e) => patch({ startMoney: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--text)]"
            >
              <option value={1000}>{cur}1,000 (partida tensa)</option>
              <option value={1500}>{cur}1,500 (estándar)</option>
              <option value={2500}>{cur}2,500 (partida rápida)</option>
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {isClassic && (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text)]">
            <input
              type="checkbox"
              disabled={disabled}
              checked={rules.powerDoubles ?? true}
              onChange={(e) => patch({ powerDoubles: e.target.checked })}
            />
            ✨ Poderes de dobles (2+2 = Teletransporte de Mewtwo)
          </label>
        )}
        {isClassic && (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text)]">
            <input
              type="checkbox"
              disabled={disabled}
              checked={rules.freeParkingPot ?? false}
              onChange={(e) => patch({ freeParkingPot: e.target.checked })}
            />
            🅿️ Bote en Estacionamiento Libre
          </label>
        )}
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text)]">
          <input
            type="checkbox"
            disabled={disabled}
            checked={rules.exactGoBonus ?? false}
            onChange={(e) => patch({ exactGoBonus: e.target.checked })}
          />
          🎯 Doble premio al caer exacto en SALIDA
        </label>
      </div>
    </div>
  );
}

export function ActiveRulesBanner({
  board,
  rules,
  endsAt,
  freeParkingPot,
  onTimeUp,
}: {
  board: BoardDef;
  rules?: GameRules;
  endsAt?: string | null;
  freeParkingPot?: number;
  onTimeUp?: () => void;
}) {
  const [remSec, setRemSec] = useState<number | null>(null);
  const firedRef = useState(() => ({ done: false }))[0];

  useEffect(() => {
    firedRef.done = false;
    if (!endsAt) {
      setRemSec(null);
      return;
    }
    const target = Date.parse(endsAt);
    const tick = () => {
      const left = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setRemSec(left);
      if (left <= 0 && !firedRef.done) {
        firedRef.done = true;
        onTimeUp?.();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt, onTimeUp, firedRef]);

  const cur = board.currencySymbol ?? "₽";
  const badges: string[] = [];
  if (rules?.winMoneyTarget) badges.push(`💰 Meta ${cur}${rules.winMoneyTarget.toLocaleString()}`);
  if (rules?.winPropsTarget) badges.push(`🏠 Meta ${rules.winPropsTarget} props`);
  if (rules?.winGroupsTarget) badges.push(`🏅 Meta ${rules.winGroupsTarget} grupos`);
  if (board.mode === "classic" && (rules?.powerDoubles ?? true)) badges.push("✨ 2+2 Mewtwo");
  if (rules?.freeParkingPot) badges.push(`🅿️ Bote ${cur}${freeParkingPot ?? 0}`);
  if (rules?.exactGoBonus) badges.push("🎯 SALIDA ×2");

  if (badges.length === 0 && remSec == null) return null;

  const mins = remSec != null ? Math.floor(remSec / 60) : 0;
  const secs = remSec != null ? remSec % 60 : 0;

  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
      {remSec != null && (
        <span
          className={`rounded-full px-2.5 py-0.5 font-mono font-extrabold text-white ${
            remSec <= 60 ? "bg-[#e3350d]" : "bg-[#1b2a4a]"
          }`}
        >
          ⏱️ {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
        </span>
      )}
      {badges.map((b) => (
        <span
          key={b}
          className="rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-0.5 font-extrabold text-[var(--text)]"
        >
          {b}
        </span>
      ))}
    </div>
  );
}
