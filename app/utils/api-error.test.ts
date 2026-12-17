import type { ApiErrorCode, FieldErrorCode } from "../../shared/utils/api-error";
import { describe, expect, it } from "vitest";
import { API_ERROR_STATUS, FIELD_ERROR_CODES } from "../../shared/utils/api-error";
import { apiError, fakeFetchError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { apiErrorCode, apiErrorMessage, fieldErrorMessage, serverFieldError } from "./api-error";

const en = translatorFor("en");
const de = translatorFor("de");

// What the API sends with each code, as the routes send it.
const VALUES: Partial<Record<ApiErrorCode, object>> = {
  "winnie-quota": {
    limit: 10,
    left: 0,
    asked: 1,
    retryAt: "2026-12-06T10:00:00.000Z",
  },
  "challenge-quota": {
    limit: 200,
    left: 0,
    asked: 1,
    retryAt: null,
  },
  "avatar-quota": {
    limit: 3,
    left: 0,
    asked: 1,
    retryAt: "2026-12-06T10:00:00.000Z",
  },
  "winnie-full": { limit: 50 },
  "team-full": { limit: 12 },
  "losses-at-most": { limit: 9999 },
  "game-name-taken": { name: "Elden Ring" },
  "win-condition-name-taken": { name: "Hitless" },
};

const GENERAL = {
  en: "Something went wrong. Please try again.",
  de: "Da ist etwas schiefgelaufen. Versuch es bitte nochmal.",
};

// Each code's sentence in both languages. A code the reader gets no sentence of its own for says the general one.
const SENTENCES: Record<ApiErrorCode, { en: string; de: string }> = {
  "not-signed-in": { en: "You’re not signed in.", de: "Du bist nicht angemeldet." },
  "not-your-winnie": { en: "Not your Winnie.", de: "Das ist nicht deine Winnie." },
  "not-your-challenge": { en: "Not your Challenge.", de: "Das ist nicht deine Challenge." },
  "winnie-not-found": { en: "That Winnie no longer exists.", de: "Diese Winnie gibt es nicht mehr." },
  "challenge-not-found": { en: "Challenge not found.", de: "Challenge nicht gefunden." },
  "player-not-found": { en: "That Player is no longer on this Winnie.", de: "Diesen Spieler gibt es in dieser Winnie nicht mehr." },
  "account-not-found": { en: "That account no longer exists.", de: "Dieses Konto gibt es nicht mehr." },
  "game-not-found": { en: "That Game is no longer in the Catalog.", de: "Dieses Spiel gibt es im Katalog nicht mehr." },
  "win-condition-not-found": { en: "That Variant is no longer in the Catalog.", de: "Diese Variante gibt es im Katalog nicht mehr." },
  "genre-not-found": { en: "That Genre is no longer on the list.", de: "Dieses Genre steht nicht mehr auf der Liste." },
  "genre-name-taken": {
    en: "Another Genre already has that name.",
    de: "Ein anderes Genre hat diesen Namen schon.",
  },
  "last-genre": {
    en: "The list keeps at least one Genre, so its last one can’t be deleted.",
    de: "Die Liste behält mindestens ein Genre, also lässt sich ihr letztes nicht löschen.",
  },
  "game-name-taken": {
    en: "That name already leads to the Game Elden Ring. Merge the two instead.",
    de: "Dieser Name führt schon zum Spiel Elden Ring. Führe die beiden stattdessen zusammen.",
  },
  "win-condition-name-taken": {
    en: "That name already leads to the Variant Hitless of this Game. Merge the two instead.",
    de: "Dieser Name führt schon zur Variante Hitless dieses Spiels. Führe die beiden stattdessen zusammen.",
  },
  "no-win-condition-name": {
    en: "“No Variant” has no name to fix.",
    de: "„Keine Variante“ hat keinen Namen, den du korrigieren könntest.",
  },
  "merge-into-itself": {
    en: "A Game or a Variant can’t be merged into itself.",
    de: "Ein Spiel oder eine Variante lässt sich nicht mit sich selbst zusammenführen.",
  },
  "merge-across-games": {
    en: "A Variant merges only into another Variant of its own Game.",
    de: "Eine Variante lässt sich nur mit einer anderen Variante ihres eigenen Spiels zusammenführen.",
  },
  "no-win-condition-merge": {
    en: "“No Variant” can’t be merged with another Variant.",
    de: "„Keine Variante“ lässt sich mit keiner anderen Variante zusammenführen.",
  },
  "time-check-changed": {
    en: "That Challenge changed while you looked at it, so nothing was checked. The list is up to date now.",
    de: "Diese Challenge hat sich geändert, während du sie angesehen hast, also wurde nichts geprüft. Die Liste ist jetzt aktuell.",
  },
  "avatar-not-found": GENERAL,
  "not-a-gauntlet": { en: "This Winnie plays Standard now, so it has no Runs.", de: "Diese Winnie spielt jetzt Standard und hat deshalb keine Runs." },
  "own-account": {
    en: "Not on your own account: you can’t delete it or take away its role.",
    de: "Nicht bei deinem eigenen Konto: Du kannst es weder löschen noch ihm die Rolle nehmen.",
  },
  "admin-account": {
    en: "An Admin can’t delete their own account.",
    de: "Ein Admin kann sein eigenes Konto nicht löschen.",
  },
  "losses-not-tracked": {
    en: "This Winnie doesn’t track Losses. Switch Track losses on in its settings.",
    de: "Diese Winnie zählt keine Niederlagen. Schalte „Niederlagen zählen“ in ihren Einstellungen ein.",
  },
  "losses-locked": { en: "Won. Losses are locked in.", de: "Gewonnen. Niederlagen sind festgeschrieben." },
  "losses-at-most": { en: "A Challenge can hold 9999 Losses.", de: "Eine Challenge kann 9999 Niederlagen halten." },
  "no-loss-to-undo": { en: "There’s no Loss left to undo.", de: "Es gibt keine Niederlage mehr zum Zurücknehmen." },
  "reset-not-confirmed": {
    en: "This Loss takes the last Life and ends the Run, so it needs your OK first.",
    de: "Diese Niederlage kostet das letzte Leben und beendet den Run. Dafür braucht es erst dein OK.",
  },
  "reset-not-due": {
    en: "This Loss doesn’t end the Run any more, so nothing was counted. Try it again.",
    de: "Diese Niederlage beendet den Run nicht mehr, deshalb wurde nichts gezählt. Versuch es nochmal.",
  },
  "out-of-order": {
    en: "This Gauntlet is played In order: only the topmost Open Challenge can be played.",
    de: "Dieser Gauntlet wird der Reihe nach gespielt: Nur die oberste offene Challenge ist spielbar.",
  },
  "pinned-in-order": {
    en: "Nothing is Pinned in a Gauntlet played In order.",
    de: "In einem Gauntlet, der der Reihe nach gespielt wird, ist nichts angepinnt.",
  },
  "order-locked": {
    en: "The order is locked until the Reset.",
    de: "Die Reihenfolge ist fest bis zum Reset.",
  },
  "not-alone-since": {
    en: "Your timers have changed in the meantime, so nothing was paused.",
    de: "Deine Timer haben sich inzwischen geändert, also wurde nichts pausiert.",
  },
  "cannot-give-up": {
    en: "Only a Running or Paused Winnie can be given up.",
    de: "Nur eine laufende oder pausierte Winnie kann aufgegeben werden.",
  },
  "not-given-up": { en: "That Winnie isn’t given up.", de: "Diese Winnie ist nicht aufgegeben." },
  "winnie-given-up": {
    en: "This Winnie is given up: pick it up again to change it.",
    de: "Diese Winnie ist aufgegeben: Mach mit ihr weiter, um sie zu ändern.",
  },
  "team-full": { en: "A Winnie can have 12 Players.", de: "Eine Winnie kann 12 Spieler haben." },
  "no-players": {
    en: "This Winnie has no Players yet: add them on the Bench first.",
    de: "Diese Winnie hat noch keine Spieler: Füge sie zuerst auf der Bank hinzu.",
  },
  "challenge-won": {
    en: "That Challenge is Won: only Open Challenges take Players.",
    de: "Diese Challenge ist gewonnen: Nur offene Challenges nehmen Spieler.",
  },
  "no-discord-webhook": {
    en: "This Winnie has no webhook saved. Save one first.",
    de: "Diese Winnie hat keinen gespeicherten Webhook. Speichere zuerst einen.",
  },
  "no-challenges": { en: "That Winnie has no Challenges to copy.", de: "Diese Winnie hat keine Challenges zum Kopieren." },
  "winnie-not-empty": {
    en: "This Winnie has Challenges already, so a Surprise can’t fill it.",
    de: "Diese Winnie hat schon Challenges, also kann keine Überraschung sie füllen.",
  },
  "no-avatar-upload": {
    en: "You have no uploaded picture to choose.",
    de: "Du hast kein hochgeladenes Bild, das du wählen könntest.",
  },
  "avatar-too-large": { en: "That picture is too big to save.", de: "Das Bild ist zu groß zum Speichern." },
  "avatar-not-a-picture": {
    en: "That’s not a picture Winnies can take. Use a JPEG, PNG, WebP or GIF.",
    de: "Das ist kein Bild, das Winnies annehmen kann. Nimm ein JPEG, PNG, WebP oder GIF.",
  },
  "invalid": GENERAL,
  "order-mismatch": {
    en: "Order must list every Challenge exactly once.",
    de: "Die Reihenfolge muss jede Challenge genau einmal enthalten.",
  },
  "winnie-quota": { en: "You can create 10 Winnies per day.", de: "Du kannst 10 Winnies pro Tag erstellen." },
  "challenge-quota": { en: "You can add 200 Challenges per day.", de: "Du kannst 200 Challenges pro Tag hinzufügen." },
  "avatar-quota": {
    en: "You’ve uploaded 3 pictures today. Try again tomorrow.",
    de: "Du hast heute schon 3 Bilder hochgeladen. Versuch es morgen wieder.",
  },
  "winnie-full": { en: "A Winnie can hold 50 Challenges.", de: "In eine Winnie passen 50 Challenges." },
  "winnie-not-created": { en: "The Winnie could not be created.", de: "Die Winnie konnte nicht erstellt werden." },
  "winnie-not-copied": { en: "The Winnie could not be copied.", de: "Die Winnie konnte nicht kopiert werden." },
  "challenge-not-created": { en: "The Challenge could not be created.", de: "Die Challenge konnte nicht erstellt werden." },
  "challenge-not-updated": { en: "The Challenge could not be updated.", de: "Die Challenge konnte nicht geändert werden." },
  "challenge-not-duplicated": {
    en: "The Challenge could not be duplicated.",
    de: "Die Challenge konnte nicht dupliziert werden.",
  },
  "server-time-unreadable": GENERAL,
  "no-claude-key": {
    en: "Sorting into Genres is off: the server has no key for Claude (ANTHROPIC_API_KEY).",
    de: "Das Sortieren in Genres ist aus: Der Server hat keinen Schlüssel für Claude (ANTHROPIC_API_KEY).",
  },
};

describe("apiErrorMessage", () => {
  it.each(Object.keys(API_ERROR_STATUS) as ApiErrorCode[])("words %s in English and in German", (code) => {
    const error = apiError(code, VALUES[code]);

    expect(apiErrorMessage(error, en)).toBe(SENTENCES[code].en);
    expect(apiErrorMessage(error, de)).toBe(SENTENCES[code].de);
  });

  it("says the general sentence, in the reader's language, for a code it does not know", () => {
    const error = fakeFetchError({
      response: { status: 418 },
      data: {
        statusCode: 418,
        statusMessage: "teapot",
        data: { code: "teapot" },
      },
    });

    expect(apiErrorMessage(error, en)).toBe(GENERAL.en);
    expect(apiErrorMessage(error, de)).toBe(GENERAL.de);
  });

  it("never shows a sentence the answer brought along", () => {
    const error = fakeFetchError({
      response: { status: 500 },
      data: { statusCode: 500, statusMessage: "Server Error", message: "Server Error" },
    });

    expect(apiErrorMessage(error, de)).toBe(GENERAL.de);
  });

  it("says the caller's own sentence where the code has none", () => {
    expect(apiErrorMessage(fakeFetchError({
      response: { status: 500 },
    }), en, "Couldn’t save theme.")).toBe("Couldn’t save theme.");
    expect(apiErrorMessage(apiError("invalid"), en, "Couldn’t save theme.")).toBe("Couldn’t save theme.");
  });

  it("words a known code even when the caller has a sentence of its own", () => {
    expect(apiErrorMessage(apiError("not-signed-in"), de, "Couldn’t save theme.")).toBe("Du bist nicht angemeldet.");
  });

  it("says the change was not saved when the request got no answer for lack of network", () => {
    const error = fakeFetchError({
      cause: new TypeError("Failed to fetch"),
    });

    expect(apiErrorMessage(error, en)).toBe("You appear to be offline, that change was not saved.");
    expect(apiErrorMessage(error, de)).toBe("Du bist anscheinend offline, die Änderung wurde nicht gespeichert.");
  });
});

describe("apiErrorCode", () => {
  it("reads the code of an answer", () => {
    expect(apiErrorCode(apiError("winnie-full", { limit: 50 }))).toBe("winnie-full");
  });

  it("has none for an unknown code, an answer without one, or anything else thrown", () => {
    expect(apiErrorCode(fakeFetchError({
      data: {
        data: { code: "teapot" },
      },
    }))).toBeNull();
    expect(apiErrorCode(fakeFetchError({
      response: { status: 500 },
    }))).toBeNull();
    expect(apiErrorCode(new Error("boom"))).toBeNull();
    expect(apiErrorCode(null)).toBeNull();
  });
});

const FIELD_SENTENCES: Record<FieldErrorCode, { en: string; de: string }> = (() => {
  const invalid = {
    en: "That doesn’t work here. Check it and try again.",
    de: "Das passt hier nicht. Schau nochmal drüber und versuch es erneut.",
  };
  return {
    "invalid": invalid,
    "name-required": { en: "Name is required.", de: "Der Name fehlt." },
    "name-too-long": { en: "Name is too long.", de: "Der Name ist zu lang." },
    "game-required": { en: "Game is required.", de: "Das Spiel fehlt." },
    "game-too-long": { en: "Game is too long.", de: "Das Spiel ist zu lang." },
    "spec-too-long": { en: "Variant is too long.", de: "Die Variante ist zu lang." },
    "note-too-long": { en: "Note is too long.", de: "Die Notiz ist zu lang." },
    "briefing-too-long": { en: "Briefing is too long.", de: "Das Briefing ist zu lang." },
    "target-out-of-range": {
      en: "Use a whole number from 1 to 9999.",
      de: "Nimm eine ganze Zahl von 1 bis 9999.",
    },
    "count-negative": invalid,
    "invalid-id": invalid,
    "invalid-share-link": invalid,
    "nothing-to-update": invalid,
    "nothing-to-reorder": invalid,
    "listed-twice": invalid,
    "webhook-required": { en: "Paste a webhook URL first.", de: "Füg zuerst eine Webhook-URL ein." },
    "webhook-invite": {
      en: "That’s an invite link, not a webhook. In Discord: Edit Channel → Integrations → Webhooks → Copy Webhook URL.",
      de: "Das ist ein Einladungslink, kein Webhook. In Discord: Kanal bearbeiten → Integrationen → Webhooks → Webhook-URL kopieren.",
    },
    "webhook-not-discord": {
      en: "That doesn’t look like a Discord webhook. It starts with https://discord.com/api/webhooks/",
      de: "Das sieht nicht nach einem Discord-Webhook aus. Er beginnt mit https://discord.com/api/webhooks/",
    },
    "webhook-invalid": { en: "This webhook URL isn’t valid.", de: "Diese Webhook-URL ist ungültig." },
    "lives-out-of-range": { en: "From 1 to 99.", de: "Von 1 bis 99." },
    "lives-below-floor": { en: "At least 3: this Run has lost 2.", de: "Mindestens 3: Dieser Run hat 2 verloren." },
    "expected-time-out-of-range": {
      en: "Use a time from 1 minute to 999 hours.",
      de: "Nimm eine Zeit von 1 Minute bis 999 Stunden.",
    },
    "genres-out-of-range": { en: "Pick one to three Genres.", de: "Wähl ein bis drei Genres." },
    "description-required": { en: "Description is required.", de: "Die Beschreibung fehlt." },
    "description-too-long": { en: "Description is too long.", de: "Die Beschreibung ist zu lang." },
  };
})();

/** The values a field's code is worded with where it has some of its own: the floor of the Lives (spec #698). */
const FIELD_VALUES: Partial<Record<FieldErrorCode, Record<string, unknown>>> = {
  "lives-below-floor": { min: 3, lost: 2 },
};

describe("fieldErrorMessage", () => {
  it.each(FIELD_ERROR_CODES)("words %s in English and in German", (code) => {
    expect(fieldErrorMessage(code, en, FIELD_VALUES[code])).toBe(FIELD_SENTENCES[code].en);
    expect(fieldErrorMessage(code, de, FIELD_VALUES[code])).toBe(FIELD_SENTENCES[code].de);
  });

  it("words anything that is not a code as an invalid field, never as it came", () => {
    expect(fieldErrorMessage("Invalid input: expected string, received undefined", de)).toBe(FIELD_SENTENCES.invalid.de);
  });
});

describe("serverFieldError", () => {
  it("words the first code the answer has for the field", () => {
    const error = apiError("invalid", {
      fieldErrors: {
        name: ["name-too-long", "invalid"],
      },
    });

    expect(serverFieldError(error, "name", en)).toBe("Name is too long.");
    expect(serverFieldError(error, "name", de)).toBe("Der Name ist zu lang.");
  });

  it("has nothing for a field the answer does not name", () => {
    expect(serverFieldError(apiError("invalid", {
      fieldErrors: {
        game: ["game-required"],
      },
    }), "name", en)).toBeNull();
    expect(serverFieldError(apiError("winnie-full", { limit: 50 }), "name", en)).toBeNull();
    expect(serverFieldError(null, "name", en)).toBeNull();
  });
});
