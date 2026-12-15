import type { Ref } from "vue";
import type { DiscordDelivery } from "../../server/db/schema/discord";
import type { DiscordDraft, DiscordSettingsForm } from "./discord-settings";
import type { SurpriseChoice, SurpriseForm } from "./surprise-form";
import type { Translate } from "./translate";
import type { WinnieSettings } from "./winnie-settings";
import { nextTick, ref, watch } from "vue";
import { apiErrorCode, apiErrorData, apiErrorMessage, serverFieldError } from "./api-error";
import { discordSettingsForm, draftDiscord } from "./discord-settings";
import { retryMessage } from "./retry-in";
import { winnieNameProblem } from "./winnie-name";
import { defaultWinnieSettings } from "./winnie-settings";

/** What the Quota state shows in place of the form (#172): the Quota's sentence, then when to try again. */
export interface CreateWinnieQuota {
  /** "You can create 10 Winnies per day.", shown bold. */
  message: string;
  /** "Try again in 3 h 12 min.", worded once when the state opens; null when the server sent no time. */
  retry: string | null;
}

/** What the form is built from. The product's are in `useCreateWinnie`. */
export interface CreateWinnieFormDeps<T> {
  /**
   * Sends the name, trimmed, with the Winnie settings (#618) and the Discord notifications kept for Create, null without
   * a webhook (#623), and the Surprise's list, null without one (#714): the name may then be empty, and the server names
   * the Winnie after the hours. Resolves with the created Winnie or throws what `$fetch` throws.
   */
  create: (name: string, settings: WinnieSettings, discord: DiscordDraft | null, surprise: SurpriseChoice | null) => Promise<T>;
  /**
   * Sends the test message to a webhook sent along, before the Winnie exists (#623), with the name typed so far, trimmed,
   * which the message says; null while the name would be refused (#633). A component test without Winnie settings leaves it out.
   */
  testWebhook?: (webhook: string, winnie: string | null) => Promise<{ delivery: DiscordDelivery }>;
  /** The modal's Surprise (#714), which Create sends the list of; a component test without one leaves it out. */
  surprise?: SurpriseForm;
  /** After the server created it. */
  onCreated: (created: T) => void;
  /** The surface clock's reading, for the Quota's wait. */
  now: () => number;
  /** The sentence for any other failure; the product's is `apiErrorMessage`. */
  failureMessage: (thrown: unknown) => string;
  /** The reader's translate function, for what the API refused: the Quota and a field's code. */
  t: Translate;
}

/** The state and the actions of one Create Winnie form. */
export interface CreateWinnieForm {
  name: Ref<string>;
  /** The message on the field. */
  error: Ref<string | undefined>;
  /** Goes up on every refused submit of the name, so the field shakes each time, also with the same message. */
  refusals: Ref<number>;
  /** Any other failure, said under the form. */
  formError: Ref<string | undefined>;
  /** The request is in flight: field and buttons are locked. */
  pending: Ref<boolean>;
  /** Set when the Winnie Quota refused: the form is replaced. */
  quota: Ref<CreateWinnieQuota | null>;
  /** The Winnie settings sent with the name (#618), which the dialog's settings change. */
  settings: Ref<WinnieSettings>;
  /** Takes a change of the Winnie settings. */
  changeSettings: (changes: Partial<WinnieSettings>) => void;
  /**
   * A setting holds what it cannot take (spec #698: the Lives field's number out of bounds, which says so itself):
   * Create waits until it is fixed and sends nothing.
   */
  settingsHeld: Ref<boolean>;
  /**
   * The Discord notifications in Create Winnie (#623): a pasted webhook is checked and kept, with its switches,
   * until Create sends them; the test message sends it along.
   */
  discord: DiscordSettingsForm;
  /** The Surprise of Create Winnie (#714), or null where the form has none (a component test's). */
  surprise: SurpriseForm | null;
  /** Takes an edit of the field; an edit takes the field's message away. */
  input: (value: string) => void;
  /** Checks the name and sends it. Resolves true once the Winnie is created. */
  submit: () => Promise<boolean>;
  /** Empty again, as when the form opens, but for the name it is handed: the welcome's (#793), else none. */
  reset: (name?: string) => void;
}

