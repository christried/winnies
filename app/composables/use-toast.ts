import type { ToastAction } from "~/utils/toast-action";
import type { ToastKind } from "~/utils/toast-timer";

/**
 * Notification that displays a short **message** about any **kind** (error/success/info)
 * of stuff that the user might otherwise miss
 */
export interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
  /**
   * The milliseconds before `UiToast` dismisses it, `null` for never. Left out, the time of its kind (`TOAST_TTL`) applies;
   * `useToast` sets `null` for a sticky toast and nothing else (component tests set any).
   */
  ttl?: number | null;
  /** One button beside the message: it runs once, then dismisses the toast or replaces its text (#392). */
  action?: ToastAction;
}

/** How a toast differs from its kind's default. */
export interface ToastOptions {
  /** It stays until the Owner closes it or uses its action, whatever its kind (Run it again's success, #424). */
  sticky?: boolean;
}

const toasts = ref<Toast[]>([]);

/**
 * Composable function to build a toast "service" that feeds the toast ref with toasts. The toasts are dismissed by
 * `UiToast` itself, after the time of their kind (`TOAST_TTL`), or by the user by interacting with dismiss
 *
 * @returns The Toast composable plus the ref holding all toasts, the possibility to dismiss specific toasts
 * and methods to create new toasts of all kinds, each with an optional action and options
 */
export function useToast() {
  /**
   * Shows a toast, unless the last one says the same.
   * @param message what it says
   * @param kind error, success or info
   * @param action its one button, if any
   * @param options how it differs from its kind's default
   * @returns the id of the toast that shows, the new one or the same last one, to dismiss it early
   */
  function pushNewToast(message: string, kind: Toast["kind"], action?: ToastAction, options: ToastOptions = {}): string {
    const last = toasts.value.at(-1);
    if (last?.message === message && last.kind === kind)
      return last.id;

    const id = crypto.randomUUID();
    toasts.value.push({
      id,
      message,
      kind,
      action,
      ...(options.sticky
        ? { ttl: null }
        : {}),
    });
    return id;
  }

  function dismiss(id: string) {
    toasts.value = toasts.value.filter(t => t.id !== id);
  }

  return {
    toasts: readonly(toasts),
    dismiss,
    error: (message: string, action?: ToastAction, options?: ToastOptions) => pushNewToast(message, "error", action, options),
    success: (message: string, action?: ToastAction, options?: ToastOptions) => pushNewToast(message, "success", action, options),
    info: (message: string, action?: ToastAction, options?: ToastOptions) => pushNewToast(message, "info", action, options),
  };
}
