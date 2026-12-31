// Gestor Universal de Packs Comunitarios (.gordopack.json v1)
// Permite instalar packs externos (archivo local, URL de GitHub/web o catálogo comunitario),
// activarlos/desactivarlos, exportarlos y consultar la especificación para creadores.
import { useEffect, useState } from "react";
import {
  downloadGordoPack,
  FEATURED_COMMUNITY_PACKS,
  getInstalledPacks,
  installGordoPack,
  installPackFromUrl,
  subscribePacks,
  toggleGordoPack,
  uninstallGordoPack,
  validateGordoPack,
  type InstalledPackEntry,
} from "./packs";

export function PacksHub({
  onBack,
  onBoardsChanged,
  onOpenTutorial,
}: {
  onBack: () => void;
  onBoardsChanged?: () => void;
  onOpenTutorial?: () => void;
}) {
  const [installed, setInstalled] = useState<InstalledPackEntry[]>(() => getInstalledPacks());
  const [urlInput, setUrlInput] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [showSchema, setShowSchema] = useState(false);

  useEffect(
    () =>
      subscribePacks(() => {
        setInstalled(getInstalledPacks());
        onBoardsChanged?.();
      }),
    [onBoardsChanged],
  );

  const handleInstallFeatured = async (feat: (typeof FEATURED_COMMUNITY_PACKS)[number]) => {
    setBusyId(feat.id);
    setStatus(null);
    try {
      const pack = await installPackFromUrl(feat.localUrl, feat.remoteUrl);
      const countParts = [
        pack.monopolyBoards?.length ? `${pack.monopolyBoards.length} Monopoly` : "",
        pack.cardSkins?.length ? `${pack.cardSkins.length} Cartas` : "",
        pack.dominoSkins?.length ? `${pack.dominoSkins.length} Dominó` : "",
        pack.snakesSkins?.length ? `${pack.snakesSkins.length} Serpientes 3D` : "",
        pack.ochoSkins?.length ? `${pack.ochoSkins.length} Ocho Loco` : "",
        pack.loteriaDecks?.length ? `${pack.loteriaDecks.length} Lotería` : "",
      ].filter(Boolean);
      setStatus({
        kind: "ok",
        text: `Pack "${pack.name}" instalado: ${countParts.join(" · ")}.`,
      });
    } catch (err) {
      setStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "No se pudo descargar el pack comunitario.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallUrl = async () => {
    const u = urlInput.trim();
    if (!u) return;
    setBusyId("url");
    setStatus(null);
    try {
      const pack = await installPackFromUrl(u);
      setUrlInput("");
      setStatus({ kind: "ok", text: `Pack "${pack.name}" instalado desde URL.` });
    } catch (err) {
      setStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "Error al cargar el pack desde esa URL.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleFileUpload = async (file: File) => {
    setStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const checked = validateGordoPack(parsed);
      if (!checked.ok) {
        setStatus({ kind: "err", text: checked.error });
        return;
      }
      installGordoPack(checked.pack);
      setStatus({
        kind: "ok",
        text: `Pack "${checked.pack.name}" importado correctamente.`,
      });
    } catch {
      setStatus({ kind: "err", text: "El archivo no es un JSON válido (.gordopack.json)." });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-[3px] border-[#ffcb05] bg-[#10192e] p-5 text-white shadow-[0_8px_0_#070a14]">
        <div>
          <p className="font-pixel text-[9px] tracking-widest text-[#ffcb05]">MOTOR MODULAR .GORDOPACK.JSON</p>
          <h1 className="font-display mt-1 text-3xl font-extrabold">📦 Packs Comunitarios</h1>
          <p className="mt-1 max-w-2xl text-xs font-semibold text-slate-300">
            La app base incluye solo juegos y temas originales de Gordopoly. Instala aquí paquetes creados por la comunidad para desbloquear tableros 3D, barajas de cartas y fichas de dominó en un solo archivo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="retro-btn rounded-xl border-2 border-[#38bdf8] bg-[#0c2d48] px-3.5 py-2 text-xs font-extrabold text-[#7dd3fc]"
            >
              🎓 Cómo crear e instalar Packs
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-4 py-2 text-xs font-extrabold text-white"
          >
            ← Juegos de Mesa
          </button>
        </div>
      </div>

      {status && (
        <div
          role="status"
          className={`rounded-2xl border-2 px-4 py-2.5 text-sm font-bold ${
            status.kind === "ok"
              ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-red-400/60 bg-red-500/15 text-red-700 dark:text-red-300"
          }`}
        >
          {status.kind === "ok" ? "✅ " : "⚠️ "}
          {status.text}
        </div>
      )}

      {/* Catálogo comunitario descargable (separado de la APK base) */}
      <section className="rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="font-display text-xl font-extrabold text-[var(--text)]">
          🌐 Catálogo Comunitario (Descarga Externa)
        </h2>
        <p className="mt-0.5 text-xs font-semibold text-[var(--dim)]">
          Packs completos creados como contenido aparte para probar el motor modular en Monopoly, Cartas y Dominó:
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {FEATURED_COMMUNITY_PACKS.map((feat) => {
            const existing = installed.find((e) => e.pack.id === feat.id);
            return (
              <div
                key={feat.id}
                className="flex flex-col justify-between rounded-2xl border-2 border-[#ffcb05]/60 bg-[#10192e] p-4 text-white shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-display text-lg font-extrabold text-[#ffcb05]">
                      <span className="text-2xl">{feat.icon}</span>
                      {feat.name}
                    </span>
                    {existing && (
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                        {existing.enabled ? "ACTIVO" : "PAUSADO"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-300">{feat.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {feat.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-white/10 px-2 py-0.5 font-pixel text-[8px] uppercase text-[#7dd3fc]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === feat.id}
                    onClick={() => void handleInstallFeatured(feat)}
                    className="retro-btn rounded-xl border-2 border-[#fde047] bg-[#e3350d] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    {busyId === feat.id
                      ? "Descargando…"
                      : existing
                        ? "🔄 Reinstalar / Actualizar"
                        : "⬇️ Instalar Pack (1 clic)"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Packs instalados actualmente */}
      <section className="rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="font-display text-xl font-extrabold text-[var(--text)]">
          ✅ Packs Instalados ({installed.length})
        </h2>
        {installed.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-dashed border-[var(--border)] p-4 text-center text-sm text-[var(--dim)]">
            Aún no tienes packs comunitarios instalados — estás jugando con el contenido 100 % base de Gordopoly.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {installed.map((entry) => {
              const p = entry.pack;
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{p.icon}</span>
                      <span className="font-display text-base font-extrabold text-[var(--text)]">{p.name}</span>
                      <span className="text-xs font-semibold text-[var(--dim)]">por {p.author}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--dim)]">
                      🎲 {p.monopolyBoards?.length ?? 0} · 🃏 {p.cardSkins?.length ?? 0} · 🁣 {p.dominoSkins?.length ?? 0} · 🐍{" "}
                      {p.snakesSkins?.length ?? 0} · 🌈 {p.ochoSkins?.length ?? 0} · 🎺 {p.loteriaDecks?.length ?? 0}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleGordoPack(p.id, !entry.enabled)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                        entry.enabled
                          ? "bg-emerald-600 text-white"
                          : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
                      }`}
                    >
                      {entry.enabled ? "✓ Activo" : "Pausado"}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadGordoPack(p)}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--text)]"
                    >
                      ⬇️ Exportar
                    </button>
                    <button
                      type="button"
                      onClick={() => uninstallGordoPack(p.id)}
                      className="rounded-xl border border-red-400/50 px-3 py-1.5 text-xs font-bold text-red-500"
                    >
                      🗑️ Quitar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Instalar desde archivo o URL */}
      <section className="grid gap-4 rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-display text-lg font-extrabold text-[var(--text)]">📂 Cargar archivo local</h3>
          <p className="text-xs text-[var(--dim)]">
            Sube cualquier archivo <code>.gordopack.json</code> o tablero <code>.gordopoly.json</code> desde tu celular o PC.
          </p>
          <label className="retro-btn inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#7dd3fc] bg-[#0284c7] px-4 py-2 text-xs font-extrabold text-white">
            ⬆️ Seleccionar archivo .json
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
              }}
            />
          </label>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-lg font-extrabold text-[var(--text)]">🔗 Instalar desde URL</h3>
          <p className="text-xs text-[var(--dim)]">
            Pega un enlace directo (ej. GitHub Raw) a cualquier <code>.gordopack.json</code> de la comunidad.
          </p>
          <div className="flex gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://raw.githubusercontent.com/.../mi-pack.gordopack.json"
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-xs text-[var(--text)]"
            />
            <button
              type="button"
              disabled={busyId === "url" || !urlInput.trim()}
              onClick={() => void handleInstallUrl()}
              className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
            >
              Instalar
            </button>
          </div>
        </div>

        {/* Especificación rápida para creadores */}
        <div className="sm:col-span-2 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            onClick={() => setShowSchema((v) => !v)}
            className="text-xs font-extrabold text-[var(--accent2)] underline"
          >
            {showSchema ? "▾ Ocultar formato abierto .gordopack.json" : "▸ ¿Quieres crear un pack comunitario? Ver formato .gordopack.json v1"}
          </button>
          {showSchema && (
            <pre className="mt-2 overflow-x-auto rounded-2xl bg-[#0b1122] p-3.5 font-mono text-[11px] text-emerald-300">
{`{
  "format": "gordopack",
  "version": 1,
  "id": "mi_universo_custom",
  "name": "Mi Pack Comunitario",
  "author": "Tu Nombre",
  "description": "Incluye tablero 3D, baraja de cartas y fichas de dominó.",
  "icon": "🚀",
  "accentColor": "#38bdf8",
  "tags": ["monopoly", "cartas", "domino"],
  "monopolyBoards": [ /* opcional: tableros creados en Gordopoly Studio */ ],
  "cardSkins": [ /* opcional: barajas creadas en el Editor de Cartas */ ],
  "dominoSkins": [ /* opcional: fichas creadas en el Editor de Dominó */ ]
}`}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
