import { QueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type { ActionDef, Ctx, GameStorage } from "../../server/src/sdk";
import { Actions } from "../../server/src/actions";
import { registerCustomBoard, type BoardDef } from "../../server/src/boards";

export type ConnectionMode = "auto" | "server" | "offline";

const ENV_API_BASE = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE ?? "").replace(/\/+$/, "");
const LS_MODE_KEY = "gordopoly_conn_mode";
const LS_SERVER_KEY = "gordopoly_server_url";
const LS_STATE_KEY = "gordopoly_offline_state";
const LS_BOARDS_KEY = "gordopoly_offline_boards";

function safeStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function getConnectionMode(): ConnectionMode {
  const v = safeStorage()?.getItem(LS_MODE_KEY);
  if (v === "offline" || v === "server" || v === "auto") return v;
  return "auto";
}

export function getServerUrl(): string {
  const custom = safeStorage()?.getItem(LS_SERVER_KEY)?.trim() ?? "";
  return (custom || ENV_API_BASE).replace(/\/+$/, "");
}

function isCapacitorOrFileOrigin(): boolean {
  if (typeof window === "undefined") return false;
  const proto = window.location.protocol;
  const host = window.location.hostname;
  if (proto === "file:" || proto === "capacitor:") return true;
  // Capacitor Android WebView usa https://localhost o http://localhost sin puerto de servidor Node
  if ((host === "localhost" || host === "127.0.0.1") && !window.location.port) return true;
  return false;
}

let activeBackend: "server" | "offline" =
  getConnectionMode() === "offline" || (getConnectionMode() === "auto" && isCapacitorOrFileOrigin() && !getServerUrl())
    ? "offline"
    : "server";

const backendListeners = new Set<() => void>();
export function getActiveBackend(): "server" | "offline" {
  return activeBackend;
}
export function subscribeBackend(fn: () => void): () => void {
  backendListeners.add(fn);
  return () => backendListeners.delete(fn);
}
function setActiveBackend(next: "server" | "offline") {
  if (activeBackend === next) return;
  activeBackend = next;
  for (const fn of backendListeners) fn();
}

export function apiUrl(path: string): string {
  const base = getServerUrl();
  return base ? `${base}${path}` : `.${path}`;
}

export const spaceQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000,
      refetchOnWindowFocus: true,
    },
  },
});

