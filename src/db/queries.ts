import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireCoach } from "@/lib/auth/access";
import { teams } from "./schema";

/** Load a team for one of its coaches. Cached so a layout and page share the work. */
export const requireTeam = cache(async (teamId: string) => {
  const { db, user, role } = await requireCoach(teamId);
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
  if (!team) notFound();
  return { ...team, role, userId: user.id };
});
