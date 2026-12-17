import type { Ref } from "vue";
import type { SurpriseChoice, SurpriseForm } from "./surprise-form";
import type { Translate } from "./translate";
import { ref } from "vue";

// A Surprise into an empty Winnie (spec #849 stories 30–32, #859): the Surprise of Create Winnie without its name, open
// at once, whose last button is Add to Winnie. It knows no Nuxt and no request of its own: the fill comes in
// (`useFillWinnie`'s, or a component test's), so a test drives it.

/** What the form is built from. The product's are in `useFillWinnie`. */
export interface FillWinnieFormDeps<T> {
  /** The dialog's Surprise, whose list Add to Winnie sends. */
  surprise: SurpriseForm;
  /** Sends the list to the Winnie. Resolves with the filled Winnie or throws what `$fetch` throws. */
  fill: (choice: SurpriseChoice) => Promise<T>;
  /** After the server filled it. */
  onFilled: (filled: T) => void;
  /** The sentence for a failure; the product's is `apiErrorMessage`. */
  failureMessage: (thrown: unknown) => string;
  t: Translate;
}

/** The state and the actions of one fill. */
export interface FillWinnieForm {
  /** The dialog's Surprise. */
  surprise: SurpriseForm;
  /** The request is on its way: nothing takes a press. */
  pending: Ref<boolean>;
  /** What stopped Add to Winnie, said under the Surprise. */
  formError: Ref<string | undefined>;
  /** Sends the drawn list; without one it says to draw first. Resolves true once the Winnie is filled. */
  submit: () => Promise<boolean>;
  /** As when the dialog opens: nothing drawn, the Surprise open. */
  reset: () => void;
}

/**
 * The form of an empty Winnie's Surprise.
 * @param deps the Surprise, the request and what happens after it
 * @returns the form's state and actions
 */
export function fillWinnieForm<T>(deps: FillWinnieFormDeps<T>): FillWinnieForm {
  const pending = ref(false);
  const formError = ref<string>();

  async function submit() {
    if (pending.value)
      return false;
    const choice = deps.surprise.chosen();
    if (!choice) {
      formError.value = deps.t("workspace.fillModal.drawFirst");
      return false;
    }
    formError.value = undefined;
    pending.value = true;
    try {
      deps.onFilled(await deps.fill(choice));
      return true;
    }
    catch (thrown) {
      formError.value = deps.failureMessage(thrown);
      return false;
    }
    finally {
      pending.value = false;
    }
  }

  function reset() {
    formError.value = undefined;
    deps.surprise.reset();
    deps.surprise.open.value = true;
  }

  return {
    surprise: deps.surprise,
    pending,
    formError,
    submit,
    reset,
  };
}
