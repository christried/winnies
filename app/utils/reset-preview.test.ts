import { describe, expect, it } from "vitest";
import { resetPreviewFacts } from "./reset-preview";

// The Reset post's preview in the Discord notifications (spec #698, frame 25j): this Winnie's numbers as if the Reset
// happened now.

const NOW = Date.parse("2026-12-11T20:00:00Z");
const LINK = "https://winnies.example/s/kitty-vs-the-world-x7k2qp";

function challenge(game: string, changes: Record<string, unknown> = {}) {
  return {
    id: game,
    game,
    spec: "",
    status: "todo" as const,
    runningSince: null,
    allPlayers: false,
    ...changes,
  };
}

const WINNIE = {
  name: "Kitty vs. the world",
  runNumber: 4,
  runStartSeconds: 3_600,
  totalAccumulatedSeconds: 9_100,
  totalRunningSince: null,
  playersOn: false,
  players: [],
  assignments: [],
  challenges: [
    challenge("Cuphead", { status: "won" }),
    challenge("Super Mario 64"),
    challenge("Elden Ring", { spec: "Malenia, no summons", status: "active", runningSince: "2026-12-11T19:59:00Z" }),
  ],
};

describe("the Reset post's preview", () => {
  it("names the running Challenge as the one taking the last Life, and the Run's numbers as they stand now", () => {
    expect(resetPreviewFacts(WINNIE, NOW, LINK)).toEqual({
      game: "Elden Ring",
      condition: "Malenia, no summons",
      winnie: "Kitty vs. the world",
      run: 4,
      runSeconds: 5_500,
      wonInRun: 1,
      total: 3,
      totalSeconds: 9_100,
      totalRunning: false,
      link: LINK,
      playedBy: [],
    });
  });

  it("with no Challenge running names the topmost Open one, and a running Total Timer by its time now", () => {
    const facts = resetPreviewFacts({
      ...WINNIE,
      totalRunningSince: "2026-12-11T19:59:00Z",
      challenges: WINNIE.challenges.map(each => ({ ...each, runningSince: null })),
    }, NOW, LINK);

    expect(facts).toMatchObject({
      game: "Super Mario 64",
      runSeconds: 5_560,
      totalSeconds: 9_160,
      totalRunning: true,
    });
  });

  it("names its Players while Players is on, in the order they were put on, or All", () => {
    const team = {
      ...WINNIE,
      playersOn: true,
      players: [
        { id: "c", name: "Chris" },
        { id: "l", name: "Lars" },
      ],
      assignments: [
        { challengeId: "Elden Ring", playerId: "l" },
        { challengeId: "Elden Ring", playerId: "c" },
      ],
    };

    expect(resetPreviewFacts(team, NOW, LINK)?.playedBy).toEqual(["Lars", "Chris"]);
    expect(resetPreviewFacts({ ...team, playersOn: false }, NOW, LINK)?.playedBy).toEqual([]);
    expect(resetPreviewFacts({
      ...team,
      challenges: team.challenges.map(each => each.game === "Elden Ring"
        ? { ...each, allPlayers: true }
        : each),
    }, NOW, LINK)?.playedBy).toBe("all");
  });

  it("has nothing to preview while every Challenge is Won or there is none", () => {
    expect(resetPreviewFacts({
      ...WINNIE,
      challenges: [
        challenge("Cuphead", { status: "won" }),
      ],
    }, NOW, LINK)).toBeNull();
    expect(resetPreviewFacts({ ...WINNIE, challenges: [] }, NOW, LINK)).toBeNull();
  });
});
