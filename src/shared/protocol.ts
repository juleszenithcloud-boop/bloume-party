import { z } from "zod";
import { GAME_TYPES, REACTIONS } from "./games";
import { SOUND_NAMES } from "./sounds";
import { AVATARS, CODE_ALPHABET, CODE_LENGTH, PSEUDO_MAX } from "./constants";

export const codeSchema = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`), "Code invalide"));

export const pseudoSchema = z
  .string()
  .transform((s) => s.replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Choisis un pseudo").max(PSEUDO_MAX, `Pseudo trop long (${PSEUDO_MAX} max)`));

const id = z.string().min(1).max(64);
const secret = z.string().min(1).max(128);
const empty = z.object({});

/** Un schéma par message reçu du client. Tout message absent d'ici est refusé. */
export const messages = {
  "room:create": empty,
  "tv:open": empty,
  "tv:pair": z.object({ pairCode: z.string().regex(/^\d{6}$/, "Le code télé a 6 chiffres") }),
  "room:peek": z.object({ code: codeSchema }),
  "tv:watch": z.object({ code: codeSchema, hostKey: secret.optional() }),
  "player:join": z.object({
    code: codeSchema,
    pseudo: pseudoSchema,
    avatar: z.enum(AVATARS),
    hostKey: secret.optional(),
  }),
  "player:resume": z.object({ code: codeSchema, playerId: id, token: secret, hostKey: secret.optional() }),
  "player:leave": empty,
  "host:kick": z.object({ playerId: id }),
  "host:setHost": z.object({ playerId: id }),
  "host:close": empty,
  "music:add": z.object({ url: z.string().min(1).max(300) }),
  "music:vote": z.object({ trackId: id, value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }),
  "music:skip": z.object({ trackId: id }),
  "music:ended": z.object({ trackId: id }),
  "music:error": z.object({ trackId: id }),
  "fx:send": z.object({ emoji: z.enum(REACTIONS).optional(), sound: z.enum(SOUND_NAMES).optional() }),
  "game:start": z.object({ type: z.enum(GAME_TYPES), adult: z.boolean(), teams: z.boolean().optional() }),
  "game:stop": empty,
  "game:next": empty,
  "game:draw": z.object({
    round: z.number().int(),
    clear: z.boolean().optional(),
    // Traits : suites x, y entre 0 et 1000.
    strokes: z.array(z.array(z.number().int().min(0).max(1000)).min(2).max(200)).max(30),
  }),
  "game:answer": z.object({ round: z.number().int(), value: z.string().min(1).max(200) }),
} as const;

export type MessageName = keyof typeof messages;
export type MessageInput = { [K in MessageName]: z.input<(typeof messages)[K]> };
export type MessageData = { [K in MessageName]: z.output<(typeof messages)[K]> };

export interface AckData {
  "room:create": { code: string; hostKey: string };
  "room:peek": { full: boolean };
  "tv:open": { pairCode: string };
  "tv:pair": { code: string; hostKey?: string };
  "tv:watch": { isHost: boolean; joinUrl: string; qr: string };
  "player:join": { playerId: string; token: string };
}
export type Failure = { ok: false; error: string; reason?: "not_found" | "unauthorized" };
export type Ack<T = object> = ({ ok: true } & T) | Failure;
export type AckFor<K extends MessageName> = Ack<K extends keyof AckData ? AckData[K] : object>;
