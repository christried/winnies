import type { Ref } from "vue";
import type { QuotaRefusal } from "../../shared/types/quota";
import { nextTick, ref, watch } from "vue";
import { retryIn } from "./retry-in";
import { winnieNameProblem } from "./winnie-name";

/** What the Quota state shows in place of the form (#172): the server's sentence, then when to try again. */
export interface CreateWinnieQuota {
  /** "You can create 10 Winnies per day.", shown bold. */
  message: string;
  /** "Try again in 3 h 12 min.", worded once when the state opens; null when the server sent no time. */
  retry: string | null;
}

/** What the form is built from. The product's are in `useCreateWinnie`. */
export interface CreateWinnieFormDeps<T> {
  /** Sends the name, trimmed; resolves with the created Winnie or throws what `$fetch` throws. */
  create: (name: string) => Promise<T>;
  /** After the server created it. */
  onCreated: (created: T) => void;
  /** The surface clock's reading, for the Quota's countdown. */
  now: () => number;
  /** The sentence for any other failure; the product's is `apiErrorMessage`. */
  failureMessage: (thrown: unknown) => string;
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
  /** Takes an edit of the field; an edit takes the field's message away. */
  input: (value: string) => void;
  /** Checks the name and sends it. Resolves true once the Winnie is created. */
  submit: () => Promise<boolean>;
  /** Empty again, as when the form opens. */
  reset: () => void;
}

/** What `/api/winnies` answers a refused creation with, in `data`: the Quota's refusal, or a validation error's fields. */
type CreationRefusal = Partial<QuotaRefusal> & {
  fieldErrors?: Record<string, string[] | undefined>;
};

interface FailedFetch {
  data?: {
    data?: CreationRefusal;
  };
}

const WINNIE_QUOTA: QuotaRefusal["reason"] = "winnie-quota";

/**
 * The Create Winnie form (#398), for the modal and the welcome (#399) alike: the name's soft limit and empty check
 * (`winnieNameProblem`), the busy state, and the Quota state. It knows no Nuxt, so the unit tests drive it.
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

  function refuse(message: string) {
    error.value = message;
    refusals.value++;
  }

  function input(value: string) {
    name.value = value;
    error.value = undefined;
  }

  async function submit() {
    if (pending.value || quota.value)
      return false;
    formError.value = undefined;
    const problem = winnieNameProblem(name.value);
    if (problem) {
      refuse(problem);
      return false;
    }
    error.value = undefined;
    pending.value = true;
    try {
      deps.onCreated(await deps.create(name.value.trim()));
      return true;
    }
    catch (thrown) {
      const refusal = (thrown as FailedFetch).data?.data;
      const fieldError = refusal?.fieldErrors?.name?.[0];
      if (refusal?.reason === WINNIE_QUOTA) {
        quota.value = {
          message: refusal.message ?? "",
          retry: refusal.retryAt
            ? `Try again ${retryIn(refusal.retryAt, deps.now())}.`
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

  function reset() {
    name.value = "";
    error.value = undefined;
    formError.value = undefined;
    quota.value = null;
  }

  return {
    name,
    error,
    refusals,
    formError,
    pending,
    quota,
    input,
    submit,
    reset,
  };
}

/**
 * Runs `moveFocus` once the Quota state has replaced the form: the field went from under the focus, so the modal and the
 * welcome each put it on what they show instead.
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
