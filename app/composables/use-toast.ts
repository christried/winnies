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
   * For stories and tests: the milliseconds before `UiToast` dismisses it, `null` for never. `useToast` never sets it, so the
   * time of its kind (`TOAST_TTL`) applies.
   */
  ttl?: number | null;
  /** One button beside the message: it runs once, then dismisses the toast or replaces its text (#392). */
  action?: ToastAction;
}
const toasts = ref<Toast[]>([]);

/**
 * Composable function to build a toast "service" that feeds the toast ref with toasts. The toasts are dismissed by
 * `UiToast` itself, after the time of their kind (`TOAST_TTL`), or by the user by interacting with dismiss
 *
 * @returns The Toast composable plus the ref holding all toasts, the possibility to dismiss specific toasts
 * and methods to create new toasts of all kinds, each with an optional action
 */
export function useToast() {
  function pushNewToast(message: string, kind: Toast["kind"], action?: ToastAction) {
    const last = toasts.value.at(-1);
    if (last?.message === message && last.kind === kind)
      return;

    toasts.value.push({
      id: crypto.randomUUID(),
      message,
      kind,
      action,
    });
  }

  function dismiss(id: string) {
    toasts.value = toasts.value.filter(t => t.id !== id);
  }

  return {
    toasts: readonly(toasts),
    dismiss,
    error: (message: string, action?: ToastAction) => pushNewToast(message, "error", action),
    success: (message: string, action?: ToastAction) => pushNewToast(message, "success", action),
    info: (message: string, action?: ToastAction) => pushNewToast(message, "info", action),
  };
}
