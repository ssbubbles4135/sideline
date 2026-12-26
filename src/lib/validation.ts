import { z } from "zod";
import { FORMATS } from "./game/formats";

const text = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(max, `Keep ${label} under ${max} characters.`);
const optionalText = (max: number) => z.string().trim().max(max).default("");

export const teamSchema = z.object({
  name: text("a team name", 60),
  format: z.enum(FORMATS),
  halfMinutes: z.coerce.number("Enter the half length in minutes.").int().min(5, "A half must be at least 5 minutes.").max(60, "A half can be at most 60 minutes."),
  subMinutes: z.coerce.number("Enter how often to change players.").int().min(2, "Allow at least 2 minutes between changes.").max(45, "Allow at most 45 minutes between changes."),
});

export const playerSchema = z.object({
  name: text("a player name", 60),
  number: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    z.coerce.number("Use a shirt number from 0 to 99.").int().min(0, "Use a shirt number from 0 to 99.").max(99, "Use a shirt number from 0 to 99.").nullable(),
  ),
});

export const contactSchema = z.object({
  name: text("a contact name", 80),
  relationship: optionalText(40),
  phone: optionalText(40),
  email: z.union([z.literal(""), z.email("Check the email address.")]).default(""),
}).refine((c) => c.phone || c.email, { message: "Add a phone number or an email address." });

export const gameSchema = z.object({ opponent: text("the opponent", 60) });
export const noteSchema = z.object({ body: text("a note", 5000) });
export const idSchema = z.uuid();
