import { describe, expect, it, vi } from "vitest";
import { fakeFetchError } from "../../tests/support/fetch-error";
import { addChallengeForm } from "./add-challenge-form";

// The add row's form (#414, frame 03): what an Owner sees after an add. The request is the test's own; the server's
// answers are the shapes `/api/winnies/:id/challenges` sends (`throwValidationError`).

interface Row { id: string; game: string }

/** The clock the Quota's wait is worded by. */
const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);

function form(add: (body: unknown) => Promise<Row> = async () => ({ id: "c1", game: "x" })) {
  const onAdded = vi.fn();
  const failed = vi.fn();
  const f = addChallengeForm<Row>({
    add,
    onAdded,
    failed,
    now: () => NOW,
  });
  return { f, onAdded, failed, add };
}

const ELDEN = "Elden Ring";

/**
 * What `/api/winnies/:id/challenges` throws when the Challenge Quota refuses (`claimChallengeOn`).
 * @param retryAt when one more is left, or null when nothing is counted
 * @returns the error `$fetch` throws
 */
function challengeQuota(retryAt: string | null) {
  const refusal = {
    message: "You can add 200 Challenges per day.",
    reason: "challenge-quota",
    limit: 200,
    left: 0,
    retryAt,
  };
  return fakeFetchError({
    response: { status: 429 },
    data: { statusCode: 429, message: refusal.message, data: refusal },
  });
}

