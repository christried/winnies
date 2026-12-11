import type { H3Event } from "h3";
import type { Translate } from "../../app/utils/translate";
import type { Language } from "../../shared/constants";
import type { PlayedBy } from "../../shared/utils/discord-posts";
import type { DiscordPostWinnie, DiscordSwitches } from "../db/queries/discord";
import type { EndingRun } from "../db/queries/reset";
import { DEFAULT_LANGUAGE } from "../../shared/constants";
import { discordCelebrationPost, discordGiveUpPost, discordLossPost, discordResetPost, discordWonPost } from "../../shared/utils/discord-posts";
import { shareLinks } from "../../shared/utils/share-links";
import { elapsedSeconds } from "../../shared/utils/timer";
import { findDiscordPostChallenge, findDiscordPostPlayers, findDiscordPostTarget, findDiscordPostTeam, findDiscordPostWinners, findDiscordPostWinnie, recordDiscordDelivery } from "../db/queries/discord";
import { noDiscordAnswer, postToDiscord } from "./discord";
import env from "./env";
import { serverWords } from "./server-words";

// The Discord notifications' posts (#624, spec #603; the Celebration and the Loss of spec #629; the give up of spec #165):
// a Won, the Celebration, a Loss, a give up and a Gauntlet's Reset (spec #698) of the Owner's own writes, never of the admin panel's. A route hands what its write did to `postToDiscordAfter` once the
// write has committed; the posts then run on the request's `waitUntil`, so the Owner's answer never waits for Discord
// and a Won stands however Discord answers. Each post counts as a success or a failure on the webhook; the tenth failure
// in a row pauses it.

/** What an Owner's write did that may post, by the kind of write. */
export type DiscordEvents
  /**
   * A write that may win a Challenge or make the Winnie Complete (a Won, a Counter, a Target, a delete): the Challenge it
   * moved to Won, when it was not Won before (also after an un-win), and whether it made the Winnie Complete for the
   * first time.
   */
  = | { kind: "progress"; wonChallengeId?: string; firstCompleted: boolean }
    /**
     * A Loss the write recorded: its Challenge, and its Losses with it. Never for an Undo. A Loss that took a Gauntlet's
     * last Life also tells of the Reset it was: the Run it ended, how long that Run lasted and how many were Won in it.
     */
    | { kind: "loss"; challengeId: string; losses: number; reset?: EndedRun }
    /** The write gave the Winnie up. Never for picking it up again. */
    | { kind: "giveUp" };

/** The Run a Reset ended, as the Reset post names it (`endingRun`). */
export interface EndedRun extends EndingRun {
  /** The number of the Run that ended. */
  run: number;
}

/** A post a write makes, as the switches pick it from what the write did. */
export type DiscordPost
  = | { kind: "won"; challengeId: string }
    /** The Challenge whose Won completed the Winnie; null when none did, as when deleting the last Open one did. */
    | { kind: "celebration"; challengeId: string | null }
    | { kind: "loss"; challengeId: string; losses: number }
    | { kind: "reset"; challengeId: string; ended: EndedRun }
    | { kind: "giveUp" };

/**
 * Picks the posts of a write (spec #629, Post selection): the first Complete, while the Celebration is on, posts only
 * the Celebration, in place of the Won that made it; any other Won posts its Won while Won is on. A Complete again
 * after an un-win is no first Complete, so its Won posts as any other. A Loss posts while Loss is on: no write records a
 * Loss on a Winnie that doesn't track them, and none records a Loss and a Won at once. A give up posts while Give up is
 * on (spec #165); it does nothing else. The Loss that is a Gauntlet's Reset posts the Reset while Reset is on (spec #698),
 * in place of its Loss whether or not Loss is on; while Reset is off it posts its Loss as any other.
 * @param events what the write did
 * @param switches the webhook's switches
 * @returns the posts, in the order they go out
 */
export function discordPostsFor(events: DiscordEvents, switches: DiscordSwitches): DiscordPost[] {
  if (events.kind === "giveUp") {
    return switches.notifyGiveUp
      ? [
          { kind: "giveUp" },
        ]
      : [];
  }
  if (events.kind === "loss") {
    if (events.reset && switches.notifyReset) {
      return [
        { kind: "reset", challengeId: events.challengeId, ended: events.reset },
      ];
    }
    return switches.notifyLoss
      ? [
          { kind: "loss", challengeId: events.challengeId, losses: events.losses },
        ]
      : [];
  }
  if (events.firstCompleted && switches.notifyComplete) {
    return [
      { kind: "celebration", challengeId: events.wonChallengeId ?? null },
    ];
  }
  if (events.wonChallengeId && switches.notifyWon) {
    return [
      { kind: "won", challengeId: events.wonChallengeId },
    ];
  }
  return [];
}

/**
 * The words of one post, read as the Winnie and its Challenge stand after the write.
 * @param post which post, and of which Challenge
 * @param winnieId the Winnie it posts to, whose team the Celebration names
 * @param found the Winnie as it stands
 * @param t the Owner's translate function
 * @param link the Winnie's Share Link
 * @returns the message's text, or null when its Challenge is gone or, for a Won, no longer Won
 */
