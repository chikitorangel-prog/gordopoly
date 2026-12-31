// Gordopoly Studio: motor y editor comunitario para crear, editar, importar y exportar
// escenarios personalizados (.gordopoly.json) con sus propias casillas, precios, moneda,
// colores, nombres de casas/hoteles y fichas 3D (clásicas o cualquiera de los 1,025 Pokémon).
import { useMemo, useState } from "react";
import {
  getAllBoards,
  getBoard,
  validateBoardPack,
  type BoardDef,
  type BoardThemeOverride,
  type SpaceDef,
} from "../../server/src/boards";
import { pokemonImage } from "./pokemonImages";

const CLASSIC_TOKEN_PRESETS = [
  { dex: -1, name: "Sombrero", emoji: "🎩" },
  { dex: -2, name: "Auto Deportivo", emoji: "🏎️" },
  { dex: -3, name: "Corona Real", emoji: "👑" },
  { dex: -4, name: "Velero", emoji: "⛵" },
  { dex: -5, name: "Estrella", emoji: "⭐" },
  { dex: -6, name: "Diamante", emoji: "💎" },
];

function slugifyId(text: string): string {
  const cleaned = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 36);
  return cleaned ? `custom_${cleaned}` : `custom_${Date.now().toString(36)}`;
}

function cloneFromTemplate(templateId: string): BoardDef {
  const base = JSON.parse(JSON.stringify(getBoard(templateId))) as BoardDef;
  const stamp = Date.now().toString(36).slice(-4);
  base.id = `custom_${stamp}`;
  base.title = `${base.short} Personalizado`;
  base.short = "Mi Escenario";
  base.year = String(new Date().getFullYear());
  base.author = "Comunidad Gordopoly";
  base.isCustom = true;
  base.currencySymbol = base.currencySymbol ?? "$";
  base.themeOverride = {
    region: base.id.includes("classic") || templateId === "gordopolyClassic" ? "classic" : "kanto",
    centerTitle: "GORDOPOLY",
    centerSubtitle: base.short,
    editionLabel: "Escenario Comunitario",
    houseRoof: "#2a75bb",
    hotelRoof: "#e3350d",
    tileBg: "#f8fafc",
    tileBg2: "#e2e8f0",
    ...(base.themeOverride ?? {}),
  };
  return base;
}

function scaleRents(baseRent: number): [number, number, number, number, number, number] {
  const r0 = Math.max(2, Math.round(baseRent));
  return [r0, r0 * 5, r0 * 15, r0 * 35, r0 * 48, r0 * 65];
}

