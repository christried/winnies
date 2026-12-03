import type { Ref } from "vue";
import { ref } from "vue";
import { targetSchema } from "../../shared/schemas/challenge";
import { challengeTextProblem } from "./add-challenge-form";

/** The field of the edit card that takes the focus on opening: Game (Edit, a click on the game) or Target (Add counter). */
export type EditFocus = "game" | "target";

/** A field of the edit card that can carry a message. */
export type EditChallengeField = "game" | "spec" | "target";

/** What `PATCH /api/challenges/:id` is sent by Save (#411): all three fields, the Target null for no Counter. */
export interface EditChallengeBody {
  game: string;
  spec: string;
  target: number | null;
}

/** What the card opens on: the Challenge as stored, a Target of 0 for no Counter. */
export interface EditedChallenge {
  game: string;
  spec: string;
  target: number;
}

/** What the form is built from. The product's are in `WorkspaceChallengeEditCard`. */
export interface EditChallengeFormDeps<T> {
  /** Sends the one write; resolves with the saved row or throws what `$fetch` throws. */
  save: (body: EditChallengeBody) => Promise<T>;
  /** After the server saved it. */
  onSaved: (saved: T) => void;
  /** Any failure that is not a field's, e.g. a toast. The card stays open. */
  failed: (thrown: unknown) => void;
}

/** The last refused Save: which field it was about, and a count that goes up on each refusal, so the field shakes each time. */
export interface EditChallengeRefusal {
  field: EditChallengeField;
  count: number;
}

/** The state and the actions of the edit card. */
export interface EditChallengeForm {
  game: Ref<string>;
  spec: Ref<string>;
  /** A number, or `""` when empty, as the number input hands it. Empty means no Counter. */
  target: Ref<number | "">;
  /** The message on each field, from the last refused Save. */
  errors: Ref<Partial<Record<EditChallengeField, string>>>;
  /** The last refusal, or null before any. */
  refused: Ref<EditChallengeRefusal | null>;
  /** The request is in flight. */
  pending: Ref<boolean>;
  /** Takes an edit of a field; an edit takes that field's message away. */
  input: <F extends EditChallengeField>(field: F, value: F extends "target" ? number | "" : string) => void;
  /** Checks the fields and sends them. Resolves true once saved, or at once when nothing changed: the card may close. */
  submit: () => Promise<boolean>;
}

/** The edit card's empty-game refusal (06-copy `edit.errors`). */
export const EMPTY_EDIT_GAME_MESSAGE = "Add a game name to save this Challenge.";

interface FailedFetch {
  data?: {
    data?: {
      fieldErrors?: Partial<Record<EditChallengeField, string[] | undefined>>;
    };
  };
}

const FIELDS: readonly EditChallengeField[] = ["game", "spec", "target"];

/**
 * The edit card's form (#419): the empty-game refusal, the 80-character soft limit on Game and Win Condition, the Target
 * from 1 to 9999 (empty takes the Counter away), and Save as the one all-or-nothing write of all three fields (#411).
 * A failure keeps what was typed. It knows no Nuxt, so the unit tests drive it.
 * @param challenge the Challenge as stored, which the fields open on
 * @param deps the request and what happens after it
 * @returns the form's state and actions
 */
export function editChallengeForm<T>(challenge: EditedChallenge, deps: EditChallengeFormDeps<T>): EditChallengeForm {
  const game = ref(challenge.game);
  const spec = ref(challenge.spec);
  const target = ref<number | "">(challenge.target > 0
    ? challenge.target
    : "");
  const errors = ref<Partial<Record<EditChallengeField, string>>>({});
  const refused = ref<EditChallengeRefusal | null>(null);
  const pending = ref(false);

  function refuse(found: Partial<Record<EditChallengeField, string>>) {
    errors.value = found;
    const field = FIELDS.find(f => found[f])!;
    refused.value = { field, count: (refused.value?.count ?? 0) + 1 };
  }

  function input<F extends EditChallengeField>(field: F, value: F extends "target" ? number | "" : string) {
    if (field === "target")
      target.value = value as number | "";
    else if (field === "game")
      game.value = value as string;
    else
      spec.value = value as string;
    const { [field]: _, ...rest } = errors.value;
    errors.value = rest;
  }

  function problems(): Partial<Record<EditChallengeField, string>> {
    const found: Partial<Record<EditChallengeField, string>> = {};
    const gameProblem = game.value.trim() === ""
      ? EMPTY_EDIT_GAME_MESSAGE
      : challengeTextProblem(game.value);
    if (gameProblem)
      found.game = gameProblem;
    const specProblem = challengeTextProblem(spec.value);
    if (specProblem)
      found.spec = specProblem;
    if (target.value !== "") {
      const parsed = targetSchema.safeParse(target.value);
      if (!parsed.success)
        found.target = parsed.error.issues[0]!.message;
    }
    return found;
  }

  function body(): EditChallengeBody {
    return {
      game: game.value.trim(),
      spec: spec.value.trim(),
      target: target.value === ""
        ? null
        : target.value,
    };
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
    const sent = body();
    if (sent.game === challenge.game && sent.spec === challenge.spec && (sent.target ?? 0) === challenge.target)
      return true;
    pending.value = true;
    try {
      deps.onSaved(await deps.save(sent));
      return true;
    }
    catch (thrown) {
      const fieldErrors = (thrown as FailedFetch).data?.data?.fieldErrors;
      const fromServer = Object.fromEntries(FIELDS
        .map(field => [field, fieldErrors?.[field]?.[0]] as const)
        .filter(([, message]) => message)) as Partial<Record<EditChallengeField, string>>;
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
    target,
    errors,
    refused,
    pending,
    input,
    submit,
  };
}
