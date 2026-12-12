import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { MAX_BRIEFING_LENGTH, MAX_WINNIES_PER_DAY } from "../../shared/constants";
import { winnieState } from "../../shared/utils/winnie-state";
import { signInAsOwner } from "../support/owner";
import { copyApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import {
  challengeTimerOk,
  createWinnie,
  expectError,
  expectValidationError,
  giveUp,
  MIN_RUN_MS,
  patchChallenge,
  postWinnie,
  readWinnie,
  winnieTimer,
  winnieWith,
} from "./helpers";

// A Winnie's Briefing (#740, spec #763): written by its Owner through the Winnie's update, like a rename, in every
// Winnie state; read with the Winnie by the Workspace and on its Share Link; carried by a Copy.

function writeBriefing(owner: SignedInOwner | undefined, winnieId: string, briefing: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, {
    as: owner,
    method: "PATCH",
    json: { briefing },
  });
}

async function briefingOk(owner: SignedInOwner, winnieId: string, briefing: unknown): Promise<WinnieRow> {
  const response = await writeBriefing(owner, winnieId, briefing);
  expect(response.status).toBe(200);
  return response.json();
}

async function ok(response: Promise<Response>): Promise<void> {
  expect((await response).status).toBe(200);
}

async function briefingOf(owner: SignedInOwner, winnieId: string): Promise<string | null> {
  return (await readWinnie(owner, winnieId)).briefing;
}

describe("writing a Briefing", () => {
  it("a new Winnie has no Briefing", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect(winnie.briefing).toBeNull();
    expect(await briefingOf(owner, winnie.id)).toBeNull();
  });

  it("the Owner saves, changes and empties it, its ends trimmed and its line breaks kept, and the name stays", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Keep my name");

    const saved = await briefingOk(owner, winnie.id, "  Download everything first.\nPlay the tutorial.  ");
    expect(saved).toMatchObject({ id: winnie.id, name: "Keep my name", briefing: "Download everything first.\nPlay the tutorial." });
    expect(await briefingOf(owner, winnie.id)).toBe("Download everything first.\nPlay the tutorial.");

    await briefingOk(owner, winnie.id, "Create an account at https://example.com");
    expect(await briefingOf(owner, winnie.id)).toBe("Create an account at https://example.com");

    expect((await briefingOk(owner, winnie.id, "")).briefing).toBeNull();
    expect(await briefingOf(owner, winnie.id)).toBeNull();

    await briefingOk(owner, winnie.id, "Back again");
    expect((await briefingOk(owner, winnie.id, null)).briefing).toBeNull();
    expect(await briefingOf(owner, winnie.id)).toBeNull();
    expect((await readWinnie(owner, winnie.id)).name).toBe("Keep my name");
  });

  it("a Briefing of only blanks is none", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await briefingOk(owner, winnie.id, "Play the tutorial.");

    await briefingOk(owner, winnie.id, "  \n\t ");

    expect(await briefingOf(owner, winnie.id)).toBeNull();
  });

  it("takes 1000 characters and refuses 1001 with the Briefing's own code, keeping the one before", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await briefingOk(owner, winnie.id, "a".repeat(MAX_BRIEFING_LENGTH));
    expect(await briefingOf(owner, winnie.id)).toBe("a".repeat(1000));

    await expectValidationError(await writeBriefing(owner, winnie.id, "b".repeat(1001)), "briefing", "briefing-too-long");
    expect(await briefingOf(owner, winnie.id)).toBe("a".repeat(1000));
  });

  it("a rename or Track losses leaves the Briefing as it is", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await briefingOk(owner, winnie.id, "Play the tutorial.");

    await ok(api(`/api/winnies/${winnie.id}`, {
      as: owner,
      method: "PATCH",
      json: { name: "Renamed", trackLosses: true },
    }));

    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "Renamed", trackLosses: true, briefing: "Play the tutorial." });
  });

  it("another Owner is refused, and the Briefing stays", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await briefingOk(owner, winnie.id, "Mine");

    await expectError(await writeBriefing(other, winnie.id, "Theirs"), 403, "not-your-winnie");

    expect(await briefingOf(owner, winnie.id)).toBe("Mine");
  });

  it("signed out is refused, and the Briefing stays", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await briefingOk(owner, winnie.id, "Mine");

    await expectError(await writeBriefing(undefined, winnie.id, "Anyone's"), 401, "not-signed-in");

    expect(await briefingOf(owner, winnie.id)).toBe("Mine");
  });
});

