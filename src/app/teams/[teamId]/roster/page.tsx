import { and, asc, eq, sql } from "drizzle-orm";
import { addContact, addPlayer, removeContact, removePlayer, updatePlayer } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/form";
import Link from "next/link";
import { Shirt } from "@/components/shirt";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { players } from "@/db/schema";
import { firstName } from "@/lib/format";
import { playersOnField } from "@/lib/game/formats";

function PlayerFields({ name, number }: { name?: string; number?: number | null }) {
  return (
    <>
      <label className="field">Name
        <input name="name" required maxLength={60} autoComplete="off" defaultValue={name} />
      </label>
      <label className="field">Number
        <input name="number" type="number" inputMode="numeric" min={0} max={99} defaultValue={number ?? ""} />
      </label>
    </>
  );
}

const ROW = "grid grid-cols-[1fr_5rem_auto] items-end gap-3";

export default async function RosterPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const db = await getDb();
  const squad = await db.query.players.findMany({
    where: and(eq(players.teamId, team.id), eq(players.archived, false)),
    orderBy: [sql`${players.number} asc nulls last`, asc(players.name)],
    with: { contacts: { orderBy: (c, { asc }) => [asc(c.createdAt)] } },
  });
  const needed = playersOnField(team.format);

  return (
    <div className="grid gap-6">
      <section>
        <h1 className="mb-3 text-2xl font-bold">Roster</h1>
        <ActionForm action={addPlayer.bind(null, team.id)} submit="Add" className={ROW} repeat><PlayerFields /></ActionForm>
        <p className="mt-3 text-slate">
          {squad.length} {squad.length === 1 ? "player" : "players"}.
          {squad.length < needed && ` A full ${team.format} side needs ${needed}.`}
        </p>
      </section>
      <ul className="divide-y divide-line border-y border-line empty:hidden">
        {squad.map((player) => (
          <li key={player.id}>
            <details className="group">
              <summary className="flex min-h-16 cursor-pointer items-center gap-3 py-2">
                <Shirt number={player.number} />
                <span className="min-w-0 flex-1 text-lg font-semibold break-words">{player.name}</span>
                <span className="text-sm text-slate group-open:hidden">
                  {player.contacts.length === 0 ? "No contacts" : player.contacts.length === 1 ? "1 contact" : `${player.contacts.length} contacts`}
                </span>
              </summary>
              <div className="grid gap-6 pt-2 pb-6 sm:pl-15">
                <Link href={`/teams/${team.id}/roster/${player.id}`} className="btn btn-plain">Skills and progress</Link>
                {player.contacts.length > 0 && (
                  <ul className="grid gap-4">
                    {player.contacts.map((contact) => (
                      <li key={contact.id}>
                        <p className="font-semibold">{contact.name}{contact.relationship && <span className="font-normal text-slate">, {contact.relationship}</span>}</p>
                        <div className="flex flex-wrap items-center gap-x-5">
                          {contact.phone && <a className="btn-text" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a>}
                          {contact.email && <a className="btn-text break-all" href={`mailto:${contact.email}`}>{contact.email}</a>}
                          <ConfirmButton label="Remove" confirm={`Remove ${firstName(contact.name)}`} action={removeContact.bind(null, team.id, contact.id)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <section>
                  <h2 className="mb-2 font-bold">Add a contact for {firstName(player.name)}</h2>
                  <ActionForm action={addContact.bind(null, team.id, player.id)} submit="Add contact" className="grid gap-3 sm:grid-cols-2" repeat>
                    <label className="field">Name<input name="name" required maxLength={80} autoComplete="off" /></label>
                    <label className="field">Relationship<input name="relationship" maxLength={40} autoComplete="off" /></label>
                    <label className="field">Phone<input name="phone" type="tel" maxLength={40} autoComplete="off" /></label>
                    <label className="field">Email<input name="email" type="email" autoComplete="off" /></label>
                  </ActionForm>
                </section>
                <section>
                  <h2 className="mb-2 font-bold">Edit {firstName(player.name)}</h2>
                  <ActionForm action={updatePlayer.bind(null, team.id, player.id)} submit="Save" className={ROW} savedMessage="Saved">
                    <PlayerFields name={player.name} number={player.number} />
                  </ActionForm>
                  <div className="mt-2">
                    <ConfirmButton label="Remove from roster" confirm={`Remove ${firstName(player.name)}, contacts and ratings`} action={removePlayer.bind(null, team.id, player.id)} />
                  </div>
                </section>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
