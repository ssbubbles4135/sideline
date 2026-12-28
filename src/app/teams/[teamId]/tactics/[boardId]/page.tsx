import { and, asc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { TacticsBoard } from "@/components/tactics/tactics-board";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { boards, players } from "@/db/schema";
import { idSchema } from "@/lib/validation";

export default async function BoardPage({ params }: { params: Promise<{ teamId: string; boardId: string }> }) {
  const { teamId, boardId } = await params;
  const team = await requireTeam(teamId);
  if (!idSchema.safeParse(boardId).success) notFound();
  const db = await getDb();
  const [[board], squad] = await Promise.all([
    db.select().from(boards).where(and(eq(boards.id, boardId), eq(boards.teamId, team.id))),
    db.select({ id: players.id, name: players.name, number: players.number }).from(players)
      .where(and(eq(players.teamId, team.id), eq(players.archived, false)))
      .orderBy(sql`${players.number} asc nulls last`, asc(players.name)),
  ]);
  if (!board) notFound();
  return <TacticsBoard teamId={team.id} boardId={board.id} initial={{ name: board.name, data: board.data }} players={squad} />;
}
