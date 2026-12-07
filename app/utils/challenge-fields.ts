import type { Ref } from "vue";
import type { QuotaRefusal } from "../../shared/types/quota";
import type { ApiErrorData } from "./api-error";
import type { MessageKey, Translate } from "./translate";
import { ref } from "vue";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_NOTE_LENGTH } from "../../shared/constants";
import { targetSchema } from "../../shared/schemas/challenge";
import { apiErrorData, fieldErrorMessage, serverFieldError } from "./api-error";

// The fields a Challenge is written with, as the add row (#414) and the edit card (#419) both hold them: Game, Win
// Condition and Target, a message on each, the last refusal and the busy state. Each form keeps what is its own: the
// add row its empty-game message, its Counter switch and the Challenge Quota; the edit card its message, its Note
// (#581) and its nothing-changed Save.

/** A field of a Challenge's form that can carry a message. */
export type ChallengeField = "game" | "spec" | "target" | "note";

/** The message on each field, from the last refused submit. */
export type ChallengeFieldErrors = Partial<Record<ChallengeField, string>>;

/** The last refused submit: which field it was about, and a count that goes up on each refusal, so the field shakes each time. */
export interface ChallengeRefusal {
  field: ChallengeField;
  count: number;
}

/**
 * What a Game or Win Condition is refused with past the soft limit, in Create Winnie's sentence with 80 (decided
 * 2026-12-02), and a Note past its 200 (#581). The text counts as the server keeps it, trimmed.
 * @param t the Owner's translate function
 * @param value the text in the field
 * @param max the field's limit: 80 for Game and Win Condition
 * @returns the message, or null when it fits
 */
export function challengeTextProblem(t: Translate, value: string, max = MAX_CHALLENGE_TEXT_LENGTH): string | null {
  const text = value.trim();
  return text.length > max
    ? t("workspace.fields.tooLong", { max, count: text.length })
    : null;
}

/** What a Challenge's route refuses with, in the answer's `data`: the fields' codes, or the Challenge Quota's refusal. */
type ChallengeRouteRefusal = ApiErrorData & Partial<Pick<QuotaRefusal, "retryAt">>;

/**
 * The refusal a Challenge's route sent with its error, if any.
 * @param thrown what the request threw
 * @returns the error's data: the fields' codes, or the Quota's code and wait
 */
export function challengeRefusalOf(thrown: unknown): ChallengeRouteRefusal | undefined {
  return apiErrorData(thrown) as ChallengeRouteRefusal | undefined;
}

// In the order the edit card shows them, so a refusal shakes the first field that has a message
const FIELDS: readonly ChallengeField[] = ["game", "spec", "target", "note"];

/** What the fields start from, and the rules that differ between the forms. */
export interface ChallengeFieldsOptions {
  game?: string;
  spec?: string;
  /** The Note's text, `""` for none. Only the edit card shows the field. */
  note?: string;
  /** A number, or `""` for no Target */
  target?: number | "";
  /** The form's own refusal of an empty Game */
  emptyGame: MessageKey;
  /** Whether the Target is checked: the add row checks it only while its Counter switch is on */
  checksTarget?: () => boolean;
  /** The reader's translate function, for a code a schema or the API refused a field with */
  t: Translate;
}

/** The state and the actions both of a Challenge's forms share. */
export interface ChallengeFields {
  game: Ref<string>;
  spec: Ref<string>;
  /** The Note's text as typed, `""` for none */
  note: Ref<string>;
  /** A number, or `""` when empty, as the number input hands it. */
  target: Ref<number | "">;
  errors: Ref<ChallengeFieldErrors>;
  /** The last refusal, or null before any. */
  refused: Ref<ChallengeRefusal | null>;
  /** The request is in flight. */
  pending: Ref<boolean>;
  /** Takes an edit of a field; an edit takes that field's message away. */
  input: <F extends ChallengeField>(field: F, value: F extends "target" ? number | "" : string) => void;
  /** Takes a field's message away. */
  clearError: (field: ChallengeField) => void;
  /** Shows the messages and counts the refusal, about the first field that has one. */
  refuse: (found: ChallengeFieldErrors) => void;
  /** What the fields are refused with before anything is sent: an empty or too long Game, a too long Win Condition or Note, a Target out of range. */
  problems: () => ChallengeFieldErrors;
  /**
   * Shows the fields' messages a refused request came back with.
   * @returns false when it carried none: the failure is not a field's
   */
  refuseFromServer: (thrown: unknown) => boolean;
}

/**
 * The fields of a Challenge's form and the checks both forms make. It knows no Nuxt, so the unit tests drive it.
 * @param options what the fields start from, and the form's own rules
 * @returns the fields' state and actions
 */
export function challengeFields(options: ChallengeFieldsOptions): ChallengeFields {
  const game = ref(options.game ?? "");
  const spec = ref(options.spec ?? "");
  const note = ref(options.note ?? "");
  const target = ref<number | "">(options.target ?? "");
  const errors = ref<ChallengeFieldErrors>({});
  const refused = ref<ChallengeRefusal | null>(null);
  const pending = ref(false);

  function clearError(field: ChallengeField) {
    const { [field]: _, ...rest } = errors.value;
    errors.value = rest;
  }

  function refuse(found: ChallengeFieldErrors) {
    errors.value = found;
    const field = FIELDS.find(f => found[f])!;
    refused.value = { field, count: (refused.value?.count ?? 0) + 1 };
  }

  function input<F extends ChallengeField>(field: F, value: F extends "target" ? number | "" : string) {
    if (field === "target")
      target.value = value as number | "";
    else if (field === "game")
      game.value = value as string;
    else if (field === "note")
      note.value = value as string;
    else
      spec.value = value as string;
    clearError(field);
  }

  function problems(): ChallengeFieldErrors {
    const found: ChallengeFieldErrors = {};
    const gameProblem = game.value.trim() === ""
      ? options.t(options.emptyGame)
      : challengeTextProblem(options.t, game.value);
    if (gameProblem)
      found.game = gameProblem;
    const specProblem = challengeTextProblem(options.t, spec.value);
    if (specProblem)
      found.spec = specProblem;
    const noteProblem = challengeTextProblem(options.t, note.value, MAX_NOTE_LENGTH);
    if (noteProblem)
      found.note = noteProblem;
    if ((options.checksTarget?.() ?? true) && target.value !== "") {
      const parsed = targetSchema.safeParse(target.value);
      if (!parsed.success)
        found.target = fieldErrorMessage(parsed.error.issues[0]!.message, options.t);
    }
    return found;
  }

  function refuseFromServer(thrown: unknown): boolean {
    const fromServer = Object.fromEntries(FIELDS
      .map(field => [
        field,
        serverFieldError(thrown, field, options.t),
      ] as const)
      .filter(([, message]) => message)) as ChallengeFieldErrors;
    if (Object.keys(fromServer).length === 0)
      return false;
    refuse(fromServer);
    return true;
  }

  return {
    game,
    spec,
    note,
    target,
    errors,
    refused,
    pending,
    input,
    clearError,
    refuse,
    problems,
    refuseFromServer,
  };
}
