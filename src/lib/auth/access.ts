import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { teamRole } from "@/db/members";
import type { Role } from "@/db/schema";
import { idSchema } from "@/lib/validation";
import { requireUser } from "./session";

/**
 * Every team page and action starts here. Someone who isn't a coach of the team
 * sees "not found" rather than "not allowed", so they can't tell it exists.
 */
export async function requireCoach(teamId: string, need: Role = "assistant") {
  const user = await requireUser();
  if (!idSchema.safeParse(teamId).success) notFound();
  const db = await getDb();
  const role = await teamRole(db, user.id, teamId);
  if (!role || (need === "head" && role !== "head")) notFound();
  return { db, user, role };
}
