import type { Genre } from "#shared/utils/genres";
import type { MessageKey } from "./translate";

// The words of the Genres (spec #655), for every surface that names one: the admin panel and the Surprise.

/** The name of each Genre (spec #655, #711), in both message files. */
export const GENRE_WORDS = {
  action: "common.genres.action",
  adventure: "common.genres.adventure",
  platformer: "common.genres.platformer",
  metroidvania: "common.genres.metroidvania",
  shooter: "common.genres.shooter",
  fighting: "common.genres.fighting",
  racing: "common.genres.racing",
  sports: "common.genres.sports",
  puzzle: "common.genres.puzzle",
  strategy: "common.genres.strategy",
  rpg: "common.genres.rpg",
  roguelike: "common.genres.roguelike",
  soulslike: "common.genres.soulslike",
  horror: "common.genres.horror",
  survival: "common.genres.survival",
  simulation: "common.genres.simulation",
  sandbox: "common.genres.sandbox",
  rhythm: "common.genres.rhythm",
  party: "common.genres.party",
} as const satisfies Record<Genre, MessageKey>;
