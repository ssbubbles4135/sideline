import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { idSchema } from "@/lib/validation";
import { getDb } from "./index";
import { teams } from "./schema";

/** Load a team or show the not-found page. Cached so a layout and page share one query. */
export const requireTeam = cache(async (teamId: string) => {
  if (!idSchema.safeParse(teamId).success) notFound();
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
  if (!team) notFound();
  return team;
});