async function postContent(post: DiscordPost, winnieId: string, found: DiscordPostWinnie, t: Translate, link: string): Promise<string | null> {
  const now = Date.now();
  // Who played (spec #481): nobody is named while the Winnie has Players off
  const played = (read: () => Promise<PlayedBy>) => found.playersOn
    ? read()
    : Promise.resolve([]);
  switch (post.kind) {
    case "won": {
      const won = await findDiscordPostChallenge(post.challengeId);
      return won
        ? discordWonPost(t, {
            game: won.game,
            condition: won.spec,
            challengeSeconds: elapsedSeconds(won, now),
            won: found.won,
            total: found.total,
            winnie: found.name,
            link,
            playedBy: await played(() => findDiscordPostWinners(post.challengeId)),
          })
        : null;
    }
    case "celebration": {
      const last = post.challengeId
        ? await findDiscordPostChallenge(post.challengeId)
        : undefined;
      return discordCelebrationPost(t, {
        winnie: found.name,
        last: last
          ? { game: last.game, condition: last.spec }
          : null,
        challenges: found.total,
        totalSeconds: elapsedSeconds({ accumulatedSeconds: found.totalAccumulatedSeconds, runningSince: found.totalRunningSince }, now),
        link,
        playedBy: await played(() => findDiscordPostTeam(winnieId)),
      });
    }
    case "loss": {
      const lost = await findDiscordPostChallenge(post.challengeId, false);
      return lost
        ? discordLossPost(t, {
            game: lost.game,
            condition: lost.spec,
            losses: post.losses,
            winnie: found.name,
            link,
            playedBy: await played(() => findDiscordPostPlayers(post.challengeId)),
          })
        : null;
    }
    case "reset": {
      const lost = await findDiscordPostChallenge(post.challengeId, false);
      return lost
        ? discordResetPost(t, {
            game: lost.game,
            condition: lost.spec,
            winnie: found.name,
            run: post.ended.run,
            runSeconds: post.ended.runSeconds,
            wonInRun: post.ended.wonInRun,
            total: found.total,
            totalSeconds: elapsedSeconds({ accumulatedSeconds: found.totalAccumulatedSeconds, runningSince: found.totalRunningSince }, now),
            totalRunning: found.totalRunningSince !== null,
            link,
            playedBy: await played(() => findDiscordPostPlayers(post.challengeId)),
          })
        : null;
    }
    case "giveUp":
      return discordGiveUpPost(t, {
        winnie: found.name,
        won: found.won,
        total: found.total,
        totalSeconds: elapsedSeconds({ accumulatedSeconds: found.totalAccumulatedSeconds, runningSince: found.totalRunningSince }, now),
        link,
      });
  }
}

/**
 * Posts what a write did to its Winnie's Discord channel, as far as its switches let it (`discordPostsFor`). Nothing
 * while no webhook is saved or it is paused; nothing more once a failure pauses it. Never throws.
 * @param winnieId the Winnie the write touched
 * @param language the Owner's chosen language, null for none: the posts' words
 * @param events what the write did
 */
export async function postDiscordNotifications(winnieId: string, language: Language | null, events: DiscordEvents): Promise<void> {
  try {
    const target = await findDiscordPostTarget(winnieId);
    if (!target)
      return;
    const posts = discordPostsFor(events, target);
    if (posts.length === 0)
      return;

    const found = await findDiscordPostWinnie(winnieId);
    if (!found)
      return;
    const t = serverWords(language ?? DEFAULT_LANGUAGE);
    const link = shareLinks(env.NUXT_PUBLIC_APP_URL.replace(/\/$/, ""), found).view;

    for (const post of posts) {
      const content = await postContent(post, winnieId, found, t, link);
      if (!content)
        continue;
      // A webhook that no longer opens gets no answer, as an unreachable one
      const delivery = target.url
        ? await postToDiscord(target.url, content)
        : noDiscordAnswer();
      if (await recordDiscordDelivery(winnieId, target.sealed, delivery))
        return;
    }
  }
  catch {
    // A post that cannot be made changes nothing the Owner did; nothing of it is logged, the webhook least
    console.error(`Discord notifications of Winnie ${winnieId} could not be posted`);
  }
}

/**
 * Posts what an Owner's committed write did, after the answer: kept alive by the request's `waitUntil`
 * (`server/plugins/wait-until.ts` hands it to Vercel's), so the answer never waits for Discord.
 * @param event the Owner's request
 * @param winnieId the Winnie the write touched
 * @param events what the write did
 */
export function postToDiscordAfter(event: H3Event & { context: { user: { language?: Language | null } } }, winnieId: string, events: DiscordEvents): void {
  if (events.kind === "progress" && !events.wonChallengeId && !events.firstCompleted)
    return;
  event.waitUntil(postDiscordNotifications(winnieId, event.context.user.language ?? null, events));
}

/**
 * Splits what a write that may win answers into the Owner's answer and what it did for Discord.
 * @param written the row a Challenge write returned: one a Won made says whether it was new and what it did to the Winnie
 * @param written.id the Challenge's id
 * @param written.wonNow whether the write won it, when it was not Won before
 * @param written.firstCompletedNow whether the write made the Winnie Complete for the first time
 * @returns the answer, as it was before the Discord notifications, and the events
 */
export function discordEventsOf<T extends { id: string; wonNow?: boolean; firstCompletedNow?: boolean }>(written: T): { answer: Omit<T, "wonNow">; events: DiscordEvents } {
  const { wonNow, ...answer } = written;
  return {
    answer,
    events: {
      kind: "progress",
      ...(wonNow && { wonChallengeId: written.id }),
      firstCompleted: written.firstCompletedNow ?? false,
    },
  };
}
