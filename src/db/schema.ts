import { relations } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { EventBody } from "@/lib/game/events";
import { FORMATS } from "@/lib/game/formats";

export const formatEnum = pgEnum("format", FORMATS);
export const gameStatusEnum = pgEnum("game_status", ["not_started", "in_progress", "finished"]);

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const teams = pgTable("teams", {
  id: id(),
  name: text().notNull(),
  format: formatEnum().notNull(),
  halfMinutes: integer().notNull(),
  subMinutes: integer().notNull(),
  createdAt: createdAt(),
});

export const players = pgTable("players", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  name: text().notNull(),
  number: integer(),
  /** Removed players are hidden, not deleted, so past games keep their names. */
  archived: boolean().notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

export const contacts = pgTable("contacts", {
  id: id(),
  playerId: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  name: text().notNull(),
  relationship: text().notNull().default(""),
  phone: text().notNull().default(""),
  email: text().notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.playerId)]);

export const games = pgTable("games", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  opponent: text().notNull(),
  /** Settings are copied from the team so later edits do not change old games. */
  format: formatEnum().notNull(),
  halfMinutes: integer().notNull(),
  subMinutes: integer().notNull(),
  /** Saved from the event log for quick lists. The events are the source of truth. */
  status: gameStatusEnum().notNull().default("not_started"),
  us: integer().notNull().default(0),
  them: integer().notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

export const gameEvents = pgTable("game_events", {
  /** Created on the device, so sending the same event twice is harmless. */
  id: uuid().primaryKey(),
  gameId: uuid().notNull().references(() => games.id, { onDelete: "cascade" }),
  seq: integer().notNull(),
  at: bigint({ mode: "number" }).notNull(),
  body: jsonb().$type<EventBody>().notNull(),
}, (t) => [index().on(t.gameId, t.seq)]);

export const notes = pgTable("notes", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  body: text().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

export const playersRelations = relations(players, ({ many }) => ({ contacts: many(contacts) }));
export const contactsRelations = relations(contacts, ({ one }) => ({
  player: one(players, { fields: [contacts.playerId], references: [players.id] }),
}));
