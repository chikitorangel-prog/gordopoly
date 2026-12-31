// Esquema SQLite local (compatible con drizzle/0002_game_state_table.sql).
// Una sola partida activa por servidor; el estado completo del juego vive como JSON.

export const GAME_STATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS game_state (
  id INTEGER PRIMARY KEY,
  state TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
`;

export interface GameStateRow {
  id: number;
  state: string;
  updated_at: number;
}
