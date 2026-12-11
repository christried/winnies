import type { DiscordSettingsDeps, DiscordSummaryRow } from "./discord-settings";
import { describe, expect, it, vi } from "vitest";
import { apiErrorBody, fakeFetchError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { discordPausedWords, discordSettingsForm, discordTestWords, draftDiscord } from "./discord-settings";

// The Discord notifications of the Winnie settings (#623): what the Owner sees after saving, replacing, removing,
// testing and switching. The requests are the test's own; their answers are the shapes the routes send.

const WEBHOOK = "https://discord.com/api/webhooks/118912345678901234/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-Xk3Q";
const OTHER = "https://discord.com/api/webhooks/118912345678901299/ZyXwVuTsRqPoNmLkJiHgFeDcBa9876543210_-Pq7R";
const en = translatorFor("en");

function summary(changes: Partial<DiscordSummaryRow> = {}): DiscordSummaryRow {
  return {
    webhookLastFour: "Xk3Q",
    notifyWon: false,
    notifyComplete: false,
    notifyLoss: false,
    notifyGiveUp: false,
    notifyReset: false,
    pausedAt: null,
    lastAnswer: null,
    ...changes,
  };
}

function form(deps: Partial<DiscordSettingsDeps> = {}, initial: DiscordSummaryRow | null = null) {
  const onChange = vi.fn();
  const f = discordSettingsForm({
    save: async () => summary(),
    remove: async () => {},
    test: async () => ({
      delivery: { delivered: true },
    }),
    setSwitches: async changes => summary(changes),
    onChange,
    failureMessage: () => "Something went wrong.",
    t: en,
    ...deps,
  }, initial);
  return { f, onChange };
}

describe("saving a webhook", () => {
  it("sends the trimmed address and shows the saved webhook", async () => {
    const save = vi.fn(async () => summary());
    const { f, onChange } = form({ save });

    expect(await f.save(`  ${WEBHOOK} `)).toBe(true);

    expect(save).toHaveBeenCalledWith(WEBHOOK);
    expect(f.summary.value).toEqual(summary());
    expect(onChange).toHaveBeenCalledWith(summary());
  });

  it.each([
    ["an invite link", "https://discord.gg/kittyspeedruns", "That’s an invite link, not a webhook. In Discord: Edit Channel → Integrations → Webhooks → Copy Webhook URL."],
    ["another address", "https://example.com/hook", "That doesn’t look like a Discord webhook. It starts with https://discord.com/api/webhooks/"],
    ["nothing", " ", "Paste a webhook URL first."],
  ])("refuses %s on the field without sending it, once more on every try", async (_case, value, message) => {
    const save = vi.fn(async () => summary());
    const { f } = form({ save });

    expect(await f.save(value)).toBe(false);
    await f.save(value);

    expect(save).not.toHaveBeenCalled();
    expect(f.fieldError.value).toBe(message);
    expect(f.refusals.value).toBe(2);
    expect(f.summary.value).toBeNull();
  });

  it("says the server's refusal of the address on the field", async () => {
    const save = vi.fn(async () => {
      throw fakeFetchError({
        response: { status: 422 },
        data: apiErrorBody("invalid", {
          fieldErrors: {
            webhook: ["webhook-not-discord"],
          },
        }),
      });
    });
    const { f } = form({ save });

    expect(await f.save(WEBHOOK)).toBe(false);

    expect(f.fieldError.value).toBe("That doesn’t look like a Discord webhook. It starts with https://discord.com/api/webhooks/");
  });

  it("keeps the current webhook when a replacement fails", async () => {
    const { f, onChange } = form({
      save: async () => Promise.reject(fakeFetchError({})),
    }, summary());

    expect(await f.save(OTHER)).toBe(false);

    expect(f.summary.value).toEqual(summary());
    expect(f.failure.value).toBe("Something went wrong.");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("a new webhook takes the last test's outcome away", async () => {
    const { f } = form({
      save: async () => summary({ webhookLastFour: "Pq7R" }),
    }, summary());
    await f.sendTest();

    await f.save(OTHER);

    expect(f.test.value).toBeNull();
    expect(f.summary.value?.webhookLastFour).toBe("Pq7R");
  });
});

describe("removing a webhook", () => {
  it("leaves no webhook", async () => {
    const { f, onChange } = form({}, summary());

    expect(await f.remove()).toBe(true);

    expect(f.summary.value).toBeNull();
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("keeps it when the request fails", async () => {
    const { f } = form({
      remove: async () => Promise.reject(fakeFetchError({})),
    }, summary());

    expect(await f.remove()).toBe(false);

    expect(f.summary.value).toEqual(summary());
    expect(f.failure.value).toBe("Something went wrong.");
  });
});

describe("the test message", () => {
  it("shows what Discord answered and takes the summary the server sends with it", async () => {
    const delivery = {
      delivered: false as const,
      answer: { status: 404, message: "Unknown Webhook" },
    };
    const { f, onChange } = form({
      test: async () => ({
        delivery,
        discord: summary({ pausedAt: null }),
      }),
    }, summary({ pausedAt: "2026-12-08T10:00:00.000Z" }));

    await f.sendTest();

    expect(f.test.value).toEqual(delivery);
    expect(f.summary.value?.pausedAt).toBeNull();
    expect(onChange).toHaveBeenCalledWith(summary());
  });

  it("is sent only with a webhook", async () => {
    const test = vi.fn(async () => ({
      delivery: { delivered: true as const },
    }));
    const { f } = form({ test });

    await f.sendTest();

    expect(test).not.toHaveBeenCalled();
  });
});

describe("the switches", () => {
  it("show the change at once and keep the server's answer", async () => {
    let answer!: (value: DiscordSummaryRow) => void;
    const { f } = form({
      setSwitches: () => new Promise((resolve) => {
        answer = resolve;
      }),
    }, summary());

    const changed = f.changeSwitches({ notifyWon: true });

    expect(f.summary.value?.notifyWon).toBe(true);
    answer(summary({ notifyWon: true }));
    await changed;
    expect(f.summary.value).toEqual(summary({ notifyWon: true }));
  });

  it("go back when the server refuses", async () => {
    const { f } = form({
      setSwitches: async () => Promise.reject(fakeFetchError({})),
    }, summary());

    await f.changeSwitches({ notifyComplete: true });

    expect(f.summary.value?.notifyComplete).toBe(false);
    expect(f.failure.value).toBe("Something went wrong.");
  });
});

describe("the Create Winnie dialog's keeping", () => {
  it("keeps a checked webhook and its switches for Create, and shows only its last four characters", async () => {
    const kept = draftDiscord(async () => ({
      delivery: { delivered: true },
    }));
    const { f } = form(kept.deps);

    await f.save(WEBHOOK);
    await f.changeSwitches({ notifyWon: true });
    await f.changeSwitches({ notifyLoss: true });
    await f.changeSwitches({ notifyGiveUp: true });
    await f.changeSwitches({ notifyReset: true });

    expect(f.summary.value).toEqual(summary({
      notifyWon: true,
      notifyLoss: true,
      notifyGiveUp: true,
      notifyReset: true,
    }));
    expect(kept.draft()).toEqual({
      webhook: WEBHOOK,
      notifyWon: true,
      notifyComplete: false,
      notifyLoss: true,
      notifyGiveUp: true,
      notifyReset: true,
    });
  });

  it("a replacement keeps the switches, and Remove leaves nothing for Create", async () => {
    const kept = draftDiscord(async () => ({
      delivery: { delivered: true },
    }));
    const { f } = form(kept.deps);
    await f.save(WEBHOOK);
    await f.changeSwitches({ notifyComplete: true });

    await f.save(OTHER);

    expect(kept.draft()).toEqual({
      webhook: OTHER,
      notifyWon: false,
      notifyComplete: true,
      notifyLoss: false,
      notifyGiveUp: false,
      notifyReset: false,
    });
    await f.remove();
    expect(kept.draft()).toBeNull();
  });

  it("sends the kept webhook along with the test message", async () => {
    const testAlong = vi.fn(async () => ({
      delivery: { delivered: true as const },
    }));
    const kept = draftDiscord(testAlong);
    const { f } = form(kept.deps);
    await f.save(WEBHOOK);

    await f.sendTest();

    expect(testAlong).toHaveBeenCalledWith(WEBHOOK);
    expect(f.test.value).toEqual({ delivered: true });
  });
});

describe("discordTestWords", () => {
  it.each([
    [
      "Discord took it",
      { delivered: true } as const,
      "en",
      { delivered: true, text: "Test message sent. Go look, Winnies just said hi in your channel." },
    ],
    [
      "a 404 with Discord's message",
      {
        delivered: false,
        answer: { status: 404, message: "Unknown Webhook" },
      } as const,
      "en",
      {
        delivered: false,
        title: "Discord didn’t take the test message.",
        detail: "It answered 404 (Unknown Webhook), so the webhook was probably deleted on Discord’s side. Replace it with a fresh one.",
      },
    ],
    [
      "a 404 without one",
      {
        delivered: false,
        answer: { status: 404, message: null },
      } as const,
      "en",
      {
        delivered: false,
        title: "Discord didn’t take the test message.",
        detail: "It answered 404, so the webhook was probably deleted on Discord’s side. Replace it with a fresh one.",
      },
    ],
    [
      "another status with Discord's message",
      {
        delivered: false,
        answer: { status: 401, message: "Invalid Webhook Token" },
      } as const,
      "en",
      {
        delivered: false,
        title: "Discord didn’t take the test message.",
        detail: "It answered 401 (Invalid Webhook Token).",
      },
    ],
    [
      "another status without one",
      {
        delivered: false,
        answer: { status: 502, message: null },
      } as const,
      "de",
      {
        delivered: false,
        title: "Discord hat die Testnachricht nicht angenommen.",
        detail: "Die Antwort war 502.",
      },
    ],
    [
      "no answer",
      {
        delivered: false,
        answer: { status: null, message: null },
      } as const,
      "de",
      {
        delivered: false,
        title: "Discord hat die Testnachricht nicht angenommen.",
        detail: "Es kam keine Antwort. Versuch es gleich nochmal.",
      },
    ],
  ] as const)("words %s", (_case, delivery, language, words) => {
    expect(discordTestWords(delivery, translatorFor(language))).toEqual(words);
  });
});

describe("discordPausedWords", () => {
  const PAUSED_AT = "2026-12-08T12:20:00.000Z";

  it("says nothing while posting is not paused", () => {
    expect(discordPausedWords(summary(), en, "en", "UTC")).toBeNull();
  });

  it.each([
    [
      "en",
      { status: 404, message: "Unknown Webhook" },
      {
        title: "Notifications are failing",
        since: "The last 10 didn’t reach Discord, so posting is paused since 08/12/26, 12:20.",
        answer: "It answered 404 (Unknown Webhook), so the webhook was probably deleted on Discord’s side. Replace it with a fresh one.",
        resume: "Once you save a new webhook, or Discord takes a test message, posting goes on.",
      },
    ],
    [
      "en",
      { status: 429, message: null },
      expect.objectContaining({ answer: "It answered 429." }),
    ],
    [
      "en",
      { status: null, message: null },
      expect.objectContaining({ answer: "It didn’t answer in time." }),
    ],
    [
      "de",
      { status: 500, message: "Internal Server Error" },
      {
        title: "Benachrichtigungen schlagen fehl",
        since: "Die letzten 10 sind nicht bei Discord angekommen, deshalb ist das Posten seit 08.12.26, 12:20 pausiert.",
        answer: "Die Antwort war 500 (Internal Server Error).",
        resume: "Sobald du einen neuen Webhook speicherst oder Discord eine Testnachricht annimmt, geht das Posten weiter.",
      },
    ],
  ] as const)("says in %s since when it is paused and what Discord last answered", (language, lastAnswer, words) => {
    expect(discordPausedWords(summary({ pausedAt: PAUSED_AT, lastAnswer }), translatorFor(language), language, "UTC")).toEqual(words);
  });

  it("says no answer when none was kept", () => {
    expect(discordPausedWords(summary({ pausedAt: PAUSED_AT }), en, "en", "UTC")?.answer).toBe("It didn’t answer in time.");
  });
});
