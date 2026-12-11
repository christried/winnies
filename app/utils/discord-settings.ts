import type { Ref } from "vue";
import type { DiscordAnswer, DiscordDelivery, DiscordSummary } from "../../server/db/schema/discord";
import type { Language } from "../../shared/constants";
import type { MessageKey, Translate } from "./translate";
import { ref } from "vue";
import { DATE_FORMAT, DATE_LOCALES, DISCORD_PAUSE_AFTER } from "../../shared/constants";
import { discordWebhookProblem, readDiscordWebhook } from "../../shared/utils/discord-webhook";
import { fieldErrorMessage, serverFieldError } from "./api-error";

// The Discord notifications of the Winnie settings (#623, spec #603): the webhook field, the saved webhook's masked
// state, Replace, Remove, the test message and the five switches. One form for both places the settings are set. In the
// Winnie settings dialog each action is a request (`useSavedDiscord`); in the Create Winnie dialog the webhook is only
// kept until Create sends it, and only the test message is a request (`draftDiscord`). Pure, so the unit tests drive it.

/** What the Owner's payload carries of a Winnie's Discord notifications, as it arrives as JSON; null without one. */
export type DiscordSummaryRow = Omit<DiscordSummary, "pausedAt"> & { pausedAt: string | null };

/** The switches that change: any of them. */
export interface DiscordSwitchChanges {
  notifyWon?: boolean;
  notifyComplete?: boolean;
  notifyLoss?: boolean;
  notifyGiveUp?: boolean;
  notifyReset?: boolean;
}

/** What is running: the webhook's save, the test message, the removal, or a switch. */
export type DiscordBusy = "save" | "test" | "remove" | "switches";

/** What the form is built from. */
export interface DiscordSettingsDeps {
  /** Saves or replaces the webhook, already checked; resolves with the summary or throws what `$fetch` throws. */
  save: (webhook: string) => Promise<DiscordSummaryRow>;
  /** Removes the webhook and its switches. */
  remove: () => Promise<void>;
  /** Sends the test message; resolves with Discord's answer and, where the server sends it, the summary after it. */
  test: () => Promise<{ delivery: DiscordDelivery; discord?: DiscordSummaryRow | null }>;
  /** Sets any of the switches; resolves with the summary. */
  setSwitches: (changes: DiscordSwitchChanges) => Promise<DiscordSummaryRow>;
  /** After every change that was kept: the container keeps the shown Winnie in step. */
  onChange?: (summary: DiscordSummaryRow | null) => void;
  /** The sentence for a request that failed for any other reason; the product's is `apiErrorMessage`. */
  failureMessage: (thrown: unknown) => string;
  /** The reader's translate function, for a refused webhook. */
  t: Translate;
}

/** The state and the actions of the Discord notifications. */
export interface DiscordSettingsForm {
  /** The saved webhook's summary; null while none is saved. */
  summary: Ref<DiscordSummaryRow | null>;
  /** Why the pasted address was refused, said on the field. */
  fieldError: Ref<string | undefined>;
  /** Goes up on every refused save, so the field shakes each time, also with the same message. */
  refusals: Ref<number>;
  /** What is running; the other actions wait. */
  busy: Ref<DiscordBusy | null>;
  /** The last test message's outcome, until it is dismissed or the webhook changes. */
  test: Ref<DiscordDelivery | null>;
  /** Why the last request failed, when it was not the address. */
  failure: Ref<string | undefined>;
  /** Checks and saves a pasted webhook. Resolves true once it is saved. */
  save: (webhook: string) => Promise<boolean>;
  /** Removes the saved webhook. Resolves true once it is removed. */
  remove: () => Promise<boolean>;
  /** Sends the test message. */
  sendTest: () => Promise<void>;
  /** Sets one or both switches; a switch shows its new state at once and goes back if the server refuses. */
  changeSwitches: (changes: DiscordSwitchChanges) => Promise<void>;
  /** Takes the test message's outcome away. */
  dismissTest: () => void;
  /** Takes the field's refusal away, on an edit. */
  clearFieldError: () => void;
  /** As when it opens: the given summary, nothing running, nothing said. */
  reset: (summary: DiscordSummaryRow | null) => void;
}

/**
 * The Discord notifications' form.
 * @param deps the requests, or the Create Winnie dialog's keeping, and the words
 * @param initial the saved webhook's summary, null without one
 * @returns the form's state and actions
 */
