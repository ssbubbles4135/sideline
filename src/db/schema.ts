import { relations } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import type { EventBody } from "@/lib/game/events";
import { FORMATS } from "@/lib/game/formats";
import type { Block } from "@/lib/practice/plan";
import { EVENT_KINDS } from "@/lib/schedule/types";
import type { Scores } from "@/lib/ratings";
import type { Board } from "@/lib/tactics/board";

export const formatEnum = pgEnum("format", FORMATS);
export const eventKindEnum = pgEnum("event_kind", EVENT_KINDS);
export const gameStatusEnum = pgEnum("game_status", ["not_started", "in_progress", "finished"]);

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

// Accounts. The column names are the ones Better Auth expects.
const authTime = () => timestamp({ withTimezone: true });
const authDates = () => ({ createdAt: authTime().notNull().defaultNow(), updatedAt: authTime().notNull().defaultNow() });

export const users = pgTable("users", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  ...authDates(),
});

export const sessions = pgTable("sessions", {
  id: text().primaryKey(),
  token: text().notNull().unique(),
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: authTime().notNull(),
  ipAddress: text(),
  userAgent: text(),
  ...authDates(),
}, (t) => [index().on(t.userId)]);

export const accounts = pgTable("accounts", {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: authTime(),
  refreshTokenExpiresAt: authTime(),
  scope: text(),
  /** Hashed by Better Auth. */
  password: text(),
  ...authDates(),
}, (t) => [index().on(t.userId)]);

export const verifications = pgTable("verifications", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: authTime().notNull(),
  ...authDates(),
}, (t) => [index().on(t.identifier)]);

export const teams = pgTable("teams", {
  id: id(),
  name: text().notNull(),
  format: formatEnum().notNull(),
  halfMinutes: integer().notNull(),
  subMinutes: integer().notNull(),
  createdAt: createdAt(),
});

export const roleEnum = pgEnum("coach_role", ["head", "assistant"]);
export type Role = (typeof roleEnum.enumValues)[number];

export const teamMembers = pgTable("team_members", {
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  role: roleEnum().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index().on(t.userId)]);

export const teamInvites = pgTable("team_invites", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  /** Only a hash is kept, so a copy of the database can't be used to join a team. */
  tokenHash: text().notNull().unique(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

export const players = pgTable("players", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  name: text().notNull(),
  number: integer(),
  /** Removed players are hidden, not deleted, so past games keep their names. */
  archived: boolean().notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

/** A coach's private view of how a player's skills are coming along. */
export const checkIns = pgTable("check_ins", {
  id: id(),
  playerId: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  authorId: text().references(() => users.id, { onDelete: "set null" }),
  scores: jsonb().$type<Scores>().notNull(),
  note: text().notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.playerId, t.createdAt)]);

export const contacts = pgTable("contacts", {
  id: id(),
  playerId: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  name: text().notNull(),
  relationship: text().notNull().default(""),
  phone: text().notNull().default(""),
  email: text().notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.playerId)]);

export const scheduleEvents = pgTable("schedule_events", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  kind: eventKindEnum().notNull(),
  /** The opponent for a game, or a name for a practice. */
  title: text().notNull(),
  startsAt: timestamp({ withTimezone: true }).notNull(),
  timeTbd: boolean().notNull().default(false),
  location: text().notNull().default(""),
  /** Set on imported events, so importing again updates them. */
  importKey: text(),
  snackPlayerId: uuid().references(() => players.id, { onDelete: "set null" }),
  snackNote: text().notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId, t.startsAt), unique().on(t.teamId, t.importKey)]);

export const practices = pgTable("practices", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  eventId: uuid().unique().references(() => scheduleEvents.id, { onDelete: "set null" }),
  name: text().notNull(),
  blocks: jsonb().$type<Block[]>().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

export const boards = pgTable("boards", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  name: text().notNull(),
  format: formatEnum().notNull(),
  formation: text().notNull(),
  data: jsonb().$type<Board>().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.teamId)]);

export const games = pgTable("games", {
  id: id(),
  teamId: uuid().notNull().references(() => teams.id, { onDelete: "cascade" }),
  eventId: uuid().unique().references(() => scheduleEvents.id, { onDelete: "set null" }),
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
