import type { Ref } from "vue";
import type { ChallengeField, ChallengeFieldErrors, ChallengeRefusal } from "./challenge-fields";
import type { MessageKey, Translate } from "./translate";
import { challengeFields } from "./challenge-fields";

/**
 * The field of the edit card that takes the focus on opening: Game (Edit, a click on the game), Target (Add counter) or
 * Note (Add note, Edit note).
 */
export type EditFocus = "game" | "target" | "note";

/** What `PATCH /api/challenges/:id` is sent by Save (#411): every field, the Note null for none, the Target null for no Counter. */
export interface EditChallengeBody {
  game: string;
  spec: string;
  note: string | null;
  target: number | null;
}

/** What the card opens on: the Challenge as stored, a Note of null for none, a Target of 0 for no Counter. */
export interface EditedChallenge {
  game: string;
  spec: string;
  note: string | null;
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
  /** The reader's translate function, for a code a schema or the API refused a field with. */
  t: Translate;
}

/** The state and the actions of the edit card. */
export interface EditChallengeForm {
  game: Ref<string>;
  spec: Ref<string>;
  /** The Note as typed; blank means none. */
  note: Ref<string>;
  /** A number, or `""` when empty, as the number input hands it. Empty means no Counter. */
  target: Ref<number | "">;
  /** The message on each field, from the last refused Save. */
  errors: Ref<ChallengeFieldErrors>;
  /** The last refusal, or null before any. */
  refused: Ref<ChallengeRefusal | null>;
  /** The request is in flight. */
  pending: Ref<boolean>;
  /** Takes an edit of a field; an edit takes that field's message away. */
  input: <F extends ChallengeField>(field: F, value: F extends "target" ? number | "" : string) => void;
  /** Checks the fields and sends them. Resolves true once saved, or at once when nothing changed: the card may close. */
  submit: () => Promise<boolean>;
}

/** The edit card's empty-game refusal (06-copy `edit.errors`). */
export const EMPTY_EDIT_GAME_MESSAGE: MessageKey = "workspace.edit.emptyGame";

/**
 * The edit card's form (#419): the empty-game refusal, the 80-character soft limit on Game and Win Condition, the
 * 200-character one on the Note (#581, blank removes it), the Target from 1 to 9999 (empty takes the Counter away), and
 * Save as the one all-or-nothing write of every field (#411).
 * A failure keeps what was typed. It knows no Nuxt, so the unit tests drive it.
 * @param challenge the Challenge as stored, which the fields open on
 * @param deps the request and what happens after it
 * @returns the form's state and actions
 */
export function editChallengeForm<T>(challenge: EditedChallenge, deps: EditChallengeFormDeps<T>): EditChallengeForm {
  const fields = challengeFields({
    game: challenge.game,
    spec: challenge.spec,
    note: challenge.note ?? "",
    target: challenge.target > 0
      ? challenge.target
      : "",
    emptyGame: EMPTY_EDIT_GAME_MESSAGE,
    t: deps.t,
  });
  const { game, spec, note, target, errors, refused, pending, input } = fields;

  function body(): EditChallengeBody {
    return {
      game: game.value.trim(),
      spec: spec.value.trim(),
      note: note.value.trim() || null,
      target: target.value === ""
        ? null
        : target.value,
    };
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
    const sent = body();
    if (sent.game === challenge.game && sent.spec === challenge.spec && sent.note === (challenge.note ?? null) && (sent.target ?? 0) === challenge.target)
      return true;
    pending.value = true;
    try {
      deps.onSaved(await deps.save(sent));
      return true;
    }
    catch (thrown) {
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
    note,
    target,
    errors,
    refused,
    pending,
    input,
    submit,
  };
}
