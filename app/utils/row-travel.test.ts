import type { RowTravelMotion, TravelRow } from "./row-travel";
import { describe, expect, it, vi } from "vitest";
import { groupMoves, travelRows } from "./row-travel";

// The travel of a row whose Group changed (#420): which rows changed Group, and the recipes each one travels with. The
// engine's recipes are tested by R1; a spy stands in for them here, so what is pinned is which recipe each move gets.

function row(id: string, fields: Partial<TravelRow> = {}): TravelRow {
  return {
    id,
    game: `Game ${id}`,
    pinned: false,
    status: "todo",
    ...fields,
  };
}

describe("groupMoves", () => {
  it("finds a row that was Won, with its game", () => {
    const before = [
      row("a"),
      row("b"),
    ];
    const after = [
      row("b"),
      row("a", { status: "won" }),
    ];
    expect(groupMoves(before, after)).toEqual([
      {
        id: "a",
        game: "Game a",
        from: "open",
        to: "won",
      },
    ]);
  });

  it("finds an un-win, a pin and an unpin", () => {
    const before = [
      row("p", { pinned: true }),
      row("o"),
      row("w", { status: "won" }),
    ];
    const after = [
      row("o", { pinned: true }),
      row("p"),
      row("w", { status: "active" }),
    ];
    expect(groupMoves(before, after)).toEqual([
      {
        id: "o",
        game: "Game o",
        from: "open",
        to: "pinned",
      },
      {
        id: "p",
        game: "Game p",
        from: "pinned",
        to: "open",
      },
      {
        id: "w",
        game: "Game w",
        from: "won",
        to: "open",
      },
    ]);
  });

  it("puts a Won Pinned row in the Won Group, so a pin or an unpin of it moves nothing", () => {
    expect(groupMoves([
      row("a", { pinned: true }),
    ], [
      row("a", { pinned: true, status: "won" }),
    ]))
      .toEqual([
        {
          id: "a",
          game: "Game a",
          from: "pinned",
          to: "won",
        },
      ]);
    expect(groupMoves([
      row("a", { status: "won" }),
    ], [
      row("a", { pinned: true, status: "won" }),
    ])).toEqual([]);
  });

  it("is empty for changes that keep every Group: a started timer, a new order, an added or a deleted row", () => {
    expect(groupMoves([
      row("a"),
      row("b"),
    ], [
      row("b", { status: "active" }),
      row("a"),
    ])).toEqual([]);
    expect(groupMoves([
      row("a"),
    ], [
      row("a"),
      row("n", { status: "won" }),
    ])).toEqual([]);
    expect(groupMoves([
      row("a"),
      row("d"),
    ], [
      row("a"),
    ])).toEqual([]);
  });

  it("is empty when another Winnie is shown: no row is in both lists", () => {
    expect(groupMoves([
      row("a"),
    ], [
      row("x", { status: "won" }),
    ])).toEqual([]);
  });
});

type Special = (key: string, el: HTMLElement, dy: number) => boolean | void;

/**
 * A fake row element: its parts are found by their data attribute, as the row draws them.
 * @param name what the element and its parts are called in a failed expectation
 * @returns the element, with its parts under `parts`
 */
function rowEl(name: string) {
  const parts: Record<string, HTMLElement> = {
    "[data-mid]": { name: `${name}-mid` } as unknown as HTMLElement,
    "[data-sticker]": { name: `${name}-sticker` } as unknown as HTMLElement,
    "[data-tape]": { name: `${name}-tape` } as unknown as HTMLElement,
  };
  return {
    name,
    parts,
    querySelector: (selector: string) => parts[selector] ?? null,
  } as unknown as HTMLElement & { parts: Record<string, HTMLElement> };
}

