import type { Browser } from "@playwright/test";
import type { ChallengeRow } from "../../support/rows";
import { signInAsAdmin, signInAsOwner } from "../../support/owner";
import { ownerRequest } from "../../support/owner-api";

// The Catalog a Surprise draws from (spec #655, #714): Approved Variants of Approved Games that have an Expected
// time. Another Owner plays them, and an Admin approves them and gives each an Expected time, through the API, as the
// Surprise's API tests seed theirs (`tests/api/surprise.test.ts`). The Catalog is one for the whole run, so each test
// makes Games of its own, by a word in their names.

/**
 * Puts Games into the Catalog that a Surprise can draw: each with one Approved Variant of an hour, and the Genres
 * taken in turn, one each, so the Surprise offers them (#858).
 * @param browser the test's browser, for the other Owner's and the Admin's contexts
 * @param clientAddress the test's client address header
 * @param games the Games' names, each made the test's own
 * @param genres the Genres' keys the Games take in turn; none unless given
 * @returns the Games' names as they went in
 */
export async function seedSurpriseCatalog(browser: Browser, clientAddress: Record<string, string>, games: string[], genres: readonly string[] = []): Promise<string[]> {
  const player = await signInAsOwner("surprisekitty");
  const admin = await signInAsAdmin("Surprise Admin");
  const playing = await browser.newContext({ extraHTTPHeaders: clientAddress });
  const reviewing = await browser.newContext({ extraHTTPHeaders: clientAddress });
  try {
    await playing.addCookies(player.cookies);
    await reviewing.addCookies(admin.cookies);
    const winnie = await ownerRequest<{ id: string }>(playing.request, "POST", "/api/winnies", { name: "Played before" });
    for (const [index, game] of games.entries()) {
      const played = await ownerRequest<ChallengeRow>(playing.request, "POST", `/api/winnies/${winnie.id}/challenges`, { game, spec: "Any%" });
      await ownerRequest(reviewing.request, "PATCH", `/api/admin/catalog/win-conditions/${played.winConditionId}`, { review: "approved" });
      const timed = await reviewing.request.put(`/api/admin/catalog/win-conditions/${played.winConditionId}/expected-time`, {
        data: { seconds: 3600 },
      });
      if (!timed.ok())
        throw new Error(`The Expected time answered ${timed.status()}: ${await timed.text()}`);
      if (genres.length === 0)
        continue;
      const sorted = await reviewing.request.put(`/api/admin/catalog/games/${played.gameId}/genres`, {
        data: {
          genres: [genres[index % genres.length]],
        },
      });
      if (!sorted.ok())
        throw new Error(`The Genres answered ${sorted.status()}: ${await sorted.text()}`);
    }
    return games;
  }
  finally {
    await playing.close();
    await reviewing.close();
  }
}
