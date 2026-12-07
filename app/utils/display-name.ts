import type { Translate } from "./translate";
import { MAX_DISPLAY_NAME_LENGTH } from "../../shared/constants";
import { displayNameSchema } from "../../shared/schemas/user";

/**
 * What a save of this Display name is refused with (#613, spec #602 story 54), under the shared schema the server
 * checks too: the name counts trimmed, from 1 to 30 characters. The words are the Winnie name field's, for the Owner.
 * @param t the Owner's translate function
 * @param value the text in the field
 * @returns the message, or null when the name can be sent
 */
export function displayNameProblem(t: Translate, value: string): string | null {
  const result = displayNameSchema.safeParse(value);
  if (result.success)
    return null;
  const name = value.trim();
  return name.length === 0
    ? t("profile.displayName.empty")
    : t("profile.displayName.tooLong", { max: MAX_DISPLAY_NAME_LENGTH, count: name.length });
}
