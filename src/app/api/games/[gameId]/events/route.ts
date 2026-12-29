import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { saveEvents } from "@/db/games";
import { teamRole } from "@/db/members";
import { games } from "@/db/schema";
import { getUser } from "@/lib/auth/session";
import { gameEventSchema } from "@/lib/game/events";
import { idSchema } from "@/lib/validation";

const payloadSchema = z.object({ events: z.array(gameEventSchema).max(2000) });
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  // Requiring JSON makes browsers block other websites from posting here.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415, "Send JSON.");
  const user = await getUser();
  if (!user) return fail(401, "Sign in to save.");
  const gameId = idSchema.safeParse((await params).gameId);
  const payload = payloadSchema.safeParse(await request.json().catch(() => null));
  if (!gameId.success || !payload.success) return fail(400, "Invalid events.");

  const db = await getDb();
  const [game] = await db.select({ teamId: games.teamId }).from(games).where(eq(games.id, gameId.data));
  if (!game || !(await teamRole(db, user.id, game.teamId))) return fail(404, "Game not found.");
  return (await saveEvents(db, gameId.data, payload.data.events)) ? Response.json({ ok: true }) : fail(404, "Game not found.");
}
