import type { Translate } from "../../app/utils/translate";
import { formatChallengeDuration, formatDuration } from "./timer";

// The words of the Discord notifications (#624, spec #603; new words in spec #629): the test message, a Won, the
// Celebration, a Loss, a give up (spec #165) and a Gauntlet's Reset (spec #698). Pure: the caller hands in the Owner's translate function (`serverWords`), so a node test runs it in both
// languages. Each post ends with the Share Link on its own line, so that Discord unfolds the Shared View's Preview Card.
// Names are the Owner's words, never translated; `discordMessage` keeps any mention in them from pinging anyone.

/** A Challenge as a post names it: its game, and its Win Condition when it has one. */
export interface PostedChallenge {
  /** The Challenge's game. */
  game: string;
  /** Its Win Condition; empty when it has none. */
  condition: string;
}

/**
 * Who played what a post is about (spec #481): the Players' names in their order, or "all" for a Challenge with
 * All. No names, or none given, says no line, as for a Winnie with Players off.
 */
export type PlayedBy = readonly string[] | "all";

/** What a Won's post names. */
export interface WonPostFacts extends PostedChallenge {
  /** Who won it; none for no line. */
  playedBy?: PlayedBy;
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
  /** Every Player the Winnie has; none for no line. */
  playedBy?: PlayedBy;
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
  /** Who plays the Challenge; none for no line. */
  playedBy?: PlayedBy;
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
 * The sentence of who played (spec #481): "Played by Chris, Lars and Steffi.", with commas and "and" before the last
 * name and no comma before it, which `Intl.ListFormat` would put in English; "Played by everyone." for All.
 * @param t the Owner's translate function
 * @param playedBy who played
 * @returns the sentence, or null when nobody is named
 */
function playedSentence(t: Translate, playedBy: PlayedBy | undefined): string | null {
  if (playedBy === "all")
    return t("discord.played.all");
  if (!playedBy?.length)
    return null;
  // Every name but the last joins the list with the language's comma, the last with its "and"
  const [first, ...rest] = playedBy;
  const players = rest.length
    ? t("discord.played.list", {
        names: rest.slice(0, -1).reduce((names, next) => t("discord.played.more", { names, next }), first),
        last: rest.at(-1),
      })
    : first;
  return t("discord.played.by", { players });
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
 * The post of a Won: the Challenge, the Winnie, how long it took, who played it and the progress N / M, with the Share
 * Link. A Challenge Timer that never ran leaves the time out.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordWonPost(t: Translate, facts: WonPostFacts): string {
  const played = playedSentence(t, facts.playedBy);
  const named = {
    game: challengeName(facts),
    winnie: facts.winnie,
    time: formatChallengeDuration(facts.challengeSeconds, true),
    won: facts.won,
    total: facts.total,
    played,
  };
  const timed = facts.challengeSeconds > 0;
  if (played) {
    return withLink([
      t(timed ? "discord.wonPlayed" : "discord.wonUntimedPlayed", named),
    ], facts.link);
  }
  return withLink([
    t(timed ? "discord.won" : "discord.wonUntimed", named),
  ], facts.link);
}

/**
 * The Celebration, the post of the first Complete: the Winnie, the Challenge that completed it, how many Challenges it
 * had, its team and its Total Timer, with the Share Link. One Challenge is said as one.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordCelebrationPost(t: Translate, facts: CelebrationPostFacts): string {
  const played = playedSentence(t, facts.playedBy);
  const named = {
    total: facts.challenges,
    time: formatDuration(facts.totalSeconds),
    played,
  };
  const words = facts.last
    ? t(played ? "discord.celebration.lastPlayed" : "discord.celebration.last", {
        ...named,
        game: challengeName(facts.last),
      }, facts.challenges)
    : t(played ? "discord.celebration.allPlayed" : "discord.celebration.all", named, facts.challenges);
  return withLink([
    t("discord.celebration.title", { winnie: facts.winnie }),
    words,
  ], facts.link);
}

/**
 * The post of a Loss (spec #629): the Challenge, the Winnie, the Loss's number and who plays it, with the Share Link.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordLossPost(t: Translate, facts: LossPostFacts): string {
  const played = playedSentence(t, facts.playedBy);
  const named = {
    game: challengeName(facts),
    winnie: facts.winnie,
    n: facts.losses,
    played,
  };
  return withLink([
    t(played ? "discord.lossPlayed" : "discord.loss", named),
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

/** What the Reset post names (spec #698): the Run as it stood when the Loss that took its last Life ended it. */
export interface ResetPostFacts extends PostedChallenge {
  /** Who plays the Challenge that took the last Life; none for no line. */
  playedBy?: PlayedBy;
  /** The Winnie's name. */
  winnie: string;
  /** The number of the Run that ended; the next one is one higher. */
  run: number;
  /** How long the Run lasted by the Total Timer, in seconds. */
  runSeconds: number;
  /** How many Challenges were Won in it. */
  wonInRun: number;
  /** How many Challenges the Winnie has. */
  total: number;
  /** The Total Timer, in seconds, which keeps its time through the Reset. */
  totalSeconds: number;
  /** Whether the Total Timer runs on. */
  totalRunning: boolean;
  /** The Winnie's Share Link. */
  link: string;
}

/**
 * The Reset post (spec #698, frame 25j): loud, it says which Run ended and which Challenge took the last Life, who
 * played it on a line of its own as the Loss post names them, how long the Run lasted, how many were Won in it and that
 * the Total Timer keeps its time, with the Share Link.
 * @param t the Owner's translate function
 * @param facts what the post names
 * @returns the message's text
 */
export function discordResetPost(t: Translate, facts: ResetPostFacts): string {
  const played = playedSentence(t, facts.playedBy);
  const numbers = {
    run: facts.run,
    length: formatDuration(facts.runSeconds),
    won: facts.wonInRun,
    total: facts.total,
    time: formatDuration(facts.totalSeconds),
  };
  return withLink([
    t("discord.reset.title", { run: facts.run }),
    t("discord.reset.lastLife", {
      game: challengeName(facts),
      winnie: facts.winnie,
      next: facts.run + 1,
    }),
    ...(played
      ? [
          played,
        ]
      : []),
    t(facts.totalRunning ? "discord.reset.numbers" : "discord.reset.numbersPaused", numbers),
  ], facts.link);
}