// ---------- Almacenamiento local para modo Offline / APK independiente ----------
function readLocalBoardsMap(): Record<string, string> {
  try {
    const raw = safeStorage()?.getItem(LS_BOARDS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

const localStorageDriver: GameStorage = {
  getStateRow() {
    return safeStorage()?.getItem(LS_STATE_KEY) ?? null;
  },
  setStateRow(state: string) {
    safeStorage()?.setItem(LS_STATE_KEY, state);
  },
  deleteStateRow() {
    safeStorage()?.removeItem(LS_STATE_KEY);
  },
  listCustomBoards() {
    return Object.values(readLocalBoardsMap());
  },
  saveCustomBoard(id: string, payload: string) {
    const map = readLocalBoardsMap();
    map[id] = payload;
    safeStorage()?.setItem(LS_BOARDS_KEY, JSON.stringify(map));
  },
  deleteCustomBoard(id: string) {
    const map = readLocalBoardsMap();
    delete map[id];
    safeStorage()?.setItem(LS_BOARDS_KEY, JSON.stringify(map));
  },
};

// Cargar escenarios comunitarios guardados localmente al iniciar
for (const raw of localStorageDriver.listCustomBoards()) {
  try {
    registerCustomBoard(JSON.parse(raw) as BoardDef);
  } catch {
    // ignorar corrupto
  }
}

function makeLocalCtx(): Ctx {
  return {
    viewer: { source: "local", isOwner: true, role: "use" },
    storage: localStorageDriver,
    invalidateQueries: () => {
      void spaceQueryClient.invalidateQueries({ queryKey: ["game"] });
    },
  };
}

// ---------- SSE para sincronización multijugador en red local / LAN ----------
let currentEs: EventSource | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

export function reconnectRealtime() {
  if (typeof window === "undefined") return;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (currentEs) {
    currentEs.close();
    currentEs = null;
  }
  if (getConnectionMode() === "offline") {
    setActiveBackend("offline");
    return;
  }
  if (isCapacitorOrFileOrigin() && !getServerUrl() && getConnectionMode() === "auto") {
    setActiveBackend("offline");
    return;
  }
  if (typeof EventSource === "undefined") return;

  try {
    const es = new EventSource(apiUrl("/events"));
    currentEs = es;
    es.addEventListener("connected", () => {
      setActiveBackend("server");
    });
    es.addEventListener("invalidate", () => {
      void spaceQueryClient.invalidateQueries({ queryKey: ["game"] });
    });
    es.onerror = () => {
      es.close();
      if (currentEs === es) currentEs = null;
      if (getConnectionMode() !== "offline") {
        retryTimer = setTimeout(reconnectRealtime, 4000);
      }
    };
  } catch {
    // fallback automático al ejecutar acciones
  }
}

export function setConnectionMode(mode: ConnectionMode) {
  safeStorage()?.setItem(LS_MODE_KEY, mode);
  if (mode === "offline") setActiveBackend("offline");
  else if (mode === "server") setActiveBackend("server");
  reconnectRealtime();
  void spaceQueryClient.invalidateQueries({ queryKey: ["game"] });
}

export function setServerUrl(url: string) {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (cleaned) safeStorage()?.setItem(LS_SERVER_KEY, cleaned);
  else safeStorage()?.removeItem(LS_SERVER_KEY);
  reconnectRealtime();
  void spaceQueryClient.invalidateQueries({ queryKey: ["game"] });
}

if (typeof window !== "undefined") {
  reconnectRealtime();
}

export interface NetworkInfo {
  port: number;
  urls: string[];
  recommended: string;
}

export async function fetchNetworkInfo(): Promise<NetworkInfo | null> {
  if (getActiveBackend() === "offline") return null;
  try {
    const res = await fetch(apiUrl("/network-info"), { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as NetworkInfo;
  } catch {
    return null;
  }
}

type ActionInput<A> = A extends ActionDef<infer TReq, any> ? z.input<TReq> : never;
type ActionOutput<A> = A extends ActionDef<any, infer TRes> ? z.output<TRes> : never;

export type ActionClient<T extends Record<string, ActionDef<any, any>>> = {
  [K in keyof T]: (args: ActionInput<T[K]>) => Promise<ActionOutput<T[K]>>;
};

export type ApiRequest<
  C extends Record<string, (args: any) => Promise<any>>,
  K extends keyof C,
> = Parameters<C[K]>[0];

export type ApiResponse<
  C extends Record<string, (args: any) => Promise<any>>,
  K extends keyof C,
> = Awaited<ReturnType<C[K]>>;

async function runOfflineAction(actionName: string, args: unknown) {
  const def = (Actions as Record<string, ActionDef<any, any>>)[actionName];
  if (!def) throw new Error(`Acción desconocida: ${actionName}`);
  const parsed = def.request.parse(args ?? {});
  const result = await def.handler(makeLocalCtx(), parsed);
  return def.response.parse(result);
}

export function createActionClient<T extends Record<string, ActionDef<any, any>>>(): ActionClient<T> {
  return new Proxy({} as ActionClient<T>, {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      return async (args: unknown) => {
        const mode = getConnectionMode();
        const mustOffline =
          mode === "offline" ||
          (mode === "auto" && isCapacitorOrFileOrigin() && !getServerUrl());

        if (mustOffline) {
          setActiveBackend("offline");
          return runOfflineAction(prop, args);
        }

        try {
          const res = await fetch(apiUrl("/actions"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: prop, args }),
          });
          const data = (await res.json()) as { error?: string };
          if (!res.ok) {
            throw new Error(data?.error || `Error HTTP ${res.status}`);
          }
          setActiveBackend("server");
          return data;
        } catch (err) {
          if (mode === "auto") {
            // Sin servidor alcanzable (ej. APK instalado sin PC host): ejecutar motor offline automáticamente
            setActiveBackend("offline");
            return runOfflineAction(prop, args);
          }
          throw err;
        }
      };
    },
  });
}

export interface SpaceViewer {
  you?: { name?: string };
  present?: { name?: string; owner?: boolean }[];
}

export function useSpaceViewer(): SpaceViewer | null {
  return null;
}

export function SafeAreaTopScrim({ backgroundColor = "var(--bg)" }: { backgroundColor?: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-40"
      style={{
        height: "env(safe-area-inset-top, 0px)",
        backgroundColor,
      }}
    />
  );
}