/**
 * The Create Winnie form (#398), the dialog's, which the welcome opens with its name (#793): the name's soft limit and
 * empty check (`winnieNameProblem`), the busy state, and the Quota state. It knows no Nuxt, so the unit tests drive it.
 * @param deps the request, what happens after it and the clock
 * @returns the form's state and actions
 */
export function createWinnieForm<T>(deps: CreateWinnieFormDeps<T>): CreateWinnieForm {
  const name = ref("");
  const error = ref<string>();
  const refusals = ref(0);
  const formError = ref<string>();
  const pending = ref(false);
  const quota = ref<CreateWinnieQuota | null>(null);
  const settings = ref<WinnieSettings>(defaultWinnieSettings());
  const settingsHeld = ref(false);
  const kept = draftDiscord(webhook => deps.testWebhook
    ? deps.testWebhook(webhook, winnieNameProblem(deps.t, name.value)
        ? null
        : name.value.trim())
    : Promise.reject(new Error("No test message here")));
  const discord = discordSettingsForm({ ...kept.deps, failureMessage: deps.failureMessage, t: deps.t }, null);

  function refuse(message: string) {
    error.value = message;
    refusals.value++;
  }

  function changeSettings(changes: Partial<WinnieSettings>) {
    settings.value = {
      ...settings.value,
      ...changes,
    };
  }

  function input(value: string) {
    name.value = value;
    error.value = undefined;
  }

  async function submit() {
    if (pending.value || quota.value || settingsHeld.value)
      return false;
    formError.value = undefined;
    const surprise = deps.surprise?.chosen() ?? null;
    // With a Surprise's list, no name is a name: the server gives the default (#714). Too long is still too long.
    const problem = surprise && name.value.trim() === ""
      ? undefined
      : winnieNameProblem(deps.t, name.value);
    if (problem) {
      refuse(problem);
      return false;
    }
    error.value = undefined;
    pending.value = true;
    try {
      deps.onCreated(await deps.create(name.value.trim(), settings.value, kept.draft(), surprise));
      return true;
    }
    catch (thrown) {
      const fieldError = serverFieldError(thrown, "name", deps.t);
      if (apiErrorCode(thrown) === "winnie-quota") {
        const { retryAt } = apiErrorData(thrown) ?? {};
        quota.value = {
          message: apiErrorMessage(thrown, deps.t),
          retry: typeof retryAt === "string"
            ? retryMessage(retryAt, deps.now(), deps.t)
            : null,
        };
      }
      else if (fieldError) {
        refuse(fieldError);
      }
      else {
        formError.value = deps.failureMessage(thrown);
      }
      return false;
    }
    finally {
      pending.value = false;
    }
  }

  function reset(handed = "") {
    name.value = handed;
    error.value = undefined;
    formError.value = undefined;
    quota.value = null;
    settings.value = defaultWinnieSettings();
    settingsHeld.value = false;
    kept.clear();
    discord.reset(null);
    deps.surprise?.reset();
  }

  return {
    name,
    error,
    refusals,
    formError,
    pending,
    quota,
    settings,
    changeSettings,
    settingsHeld,
    discord,
    surprise: deps.surprise ?? null,
    input,
    submit,
    reset,
  };
}

/**
 * Runs `moveFocus` once the Quota state has replaced the form: the field went from under the focus, so the modal puts
 * it on what it shows instead.
 * @param form the form whose Quota state is watched
 * @param moveFocus puts the focus on the replacement, after it is rendered
 */
export function onQuotaReplacesForm(form: CreateWinnieForm, moveFocus: () => void): void {
  watch(form.quota, async (quota, before) => {
    if (!quota || before)
      return;
    await nextTick();
    moveFocus();
  });
}
