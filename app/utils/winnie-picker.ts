import type { Language } from "../../shared/constants";
import type { Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

/** What the picker's line reads of a Winnie: when it was made, when it was Last played, and whether its Total Timer runs. */
export interface PickerWinnie {
  createdAt: string;
  lastPlayedAt: string | null;
  totalRunningSince: string | null;
}

/** A Winnie's line in the picker: which word it reads, and the moment whose day it shows. */
export interface PickerLine {
  line: "created" | "played";
  date: Date;
}

/**
 * Which line a Winnie has in the picker (#569, spec #564): "created" with its creation date until it has a Last played
 * (GLOSSARY.md), that is until its Total Timer has run or it has become Complete, then "played" with the day it was
 * Last played, which is today while the Total Timer runs.
 * @param winnie the Winnie, as the Owner's list has it
 * @param now the current time
 * @returns the line and the moment whose day it shows
 */
export function pickerLine(winnie: PickerWinnie, now: Date): PickerLine {
  if (winnie.lastPlayedAt === null) {
    return {
      line: "created",
      date: new Date(winnie.createdAt),
    };
  }
  return {
    line: "played",
    date: winnie.totalRunningSince === null
      ? new Date(winnie.lastPlayedAt)
      : now,
  };
}

/**
 * A Winnie's meta in the picker (#395, #569): its line, in the reader's language and local time.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the date
 * @param winnie the Winnie, as the Owner's list has it
 * @param now the current time
 * @param timeZone the time zone whose day is written; the reader's own unless given
 * @returns "created 05/12/26", "erstellt 05.12.26", "played 05/12/26", "gespielt 05.12.26"
 */
export function pickerMeta(t: Translate, language: Language, winnie: PickerWinnie, now: Date, timeZone?: string): string {
  const { line, date } = pickerLine(winnie, now);
  return t(`workspace.picker.${line}`, {
    date: date.toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone }),
  });
}
