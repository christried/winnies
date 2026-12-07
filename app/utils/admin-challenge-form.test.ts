import type { AdminChallenge } from "../../shared/utils/admin-winnie";
import { describe, expect, it, vi } from "vitest";
import { apiError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { adminChallengeForm } from "./admin-challenge-form";

// The admin panel's edit of a Challenge (#585): the Owner's edit card's fields and rules, and Won. The request is the
// test's own; the server's answers are the shapes `PATCH /api/admin/challenges/:id` sends.

const HADES: AdminChallenge = {
  id: "00000000-0000-4000-8000-0000000000c1",
  game: "Hades",
  spec: "Heat 8",
  note: null,
  count: 2,
  target: 5,
  won: false,
};

function form(challenge: AdminChallenge = HADES, save = vi.fn(async (_body: unknown) => {})) {
  const failed = vi.fn();
  const f = adminChallengeForm(challenge, {
    save,
    failed,
    t: translatorFor("en"),
  });
  return { f, save, failed };
}

describe("adminChallengeForm", () => {
  it("opens with the Challenge's fields and Won, an empty Target for no Counter and an empty Note for none", () => {
    const { f } = form();
    expect([
      f.game.value,
      f.spec.value,
      f.note.value,
      f.target.value,
      f.won.value,
    ]).toEqual(["Hades", "Heat 8", "", 5, false]);
    expect(form({ ...HADES, target: 0, won: true }).f.target.value).toBe("");
    expect(form({ ...HADES, target: 0, won: true }).f.won.value).toBe(true);
  });

  it("sends the fields trimmed in one request, without Won while it is as it was", async () => {
    const { f, save } = form();

    f.input("game", " Hades II ");
    f.input("note", "  Any weapon  ");
    f.input("target", "");
    expect(await f.submit()).toBe(true);

    expect(save).toHaveBeenCalledExactlyOnceWith({
      game: "Hades II",
      spec: "Heat 8",
      note: "Any weapon",
      target: null,
    });
  });

  it("sends Won once it is changed, with the fields", async () => {
    const { f, save } = form();

    f.won.value = true;
    expect(await f.submit()).toBe(true);

    expect(save).toHaveBeenCalledExactlyOnceWith({
      game: "Hades",
      spec: "Heat 8",
      note: null,
      target: 5,
      won: true,
    });
  });

  it("sends nothing when nothing changed, and may close", async () => {
    const { f, save } = form();

    f.input("game", " Hades ");
    expect(await f.submit()).toBe(true);

    expect(save).not.toHaveBeenCalled();
  });

  it("refuses an empty game, a too long field and a Target out of range before sending", async () => {
    const { f, save } = form();

    f.input("game", " ");
    f.input("note", "N".repeat(201));
    f.input("target", 10_000);
    expect(await f.submit()).toBe(false);

    expect(save).not.toHaveBeenCalled();
    expect(Object.keys(f.errors.value).sort()).toEqual(["game", "note", "target"]);
    expect(f.refused.value?.field).toBe("game");
  });

  it("shows a field the server refused, and hands any other failure on", async () => {
    const refused = form(HADES, vi.fn(async () => {
      throw apiError("invalid", {
        formErrors: [],
        fieldErrors: {
          spec: ["spec-too-long"],
        },
      });
    }));
    refused.f.input("spec", "Heat 9");
    expect(await refused.f.submit()).toBe(false);
    expect(refused.f.errors.value.spec).toBeTruthy();
    expect(refused.failed).not.toHaveBeenCalled();

    const gone = apiError("challenge-not-found");
    const other = form(HADES, vi.fn(async () => {
      throw gone;
    }));
    other.f.input("spec", "Heat 9");
    expect(await other.f.submit()).toBe(false);
    expect(other.failed).toHaveBeenCalledWith(gone);
    expect(other.f.spec.value).toBe("Heat 9");
  });
});
