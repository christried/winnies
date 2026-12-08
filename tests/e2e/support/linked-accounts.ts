import type { SignInProvider } from "../../../shared/utils/sign-in-provider";
import type { SignedInOwner } from "../../support/owner";
import { account } from "../../../server/db/schema";
import { createTestDb } from "../../support/db";

let testDb: ReturnType<typeof createTestDb>["db"] | undefined;

/**
 * Gives an Owner a provider's account, in the test database itself, as a sign-in or a link with that provider leaves
 * it (#615): the round trip through the real Discord or Twitch is nothing a test can take.
 *
 * @param owner the Owner whose account it is
 * @param provider the provider the account is with
 * @param linkedAt when it was linked
 */
export async function giveAccount(owner: Pick<SignedInOwner, "user">, provider: SignInProvider, linkedAt: Date): Promise<void> {
  testDb ??= createTestDb().db;
  await testDb.insert(account).values({
    // A provider's id of an account is digits; this one no other test has.
    accountId: BigInt(`0x${crypto.randomUUID().replaceAll("-", "").slice(0, 15)}`).toString(),
    providerId: provider,
    userId: owner.user.id,
    createdAt: linkedAt,
    updatedAt: linkedAt,
  });
}
