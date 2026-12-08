import type { H3Event } from "h3";
import type { Language } from "../../shared/constants";
import { DEFAULT_LANGUAGE } from "../../shared/constants";
import { shareLinks } from "../../shared/utils/share-links";
import { elapsedSeconds } from "../../shared/utils/timer";
import { findDiscordPostChallenge, findDiscordPostTarget, findDiscordPostWinnie, recordDiscordDelivery } from "../db/queries/discord";
import { postToDiscord } from "./discord";
import { discordCompletePost, discordWonPost } from "./discord-posts";
import env from "./env";
import { serverWords } from "./server-words";

// The Discord notifications' posts (#624, spec #603): a Won and the first Complete of the Owner's own writes, never of
// the admin panel's. A route hands what its write did to `postToDiscordAfter` once the write has committed; the posts
// then run on the request's `waitUntil`, so the Owner's answer never waits for Discord and a Won stands however Discord
// answers. Each post counts as a success or a failure on the webhook; the tenth failure in a row pauses it.

/** What an Owner's write did that may post. */
export interface DiscordEvents {
  /** The Challenge the write moved to Won, when it was not Won before: also after an un-win. */
  wonChallengeId?: string;
  /** Whether the write made the Winnie Complete for the first time. */
  firstCompleted: boolean;
}

/**
 * Posts what a write did to its Winnie's Discord channel, as far as its switches let it: first the Won, then the first
 * Complete. Nothing while no webhook is saved or it is paused; nothing more once a failure pauses it. Never throws.
 * @param winnieId the Winnie the write touched
 * @param language the Owner's chosen language, null for none: the posts' words
 * @param events what the write did
 */
export async function postDiscordNotifications(winnieId: string, language: Language | null, events: DiscordEvents): Promise<void> {
  try {
    const target = await findDiscordPostTarget(winnieId);
    if (!target)
      return;
    const postWon = Boolean(events.wonChallengeId) && target.notifyWon;
    const postComplete = events.firstCompleted && target.notifyComplete;
    if (!postWon && !postComplete)
      return;

    const found = await findDiscordPostWinnie(winnieId);
    if (!found)
      return;
    const t = serverWords(language ?? DEFAULT_LANGUAGE);
    const link = shareLinks(env.NUXT_PUBLIC_APP_URL.replace(/\/$/, ""), found).view;

    const posts: string[] = [];
    const won = postWon && await findDiscordPostChallenge(events.wonChallengeId!);
    if (won) {
      posts.push(discordWonPost(t, {
        game: won.game,
        condition: won.spec,
        challengeSeconds: elapsedSeconds(won, Date.now()),
        won: found.won,
        total: found.total,
        winnie: found.name,
        link,
      }));
    }
    if (postComplete) {
      posts.push(discordCompletePost(t, {
        winnie: found.name,
        challenges: found.total,
        totalSeconds: elapsedSeconds({ accumulatedSeconds: found.totalAccumulatedSeconds, runningSince: found.totalRunningSince }, Date.now()),
        link,
      }));
    }

    for (const content of posts) {
      // A webhook that no longer opens gets no answer, as an unreachable one
      const delivery = target.url
        ? await postToDiscord(target.url, content)
        : {
            delivered: false as const,
            answer: { status: null, message: null },
          };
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
  if (!events.wonChallengeId && !events.firstCompleted)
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
      ...(wonNow && { wonChallengeId: written.id }),
      firstCompleted: written.firstCompletedNow ?? false,
    },
  };
}
