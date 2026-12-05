import { describe, expect, it, vi } from "vitest";
import { deferred } from "../../tests/support/deferred";
import { optimisticWrite } from "./optimistic-write";

// The mechanics of an optimistic write (spec #517): the change shows before the request resolves, the server's answer
// is taken on success, and a rejection puts back exactly what the change touched and reports once.

interface Row { id: string; game: string; pinned: boolean; count: number }
interface Run { id: string; name: string; challenges: Row[] }

function run(): Run {
  return {
    id: "w",
    name: "Souls run",
    challenges: [
      {
        id: "a",
        game: "Celeste",
        pinned: false,
        count: 0,
      },
      {
        id: "b",
        game: "Hades",
        pinned: false,
        count: 0,
      },
    ],
  };
}

describe("optimisticWrite", () => {
  it("shows the change before the request resolves, then hands the server's answer to commit", async () => {
    const winnie = run();
    const request = deferred<Row>();
    const commit = vi.fn((row: Row) => {
      winnie.challenges[0] = row;
    });
    const failed = vi.fn();

    const written = optimisticWrite(() => winnie, {
      apply: (w) => {
        w.challenges[0]!.pinned = true;
      },
      request: () => request.promise,
      commit,
      failed,
    });

    expect(winnie.challenges[0]!.pinned).toBe(true);
    expect(commit).not.toHaveBeenCalled();

    request.resolve({
      id: "a",
      game: "Celeste",
      pinned: true,
      count: 9,
    });

    expect(await written).toBe(true);
    expect(winnie.challenges[0]).toEqual({
      id: "a",
      game: "Celeste",
      pinned: true,
      count: 9,
    });
    expect(failed).not.toHaveBeenCalled();
  });

  it("puts back exactly what the change touched when the request fails, and reports the error once", async () => {
    const winnie = run();
    const request = deferred<never>();
    const failed = vi.fn();
    const refused = new Error("refused");

    const written = optimisticWrite(() => winnie, {
      apply: (w) => {
        w.name = "Renamed";
        w.challenges[0]!.pinned = true;
        w.challenges[0]!.count = 3;
      },
      request: () => request.promise,
      failed,
    });
    request.reject(refused);

    expect(await written).toBe(false);
    expect(winnie).toEqual(run());
    expect(failed).toHaveBeenCalledExactlyOnceWith(refused);
  });

  it("leaves what another change did meanwhile, also on the same Challenge", async () => {
    const winnie = run();
    const request = deferred<never>();

    const written = optimisticWrite(() => winnie, {
      apply: (w) => {
        w.challenges[0]!.pinned = true;
      },
      request: () => request.promise,
      failed: () => {},
    });
    // The server's rows of another write arrive as new objects.
    winnie.challenges[0] = { ...winnie.challenges[0]!, count: 4 };
    winnie.challenges[1] = { ...winnie.challenges[1]!, game: "Hades II" };
    request.reject(new Error("refused"));
    await written;

    expect(winnie.challenges).toEqual([
      {
        id: "a",
        game: "Celeste",
        pinned: false,
        count: 4,
      },
      {
        id: "b",
        game: "Hades II",
        pinned: false,
        count: 0,
      },
    ]);
  });

  it("puts a Challenge the change removed back at its place", async () => {
    const winnie = run();

    await optimisticWrite(() => winnie, {
      apply: (w) => {
        w.challenges = w.challenges.filter(c => c.id !== "a");
      },
      request: () => Promise.reject(new Error("refused")),
      failed: () => {},
    });

    expect(winnie).toEqual(run());
  });

  it("neither commits to nor restores another Winnie the Owner switched to meanwhile", async () => {
    let current = run();
    const other: Run = { id: "other", name: "Other", challenges: [] };
    const win = deferred<Row>();
    const lose = deferred<never>();
    const commit = vi.fn();
    const failed = vi.fn();

    const won = optimisticWrite(() => current, {
      apply: w => void (w.name = "A"),
      request: () => win.promise,
      commit,
      failed,
    });
    const lost = optimisticWrite(() => current, {
      apply: w => void (w.name = "B"),
      request: () => lose.promise,
      commit,
      failed,
    });
    current = other;
    win.resolve({
      id: "a",
      game: "Celeste",
      pinned: true,
      count: 0,
    });
    lose.reject(new Error("refused"));

    expect(await won).toBe(true);
    expect(await lost).toBe(false);
    expect(commit).not.toHaveBeenCalled();
    expect(other).toEqual({ id: "other", name: "Other", challenges: [] });
    expect(failed).toHaveBeenCalledTimes(1);
  });

  it("writes nothing without a Winnie", async () => {
    const request = vi.fn();

    expect(await optimisticWrite(() => null, {
      apply: () => {},
      request,
      failed: () => {},
    })).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
});
