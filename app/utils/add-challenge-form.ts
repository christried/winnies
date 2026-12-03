import type { Ref } from "vue";
import type { QuotaRefusal } from "../../shared/types/quota";
import { ref } from "vue";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_CHALLENGES_PER_DAY } from "../../shared/constants";
import { targetSchema } from "../../shared/schemas/challenge";
import { retryIn } from "./retry-in";

/** A field of the add row that can carry a message. */
export type AddChallengeField = "game" | "spec" | "target";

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
}

/** The last refused submit: which field it was about, and a count that goes up on each refusal, so the field shakes each time. */
export interface AddChallengeRefusal {
  field: AddChallengeField;
  count: number;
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
  errors: Ref<Partial<Record<AddChallengeField, string>>>;
  /** The row's message after the Challenge Quota refused the add (#415), or null. The row stays enabled. */
  quota: Ref<string | null>;
  /** The last refusal, or null before any. */
  refused: Ref<AddChallengeRefusal | null>;
  /** The request is in flight. */
  pending: Ref<boolean>;
  /** Takes an edit of a field; an edit takes that field's message away. */
  input: <F extends AddChallengeField>(field: F, value: F extends "target" ? number | "" : string) => void;
  /** Turns the Counter switch; off empties the Target. */
  setCounter: (on: boolean) => void;
  /** Checks the fields and sends them. Resolves true once the Challenge is added and the row is clear again. */
  submit: () => Promise<boolean>;
  /** Empty again, as when the row opens. */
  reset: () => void;
}

/**
 * The Challenge Quota's sentence on the add row (#415, #326), built here: the server's own says "add". The wait is
 * worded as the Winnie Quota's in Create Winnie.
 * @param retryAt the refusal's `retryAt`; null when nothing is counted, and then the sentence has no wait
 * @param now the surface clock's reading
 * @returns "You can create 200 Challenges per day.", then the wait when there is one
 */
export function challengeQuotaMessage(retryAt: string | null, now: number): string {
  const quota = `You can create ${MAX_CHALLENGES_PER_DAY} Challenges per day.`;
  return retryAt
    ? `${quota} Try again ${retryIn(retryAt, now)}.`
    : quota;
}

/** The add row's empty-game refusal (06-copy `add.error`). */
export const EMPTY_GAME_MESSAGE = "Type a game first, then add it.";

/**
 * What a Game or Win Condition is refused with past the soft limit, in Create Winnie's sentence with 80 (decided
 * 2026-12-02). The text counts as the server keeps it, trimmed.
 * @param value the text in the field
 * @returns the message, or null when it fits
 */
export function challengeTextProblem(value: string): string | null {
  const text = value.trim();
  return text.length > MAX_CHALLENGE_TEXT_LENGTH
    ? `Keep it to ${MAX_CHALLENGE_TEXT_LENGTH} characters. This one has ${text.length}.`
    : null;
}

interface FailedFetch {
  data?: {
    data?: Partial<Pick<QuotaRefusal, "reason" | "retryAt">> & {
      fieldErrors?: Partial<Record<AddChallengeField, string[] | undefined>>;
    };
  };
}

const FIELDS: readonly AddChallengeField[] = ["game", "spec", "target"];

/**
 * The add row's form (#414): the empty-game refusal, the 80-character soft limit on Game and Win Condition, the Target
 * behind the Counter switch (1 to 9999; empty adds no Counter), the busy state, and a row cleared after each add. It
 * knows no Nuxt, so the unit tests drive it.
 * @param deps the request and what happens after it
 * @returns the form's state and actions
 */
export function addChallengeForm<T>(deps: AddChallengeFormDeps<T>): AddChallengeForm {
  const game = ref("");
  const spec = ref("");
  const counter = ref(false);
  const target = ref<number | "">("");
  const errors = ref<Partial<Record<AddChallengeField, string>>>({});
  const refused = ref<AddChallengeRefusal | null>(null);
  const pending = ref(false);
  const quota = ref<string | null>(null);

  function clearError(field: AddChallengeField) {
    const { [field]: _, ...rest } = errors.value;
    errors.value = rest;
  }

  function refuse(found: Partial<Record<AddChallengeField, string>>) {
    errors.value = found;
    const field = FIELDS.find(f => found[f])!;
    refused.value = { field, count: (refused.value?.count ?? 0) + 1 };
  }

  function input<F extends AddChallengeField>(field: F, value: F extends "target" ? number | "" : string) {
    if (field === "target")
      target.value = value as number | "";
    else if (field === "game")
      game.value = value as string;
    else
      spec.value = value as string;
    clearError(field);
    quota.value = null;
  }

  function setCounter(on: boolean) {
    counter.value = on;
    quota.value = null;
    if (!on) {
      target.value = "";
      clearError("target");
    }
  }

  function problems(): Partial<Record<AddChallengeField, string>> {
    const found: Partial<Record<AddChallengeField, string>> = {};
    const gameProblem = game.value.trim() === ""
      ? EMPTY_GAME_MESSAGE
      : challengeTextProblem(game.value);
    if (gameProblem)
      found.game = gameProblem;
    const specProblem = challengeTextProblem(spec.value);
    if (specProblem)
      found.spec = specProblem;
    if (counter.value && target.value !== "") {
      const parsed = targetSchema.safeParse(target.value);
      if (!parsed.success)
        found.target = parsed.error.issues[0]!.message;
    }
    return found;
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
    const found = problems();
    if (Object.keys(found).length > 0) {
      refuse(found);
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
      const refusal = (thrown as FailedFetch).data?.data;
      if (refusal?.reason === "challenge-quota") {
        quota.value = challengeQuotaMessage(refusal.retryAt ?? null, deps.now());
        return false;
      }
      const fieldErrors = refusal?.fieldErrors;
      const fromServer = Object.fromEntries(FIELDS
        .map(field => [field, fieldErrors?.[field]?.[0]] as const)
        .filter(([, message]) => message)) as Partial<Record<AddChallengeField, string>>;
      if (Object.keys(fromServer).length > 0)
        refuse(fromServer);
      else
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
