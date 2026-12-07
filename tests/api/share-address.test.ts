import type { SignedInOwner } from "../support/owner";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isShareCode } from "../../shared/utils/share-links";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { copyApiPath, goneSharePath, overlayPath, shareApiPath, sharePath } from "../support/share-address";
import { api } from "./api";
import { createWinnie, winnieWith } from "./helpers";

// A Share Link is a name and a code, and only the code counts (ADR 0009, #610): every Winnie has a code, its address
// is `/s/<name>-<code>` with the Overlay under it, any other name part and every address from before 1.5.0 answer a
// permanent redirect to it, and what leads to no Winnie shows Gone.

const GONE = "This Winnie doesn’t exist (anymore).";
// The Overlay's Gone card, by its mark in the served page.
const OVERLAY_GONE = "data-overlay-gone";

/**
 * Asks for a page as a browser's first request does, without following a redirect.
 * @param path the page's path
 * @returns the answer itself
 */
function page(path: string): Promise<Response> {
  return api(path, { redirect: "manual" });
}

/**
 * Checks that an address answers a permanent redirect.
 * @param from the address asked for
 * @param to where it has to lead, as a path
 */
async function expectMovedForGood(from: string, to: string) {
  const response = await page(from);
  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(to);
}

function rename(owner: SignedInOwner, id: string, name: string): Promise<Response> {
  return api(`/api/winnies/${id}`, {
    as: owner,
    method: "PATCH",
    json: { name },
  });
}

describe("a Winnie's share code", () => {
  it("every new Winnie gets its own code of six characters without look-alikes", async () => {
    const owner = await signInAsOwner();
    const codes: string[] = [];
    for (let i = 0; i < 8; i++)
      codes.push((await createWinnie(owner, `Winnie ${i}`)).shareCode);

    for (const code of codes)
      expect(isShareCode(code)).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("a Copy gets a code of its own, by Duplicate and by Play this myself!", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "Original");

    const duplicate = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST", json: {} })).json();
    const played = await (await api(copyApiPath(winnie), {
      as: owner,
      method: "POST",
      json: { name: "Mine" },
    })).json();

    expect(isShareCode(duplicate.shareCode)).toBe(true);
    expect(isShareCode(played.shareCode)).toBe(true);
    expect(new Set([winnie.shareCode, duplicate.shareCode, played.shareCode]).size).toBe(3);
  });

  it("a rename keeps the code", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Before");

    const renamed = await (await rename(owner, winnie.id, "After")).json();

    expect(renamed.shareCode).toBe(winnie.shareCode);
  });

  it("the migration gives every Winnie from before a code of its own, also when two drew the same", async () => {
    const folder = "server/db/migrations";
    const migration = readdirSync(folder)
      .filter(file => file.endsWith(".sql"))
      .map(file => readFileSync(`${folder}/${file}`, "utf8"))
      .find(sql => sql.includes("ADD COLUMN \"share_code\""));
    expect(migration).toBeDefined();

    // The migration's own statements, on a table of Winnies from before it, in a schema of its own: the app's tables
    // are not touched.
    const { pool } = createTestDb();
    const client = await pool.connect();
    try {
      await client.query("drop schema if exists share_code_migration cascade");
      await client.query("create schema share_code_migration");
      await client.query("set search_path to share_code_migration");
      await client.query("create table winnie (id uuid primary key default gen_random_uuid())");
      await client.query("insert into winnie (id) select gen_random_uuid() from generate_series(1, 300)");

      for (const statement of migration!.split("--> statement-breakpoint")) {
        await client.query(statement);
        // Three Winnies that drew the same code, which chance alone would bring once in many millions of runs.
        if (statement.includes("ADD COLUMN \"share_code\""))
          await client.query("update winnie set share_code = 'aaaaaa' where id in (select id from winnie limit 3)");
      }

      const { rows } = await client.query<{ share_code: string }>("select share_code from winnie");
      expect(rows).toHaveLength(300);
      for (const row of rows)
        expect(isShareCode(row.share_code)).toBe(true);
      expect(new Set(rows.map(row => row.share_code)).size).toBe(300);
    }
    finally {
      await client.query("drop schema if exists share_code_migration cascade");
      client.release();
      await pool.end();
    }
  });
});