export function discordSettingsForm(deps: DiscordSettingsDeps, initial: DiscordSummaryRow | null): DiscordSettingsForm {
  const summary = ref<DiscordSummaryRow | null>(initial);
  const fieldError = ref<string>();
  const refusals = ref(0);
  const busy = ref<DiscordBusy | null>(null);
  const test = ref<DiscordDelivery | null>(null);
  const failure = ref<string>();

  function keep(next: DiscordSummaryRow | null) {
    summary.value = next;
    deps.onChange?.(next);
  }

  function refuse(message: string) {
    fieldError.value = message;
    refusals.value++;
  }

  async function run<T>(what: DiscordBusy, request: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; thrown: unknown }> {
    busy.value = what;
    failure.value = undefined;
    try {
      return { ok: true, value: await request() };
    }
    catch (thrown) {
      return { ok: false, thrown };
    }
    finally {
      busy.value = null;
    }
  }

  async function save(webhook: string) {
    if (busy.value)
      return false;
    const problem = discordWebhookProblem(webhook);
    if (problem) {
      refuse(fieldErrorMessage(problem, deps.t));
      return false;
    }
    fieldError.value = undefined;
    const answer = await run("save", () => deps.save(webhook.trim()));
    if (!answer.ok) {
      const refused = serverFieldError(answer.thrown, "webhook", deps.t);
      if (refused)
        refuse(refused);
      else
        failure.value = deps.failureMessage(answer.thrown);
      return false;
    }
    test.value = null;
    keep(answer.value);
    return true;
  }

  async function remove() {
    if (busy.value)
      return false;
    const answer = await run("remove", deps.remove);
    if (!answer.ok) {
      failure.value = deps.failureMessage(answer.thrown);
      return false;
    }
    test.value = null;
    keep(null);
    return true;
  }

  async function sendTest() {
    if (busy.value || !summary.value)
      return;
    test.value = null;
    const answer = await run("test", deps.test);
    if (!answer.ok) {
      failure.value = deps.failureMessage(answer.thrown);
      return;
    }
    test.value = answer.value.delivery;
    if (answer.value.discord !== undefined)
      keep(answer.value.discord);
  }

  async function changeSwitches(changes: DiscordSwitchChanges) {
    const before = summary.value;
    if (busy.value || !before)
      return;
    summary.value = {
      ...before,
      ...changes,
    };
    const answer = await run("switches", () => deps.setSwitches(changes));
    if (!answer.ok) {
      summary.value = before;
      failure.value = deps.failureMessage(answer.thrown);
      return;
    }
    keep(answer.value);
  }

  function reset(next: DiscordSummaryRow | null) {
    summary.value = next;
    fieldError.value = undefined;
    busy.value = null;
    test.value = null;
    failure.value = undefined;
  }

  return {
    summary,
    fieldError,
    refusals,
    busy,
    test,
    failure,
    save,
    remove,
    sendTest,
    changeSwitches,
    dismissTest: () => {
      test.value = null;
    },
    clearFieldError: () => {
      fieldError.value = undefined;
    },
    reset,
  };
}

/** The Discord notifications the Create Winnie dialog sends with Create: the webhook and its switches. */
export interface DiscordDraft {
  webhook: string;
  notifyWon: boolean;
  notifyComplete: boolean;
  notifyLoss: boolean;
  notifyGiveUp: boolean;
  notifyReset: boolean;
}

/**
 * The Create Winnie dialog's keeping of the Discord notifications (#623): before the Winnie exists, a pasted webhook
 * is only checked and kept, its switches with it, until Create sends them. The test message sends it along.
 * @param testAlong sends the test message to a webhook sent along; the product's posts `/api/discord/test`
 * @returns the save, remove, test and switches of `DiscordSettingsDeps`, and what Create sends, null without a webhook
 */
