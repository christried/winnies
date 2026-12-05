import type { Language } from "../../shared/constants";
import type { Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

/**
 * A Winnie's meta in the picker (#395, spec #384): when it was created, in the reader's language and local time.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the date
 * @param createdAt the Winnie's `createdAt`, an ISO string
 * @returns "created 05/12/26", "erstellt 05.12.26"
 */
export function createdMeta(t: Translate, language: Language, createdAt: string): string {
  return t("workspace.picker.created", {
    date: new Date(createdAt).toLocaleDateString(DATE_LOCALES[language], DATE_FORMAT),
  });
}