function rig({ resp = true } = {}) {
  const calls: string[] = [];
  const arcs: { el: HTMLElement; dy: number; after?: () => void }[] = [];
  let special: Special | undefined;
  let sc: number | undefined;
  const m = {
    flip: vi.fn((_prev: Map<string, DOMRect>, _els: [string, HTMLElement][], scale?: number, s?: Special) => {
      sc = scale;
      special = s;
    }),
    arc: vi.fn((el: HTMLElement, dy: number, after?: () => void) => {
      calls.push("arc");
      arcs.push({ el, dy, after });
      return null;
    }),
    land: vi.fn((_el: unknown) => {
      calls.push("land");
      return null;
    }),
    sticker: vi.fn((_el: unknown) => {
      calls.push("sticker");
      return null;
    }),
    tape: vi.fn((_el: unknown) => {
      calls.push("tape");
    }),
    on: vi.fn((tier: string) => tier === "resp"
      ? resp
      : true),
  } as unknown as RowTravelMotion;
  const special$ = () => special!;
  return {
    m,
    calls,
    arcs,
    special: special$,
    scale: () => sc,
  };
}

const PREV = new Map<string, DOMRect>();

describe("travelRows", () => {
  it("flips the whole list, with the surface scale", () => {
    const r = rig();
    const els: [string, HTMLElement][] = [
      [
        "a",
        rowEl("a"),
      ],
    ];
    travelRows(r.m, PREV, els, [], 0.8);
    expect(r.m.flip).toHaveBeenCalledWith(PREV, els, 0.8, expect.any(Function));
    travelRows(r.m, PREV, els, []);
    expect(r.scale()).toBe(1);
  });

  it("leaves every row that kept its Group to the plain flip", () => {
    const r = rig();
    travelRows(r.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "open",
        to: "won",
      },
    ]);
    expect(r.special()("b", rowEl("b"), 160)).toBeUndefined();
    expect(r.m.arc).not.toHaveBeenCalled();
  });

  it("sends a Won row through the arc, then lands it and slaps its sticker (R17)", () => {
    const r = rig();
    const el = rowEl("a");
    travelRows(r.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "open",
        to: "won",
      },
    ]);
    expect(r.special()("a", el, 160)).toBe(true);
    expect(r.arcs[0]).toMatchObject({ el, dy: 160 });
    expect(r.m.land).not.toHaveBeenCalled();
    r.arcs[0]!.after!();
    expect(r.calls).toEqual(["arc", "land", "sticker"]);
    expect(r.m.land).toHaveBeenCalledWith(el.parts["[data-mid]"]);
    expect(r.m.sticker).toHaveBeenCalledWith(el.parts["[data-sticker]"]);
  });

  it("lands a Won row at once when it has nowhere to go or the responsive tier is off", () => {
    const still = rig();
    travelRows(still.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "open",
        to: "won",
      },
    ]);
    expect(still.special()("a", rowEl("a"), 1)).toBe(true);
    expect(still.calls).toEqual(["land", "sticker"]);

    const reduced = rig({ resp: false });
    travelRows(reduced.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "open",
        to: "won",
      },
    ]);
    expect(reduced.special()("a", rowEl("a"), 160)).toBe(true);
    expect(reduced.calls).toEqual(["land", "sticker"]);
  });

  it("slides an un-won row back with the plain flip: no arc, no celebration (R18)", () => {
    const r = rig();
    travelRows(r.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "won",
        to: "open",
      },
    ]);
    expect(r.special()("a", rowEl("a"), -160)).toBeUndefined();
    expect(r.calls).toEqual([]);
  });

  it("arcs a pinned row to the top and slaps its tape on (R16)", () => {
    const r = rig();
    const el = rowEl("a");
    travelRows(r.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "open",
        to: "pinned",
      },
    ]);
    expect(r.special()("a", el, -160)).toBe(true);
    expect(r.calls).toEqual(["arc", "tape"]);
    expect(r.m.tape).toHaveBeenCalledWith(el.parts["[data-tape]"]);
  });

  it("arcs an unpinned row down to its place, with no tape", () => {
    const r = rig();
    travelRows(r.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "pinned",
        to: "open",
      },
    ]);
    expect(r.special()("a", rowEl("a"), 160)).toBe(true);
    expect(r.calls).toEqual(["arc"]);
  });

  it("tapes a pinned row that stays where it is, and leaves its place to the plain flip", () => {
    const r = rig();
    travelRows(r.m, PREV, [], [
      {
        id: "a",
        game: "A",
        from: "open",
        to: "pinned",
      },
    ]);
    expect(r.special()("a", rowEl("a"), 0)).toBeUndefined();
    expect(r.calls).toEqual(["tape"]);
  });
});
