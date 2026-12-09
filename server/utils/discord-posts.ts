import type { Translate } from "../../app/utils/translate";
import { formatChallengeDuration, formatDuration } from "../../shared/utils/timer";

// The words of the Discord notifications (#624, spec #603; new words in spec #629): the test message, a Won, the
// Celebration, a Loss and a give up (spec #165). Pure: the caller hands in the Owner's translate function (`serverWords`), so a node test runs it in both
// languages. Each post ends with the Share Link on its own line, so that Discord unfolds the Shared View's Preview Card.
// Names are the Owner's words, never translated; `discordMessage` keeps any mention in them from pinging anyone.

/** A Challenge as a post names it: its game, and its Win Condition when it has one. */
export interface PostedChallenge {
  /** The Challenge's game. */
  game: string;
  /** Its Win Condition; empty when it has none. */
  condition: string;
}

/** What a Won's post names. */
export interface WonPostFacts extends PostedChallenge {
  /** Its Challenge Timer, in seconds: 0 when it never ran. */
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

/** What the Celebration names. */
export interface CelebrationPostFacts {
  /** The Winnie's name. */
  winnie: string;
  /** The Challenge whose Won completed it; null when none did, as when deleting the last Open one completed it. */
  last: PostedChallenge | null;
  /** How many Challenges it had. */
  challenges: number;
  /** Its Total Timer, in seconds. */
  totalSeconds: number;
  /** Its Share Link. */
  link: string;
}

/** What a Loss's post names. */
export interface LossPostFacts extends PostedChallenge {
  /** The Challenge's Losses, this one included: the Loss's number. */
  losses: number;
  /** The Winnie's name. */
  winnie: string;
  /** The Winnie's Share Link. */
  link: string;
}

/** What a give up's post names. */
export interface GiveUpPostFacts {
  /** The Winnie's name. */
  winnie: string;
  /** How many of its Challenges are Won. */
  won: number;
  /** How many Challenges it has. */
  total: number;
  /** Its Total Timer, in seconds, as it stood when it was given up. */
  totalSeconds: number;
  /** Its Share Link. */
  link: string;
}

/**
 * A Challenge's name in a post: its game, with its Win Condition in brackets when it has one.
 * @param challenge what the post names of it
 * @returns e.g. "Hades (Heat 16 clear)"
 */
function challengeName(challenge: PostedChallenge): string {
  return challenge.condition
    ? `${challenge.game} (${challenge.condition})`
    : challenge.game;
}

/**
 * A post's lines, with the Share Link on the last one of its own.
 * @param lines the post's text
 * @param link the Winnie's Share Link
 * @returns the message's text
 */
function withLink(lines: string[], link: string): string {
  return [...lines, link].join("\n");
}

/**
 * The test message: a hello that names the Winnie, so the Owner sees their webhook works.
 * @param t the Owner's translate function
 * @param winnie the Winnie's name; null while it has none, before the Create Winnie dialog has one
 * @returns the message's text
 */
export function discordTestMessage(t: Translate, winnie: string | null): string {
  return winnie
    ? t("discord.testMessage", { winnie })
    : t("discord.testMessageUnnamed");
}

/**
 * The post of a Won: the Challenge, the Winnie, how long it took and the progress N / M, with the Share Link. A
 * Challenge Timer that never ran leaves the time out.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordWonPost(t: Translate, facts: WonPostFacts): string {
  const named = {
    game: challengeName(facts),
    winnie: facts.winnie,
    time: formatChallengeDuration(facts.challengeSeconds, true),
    won: facts.won,
    total: facts.total,
  };
  return withLink([
    facts.challengeSeconds > 0
      ? t("discord.won", named)
      : t("discord.wonUntimed", named),
  ], facts.link);
}

/**
 * The Celebration, the post of the first Complete: the Winnie, the Challenge that completed it, how many Challenges it
 * had and its Total Timer, with the Share Link. One Challenge is said as one.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordCelebrationPost(t: Translate, facts: CelebrationPostFacts): string {
  const named = {
    total: facts.challenges,
    time: formatDuration(facts.totalSeconds),
  };
  return withLink([
    t("discord.celebration.title", { winnie: facts.winnie }),
    facts.last
      ? t("discord.celebration.last", {
          ...named,
          game: challengeName(facts.last),
        }, facts.challenges)
      : t("discord.celebration.all", named, facts.challenges),
  ], facts.link);
}

/**
 * The post of a Loss (spec #629): the Challenge, the Winnie and the Loss's number, with the Share Link.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordLossPost(t: Translate, facts: LossPostFacts): string {
  return withLink([
    t("discord.loss", {
      game: challengeName(facts),
      winnie: facts.winnie,
      n: facts.losses,
    }),
  ], facts.link);
}

/**
 * The post of a give up (spec #165, #724): always the same words per language, naming the Winnie, how many Challenges
 * are Won of how many, and the Total Timer, with the Share Link as every post has it.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordGiveUpPost(t: Translate, facts: GiveUpPostFacts): string {
  return withLink([
    t("discord.giveUp", {
      winnie: facts.winnie,
      won: facts.won,
      total: facts.total,
      time: formatDuration(facts.totalSeconds),
    }),
  ], facts.link);
}
