import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PracticePlan } from "@/components/practice/practice-plan";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { practices } from "@/db/schema";
import { idSchema } from "@/lib/validation";

export default async function PracticePage({ params }: { params: Promise<{ teamId: string; practiceId: string }> }) {
  const { teamId, practiceId } = await params;
  const team = await requireTeam(teamId);
  if (!idSchema.safeParse(practiceId).success) notFound();
  const db = await getDb();
  const [practice] = await db.select().from(practices).where(and(eq(practices.id, practiceId), eq(practices.teamId, team.id)));
  if (!practice) notFound();
  return <PracticePlan teamId={team.id} practiceId={practice.id} initial={{ name: practice.name, blocks: practice.blocks }} />;
}