describe("a Winnie's address", () => {
  it("the Shared View and the Overlay answer at /s/<name>-<code> and its /overlay", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "Kitty vs the World");
    expect(sharePath(winnie)).toBe(`/s/kitty-vs-the-world-${winnie.shareCode}`);

    const view = await page(sharePath(winnie));
    const overlay = await page(overlayPath(winnie));

    expect(view.status).toBe(200);
    expect(await view.text()).toContain("Kitty vs the World");
    expect(overlay.status).toBe(200);
    expect(await overlay.text()).not.toContain(OVERLAY_GONE);
  });

  it.each([
    ["umlauts and ß spelled out", "Große Bären üben", "grosse-baeren-ueben-"],
    ["accents taken off", "Crème brûlée", "creme-brulee-"],
    ["emoji only: the code alone", "🎮🏆🎉", ""],
    ["Japanese only: the code alone", "ゲームの夜", ""],
  ])("a name with %s answers at its address", async (_what, name, part) => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, name);
    expect(sharePath(winnie)).toBe(`/s/${part}${winnie.shareCode}`);

    expect((await page(sharePath(winnie))).status).toBe(200);
    expect((await page(overlayPath(winnie))).status).toBe(200);
  });

  it("any other name part answers a permanent redirect to the current address, keeping /overlay and the query", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Current name");
    const { shareCode } = winnie;

    await expectMovedForGood(`/s/some-other-name-${shareCode}`, sharePath(winnie));
    await expectMovedForGood(`/s/${shareCode}`, sharePath(winnie));
    await expectMovedForGood(`/s/Current-Name-${shareCode}`, sharePath(winnie));
    await expectMovedForGood(`/s/some-other-name-${shareCode}/overlay`, overlayPath(winnie));
    await expectMovedForGood(`/s/${shareCode}/overlay`, overlayPath(winnie));
    await expectMovedForGood(`/s/some-other-name-${shareCode}?play=1`, `${sharePath(winnie)}?play=1`);
  });

  it("a renamed Winnie's address follows its name, and the address with the old name leads to it", async () => {
    const owner = await signInAsOwner();
    const before = await createWinnie(owner, "First name");
    const old = {
      view: sharePath(before),
      overlay: overlayPath(before),
    };

    const after = await (await rename(owner, before.id, "Second name")).json();

    expect(sharePath(after)).toBe(`/s/second-name-${before.shareCode}`);
    expect((await page(sharePath(after))).status).toBe(200);
    expect((await page(overlayPath(after))).status).toBe(200);
    await expectMovedForGood(old.view, sharePath(after));
    await expectMovedForGood(old.overlay, overlayPath(after));
  });

  it("a name of emoji renamed to words: the code alone leads to the address with the name", async () => {
    const owner = await signInAsOwner();
    const before = await createWinnie(owner, "🎮");

    const after = await (await rename(owner, before.id, "Game night")).json();

    await expectMovedForGood(sharePath(before), `/s/game-night-${before.shareCode}`);
    expect(sharePath(after)).toBe(`/s/game-night-${before.shareCode}`);
  });
});

describe("a Share Link from before 1.5.0", () => {
  it("/shared/<uuid> and its /overlay answer a permanent redirect to the new addresses", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Old link");

    await expectMovedForGood(`/shared/${winnie.shareSlug}`, sharePath(winnie));
    await expectMovedForGood(`/shared/${winnie.shareSlug}/overlay`, overlayPath(winnie));
  });

  it("keeps the query, a trailing slash aside, and reads the UUID in upper case", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Old link");

    await expectMovedForGood(`/shared/${winnie.shareSlug}?play=1`, `${sharePath(winnie)}?play=1`);
    await expectMovedForGood(`/shared/${winnie.shareSlug}/`, sharePath(winnie));
    await expectMovedForGood(`/shared/${winnie.shareSlug.toUpperCase()}/overlay`, overlayPath(winnie));
  });

  it("leads to the address with the Winnie's name of today", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Then");

    const renamed = await (await rename(owner, winnie.id, "Now")).json();

    await expectMovedForGood(`/shared/${winnie.shareSlug}`, sharePath(renamed));
  });

  it("the public share API no longer answers by the UUID", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Old link");

    expect((await api(`/api/share/${winnie.shareSlug}`)).status).toBe(400);
    expect((await api(shareApiPath(winnie))).status).toBe(200);
  });
});

describe("an address that leads to no Winnie shows Gone", () => {
  /**
   * Checks that both surfaces of an address show their Gone, with no redirect.
   * @param view the Shared View's address
   */
  async function expectGone(view: string) {
    const shared = await page(view);
    expect(shared.status).toBe(200);
    expect(await shared.text()).toContain(GONE);

    const overlay = await page(`${view}/overlay`);
    expect(overlay.status).toBe(200);
    expect(await overlay.text()).toContain(OVERLAY_GONE);
  }

  it("an unknown code", async () => {
    await expectGone(goneSharePath());
  });

  it("a segment that ends in no code", async () => {
    await expectGone("/s/kitty-vs-the-world");
  });

  it("an unknown UUID", async () => {
    await expectGone(`/shared/${crypto.randomUUID()}`);
  });

  it("an old address that is no UUID", async () => {
    await expectGone("/shared/kitty");
  });

  it("a deleted Winnie, at its address and at its old one", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Soon gone");
    expect((await page(sharePath(winnie))).status).toBe(200);

    expect((await api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" })).status).toBe(200);

    await expectGone(sharePath(winnie));
    await expectGone(`/shared/${winnie.shareSlug}`);
  });
});
