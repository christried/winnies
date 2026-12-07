import type { Ref } from "vue";
import type { AdminChallenge } from "../../shared/utils/admin-winnie";
import type { ChallengeFields } from "./challenge-fields";
import type { EditChallengeBody } from "./edit-challenge-form";
import type { Translate } from "./translate";
import { ref } from "vue";
import { challengeFields } from "./challenge-fields";
import { EMPTY_EDIT_GAME_MESSAGE } from "./edit-challenge-form";

/** What `PATCH /api/admin/challenges/:id` is sent (#585): the Owner's edit's fields, and Won once it was changed. */
export interface AdminChallengeBody extends EditChallengeBody {
  won?: boolean;
}

/** What the admin edit's form is built from. */
export interface AdminChallengeFormDeps {
  /** Sends the one write; throws what `$fetch` throws. */
  save: (body: AdminChallengeBody) => Promise<void>;
  /** Any failure that is not a field's, e.g. a toast. The dialog stays open. */
  failed: (thrown: unknown) => void;
  /** The reader's translate function. */
  t: Translate;
}

/** The state and the actions of the admin edit's dialog. */
export interface AdminChallengeForm extends Pick<ChallengeFields, "game" | "spec" | "note" | "target" | "errors" | "refused" | "pending" | "input"> {
  /** Whether the Challenge is to be Won. */
  won: Ref<boolean>;
  /** Checks the fields and sends them. Resolves true once saved, or at once when nothing changed: the dialog may close. */
  submit: () => Promise<boolean>;
}

/**
 * The admin panel's edit of a Challenge (#585): the Owner's edit card's rules (an empty game refused, the soft limits
 * of 80 and of the Note's 200, a Target from 1 to 9999, empty for no Counter) and Won, all in one write. Won is sent
 * only once the Admin changed it, so an edit of the fields alone keeps the Target's own rule: a Target lowered to the
 * Counter wins. It knows no Nuxt, so the unit tests drive it.
 * @param challenge the Challenge as the panel shows it, which the fields open on
 * @param deps the request and what happens when it fails
 * @returns the form's state and actions
 */
export function adminChallengeForm(challenge: AdminChallenge, deps: AdminChallengeFormDeps): AdminChallengeForm {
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
  const won = ref(challenge.won);

  function body(): AdminChallengeBody {
    const sent: AdminChallengeBody = {
      game: game.value.trim(),
      spec: spec.value.trim(),
      note: note.value.trim() || null,
      target: target.value === ""
        ? null
        : target.value,
    };
    if (won.value !== challenge.won)
      sent.won = won.value;
    return sent;
  }

  function unchanged(sent: AdminChallengeBody) {
    return sent.won === undefined
      && sent.game === challenge.game
      && sent.spec === challenge.spec
      && sent.note === challenge.note
      && (sent.target ?? 0) === challenge.target;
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
    if (unchanged(sent))
      return true;
    pending.value = true;
    try {
      await deps.save(sent);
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
    won,
    errors,
    refused,
    pending,
    input,
    submit,
  };
}
