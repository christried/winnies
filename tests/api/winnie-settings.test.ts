import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { copyApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { createChallenge, createWinnie, expectError, expectValidationError, listWinnies, postWinnie, readWinnie } from "./helpers";

// The Winnie settings (#618, spec #603): Track losses, set with Create and afterwards through the Winnie's update, read
// by its Owner and on its Share Link, and carried by a Copy.

function updateWinnie(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, { as: owner, method: "PATCH", json: body });
}

async function createTracking(owner: SignedInOwner, name = "Losses count"): Promise<{ id: string; shareCode: string }> {
  const created = await postWinnie(owner, { name, trackLosses: true });
  expect(created.status).toBe(200);
  return created.json();
}

describe("creating a Winnie with its settings", () => {
  it("without Track losses, the Winnie does not track Losses", async () => {
    const owner = await signInAsOwner();

    const created = await (await postWinnie(owner, { name: "Plain" })).json();

    expect(created.trackLosses).toBe(false);
    expect((await readWinnie(owner, created.id)).trackLosses).toBe(false);
  });

  it("with Track losses on, the Winnie tracks Losses from the start", async () => {
    const owner = await signInAsOwner();

    const created = await postWinnie(owner, { name: "Losses count", trackLosses: true });

    expect(created.status).toBe(200);
    const winnie = await created.json();
    expect(winnie).toMatchObject({ name: "Losses count", trackLosses: true });
    expect((await readWinnie(owner, winnie.id)).trackLosses).toBe(true);
  });

  it("with Track losses off, the Winnie does not track Losses", async () => {
    const owner = await signInAsOwner();

    const winnie = await (await postWinnie(owner, { name: "Off", trackLosses: false })).json();

    expect((await readWinnie(owner, winnie.id)).trackLosses).toBe(false);
  });

  it("a Track losses that is no switch is refused and creates nothing", async () => {
    const owner = await signInAsOwner();

    const refused = await postWinnie(owner, { name: "Odd", trackLosses: "yes" });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.trackLosses).toHaveLength(1);
    expect(await listWinnies(owner)).toEqual([]);
  });
});

describe("changing Track losses afterwards", () => {
  it("switching Track losses alone turns it on and off, the name stays, and it holds on the next read", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Keep my name");

    const on = await updateWinnie(owner, winnie.id, { trackLosses: true });

    expect(on.status).toBe(200);
    expect(await on.json()).toMatchObject({ id: winnie.id, name: "Keep my name", trackLosses: true });
    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "Keep my name", trackLosses: true });

    const off = await updateWinnie(owner, winnie.id, { trackLosses: false });

    expect(off.status).toBe(200);
    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "Keep my name", trackLosses: false });
  });

  it("a rename leaves Track losses as it is", async () => {
    const owner = await signInAsOwner();
    const winnie = await createTracking(owner);

    expect((await updateWinnie(owner, winnie.id, { name: "New name" })).status).toBe(200);

    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "New name", trackLosses: true });
  });

  it("a name and Track losses together are both stored", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Before");

    expect((await updateWinnie(owner, winnie.id, { name: "After", trackLosses: true })).status).toBe(200);

    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "After", trackLosses: true });
  });

  it("a Track losses that is no switch is refused and changes nothing", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    const refused = await updateWinnie(owner, winnie.id, { trackLosses: 1 });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.trackLosses).toHaveLength(1);
    expect((await readWinnie(owner, winnie.id)).trackLosses).toBe(false);
  });

  it("an invalid name with Track losses refuses both", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Before");

    await expectValidationError(await updateWinnie(owner, winnie.id, { name: "", trackLosses: true }), "name", "name-required");

    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "Before", trackLosses: false });
  });

  it("another Owner is refused and Track losses stays", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await expectError(await updateWinnie(other, winnie.id, { trackLosses: true }), 403, "not-your-winnie");

    expect((await readWinnie(owner, winnie.id)).trackLosses).toBe(false);
  });

  it("signed out is refused and Track losses stays", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await expectError(await updateWinnie(undefined, winnie.id, { trackLosses: true }), 401, "not-signed-in");

    expect((await readWinnie(owner, winnie.id)).trackLosses).toBe(false);
  });
});

describe("the Share Link and Track losses", () => {
  it("the public payload says whether the Winnie tracks Losses, and follows a change", async () => {
    const owner = await signInAsOwner();
    const winnie = await createTracking(owner);

    expect((await (await api(shareApiPath(winnie))).json()).winnie.trackLosses).toBe(true);

    expect((await updateWinnie(owner, winnie.id, { trackLosses: false })).status).toBe(200);

    expect((await (await api(shareApiPath(winnie))).json()).winnie.trackLosses).toBe(false);
  });
});

describe("a Copy carries Track losses", () => {
  it("a Duplicate carries it on", async () => {
    const owner = await signInAsOwner();
    const winnie = await createTracking(owner);

    const response = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });

    expect(response.status).toBe(200);
    const copy = await response.json();
    expect(copy.trackLosses).toBe(true);
    expect((await readWinnie(owner, copy.id)).trackLosses).toBe(true);
  });

  it("a Duplicate carries it off", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    const copy = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" })).json();

    expect(copy.trackLosses).toBe(false);
  });

  it("a Copy by Play this myself! carries it on to the Viewer's Copy", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const winnie = await createTracking(owner);
    await createChallenge(owner, winnie.id, { game: "Hollow Knight" });

    const response = await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My run" },
    });

    expect(response.status).toBe(200);
    const copy = await response.json();
    expect(copy.trackLosses).toBe(true);
    expect((await readWinnie(viewer, copy.id)).trackLosses).toBe(true);
  });

  it("a Copy by Play this myself! carries it off to the Viewer's Copy", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await createChallenge(owner, winnie.id, { game: "Celeste" });

    const copy = await (await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My run" },
    })).json();

    expect(copy.trackLosses).toBe(false);
  });
});