describe("addChallengeForm", () => {
  it("sends the trimmed game and Win Condition without a Counter, hands on the row and clears the row", async () => {
    const add = vi.fn(async () => ({ id: "c1", game: ELDEN }));
    const { f, onAdded } = form(add);

    f.input("game", `  ${ELDEN} `);
    f.input("spec", " Malenia, no summons ");
    expect(await f.submit()).toBe(true);

    expect(add).toHaveBeenCalledWith({ game: ELDEN, spec: "Malenia, no summons" });
    expect(onAdded).toHaveBeenCalledWith({ id: "c1", game: ELDEN });
    expect([
      f.game.value,
      f.spec.value,
      f.counter.value,
      f.target.value,
    ]).toEqual(["", "", false, ""]);
  });

  it("sends the Target when the Counter switch is on, and none when it is off again", async () => {
    const add = vi.fn(async () => ({ id: "c1", game: "Cuphead" }));
    const { f } = form(add);

    f.input("game", "Cuphead");
    f.setCounter(true);
    f.input("target", 19);
    await f.submit();
    expect(add).toHaveBeenLastCalledWith({ game: "Cuphead", spec: "", target: 19 });

    f.input("game", "Cuphead");
    f.setCounter(true);
    f.input("target", 19);
    f.setCounter(false);
    await f.submit();
    expect(add).toHaveBeenLastCalledWith({ game: "Cuphead", spec: "" });
  });

  it("adds without a Counter when the switch is on and the Target is left empty", async () => {
    const add = vi.fn(async () => ({ id: "c1", game: "Celeste" }));
    const { f } = form(add);

    f.input("game", "Celeste");
    f.setCounter(true);
    await f.submit();

    expect(add).toHaveBeenCalledWith({ game: "Celeste", spec: "" });
  });

  it("refuses an empty game without a request, and counts each refusal so Game shakes every time", async () => {
    const { f, add } = form(vi.fn());

    f.input("game", "   ");
    expect(await f.submit()).toBe(false);
    expect(f.errors.value.game).toBe("Type a game first, then add it.");
    expect(f.refused.value).toEqual({ field: "game", count: 1 });

    await f.submit();
    expect(f.refused.value).toEqual({ field: "game", count: 2 });
    expect(add).not.toHaveBeenCalled();
  });

  it("refuses a game or a Win Condition past 80 characters, and an edit takes its message away", async () => {
    const { f, add } = form(vi.fn());

    f.input("game", "g".repeat(81));
    f.input("spec", "s".repeat(90));
    expect(await f.submit()).toBe(false);

    expect(f.errors.value).toEqual({
      game: "Keep it to 80 characters. This one has 81.",
      spec: "Keep it to 80 characters. This one has 90.",
    });
    expect(add).not.toHaveBeenCalled();

    f.input("spec", "s".repeat(80));
    expect(f.errors.value).toEqual({ game: "Keep it to 80 characters. This one has 81." });
  });

  it("takes 80 characters exactly", async () => {
    const add = vi.fn(async () => ({ id: "c1", game: "g" }));
    const { f } = form(add);

    f.input("game", "g".repeat(80));
    f.input("spec", "s".repeat(80));

    expect(await f.submit()).toBe(true);
  });

  it("refuses a Target outside 1 to 9999 or with a fraction", async () => {
    const { f, add } = form(vi.fn());
    f.input("game", "Super Mario 64");
    f.setCounter(true);

    for (const target of [0, 10000, 2.5]) {
      f.input("target", target);
      expect(await f.submit()).toBe(false);
      expect(f.errors.value.target).toBe("Use a whole number from 1 to 9999.");
    }
    expect(add).not.toHaveBeenCalled();
  });

  it("turning the Counter off takes the Target and its message away", async () => {
    const { f } = form(vi.fn());
    f.input("game", "Super Mario 64");
    f.setCounter(true);
    f.input("target", 0);
    await f.submit();

    f.setCounter(false);

    expect(f.target.value).toBe("");
    expect(f.errors.value.target).toBeUndefined();
  });

  it("is busy while the request runs and ignores a second submit", async () => {
    let finish!: (row: Row) => void;
    const add = vi.fn(() => new Promise<Row>((resolve) => {
      finish = resolve;
    }));
    const { f } = form(add);

    f.input("game", "Hades");
    const first = f.submit();
    expect(f.pending.value).toBe(true);
    expect(await f.submit()).toBe(false);
    expect(add).toHaveBeenCalledTimes(1);

    finish({ id: "c1", game: "Hades" });
    expect(await first).toBe(true);
    expect(f.pending.value).toBe(false);
  });

  it("puts the server's field messages on their fields and keeps the text", async () => {
    const { f } = form(async () => {
      throw fakeFetchError({
        response: { status: 422 },
        data: {
          statusCode: 422,
          message: "x",
          data: {
            message: "x",
            fieldErrors: {
              game: ["Game is too long"],
            },
          },
        },
      });
    });

    f.input("game", "Hades");
    expect(await f.submit()).toBe(false);

    expect(f.errors.value).toEqual({ game: "Game is too long" });
    expect(f.refused.value).toEqual({ field: "game", count: 1 });
    expect(f.game.value).toBe("Hades");
  });

  it("hands any other failure on and keeps the text", async () => {
    const thrown = fakeFetchError({
      response: { status: 500 },
      data: { statusCode: 500, message: "Server Error" },
    });
    const { f, failed, onAdded } = form(async () => {
      throw thrown;
    });

    f.input("game", "Hades");
    expect(await f.submit()).toBe(false);

    expect(failed).toHaveBeenCalledWith(thrown);
    expect(onAdded).not.toHaveBeenCalled();
    expect(f.game.value).toBe("Hades");
    expect(f.errors.value).toEqual({});
  });

  it("starts over empty on reset, as on a switch to another Winnie", async () => {
    const { f } = form(vi.fn());
    f.input("game", " ");
    f.input("spec", "Heat 16 clear");
    f.setCounter(true);
    f.input("target", 0);
    await f.submit();

    f.reset();

    expect([
      f.game.value,
      f.spec.value,
      f.counter.value,
      f.target.value,
      f.errors.value,
    ]).toEqual(["", "", false, "", {}]);
  });

  it("words a Challenge Quota refusal with its wait, keeps the text and hands nothing on", async () => {
    // The oldest creation frees up in 3 h 11 min 20 s, which reads as 3 h 12 min.
    const retryAt = new Date(NOW + ((3 * 60 + 11) * 60 + 20) * 1000).toISOString();
    const { f, failed, onAdded } = form(async () => {
      throw challengeQuota(retryAt);
    });

    f.input("game", "Hades");
    f.input("spec", "Heat 16 clear");
    expect(await f.submit()).toBe(false);

    expect(f.quota.value).toBe("You can create 200 Challenges per day. Try again in 3 h 12 min.");
    expect([f.game.value, f.spec.value]).toEqual(["Hades", "Heat 16 clear"]);
    expect(f.errors.value).toEqual({});
    expect(failed).not.toHaveBeenCalled();
    expect(onAdded).not.toHaveBeenCalled();
  });

  it("says only the Quota when the refusal has no wait", async () => {
    const { f } = form(async () => {
      throw challengeQuota(null);
    });
    f.input("game", "Hades");
    await f.submit();
    expect(f.quota.value).toBe("You can create 200 Challenges per day.");
  });

  it("takes the Quota's message away on an edit, a new submit and a reset", async () => {
    let refuse = true;
    const { f } = form(async () => {
      if (refuse)
        throw challengeQuota(null);
      return { id: "c1", game: "Hades" };
    });
    f.input("game", "Hades");
    await f.submit();
    f.input("spec", "Heat 16 clear");
    expect(f.quota.value).toBeNull();

    await f.submit();
    refuse = false;
    expect(await f.submit()).toBe(true);
    expect(f.quota.value).toBeNull();

    refuse = true;
    f.input("game", "Hades");
    await f.submit();
    f.reset();
    expect(f.quota.value).toBeNull();
  });
});
