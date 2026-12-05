import type { Ref } from "vue";
import type { ChallengeField, ChallengeFieldErrors, ChallengeRefusal } from "./challenge-fields";
import type { MessageKey, Translate } from "./translate";
import { ref } from "vue";
import { MAX_CHALLENGES_PER_DAY } from "../../shared/constants";
import { challengeFields, challengeRefusalOf } from "./challenge-fields";
import { retryMessage } from "./retry-in";

/** What `/api/winnies/:id/challenges` is sent: trimmed text, and a Target only for a Counter. */
export interface AddChallengeBody {
  game: string;
  spec: string;
  target?: number;
}

/** What the form is built from. The product's are in `ChallengeList`. */
export interface AddChallengeFormDeps<T> {
  /** Sends the Challenge; resolves with the created row or throws what `$fetch` throws. */
  add: (body: AddChallengeBody) => Promise<T>;
  /** After the server created it, before the row clears. */
  onAdded: (created: T) => void;
  /** Any failure that is neither a field's nor the Challenge Quota's, e.g. a toast. */
  failed: (thrown: unknown) => void;
  /** The surface clock's reading, for the Quota's wait. */
  now: () => number;
  /** The reader's translate function, for what the API refused: the Quota's wait and a field's code. */
  t: Translate;
}

/** The state and the actions of the add row. */
export interface AddChallengeForm {
  game: Ref<string>;
  spec: Ref<string>;
  /** The Counter switch: on shows the Target. */
  counter: Ref<boolean>;
  /** A number, or `""` when empty, as the number input hands it. */
  target: Ref<number | "">;
  /** The message on each field, from the last refused submit. */
  errors: Ref<ChallengeFieldErrors>;
  /** The row's message after the Challenge Quota refused the add (#415), or null. The row stays enabled. */
  quota: Ref<string | null>;
  /** The last refusal, or null before any. */
  refused: Ref<ChallengeRefusal | null>;
  /** The request is in flight. */
  pending: Ref<boolean>;
  /** Takes an edit of a field; an edit takes that field's message away. */
  input: <F extends ChallengeField>(field: F, value: F extends "target" ? number | "" : string) => void;
  /** Turns the Counter switch; off empties the Target. */
  setCounter: (on: boolean) => void;
  /** Checks the fields and sends them. Resolves true once the Challenge is added and the row is clear again. */
  submit: () => Promise<boolean>;
  /** Empty again, as when the row opens. */
  reset: () => void;
}

/**
 * The Challenge Quota's sentence on the add row (#415, #326), built here: the code's own sentence
 * (`errors.challengeQuota`) says "add". The wait is worded as the Winnie Quota's in Create Winnie.
 * @param retryAt the refusal's `retryAt`; null when nothing is counted, and then the sentence has no wait
 * @param now the surface clock's reading
 * @param t the reader's translate function, for the wait
 * @returns "You can create 200 Challenges per day.", then the wait when there is one
 */
export function challengeQuotaMessage(retryAt: string | null, now: number, t: Translate): string {
  const quota = t("workspace.add.quota", { limit: MAX_CHALLENGES_PER_DAY });
  return retryAt
    ? `${quota} ${retryMessage(retryAt, now, t)}`
    : quota;
}

/** The add row's empty-game refusal (06-copy `add.error`). */
export const EMPTY_GAME_MESSAGE: MessageKey = "workspace.add.emptyGame";

/**
 * The add row's form (#414): the empty-game refusal, the 80-character soft limit on Game and Win Condition, the Target
 * behind the Counter switch (1 to 9999; empty adds no Counter), the busy state, and a row cleared after each add. It
 * knows no Nuxt, so the unit tests drive it.
 * @param deps the request and what happens after it
 * @returns the form's state and actions
 */
export function addChallengeForm<T>(deps: AddChallengeFormDeps<T>): AddChallengeForm {
  const counter = ref(false);
  const fields = challengeFields({
    emptyGame: EMPTY_GAME_MESSAGE,
    checksTarget: () => counter.value,
    t: deps.t,
  });
  const { game, spec, target, errors, refused, pending } = fields;
  const quota = ref<string | null>(null);

  function input<F extends ChallengeField>(field: F, value: F extends "target" ? number | "" : string) {
    fields.input(field, value);
    quota.value = null;
  }

  function setCounter(on: boolean) {
    counter.value = on;
    quota.value = null;
    if (!on) {
      target.value = "";
      fields.clearError("target");
    }
  }

  function body(): AddChallengeBody {
    return counter.value && target.value !== ""
      ? {
          game: game.value.trim(),
          spec: spec.value.trim(),
          target: target.value,
        }
      : {
          game: game.value.trim(),
          spec: spec.value.trim(),
        };
  }

  function clear() {
    game.value = "";
    spec.value = "";
    counter.value = false;
    target.value = "";
    errors.value = {};
    quota.value = null;
  }

  async function submit() {
    if (pending.value)
      return false;
    const found = fields.problems();
    if (Object.keys(found).length > 0) {
      fields.refuse(found);
      return false;
    }
    errors.value = {};
    quota.value = null;
    pending.value = true;
    try {
      deps.onAdded(await deps.add(body()));
      clear();
      return true;
    }
    catch (thrown) {
      const refusal = challengeRefusalOf(thrown);
      if (refusal?.code === "challenge-quota") {
        quota.value = challengeQuotaMessage(refusal.retryAt ?? null, deps.now(), deps.t);
        return false;
      }
      if (!fields.refuseFromServer(thrown))
        deps.failed(thrown);
      return false;
    }
    finally {
      pending.value = false;
    }
  }

  return {
    game,
    spec,
    counter,
    target,
    errors,
    quota,
    refused,
    pending,
    input,
    setCounter,
    submit,
    reset: clear,
  };
}
