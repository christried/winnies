import type { CreateWinnieFormDeps } from "./create-winnie-form";
import type { SurpriseForm } from "./surprise-form";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { apiError, fakeFetchError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { createWinnieForm } from "./create-winnie-form";
import { surpriseForm } from "./surprise-form";

// The Create Winnie form behind the modal (#398), which the welcome opens with its name (#793): what an Owner sees after a submit. The request
// is the test's own; the server's answers are the shapes `/api/winnies` sends (`shared/types/quota.ts`, `throwValidationError`).

const NOW = Date.parse("2026-12-02T10:00:00.000Z");

interface Row { id: string; name: string }

/**
 * A failed `$fetch`: ofetch puts the response body on `data`.
 * @param status the HTTP status
 * @param body the response body the server sent
 * @returns what `$fetch` throws
 */
function fetchError(status: number, body: unknown) {
  return fakeFetchError({
    response: { status },
    data: body,
  });
}

function form(
  create: CreateWinnieFormDeps<Row>["create"],
  language: "en" | "de" = "en",
  testWebhook?: CreateWinnieFormDeps<Row>["testWebhook"],
  surprise?: SurpriseForm,
) {
  const onCreated = vi.fn();
  const f = createWinnieForm<Row>({
    create,
    testWebhook,
    surprise,
    onCreated,
    now: () => NOW,
    failureMessage: thrown => (thrown as { data?: { message?: string } }).data?.message ?? "Something went wrong.",
    t: translatorFor(language),
  });
  return { f, onCreated };
}

/** What a new Winnie's settings hold of the Game Mode until the Owner picks another (spec #698). */
const STANDARD = {
  gameMode: "standard",
  lives: 1,
  livesPerChallenge: false,
  inOrder: false,
} as const;

describe("createWinnieForm", () => {
  it("sends the trimmed name and hands on what the server created", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const { f, onCreated } = form(create);

    f.name.value = "  Kitty vs. the world ";
    expect(await f.submit()).toBe(true);

    expect(create).toHaveBeenCalledWith("Kitty vs. the world", {
      trackLosses: false,
      playersOn: false,
      severalAtOnce: false,
      ...STANDARD,
    }, null, null);
    expect(onCreated).toHaveBeenCalledWith({ id: "w1", name: "Kitty vs. the world" });
    expect(f.pending.value).toBe(false);
  });

  it("sends the Winnie settings set in Create Winnie with the name", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const { f } = form(create);

    f.name.value = "Kitty";
    f.changeSettings({ trackLosses: true });
    f.changeSettings({ playersOn: true });
    f.changeSettings({ severalAtOnce: true });
    expect(f.settings.value).toEqual({
      trackLosses: true,
      playersOn: true,
      severalAtOnce: true,
      ...STANDARD,
    });
    await f.submit();

    expect(create).toHaveBeenCalledWith("Kitty", {
      trackLosses: true,
      playersOn: true,
      severalAtOnce: true,
      ...STANDARD,
    }, null, null);
  });

  it("sends the Game Mode, a Gauntlet's Lives and In order picked in Create Winnie with the name", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const { f } = form(create);

    f.name.value = "Kitty";
    f.changeSettings({ gameMode: "gauntlet" });
    f.changeSettings({ lives: 3, livesPerChallenge: true });
    f.changeSettings({ inOrder: true });
    await f.submit();

    expect(create).toHaveBeenCalledWith("Kitty", expect.objectContaining({
      gameMode: "gauntlet",
      lives: 3,
      livesPerChallenge: true,
      inOrder: true,
    }), null, null);
  });

  it("creates nothing while a setting holds what it cannot take, the Lives field's number out of bounds", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const { f } = form(create);

    f.name.value = "Kitty";
    f.settingsHeld.value = true;
    expect(await f.submit()).toBe(false);
    expect(create).not.toHaveBeenCalled();

    f.settingsHeld.value = false;
    expect(await f.submit()).toBe(true);
  });

  it("sends the Discord notifications kept in Create Winnie with the name, and none once the form is reset (#623)", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const { f } = form(create);
    const webhook = "https://discord.com/api/webhooks/118912345678901234/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-Xk3Q";

    f.name.value = "Kitty";
    await f.discord.save(webhook);
    await f.discord.changeSwitches({ notifyComplete: true });
    await f.discord.changeSwitches({ notifyGiveUp: true });
    await f.submit();

    expect(create).toHaveBeenCalledWith("Kitty", {
      trackLosses: false,
      playersOn: false,
      severalAtOnce: false,
      ...STANDARD,
    }, {
      webhook,
      notifyWon: false,
      notifyComplete: true,
      notifyLoss: false,
      notifyGiveUp: true,
      notifyReset: false,
    }, null);
    f.reset();
    expect(f.discord.summary.value).toBeNull();
    f.name.value = "Again";
    await f.submit();
    expect(create).toHaveBeenLastCalledWith("Again", {
      trackLosses: false,
      playersOn: false,
      severalAtOnce: false,
      ...STANDARD,
    }, null, null);
  });

  it("sends the test message with the name typed so far, and none while the name is empty or too long (#633)", async () => {
    const testWebhook = vi.fn(async () => ({
      delivery: { delivered: true as const },
    }));
    const { f } = form(vi.fn(), "en", testWebhook);
    const webhook = "https://discord.com/api/webhooks/118912345678901234/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-Xk3Q";
    await f.discord.save(webhook);

    f.input("  Kitty  ");
    await f.discord.sendTest();
    f.input("   ");
    await f.discord.sendTest();
    f.input("x".repeat(31));
    await f.discord.sendTest();

    expect(testWebhook.mock.calls).toEqual([
      [webhook, "Kitty"],
      [webhook, null],
      [webhook, null],
    ]);
  });

  it("is busy while the request runs and ignores a second submit", async () => {
    let finish!: (row: Row) => void;
    const create = vi.fn(() => new Promise<Row>((resolve) => {
      finish = resolve;
    }));
    const { f } = form(create);

    f.name.value = "Kitty";
    const first = f.submit();
    expect(f.pending.value).toBe(true);
    expect(await f.submit()).toBe(false);
    expect(create).toHaveBeenCalledTimes(1);

    finish({ id: "w1", name: "Kitty" });
    expect(await first).toBe(true);
    expect(f.pending.value).toBe(false);
  });

  it("refuses an empty name without a request, and counts each refusal so the field shakes every time", async () => {
    const create = vi.fn();
    const { f } = form(create);

    expect(await f.submit()).toBe(false);
    expect(f.error.value).toBe("Give your Winnie a name.");
    expect(f.refusals.value).toBe(1);

    await f.submit();
    expect(f.refusals.value).toBe(2);
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a name past the limit, and lets the next edit take the message away", async () => {
    const { f } = form(vi.fn());

    f.name.value = "Kitty vs. the world: Soulsborne edition";
    await f.submit();
    expect(f.error.value).toBe("Keep it to 30 characters. This one has 39.");

    f.input("Kitty vs. the world");
    expect(f.name.value).toBe("Kitty vs. the world");
    expect(f.error.value).toBeUndefined();
  });

  it("replaces the form with the Quota, its wait worded once from retryAt", async () => {
    const retryAt = new Date(NOW + (3 * 60 + 11) * 60_000 + 20_000).toISOString();
    const { f, onCreated } = form(async () => {
      throw apiError("winnie-quota", {
        limit: 10,
        left: 0,
        asked: 1,
        retryAt,
      });
    });

    f.name.value = "Kitty";
    expect(await f.submit()).toBe(false);

    expect(f.quota.value).toEqual({ message: "You can create 10 Winnies per day.", retry: "Try again in 3 h 12 min." });
    expect(f.error.value).toBeUndefined();
    expect(f.formError.value).toBeUndefined();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("words the Quota and its wait in German for a German reader", async () => {
    const retryAt = new Date(NOW + (3 * 60 + 12) * 60_000).toISOString();
    const { f } = form(async () => {
      throw apiError("winnie-quota", {
        limit: 10,
        left: 0,
        asked: 1,
        retryAt,
      });
    }, "de");

    f.name.value = "Kitty";
    await f.submit();

    expect(f.quota.value).toEqual({
      message: "Du kannst 10 Winnies pro Tag erstellen.",
      retry: "Versuch es in 3 Std. 12 Min. nochmal.",
    });
  });

  it("words the code the server refused the name with on the field", async () => {
    const { f } = form(async () => {
      throw apiError("invalid", {
        fieldErrors: {
          name: ["name-required"],
        },
      });
    });

    f.name.value = "Kitty";
    await f.submit();

    expect(f.error.value).toBe("Name is required.");
    expect(f.refusals.value).toBe(1);
  });

  it("says any other failure under the form and keeps the name", async () => {
    const { f } = form(async () => {
      throw fetchError(500, { statusCode: 500, message: "Server Error" });
    });

    f.name.value = "Kitty";
    await f.submit();

    expect(f.formError.value).toBe("Server Error");
    expect(f.name.value).toBe("Kitty");
    expect(f.quota.value).toBeNull();
  });

  it("starts over empty on reset", async () => {
    const { f } = form(async () => {
      throw fetchError(500, { statusCode: 500, message: "Server Error" });
    });
    f.name.value = "Kitty";
    await f.submit();
    f.name.value = "";
    await f.submit();
    f.changeSettings({ trackLosses: true });

    f.reset();

    expect([
      f.name.value,
      f.error.value,
      f.formError.value,
      f.quota.value,
      f.settings.value,
    ]).toEqual([
      "",
      undefined,
      undefined,
      null,
      {
        trackLosses: false,
        playersOn: false,
        severalAtOnce: false,
        ...STANDARD,
      },
    ]);
  });

  it("starts over with the name it is handed, as the welcome opens it (#793), and sends that name as typed", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const { f } = form(create);
    f.name.value = "";
    await f.submit();

    f.reset("Kitty vs. the world");

    expect([f.name.value, f.error.value]).toEqual(["Kitty vs. the world", undefined]);
    expect(await f.submit()).toBe(true);
    expect(create.mock.calls[0]?.[0]).toBe("Kitty vs. the world");

    // An empty name from the welcome opens it empty, and is refused only when the Owner creates.
    f.reset("");
    expect([f.name.value, f.error.value]).toEqual(["", undefined]);
  });

  it("creates from a Surprise's list, named or not, and resets the Surprise with the form (#714)", async () => {
    const create = vi.fn(async (name: string) => ({ id: "w1", name }));
    const surprise = surpriseForm({
      list: ref([]),
      draw: async () => ({
        entries: [
          {
            id: "a1",
            game: "Elden Ring",
            winCondition: "No hits",
            genres: [],
            target: 2,
          },
        ],
        short: false,
      }),
      reroll: async () => ({ entry: null }),
      failureMessage: () => "Something went wrong.",
      t: translatorFor("en"),
    });
    const { f } = form(create, "en", undefined, surprise);
    expect(f.surprise).toBe(surprise);
    surprise.setHours(10);
    await surprise.draw();

    // No name typed: the server names it after the hours.
    expect(await f.submit()).toBe(true);
    expect(create).toHaveBeenLastCalledWith("", expect.anything(), null, {
      hours: 10,
      winConditionIds: ["a1"],
      targets: [2],
    });

    // A name typed goes with it.
    f.name.value = " Kitty ";
    await f.submit();
    expect(create).toHaveBeenLastCalledWith("Kitty", expect.anything(), null, {
      hours: 10,
      winConditionIds: ["a1"],
      targets: [2],
    });

    // A name past the limit is still refused.
    f.name.value = "x".repeat(31);
    expect(await f.submit()).toBe(false);

    // With every Challenge removed, a name is needed again.
    surprise.remove("a1");
    f.name.value = "";
    expect(await f.submit()).toBe(false);
    expect(f.error.value).toBe("Give your Winnie a name.");

    f.reset();
    expect(surprise.drawn.value).toBeNull();
  });
});
