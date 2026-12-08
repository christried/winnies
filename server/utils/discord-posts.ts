import type { Translate } from "../../app/utils/translate";
import { formatChallengeDuration, formatDuration } from "../../shared/utils/timer";

// The words of the Discord notifications' posts (#624, spec #603): a Won and the first Complete. Pure: the caller hands
// in the Owner's translate function (`serverWords`), so a node test runs it in both languages. Each post ends with the
// Share Link on its own line, so that Discord unfolds the Shared View's Preview Card. Names are the Owner's words, never
// translated; `discordMessage` keeps any mention in them from pinging anyone.

/** What a Won's post names. */
export interface WonPostFacts {
  /** The Challenge's game. */
  game: string;
  /** Its Win Condition; empty when it has none. */
  condition: string;
  /** Its Challenge Timer, in seconds. */
  challengeSeconds: number;
  /** How many of the Winnie's Challenges are Won, this one included. */
  won: number;
  /** How many Challenges the Winnie has. */
  total: number;
  /** The Winnie's name. */
  winnie: string;
  /** The Winnie's Share Link. */
  link: string;
}

/** What the first Complete's post names. */
export interface CompletePostFacts {
  /** The Winnie's name. */
  winnie: string;
  /** How many Challenges it had. */
  challenges: number;
  /** Its Total Timer, in seconds. */
  totalSeconds: number;
  /** Its Share Link. */
  link: string;
}

/**
 * The post of a Won: the Challenge, its Challenge Timer, the progress N / M and the Winnie, with its Share Link.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordWonPost(t: Translate, facts: WonPostFacts): string {
  const named = {
    game: facts.game,
    condition: facts.condition,
    time: formatChallengeDuration(facts.challengeSeconds, facts.challengeSeconds > 0),
    won: facts.won,
    total: facts.total,
    winnie: facts.winnie,
    link: facts.link,
  };
  return facts.condition
    ? t("discord.wonWithCondition", named)
    : t("discord.won", named);
}

/**
 * The post of the first Complete: the Winnie, how many Challenges it had and its Total Timer, with its Share Link.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordCompletePost(t: Translate, facts: CompletePostFacts): string {
  return t("discord.complete", {
    winnie: facts.winnie,
    count: facts.challenges,
    time: formatDuration(facts.totalSeconds),
    link: facts.link,
  }, facts.challenges);
}
