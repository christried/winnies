import type { TestCookie } from "better-auth/plugins";
import type { Role } from "../../shared/constants";
import { eq } from "drizzle-orm";
import { user } from "../../server/db/schema";
import { createTestDb } from "./db";
import { testAuth } from "./test-auth";

/**
 * An Owner who exists in the test database and holds a session
 */
export interface SignedInOwner {
  user: { id: string; email: string; name: string };
  /** Carries the session cookie, for `fetch` */
  headers: Headers;
  /** The same session as cookies a browser context can take (`context.addCookies`) */
  cookies: TestCookie[];
}

/**
 * Creates a fresh Owner and signs them in, without Discord. The uuid in the id and in the email
 * (unique in the user table) is what keeps two tests' Owners from ever colliding.
 *
 * @param name the Owner's display name, for a test that tells two Owners apart by it
 * @returns the Owner with the session cookie as headers and as cookies
 */
export async function signInAsOwner(name = "Test Owner"): Promise<SignedInOwner> {
  const test = (await testAuth.$context).test;

  const id = crypto.randomUUID();
  const user = test.createUser({ id, email: `owner-${id}@winnies.test`, name });
  await test.saveUser(user);

  return {
    user: { id: user.id, email: user.email, name: user.name },
    headers: await test.getAuthHeaders({ userId: user.id }),
    cookies: await test.getCookies({ userId: user.id }),
  };
}

/**
 * Signs the same Owner in once more, as a second device would: a new session of the same user.
 *
 * @param owner the Owner already signed in
 * @returns the same Owner with a session of its own
 */
export async function signInAgain(owner: SignedInOwner): Promise<SignedInOwner> {
  const test = (await testAuth.$context).test;

  return {
    user: owner.user,
    headers: await test.getAuthHeaders({ userId: owner.user.id }),
    cookies: await test.getCookies({ userId: owner.user.id }),
  };
}

let testDb: ReturnType<typeof createTestDb>["db"] | undefined;

/**
 * Gives an Owner a role, in the test database itself: the way the first Admin is made (README § Running locally), and
 * the only way a test can, since no client can write the role (#584).
 *
 * @param owner the Owner whose role it is
 * @param role the role they get
 */
export async function setRole(owner: Pick<SignedInOwner, "user">, role: Role): Promise<void> {
  testDb ??= createTestDb().db;
  await testDb.update(user).set({ role }).where(eq(user.id, owner.user.id));
}

/**
 * Creates a fresh Owner, makes them an Admin and signs them in.
 *
 * @param name the Admin's display name
 * @returns the Admin with the session cookie as headers and as cookies
 */
export async function signInAsAdmin(name = "Test Admin"): Promise<SignedInOwner> {
  const admin = await signInAsOwner(name);
  await setRole(admin, "admin");
  return admin;
}
