// The Discord notifications' fixtures (#623): a webhook, an invite link, and the product's form
// (`discordSettingsForm`) over requests that answer as Discord would, invented. For the Discord stories and the Winnie
// settings dialog's.

import type { DiscordSettingsForm, DiscordSummaryRow } from "../../../app/utils/discord-settings";
import type { DiscordDelivery } from "../../../server/db/schema/discord";
import { discordSettingsForm } from "../../../app/utils/discord-settings";
import { readDiscordWebhook } from "../../../shared/utils/discord-webhook";
import { t } from "./words";

/** A webhook address as Discord writes it, made up: its last four characters are "Xk3Q". */
export const WEBHOOK = "https://discord.com/api/webhooks/118912345678901234/Wq9vLp3mT8wK7Hq2xR9vLp3mT8wAbCdEfGhIjKlMnOpQrStUvWxYz0123456_-Xk3Q";
/** A webhook address with the right start and a broken id. */
export const BROKEN_WEBHOOK = "https://discord.com/api/webhooks/kitty/Wq9vLp3mT8wK7Hq2xR9vLp3mT8wAbCdEfGhIjKlMnOpQrStUvWxYz0123456_-Xk3Q";
/** Frame 02b's invite link. */
export const INVITE = "https://discord.gg/kittyspeedruns";
/** An address on another host. */
export const OTHER_ADDRESS = "https://example.com/hooks/kitty";

/** Discord's answer to frame 02e's test message: the webhook was deleted. */
export const UNKNOWN_WEBHOOK: DiscordDelivery = {
  delivered: false,
  answer: { status: 404, message: "Unknown Webhook" },
};

/** When the stories' webhook paused: 13:20 on the stories' day, in the reader's time zone. */
export const PAUSED_AT = new Date(2026, 11, 8, 13, 20).toISOString();

/**
 * A webhook paused after 10 failures in a row, frame 02g: Discord last answered that it was deleted (#624).
 * @param changes the switches, where they differ from both on
 * @returns the summary
 */
export function pausedDiscord(changes: Partial<DiscordSummaryRow> = {}): DiscordSummaryRow {
  return savedDiscord({
    notifyWon: true,
    notifyComplete: true,
    pausedAt: PAUSED_AT,
    lastAnswer: { status: 404, message: "Unknown Webhook" },
    ...changes,
  });
}

/**
 * A saved webhook's summary, as the Owner's payload carries it.
 * @param changes the switches or the pause, where they differ from a new webhook's
 * @returns the summary
 */
export function savedDiscord(changes: Partial<DiscordSummaryRow> = {}): DiscordSummaryRow {
  return {
    webhookLastFour: "Xk3Q",
    notifyWon: false,
    notifyComplete: false,
    notifyLoss: false,
    notifyGiveUp: false,
    notifyReset: false,
    pausedAt: null,
    lastAnswer: null,
    ...changes,
  };
}

/**
 * The product's form over the stories' requests: a checked webhook is saved, the switches are set, and the test message
 * gets the answer the story asks for.
 * @param options the webhook saved at first, null for none, and Discord's answer to the test message
 * @param options.initial the saved webhook's summary when the form opens
 * @param options.answer what Discord answers the test message; it takes it unless told otherwise
 * @returns the form
 */
export function storyDiscord({ initial = null, answer = { delivered: true } }: {
  initial?: DiscordSummaryRow | null;
  answer?: DiscordDelivery;
} = {}): DiscordSettingsForm {
  let current = initial;
  return discordSettingsForm({
    save: async (webhook) => {
      current = {
        ...savedDiscord(),
        ...current,
        webhookLastFour: readDiscordWebhook(webhook)?.lastFour ?? "",
        // A saved webhook posts afresh, as the server's does (#624)
        pausedAt: null,
        lastAnswer: null,
      };
      return current;
    },
    remove: async () => {
      current = null;
    },
    // A test Discord takes lifts a pause, as the server's does (#624)
    test: async () => {
      if (!answer.delivered || !current)
        return { delivery: answer };
      current = { ...current, pausedAt: null, lastAnswer: null };
      return { delivery: answer, discord: current };
    },
    setSwitches: async (changes) => {
      current = {
        ...savedDiscord(),
        ...current,
        ...changes,
      };
      return current;
    },
    failureMessage: () => t("errors.general"),
    t,
  }, initial);
}
