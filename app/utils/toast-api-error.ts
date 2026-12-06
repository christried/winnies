/**
 * Reports a failed request to the user as an error toast, in their language (`apiErrorMessage`).
 *
 * @param error The thrown value from a catch block.
 * @param fallback Shown when the answer carried no code with a sentence of its own.
 */
export function toastApiError(error: unknown, fallback?: string): void {
  useToast().error(apiErrorMessage(error, useTranslate(), fallback));
}