export function draftDiscord(testAlong: (webhook: string) => Promise<{ delivery: DiscordDelivery }>) {
  let draft: DiscordDraft | null = null;

  function summaryOf({ webhook, notifyWon, notifyComplete, notifyLoss, notifyGiveUp, notifyReset }: DiscordDraft): DiscordSummaryRow {
    return {
      webhookLastFour: readDiscordWebhook(webhook)?.lastFour ?? "",
      notifyWon,
      notifyComplete,
      notifyLoss,
      notifyGiveUp,
      notifyReset,
      pausedAt: null,
      lastAnswer: null,
    };
  }

  return {
    deps: {
      save: async (webhook: string) => {
        // A replacement keeps the switches, as a saved webhook's does
        draft = {
          notifyWon: false,
          notifyComplete: false,
          notifyLoss: false,
          notifyGiveUp: false,
          notifyReset: false,
          ...draft,
          webhook,
        };
        return summaryOf(draft);
      },
      remove: async () => {
        draft = null;
      },
      test: () => draft
        ? testAlong(draft.webhook)
        : Promise.reject(new Error("No webhook to test")),
      setSwitches: async (changes: DiscordSwitchChanges) => {
        if (!draft)
          throw new Error("No webhook to switch");
        draft = {
          ...draft,
          ...changes,
        };
        return summaryOf(draft);
      },
    } satisfies Pick<DiscordSettingsDeps, "save" | "remove" | "test" | "setSwitches">,
    /**
     * What Create sends.
     * @returns the kept webhook and its switches, null when none is kept
     */
    draft: (): DiscordDraft | null => draft,
    /** Forgets the kept webhook, as when the dialog opens again. */
    clear: () => {
      draft = null;
    },
  };
}

/** What the test message's outcome says: one line when Discord took it, a title and why when it did not. */
export type DiscordTestWords
  = | { delivered: true; text: string }
    | { delivered: false; title: string; detail: string };

/**
 * Words the test message's outcome, as frames 02d and 02e have it: a 404 says the webhook was probably deleted, any
 * other status says what Discord answered, and no answer says to try again.
 * @param delivery whether Discord took it, and what it answered
 * @param t the reader's translate function
 * @returns the line when Discord took it, else the title and the reason
 */
export function discordTestWords(delivery: DiscordDelivery, t: Translate): DiscordTestWords {
  if (delivery.delivered) {
    return {
      delivered: true,
      text: t("workspace.winnieSettings.discord.testSent"),
    };
  }
  return {
    delivered: false,
    title: t("workspace.winnieSettings.discord.testFailed.title"),
    detail: answerWords(delivery.answer, t, "workspace.winnieSettings.discord.testFailed.noAnswer"),
  };
}

/**
 * Words what Discord answered: a 404 says the webhook was probably deleted, any other status says what Discord answered.
 * @param answer Discord's answer
 * @param answer.status its HTTP status, null for no answer in time
 * @param answer.message the message of its error body, null for none
 * @param t the reader's translate function
 * @param noAnswer the sentence for no answer in time
 * @returns the sentence
 */
function answerWords({ status, message }: DiscordAnswer, t: Translate, noAnswer: MessageKey): string {
  return status === null
    ? t(noAnswer)
    : status === 404
      ? message
        ? t("workspace.winnieSettings.discord.testFailed.notFound", { answer: message })
        : t("workspace.winnieSettings.discord.testFailed.notFoundBare")
      : message
        ? t("workspace.winnieSettings.discord.testFailed.answered", { status, answer: message })
        : t("workspace.winnieSettings.discord.testFailed.answeredBare", { status });
}

/** What the paused warning says (#624): its title, since when posting is paused, Discord's last answer, how it goes on. */
export interface DiscordPausedWords {
  title: string;
  since: string;
  answer: string;
  resume: string;
}

const PAUSED_TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };

/**
 * Words the paused warning (#624, frame 02g's banner): posting paused after too many failures in a row, since when, and
 * what Discord last answered.
 * @param summary the Winnie's Discord notifications
 * @param t the reader's translate function
 * @param language the reader's language, which writes the moment
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns the warning's words, or null while posting is not paused
 */
export function discordPausedWords(summary: DiscordSummaryRow | null, t: Translate, language: Language, timeZone?: string): DiscordPausedWords | null {
  if (!summary?.pausedAt)
    return null;
  const moment = new Date(summary.pausedAt);
  return {
    title: t("workspace.winnieSettings.discord.paused.title"),
    since: t("workspace.winnieSettings.discord.paused.since", {
      count: DISCORD_PAUSE_AFTER,
      date: moment.toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone }),
      time: moment.toLocaleTimeString(DATE_LOCALES[language], { ...PAUSED_TIME_FORMAT, timeZone }),
    }),
    answer: answerWords(summary.lastAnswer ?? { status: null, message: null }, t, "workspace.winnieSettings.discord.paused.noAnswer"),
    resume: t("workspace.winnieSettings.discord.paused.resume"),
  };
}