describe("a Briefing in every Winnie state", () => {
  /** Writes a Briefing to a Winnie in the given state, and reads it back with its state and Last played unchanged. */
  async function savesIn(owner: SignedInOwner, winnieId: string, state: ReturnType<typeof winnieState>) {
    const before = await readWinnie(owner, winnieId);
    expect(winnieState(before)).toBe(state);

    await briefingOk(owner, winnieId, `Saved while ${state}`);

    const after = await readWinnie(owner, winnieId);
    expect(after.briefing).toBe(`Saved while ${state}`);
    expect(winnieState(after)).toBe(state);
    expect(after.lastPlayedAt).toBe(before.lastPlayedAt);
  }

  it("saves while Not started", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);

    await savesIn(owner, winnie.id, "not-started");
  });

  it("saves while Running", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");

    await savesIn(owner, winnie.id, "running");
  });

  it("saves while Paused", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await sleep(MIN_RUN_MS);
    await ok(winnieTimer(owner, winnie.id, "stop"));

    await savesIn(owner, winnie.id, "paused");
  });

  it("saves while Given up", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await ok(giveUp(owner, winnie.id));

    await savesIn(owner, winnie.id, "given-up");
  });

  it("saves while Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    await ok(patchChallenge(owner, c1.id, { status: "won" }));

    await savesIn(owner, winnie.id, "complete");
  });

  it("takes nothing from the Winnie Quota", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await briefingOk(owner, winnie.id, "One");
    await briefingOk(owner, winnie.id, "Two");
    await briefingOk(owner, winnie.id, null);

    // The one Winnie so far counts once: the rest of the day's Winnies are still there, and not one more
    for (let made = 1; made < MAX_WINNIES_PER_DAY; made++)
      expect((await postWinnie(owner, { name: `Winnie ${made}` })).status).toBe(200);
    expect((await postWinnie(owner, { name: "One too many" })).status).toBe(429);
  });
});

describe("reading a Briefing", () => {
  it("the Owner's list of Winnies carries it", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await briefingOk(owner, winnie.id, "Play the tutorial.");

    const listed: WinnieRow[] = await (await api("/api/winnies", { as: owner })).json();

    expect(listed.find(w => w.id === winnie.id)?.briefing).toBe("Play the tutorial.");
  });

  it("the Shared View's answer carries it, and follows a change and its removal", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect((await (await api(shareApiPath(winnie))).json()).winnie.briefing).toBeNull();

    await briefingOk(owner, winnie.id, "Play the tutorial.");
    expect((await (await api(shareApiPath(winnie))).json()).winnie.briefing).toBe("Play the tutorial.");

    await briefingOk(owner, winnie.id, "");
    expect((await (await api(shareApiPath(winnie))).json()).winnie.briefing).toBeNull();
  });
});

describe("a Copy carries the Briefing", () => {
  it("a Duplicate carries it, and leaves the original's", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    await briefingOk(owner, winnie.id, "Download everything first.\nhttps://example.com");

    const response = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });

    expect(response.status).toBe(200);
    const copy = await response.json();
    expect(copy.briefing).toBe("Download everything first.\nhttps://example.com");
    expect(await briefingOf(owner, copy.id)).toBe("Download everything first.\nhttps://example.com");
    expect(await briefingOf(owner, winnie.id)).toBe("Download everything first.\nhttps://example.com");
  });

  it("a Duplicate of a Winnie without one has none", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);

    const copy = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" })).json();

    expect(copy.briefing).toBeNull();
  });

  it("a Copy by Play this myself! carries it to the Viewer's Copy", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Hollow Knight" },
    ]);
    await briefingOk(owner, winnie.id, "Play the tutorial.");

    const response = await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My run" },
    });

    expect(response.status).toBe(200);
    const copy = await response.json();
    expect(copy.briefing).toBe("Play the tutorial.");
    expect(await briefingOf(viewer, copy.id)).toBe("Play the tutorial.");
  });

  it("a Copy by Play this myself! of a Winnie without one has none", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Hollow Knight" },
    ]);

    const copy = await (await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My run" },
    })).json();

    expect(copy.briefing).toBeNull();
  });
});
