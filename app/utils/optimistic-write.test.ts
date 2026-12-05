import { describe, expect, it, vi } from "vitest";
import { deferred } from "../../tests/support/deferred";
import { optimisticWrites } from "./optimistic-write";

// The mechanics of an optimistic write (spec #517): the change shows before the request resolves, the server's answer
// is taken on success, and a rejection puts back exactly what the change touched and reports once. Writes that are in
// flight together stay apart: a failed one takes back its own change only, from under the later ones.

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

describe("an optimistic write", () => {
  it("shows the change before the request resolves, then hands the server's answer to commit", async () => {
    const winnie = run();
    const request = deferred<Row>();
    const commit = vi.fn((row: Row) => {
      winnie.challenges[0] = row;
    });
    const failed = vi.fn();

    const written = optimisticWrites(() => winnie).write("w", {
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

    const written = optimisticWrites(() => winnie).write("w", {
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

    const written = optimisticWrites(() => winnie).write("w", {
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

    await optimisticWrites(() => winnie).write("w", {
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
    const writes = optimisticWrites(() => current);

    const won = writes.write("w", {
      apply: w => void (w.name = "A"),
      request: () => win.promise,
      commit,
      failed,
    });
    const lost = writes.write("w", {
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

  it("stays bound to its Winnie: on another one it changes nothing, and its failure is still reported", async () => {
    const other: Run = { id: "other", name: "Other", challenges: [] };
    const request = deferred<never>();
    const apply = vi.fn();
    const commit = vi.fn();
    const failed = vi.fn();

    const written = optimisticWrites(() => other).write("w", {
      apply,
      request: () => request.promise,
      commit,
      failed,
    });
    request.reject(new Error("refused"));

    expect(await written).toBe(false);
    expect(apply).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledTimes(1);
  });
});

describe("two writes in flight", () => {
  it("the first fails after the second was taken: the second's change stays", async () => {
    const winnie = run();
    const writes = optimisticWrites(() => winnie);
    const first = deferred<never>();
    const second = deferred<void>();

    const a = writes.write("w", {
      apply: w => void (w.name = "A"),
      request: () => first.promise,
      failed: () => {},
    });
    const b = writes.write("w", {
      apply: w => void (w.name = "B"),
      request: () => second.promise,
      failed: () => {},
    });
    second.resolve();
    await b;
    first.reject(new Error("refused"));
    await a;

    expect(winnie.name).toBe("B");
  });

  it("the first fails while the second waits: only the first's change goes, and a failed second goes back to before both", async () => {
    const winnie = run();
    const writes = optimisticWrites(() => winnie);
    const first = deferred<never>();
    const second = deferred<never>();

    const a = writes.write("w", {
      apply: (w) => {
        w.challenges[0]!.pinned = true;
        w.challenges[0]!.count = 3;
      },
      request: () => first.promise,
      failed: () => {},
    });
    // Sets what the first already set (pinned), and one field over it (count).
    const b = writes.write("w", {
      apply: (w) => {
        w.challenges[0]!.pinned = true;
        w.challenges[0]!.count = 0;
        w.challenges[0]!.game = "Celeste B-Sides";
      },
      request: () => second.promise,
      failed: () => {},
    });
    first.reject(new Error("refused"));
    await a;

    expect(winnie.challenges[0]).toEqual({
      id: "a",
      game: "Celeste B-Sides",
      pinned: true,
      count: 0,
    });

    second.reject(new Error("refused"));
    await b;

    expect(winnie).toEqual(run());
  });

  it("an answer that replaces a row keeps what the other write shows on it, and that one still goes back alone", async () => {
    const winnie = run();
    const writes = optimisticWrites(() => winnie);
    const first = deferred<Row>();
    const second = deferred<never>();
    const commit = (row: Row) => {
      winnie.challenges[0] = row;
    };

    const a = writes.write("w", {
      apply: w => void (w.challenges[0]!.count = 3),
      request: () => first.promise,
      commit,
      failed: () => {},
    });
    const b = writes.write("w", {
      apply: w => void (w.challenges[0]!.pinned = true),
      request: () => second.promise,
      failed: () => {},
    });
    // The server answered the first before it took the second: its row is not Pinned.
    first.resolve({
      id: "a",
      game: "Celeste",
      pinned: false,
      count: 4,
    });
    await a;

    expect(winnie.challenges[0]).toEqual({
      id: "a",
      game: "Celeste",
      pinned: true,
      count: 4,
    });

    second.reject(new Error("refused"));
    await b;

    expect(winnie.challenges[0]).toEqual({
      id: "a",
      game: "Celeste",
      pinned: false,
      count: 4,
    });
  });

  it("a removed Challenge comes back with what a later write that failed first had changed undone", async () => {
    const winnie = run();
    const writes = optimisticWrites(() => winnie);
    const first = deferred<never>();
    const second = deferred<never>();

    const a = writes.write("w", {
      apply: w => void (w.challenges[0]!.pinned = true),
      request: () => first.promise,
      failed: () => {},
    });
    const b = writes.write("w", {
      apply: w => void w.challenges.splice(0, 1),
      request: () => second.promise,
      failed: () => {},
    });
    first.reject(new Error("refused"));
    await a;

    expect(winnie.challenges.map(c => c.id)).toEqual(["b"]);

    second.reject(new Error("refused"));
    await b;

    expect(winnie).toEqual(run());
  });

  it("are laid over a Winnie that was loaded anew, and still go back on it", async () => {
    let current = run();
    const writes = optimisticWrites(() => current);
    const request = deferred<never>();

    const written = writes.write("w", {
      apply: w => void (w.challenges[1]!.pinned = true),
      request: () => request.promise,
      failed: () => {},
    });
    // The server's Winnie from before it took the write.
    current = {
      ...run(),
      name: "Renamed elsewhere",
    };
    writes.relay();

    expect(current.challenges[1]!.pinned).toBe(true);

    request.reject(new Error("refused"));
    await written;

    expect(current).toEqual({
      ...run(),
      name: "Renamed elsewhere",
    });
  });
});