export function Studio({
  customBoards,
  onSaveBoard,
  onDeleteBoard,
  onPlayBoard,
  onBack,
}: {
  customBoards: BoardDef[];
  onSaveBoard: (board: BoardDef) => Promise<void>;
  onDeleteBoard: (boardId: string) => Promise<void>;
  onPlayBoard: (boardId: string) => void;
  onBack: () => void;
}) {
  const allTemplates = useMemo(() => getAllBoards(), [customBoards]);
  const [draft, setDraft] = useState<BoardDef>(() => cloneFromTemplate("gordopolyClassic"));
  const [tab, setTab] = useState<"general" | "spaces" | "groups" | "json">("general");
  const [spaceFilter, setSpaceFilter] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [newTokenDex, setNewTokenDex] = useState("25");
  const [newTokenName, setNewTokenName] = useState("Pikachu");

  const themeOv: BoardThemeOverride = draft.themeOverride ?? {};
  const patchTheme = (p: Partial<BoardThemeOverride>) =>
    setDraft((d) => ({ ...d, themeOverride: { ...(d.themeOverride ?? {}), ...p } }));

  const updateSpace = (idx: number, patch: Partial<SpaceDef>) => {
    setDraft((d) => ({
      ...d,
      spaces: d.spaces.map((s) => (s.index === idx ? { ...s, ...patch } : s)),
    }));
  };

  const handleSave = async (andPlay = false) => {
    setStatus(null);
    const candidate: BoardDef = {
      ...draft,
      id: draft.id.startsWith("custom_") ? draft.id : slugifyId(draft.short || draft.title),
      isCustom: true,
      themeOverride: {
        ...(draft.themeOverride ?? {}),
        centerSubtitle: draft.themeOverride?.centerSubtitle || draft.short,
        editionLabel: draft.themeOverride?.editionLabel || `Por ${draft.author || "Comunidad"}`,
      },
    };
    const checked = validateBoardPack(candidate);
    if (!checked.ok) {
      setStatus({ kind: "err", text: checked.error ?? "Escenario inválido." });
      return;
    }
    setSaving(true);
    try {
      await onSaveBoard(checked.board);
      setDraft(checked.board);
      setStatus({ kind: "ok", text: `Escenario "${checked.board.title}" guardado y listo para jugar.` });
      if (andPlay) onPlayBoard(checked.board.id);
    } catch (e) {
      setStatus({ kind: "err", text: e instanceof Error ? e.message : "No se pudo guardar el escenario." });
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const clean = JSON.stringify(draft, null, 2);
    const blob = new Blob([clean], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.id || "escenario"}.gordopoly.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus({ kind: "ok", text: "Archivo .gordopoly.json descargado para compartir." });
  };

  const handleImportRaw = (raw: string) => {
    setStatus(null);
    try {
      const parsed = JSON.parse(raw);
      const checked = validateBoardPack(parsed);
      if (!checked.ok) {
        setStatus({ kind: "err", text: checked.error ?? "Formato JSON inválido." });
        return;
      }
      setDraft(checked.board);
      setTab("general");
      setStatus({
        kind: "ok",
        text: `Importado "${checked.board.title}" (${checked.board.spaces.length} casillas). Pulsa Guardar para usarlo.`,
      });
    } catch {
      setStatus({ kind: "err", text: "El texto no es un JSON válido. Revisa llaves y comas." });
    }
  };

  const filteredSpaces = useMemo(() => {
    const q = spaceFilter.trim().toLowerCase();
    if (!q) return draft.spaces;
    return draft.spaces.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.index) === q ||
        (s.group ?? "").toLowerCase().includes(q) ||
        s.kind.includes(q),
    );
  }, [draft.spaces, spaceFilter]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--text)]">
            🛠️ Gordopoly Studio · Motor de Escenarios
          </h1>
          <p className="text-sm text-[var(--dim)]">
            Crea mundos propios con tus reglas, moneda, casillas y fichas 3D, o importa paquetes{" "}
            <code className="rounded bg-[var(--surface-alt)] px-1.5 py-0.5 text-xs font-bold">.gordopoly.json</code> de la comunidad.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-xs font-extrabold text-[var(--text)] hover:border-[var(--accent2)]"
          >
            ⬇️ Exportar .json
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="rounded-xl bg-[var(--accent2)] px-4 py-2 text-xs font-extrabold text-white shadow hover:brightness-110 disabled:opacity-50"
          >
            {saving ? "Guardando…" : "💾 Guardar escenario"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-extrabold text-white shadow hover:brightness-110 disabled:opacity-50"
          >
            ▶ Guardar y jugar
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-extrabold text-[var(--text)]"
          >
            ← Volver
          </button>
        </div>
      </div>

      {status && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-2.5 text-sm font-bold ${
            status.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {status.kind === "ok" ? "✅ " : "⚠️ "}
          {status.text}
        </div>
      )}

      {/* Escenarios comunitarios guardados */}
      {customBoards.length > 0 && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-display text-lg font-extrabold text-[var(--text)]">
            📚 Tus escenarios guardados ({customBoards.length})
          </h2>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {customBoards.map((cb) => (
              <div
                key={cb.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-extrabold text-[var(--text)]">{cb.title}</span>
                    <span className="rounded-full bg-[var(--accent2)]/15 px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent2)]">
                      {cb.currencySymbol ?? "$"} · {cb.spaces.length} casillas
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    Por {cb.author || "Comunidad"} · ID: <code>{cb.id}</code>
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPlayBoard(cb.id)}
                    className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-extrabold text-white"
                  >
                    ▶ Jugar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(JSON.parse(JSON.stringify(cb)) as BoardDef);
                      setTab("general");
                      setStatus({ kind: "ok", text: `Editando "${cb.title}".` });
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold text-[var(--text)]"
                  >
                    ✏️ Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar escenario "${cb.title}"?`)) {
                        void onDeleteBoard(cb.id);
                      }
                    }}
                    className="rounded-lg border border-red-400/40 px-2.5 py-1 text-xs font-bold text-red-600"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Selector de plantilla base */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs">
        <span className="font-extrabold text-[var(--dim)]">Clonar plantilla base:</span>
        {allTemplates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              setDraft(cloneFromTemplate(tpl.id));
              setStatus({ kind: "ok", text: `Plantilla "${tpl.short}" cargada en el editor.` });
            }}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1 font-bold text-[var(--text)] hover:border-[var(--accent)]"
          >
            {tpl.short}
          </button>
        ))}
      </div>

      {/* Pestañas del editor */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["general", "⚙️ General y Tema"],
            ["spaces", `🗺️ Casillas (${draft.spaces.length})`],
            ["groups", `🎨 Grupos y Fichas (${draft.tokens.length})`],
            ["json", "📦 Importar / Exportar JSON"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              if (id === "json") setJsonText(JSON.stringify(draft, null, 2));
            }}
            className={`rounded-2xl px-4 py-2 text-sm font-extrabold transition ${
              tab === id
                ? "bg-[var(--accent)] text-white shadow"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: GENERAL Y TEMA */}
      {tab === "general" && (
        <section className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Título del escenario</span>
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Nombre corto (pestaña/menú)</span>
            <input
              value={draft.short}
              onChange={(e) => setDraft({ ...draft, short: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Autor / Creador</span>
            <input
              value={draft.author ?? ""}
              onChange={(e) => setDraft({ ...draft, author: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Símbolo de moneda ($, ₽, €, 🪙…)</span>
            <input
              value={draft.currencySymbol ?? "$"}
              maxLength={4}
              onChange={(e) => setDraft({ ...draft, currencySymbol: e.target.value || "$" })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Dinero inicial</span>
            <input
              type="number"
              min={100}
              max={50000}
              step={100}
              value={draft.startMoney}
              onChange={(e) => setDraft({ ...draft, startMoney: Number(e.target.value) || 1500 })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Premio al pasar por SALIDA</span>
            <input
              type="number"
              min={50}
              max={10000}
              step={50}
              value={draft.goMoney}
              onChange={(e) => setDraft({ ...draft, goMoney: Number(e.target.value) || 200 })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Nombre de casas (nivel 1–4)</span>
            <input
              value={draft.houseName}
              onChange={(e) => setDraft({ ...draft, houseName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Nombre de hoteles (nivel 5)</span>
            <input
              value={draft.hotelName}
              onChange={(e) => setDraft({ ...draft, hotelName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Nombre del Mazo 1 (Suerte)</span>
            <input
              value={draft.chanceName}
              onChange={(e) => setDraft({ ...draft, chanceName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Nombre del Mazo 2 (Comunidad)</span>
            <input
              value={draft.communityName}
              onChange={(e) => setDraft({ ...draft, communityName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Mapa central 3D</span>
            <select
              value={themeOv.region ?? "classic"}
              onChange={(e) => patchTheme({ region: e.target.value as BoardThemeOverride["region"] })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            >
              <option value="classic">Parque / Ciudad Clásica Gordopoly</option>
              <option value="kanto">Región Kanto (montañas + lagos)</option>
              <option value="johto">Región Johto (bosques + rutas)</option>
              <option value="paldea">Región Paldea (isla moderna)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-extrabold text-[var(--dim)]">Título en la placa 3D del centro</span>
            <input
              value={themeOv.centerTitle ?? "GORDOPOLY"}
              onChange={(e) => patchTheme({ centerTitle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold text-[var(--text)]"
            />
          </label>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <label className="flex items-center gap-2 text-xs font-extrabold text-[var(--dim)]">
              Techo casas 3D:
              <input
                type="color"
                value={themeOv.houseRoof ?? "#2a75bb"}
                onChange={(e) => patchTheme({ houseRoof: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[var(--border)]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-extrabold text-[var(--dim)]">
              Techo hoteles 3D:
              <input
                type="color"
                value={themeOv.hotelRoof ?? "#e3350d"}
                onChange={(e) => patchTheme({ hotelRoof: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[var(--border)]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-extrabold text-[var(--dim)]">
              Color casillas:
              <input
                type="color"
                value={themeOv.tileBg ?? "#f8fafc"}
                onChange={(e) => patchTheme({ tileBg: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[var(--border)]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-extrabold text-[var(--dim)]">
              Degradado casillas:
              <input
                type="color"
                value={themeOv.tileBg2 ?? "#e2e8f0"}
                onChange={(e) => patchTheme({ tileBg2: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[var(--border)]"
              />
            </label>
          </div>
          <label className="block sm:col-span-2">
            <span className="text-xs font-extrabold text-[var(--dim)]">Descripción</span>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </section>
      )}

      {/* TAB 2: CASILLAS */}
      {tab === "spaces" && (
        <section className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="search"
              value={spaceFilter}
              onChange={(e) => setSpaceFilter(e.target.value)}
              placeholder="Buscar casilla por nombre, número o tipo (property, railroad, tax)..."
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]"
            />
            <span className="text-xs font-bold text-[var(--dim)]">
              Mostrando {filteredSpaces.length} de {draft.spaces.length}
            </span>
          </div>

          <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
            {filteredSpaces.map((sp) => {
              const gColor = sp.group ? draft.groups.find((g) => g.id === sp.group)?.color : undefined;
              const isBuyable = sp.kind === "property" || sp.kind === "railroad" || sp.kind === "utility" || sp.kind === "location";
              return (
                <div
                  key={sp.index}
                  className="grid items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 sm:grid-cols-12"
                >
                  <div className="flex items-center gap-2 sm:col-span-1">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                      style={{ background: gColor ?? "#334155" }}
                    >
                      {sp.index}
                    </span>
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      value={sp.name}
                      onChange={(e) => updateSpace(sp.index, { name: e.target.value })}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold text-[var(--text)]"
                      aria-label={`Nombre casilla ${sp.index}`}
                    />
                    <span className="text-[10px] font-semibold uppercase text-[var(--dim)]">
                      {sp.kind}
                      {sp.group ? ` · ${sp.group}` : ""}
                    </span>
                  </div>
                  {isBuyable ? (
                    <>
                      <label className="sm:col-span-2">
                        <span className="block text-[10px] font-bold text-[var(--dim)]">Precio</span>
                        <input
                          type="number"
                          min={10}
                          max={5000}
                          value={sp.price ?? 100}
                          onChange={(e) => updateSpace(sp.index, { price: Number(e.target.value) || 60 })}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                        />
                      </label>
                      {sp.kind === "property" ? (
                        <label className="sm:col-span-2">
                          <span className="block text-[10px] font-bold text-[var(--dim)]">Renta base</span>
                          <input
                            type="number"
                            min={2}
                            max={500}
                            value={sp.rents?.[0] ?? 10}
                            onChange={(e) =>
                              updateSpace(sp.index, { rents: scaleRents(Number(e.target.value) || 10) })
                            }
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                          />
                        </label>
                      ) : (
                        <div className="sm:col-span-2" />
                      )}
                      <label className="sm:col-span-3">
                        <span className="block text-[10px] font-bold text-[var(--dim)]">
                          Figura Pokémon # (0 = ninguna)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={1025}
                          value={sp.dex ?? 0}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            updateSpace(sp.index, { dex: v > 0 ? Math.min(1025, v) : undefined });
                          }}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                        />
                      </label>
                    </>
                  ) : (
                    <div className="text-xs font-semibold text-[var(--dim)] sm:col-span-7">
                      {sp.kind === "tax" ? (
                        <label className="inline-flex items-center gap-2">
                          Impuesto:
                          <input
                            type="number"
                            min={10}
                            max={2000}
                            value={sp.taxAmount ?? 100}
                            onChange={(e) => updateSpace(sp.index, { taxAmount: Number(e.target.value) || 100 })}
                            className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                          />
                        </label>
                      ) : (
                        <span>Casilla especial ({sp.kind})</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: GRUPOS Y FICHAS */}
      {tab === "groups" && (
        <section className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div>
            <h3 className="font-display text-base font-extrabold text-[var(--text)]">🎨 Grupos de color</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {draft.groups.map((g, gi) => (
                <div
                  key={g.id}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-2"
                >
                  <input
                    type="color"
                    value={g.color}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        groups: d.groups.map((x, idx) => (idx === gi ? { ...x, color: e.target.value } : x)),
                      }))
                    }
                    className="h-8 w-8 shrink-0 cursor-pointer rounded"
                  />
                  <input
                    value={g.name}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        groups: d.groups.map((x, idx) => (idx === gi ? { ...x, name: e.target.value } : x)),
                      }))
                    }
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-base font-extrabold text-[var(--text)]">
              ♟️ Fichas incluidas en el escenario ({draft.tokens.length})
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {draft.tokens.map((tk) => {
                const classic = CLASSIC_TOKEN_PRESETS.find((c) => c.dex === tk.dex);
                const img = tk.dex > 0 ? pokemonImage(tk.dex) : undefined;
                return (
                  <div
                    key={tk.dex}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5"
                  >
                    {classic ? (
                      <span className="text-xl">{classic.emoji}</span>
                    ) : img ? (
                      <img src={img} alt="" className="h-7 w-7 object-contain" />
                    ) : null}
                    <span className="text-xs font-extrabold text-[var(--text)]">{tk.name}</span>
                    {draft.tokens.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => {
                            const nextTokens = d.tokens.filter((x) => x.dex !== tk.dex);
                            return {
                              ...d,
                              tokens: nextTokens,
                              tokenSets: [{ name: "Fichas del escenario", dexes: nextTokens.map((x) => x.dex) }],
                            };
                          })
                        }
                        className="text-xs font-bold text-red-500"
                        title="Quitar ficha"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
              <div>
                <span className="block text-[10px] font-bold text-[var(--dim)]">Agregar ficha clásica 3D</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {CLASSIC_TOKEN_PRESETS.map((c) => (
                    <button
                      key={c.dex}
                      type="button"
                      onClick={() => {
                        if (draft.tokens.some((x) => x.dex === c.dex)) return;
                        setDraft((d) => {
                          const nextTokens = [...d.tokens, { dex: c.dex, name: c.name }];
                          return {
                            ...d,
                            tokens: nextTokens,
                            tokenSets: [{ name: "Fichas del escenario", dexes: nextTokens.map((x) => x.dex) }],
                          };
                        });
                      }}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold"
                    >
                      {c.emoji} {c.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-1.5">
                <label>
                  <span className="block text-[10px] font-bold text-[var(--dim)]">o Pokémon # (1–1025)</span>
                  <input
                    type="number"
                    min={1}
                    max={1025}
                    value={newTokenDex}
                    onChange={(e) => setNewTokenDex(e.target.value)}
                    className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                  />
                </label>
                <label>
                  <span className="block text-[10px] font-bold text-[var(--dim)]">Nombre</span>
                  <input
                    value={newTokenName}
                    onChange={(e) => setNewTokenName(e.target.value)}
                    className="w-32 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const dex = Number(newTokenDex);
                    if (!Number.isInteger(dex) || dex < 1 || dex > 1025) return;
                    if (draft.tokens.some((x) => x.dex === dex)) return;
                    const nm = newTokenName.trim() || `Pokémon #${dex}`;
                    setDraft((d) => {
                      const nextTokens = [...d.tokens, { dex, name: nm }];
                      return {
                        ...d,
                        tokens: nextTokens,
                        tokenSets: [{ name: "Fichas del escenario", dexes: nextTokens.map((x) => x.dex) }],
                      };
                    });
                  }}
                  className="rounded-lg bg-[var(--accent2)] px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  + Agregar
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: IMPORTAR / EXPORTAR JSON */}
      {tab === "json" && (
        <section className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[var(--text)]">
              Pega aquí un paquete JSON de la comunidad o carga un archivo <code>.gordopoly.json</code>:
            </p>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-xl bg-[var(--accent2)] px-3 py-1.5 text-xs font-extrabold text-white">
                📂 Subir archivo .json
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    void f.text().then((txt) => {
                      setJsonText(txt);
                      handleImportRaw(txt);
                    });
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(JSON.stringify(draft, null, 2));
                  setStatus({ kind: "ok", text: "JSON copiado al portapapeles." });
                }}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-xs font-extrabold text-[var(--text)]"
              >
                📋 Copiar JSON
              </button>
            </div>
          </div>
          <textarea
            rows={14}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-3 font-mono text-xs text-[var(--text)]"
            placeholder='{"id": "custom_mi_ciudad", "title": "Mi Gordopoly", ...}'
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => handleImportRaw(jsonText)}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-extrabold text-white shadow"
            >
              ✅ Validar y cargar JSON en el editor
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
