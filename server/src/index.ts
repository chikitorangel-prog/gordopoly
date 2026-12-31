import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdirSync, existsSync, readFileSync, statSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { Actions } from "./actions";
import { registerCustomBoard, validateBoardPack } from "./boards";
import { GAME_STATE_TABLE_SQL } from "./schema";
import type { ActionDef, Ctx, GameStorage } from "./sdk";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, "../..");
const DATA_DIR = join(ROOT_DIR, "data");
const DB_PATH = process.env.DB_PATH || join(DATA_DIR, "app.db");
const CLIENT_DIST = join(ROOT_DIR, "client", "dist");
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "0.0.0.0";

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(GAME_STATE_TABLE_SQL);
db.exec(`
CREATE TABLE IF NOT EXISTS custom_boards (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
`);

const selectStmt = db.prepare("SELECT state FROM game_state WHERE id = 1");
const upsertStmt = db.prepare(`
  INSERT INTO game_state (id, state, updated_at)
  VALUES (1, ?, ?)
  ON CONFLICT(id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at
`);
const deleteStmt = db.prepare("DELETE FROM game_state WHERE id = 1");
const listBoardsStmt = db.prepare("SELECT payload FROM custom_boards ORDER BY updated_at DESC");
const saveBoardStmt = db.prepare(`
  INSERT INTO custom_boards (id, payload, updated_at)
  VALUES (?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at
`);
const deleteBoardStmt = db.prepare("DELETE FROM custom_boards WHERE id = ?");

// Cargar escenarios comunitarios guardados en SQLite al arrancar
for (const row of listBoardsStmt.all() as { payload?: string }[]) {
  if (!row.payload) continue;
  try {
    const res = validateBoardPack(JSON.parse(row.payload));
    if (res.ok) registerCustomBoard(res.board);
  } catch {
    // Ignorar registros corruptos
  }
}

const storage: GameStorage = {
  getStateRow(): string | null {
    const row = selectStmt.get() as { state?: string } | undefined;
    return typeof row?.state === "string" ? row.state : null;
  },
  setStateRow(state: string, updatedAt: number): void {
    upsertStmt.run(state, updatedAt);
  },
  deleteStateRow(): void {
    deleteStmt.run();
  },
  listCustomBoards(): string[] {
    return (listBoardsStmt.all() as { payload: string }[]).map((r) => r.payload);
  },
  saveCustomBoard(id: string, payload: string, updatedAt: number): void {
    saveBoardStmt.run(id, payload, updatedAt);
  },
  deleteCustomBoard(id: string): void {
    deleteBoardStmt.run(id);
  },
};

function getLanUrls(): string[] {
  const urls: string[] = [];
  const nets = networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const info of list ?? []) {
      if (info.family === "IPv4" && !info.internal) {
        urls.push(`http://${info.address}:${PORT}`);
      }
    }
  }
  return urls;
}

const sseClients = new Set<ServerResponse>();

function broadcastInvalidate() {
  const payload = `event: invalidate\ndata: {"ts":${Date.now()}}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(": ping\n\n");
    } catch {
      sseClients.delete(res);
    }
  }
}, 25000).unref();

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

function setCors(res: ServerResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > 1024 * 1024) {
        rejectBody(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch (err) {
        rejectBody(err);
      }
    });
    req.on("error", rejectBody);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  const data = JSON.stringify(body);
  setCors(res);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(data);
}

function serveStatic(reqPath: string, res: ServerResponse): boolean {
  if (!existsSync(CLIENT_DIST)) return false;
  const cleanPath = decodeURIComponent(reqPath.split("?")[0] || "/");
  let filePath = resolve(CLIENT_DIST, "." + (cleanPath === "/" ? "/index.html" : cleanPath));
  if (!filePath.startsWith(CLIENT_DIST)) return false;

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(CLIENT_DIST, "index.html");
    if (!existsSync(filePath)) return false;
  }

  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const cacheControl = ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable";
  const content = readFileSync(filePath);
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
  });
  res.end(content);
  return true;
}

const server = createServer(async (req, res) => {
  const method = req.method || "GET";
  const url = req.url || "/";
  const pathname = url.split("?")[0] || "/";

  if (method === "OPTIONS") {
    setCors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (method === "GET" && pathname === "/events") {
    setCors(res);
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    });
    res.write(`event: connected\ndata: {"ok":true}\n\n`);
    sseClients.add(res);
    req.on("close", () => {
      sseClients.delete(res);
    });
    return;
  }

  if (method === "GET" && pathname === "/health") {
    sendJson(res, 200, { ok: true, db: DB_PATH, lanUrls: getLanUrls() });
    return;
  }

  if (method === "GET" && pathname === "/network-info") {
    sendJson(res, 200, { port: PORT, lanUrls: getLanUrls() });
    return;
  }

  if (method === "POST" && pathname === "/actions") {
    try {
      const body = (await readJsonBody(req)) as { action?: string; args?: unknown };
      const actionName = body?.action;
      if (!actionName || !(actionName in Actions)) {
        sendJson(res, 404, { error: `Acción desconocida: ${String(actionName)}` });
        return;
      }
      const actionDef = Actions[actionName as keyof typeof Actions] as ActionDef;
      const parsedArgs = actionDef.request.parse(body.args ?? {});
      const ctx: Ctx = {
        viewer: null,
        storage,
        invalidateQueries: broadcastInvalidate,
      };
      const result = await actionDef.handler(ctx, parsedArgs);
      sendJson(res, 200, result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error interno del servidor";
      sendJson(res, 400, { ok: false, error: message });
    }
    return;
  }

  if (method === "GET" && serveStatic(pathname, res)) {
    return;
  }

  sendJson(res, 404, { error: "Ruta no encontrada" });
});

server.listen(PORT, HOST, () => {
  console.log(`[Pokemon Monopoly 3D] Servidor Node listo en http://localhost:${PORT}`);
  console.log(`[Pokemon Monopoly 3D] Base de datos SQLite: ${DB_PATH}`);
});
