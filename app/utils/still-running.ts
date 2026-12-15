import type { Language } from "../../shared/constants";
import type { Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

// The words of Still running? (GLOSSARY.md, #622) that are made of a moment. Pure: the caller hands in the translate
// function, the language and the moments, so a node test runs it in both languages.

// The clock the language reads (#806): English 12-hour with a lower-case am or pm and no leading zero ("6:12 pm"),
// German 24-hour ("18:12").
const TIME_FORMATS: Record<Language, Intl.DateTimeFormatOptions> = {
  en: { hour: "numeric", minute: "2-digit", hour12: true },
  de: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
};

// The day without its year ("13/12", "13.12."): the moment is at most days old, and the year would only be noise.
const SHORT_DATE_FORMAT: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit" };

/**
 * The alone-since moment as the dialog's two sentences write it.
 * @param language the reader's language, which writes the day
 * @param aloneSince the Winnie's alone-since moment
 * @param now the surface clock's reading
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns the time of day, and the day when that was not today
 */
function momentOf(language: Language, aloneSince: string, now: number, timeZone?: string): { time: string; date?: string } {
  const moment = new Date(aloneSince);
  const day = (date: Date) => date.toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone });
  const time = moment.toLocaleTimeString(DATE_LOCALES[language], { ...TIME_FORMATS[language], timeZone });

  // Today is judged on the full date, the year included: the same day a year ago is not today.
  return day(moment) === day(new Date(now))
    ? { time }
    : {
        time,
        date: moment.toLocaleDateString(DATE_LOCALES[language], { ...SHORT_DATE_FORMAT, timeZone }),
      };
}

/**
 * The question's first sentence: since when only the Total Timer has run. A time of day when that was today, the day
 * with it otherwise, since an Owner may come back to the tab days later.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the day
 * @param aloneSince the Winnie's alone-since moment
 * @param now the surface clock's reading
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns "Only the Total Timer has been running since 20:05. No Challenge Timer is."
 */
export function stillRunningSince(t: Translate, language: Language, aloneSince: string, now: number, timeZone?: string): string {
  const { time, date } = momentOf(language, aloneSince, now, timeZone);
  return date === undefined
    ? t("workspace.stillRunning.since", { time })
    : t("workspace.stillRunning.sinceDay", { date, time });
}

/**
 * The question's second sentence: the moment Pause goes back to, which is the alone-since moment the first sentence
 * shows, written the same way (the day only when it was not today).
 * @param t the reader's translate function
 * @param language the reader's language, which writes the day
 * @param aloneSince the Winnie's alone-since moment
 * @param now the surface clock's reading
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns "Pause stops the Winnie as of 20:05, so the time since doesn't count."
 */
export function stillRunningHint(t: Translate, language: Language, aloneSince: string, now: number, timeZone?: string): string {
  const { time, date } = momentOf(language, aloneSince, now, timeZone);
  return date === undefined
    ? t("workspace.stillRunning.hint", { time })
    : t("workspace.stillRunning.hintDay", { date, time });
}
