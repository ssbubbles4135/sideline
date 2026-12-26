import { z } from "zod";
import { getDb } from "@/db";
import { saveEvents } from "@/db/games";
import { gameEventSchema } from "@/lib/game/events";
import { idSchema } from "@/lib/validation";

const payloadSchema = z.object({ events: z.array(gameEventSchema).max(2000) });

export async function POST(request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  // Requiring JSON makes browsers block other websites from posting here.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Send JSON." }, { status: 415 });
  }
  const gameId = idSchema.safeParse((await params).gameId);
  const payload = payloadSchema.safeParse(await request.json().catch(() => null));
  if (!gameId.success || !payload.success) return Response.json({ error: "Invalid events." }, { status: 400 });

  const found = await saveEvents(await getDb(), gameId.data, payload.data.events);
  return found ? Response.json({ ok: true }) : Response.json({ error: "Game not found." }, { status: 404 });
}
