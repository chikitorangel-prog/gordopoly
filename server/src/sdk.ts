import { z } from "zod";

export { z };

export interface ViewerInfo {
  source: "local" | "peer";
  isOwner?: boolean;
  role: string;
  museId?: string;
  onBehalfOf?: {
    museId: string;
    role: string;
  };
}

export interface GameStorage {
  getStateRow(): string | null;
  setStateRow(state: string, updatedAt: number): void;
  deleteStateRow(): void;
  listCustomBoards(): string[];
  saveCustomBoard(id: string, payload: string, updatedAt: number): void;
  deleteCustomBoard(id: string): void;
}

export interface Ctx {
  viewer: ViewerInfo | null;
  storage: GameStorage;
  invalidateQueries: () => void;
}

export interface ActionDef<
  TReq extends z.ZodTypeAny = z.ZodTypeAny,
  TRes extends z.ZodTypeAny = z.ZodTypeAny,
> {
  description: string;
  request: TReq;
  response: TRes;
  handler: (ctx: Ctx, args: z.infer<TReq>) => Promise<z.infer<TRes>> | z.infer<TRes>;
}

export function defineAction<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
  def: ActionDef<TReq, TRes>,
): ActionDef<TReq, TRes> {
  return def;
}

export type ActionsModule = Record<string, ActionDef<any, any>>;
