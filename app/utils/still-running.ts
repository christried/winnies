import type { Language } from "../../shared/constants";
import type { MessageKey, Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";

// The words of Still running? (GLOSSARY.md, #622) that are made of a moment. Pure: the caller hands in the translate
// function, the language and the moments, so a node test runs it in both languages.

const TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };

/**
 * The alone-since moment as the reader reads it: a time of day when that was today, the day with it otherwise, since
 * an Owner may come back to the tab days later.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the day
 * @param aloneSince the Winnie's alone-since moment
 * @param now the surface clock's reading
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @param keys the message keys for the two forms
 * @param keys.today the form for a moment of today (`{time}`)
 * @param keys.otherDay the form for a moment of another day (`{date}`, `{time}`)
 * @returns the translated sentence
 */
function sentenceAt(
  t: Translate,
  language: Language,
  aloneSince: string,
  now: number,
  timeZone: string | undefined,
  keys: { today: MessageKey; otherDay: MessageKey },
): string {
  const moment = new Date(aloneSince);
  const day = (date: Date) => date.toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone });
  const time = moment.toLocaleTimeString(DATE_LOCALES[language], { ...TIME_FORMAT, timeZone });

  return day(moment) === day(new Date(now))
    ? t(keys.today, { time })
    : t(keys.otherDay, {
        date: day(moment),
        time,
      });
}

/**
 * The question's first sentence: since when only the Total Timer has run.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the day
 * @param aloneSince the Winnie's alone-since moment
 * @param now the surface clock's reading
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns "Only the Total Timer has been running since 20:05. No Challenge Timer is."
 */
export function stillRunningSince(t: Translate, language: Language, aloneSince: string, now: number, timeZone?: string): string {
  return sentenceAt(t, language, aloneSince, now, timeZone, {
    today: "workspace.stillRunning.since",
    otherDay: "workspace.stillRunning.sinceDay",
  });
}

/**
 * The question's second sentence: the moment Pause goes back to, which is the alone-since moment the first sentence
 * names, in the same clock format.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the day
 * @param aloneSince the Winnie's alone-since moment
 * @param now the surface clock's reading
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns "Pause stops the Winnie as of 20:05, so the time since doesn't count."
 */
export function stillRunningHint(t: Translate, language: Language, aloneSince: string, now: number, timeZone?: string): string {
  return sentenceAt(t, language, aloneSince, now, timeZone, {
    today: "workspace.stillRunning.hint",
    otherDay: "workspace.stillRunning.hintDay",
  });
}
