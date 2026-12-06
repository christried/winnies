import { describe, expect, it, vi } from "vitest";
import { apiError, fakeFetchError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { editChallengeForm } from "./edit-challenge-form";

// The edit card's form (#419, frames 06b and 06c): what an Owner sees after Save. The request is the test's own; the
// server's answers are the shapes `PATCH /api/challenges/:id` sends (`throwValidationError`).

interface Row { id: string; game: string }

const CUPHEAD = { game: "Cuphead", spec: "Expert, every boss", target: 19 };
const CELESTE = { game: "Celeste", spec: "Farewell, golden strawberry", target: 0 };

function form(challenge = CUPHEAD, save: (body: unknown) => Promise<Row> = async () => ({ id: "c1", game: "x" })) {
  const onSaved = vi.fn();
  const failed = vi.fn();
  const f = editChallengeForm<Row>(challenge, {
    save,
    onSaved,
    failed,
    t: translatorFor("en"),
  });
  return { f, onSaved, failed, save };
}

describe("editChallengeForm", () => {
  it("opens with the Challenge's game, Win Condition and Target, an empty Target for no Counter", () => {
    expect([form().f.game.value, form().f.spec.value, form().f.target.value]).toEqual(["Cuphead", "Expert, every boss", 19]);
    expect(form(CELESTE).f.target.value).toBe("");
  });

  it("sends all three fields in one request, trimmed, and hands on the saved row", async () => {
    const save = vi.fn(async () => ({ id: "c1", game: "Cuphead DLC" }));
    const { f, onSaved } = form(CUPHEAD, save);

    f.input("game", " Cuphead DLC ");
    f.input("spec", " Expert ");
    f.input("target", 6);
    expect(await f.submit()).toBe(true);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ game: "Cuphead DLC", spec: "Expert", target: 6 });
    expect(onSaved).toHaveBeenCalledWith({ id: "c1", game: "Cuphead DLC" });
  });

  it("sends an emptied Target as null, which takes the Counter away", async () => {
    const save = vi.fn(async () => ({ id: "c1", game: "Cuphead" }));
    const { f } = form(CUPHEAD, save);

    f.input("target", "");
    await f.submit();

    expect(save).toHaveBeenCalledWith({ game: "Cuphead", spec: "Expert, every boss", target: null });
  });

  it("gives a Challenge without a Counter one when a Target is typed (Add counter)", async () => {
    const save = vi.fn(async () => ({ id: "c3", game: "Celeste" }));
    const { f } = form(CELESTE, save);

    f.input("target", 5);
    await f.submit();

    expect(save).toHaveBeenCalledWith({ game: "Celeste", spec: "Farewell, golden strawberry", target: 5 });
  });

  it("closes without a request when nothing changed", async () => {
    const { f, save, onSaved } = form(CUPHEAD, vi.fn());

    f.input("game", " Cuphead ");
    expect(await f.submit()).toBe(true);

    expect(save).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("asks for a game in German", async () => {
    const f = editChallengeForm<Row>(CUPHEAD, {
      save: vi.fn(),
      onSaved: vi.fn(),
      failed: vi.fn(),
      t: translatorFor("de"),
    });
    f.input("game", " ");
    await f.submit();
    expect(f.errors.value.game).toBe("Gib ein Spiel ein, um die Challenge zu speichern.");
  });

  it("refuses an empty game without a request, and counts each refusal so Game shakes every time", async () => {
    const { f, save } = form(CUPHEAD, vi.fn());

    f.input("game", "   ");
    expect(await f.submit()).toBe(false);
    expect(f.errors.value.game).toBe("Add a game name to save this Challenge.");
    expect(f.refused.value).toEqual({ field: "game", count: 1 });

    await f.submit();
    expect(f.refused.value).toEqual({ field: "game", count: 2 });
    expect(save).not.toHaveBeenCalled();
  });

  it("refuses a game or Win Condition past 80 characters with the limit's sentence", async () => {
    const { f, save } = form(CUPHEAD, vi.fn());

    f.input("spec", "x".repeat(81));
    expect(await f.submit()).toBe(false);

    expect(f.errors.value.spec).toBe("Keep it to 80 characters. This one has 81.");
    expect(save).not.toHaveBeenCalled();
  });

  it("refuses a Target outside 1 to 9999, and a typed edit takes the message away", async () => {
    const { f, save } = form(CUPHEAD, vi.fn());

    f.input("target", 0);
    expect(await f.submit()).toBe(false);
    expect(f.errors.value.target).toBe("Use a whole number from 1 to 9999.");
    expect(f.refused.value?.field).toBe("target");

    f.input("target", 10);
    expect(f.errors.value.target).toBeUndefined();
    expect(save).not.toHaveBeenCalled();
  });

  it("words the server's code on its field and keeps the typed text", async () => {
    const refusal = apiError("invalid", {
      fieldErrors: {
        game: ["game-too-long"],
      },
    });
    const { f, failed } = form(CUPHEAD, vi.fn(async () => {
      throw refusal;
    }));

    f.input("game", "Cuphead DLC");
    expect(await f.submit()).toBe(false);

    expect(f.errors.value.game).toBe("Game is too long.");
    expect(f.game.value).toBe("Cuphead DLC");
    expect(failed).not.toHaveBeenCalled();
  });

  it("hands any other failure on and keeps the typed text, so the card stays open", async () => {
    const offline = fakeFetchError({
      cause: new TypeError("Failed to fetch"),
    });
    const { f, failed, onSaved } = form(CUPHEAD, vi.fn(async () => {
      throw offline;
    }));

    f.input("spec", "Expert, no parry");
    expect(await f.submit()).toBe(false);

    expect(failed).toHaveBeenCalledWith(offline);
    expect(onSaved).not.toHaveBeenCalled();
    expect(f.spec.value).toBe("Expert, no parry");
    expect(f.pending.value).toBe(false);
  });

  it("sends once while a save is in flight", async () => {
    let answer: (row: Row) => void = () => {};
    const save = vi.fn(() => new Promise<Row>((resolve) => {
      answer = resolve;
    }));
    const { f } = form(CUPHEAD, save);

    f.input("game", "Cuphead DLC");
    const first = f.submit();
    expect(f.pending.value).toBe(true);
    expect(await f.submit()).toBe(false);
    answer({ id: "c1", game: "Cuphead DLC" });

    expect(await first).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
