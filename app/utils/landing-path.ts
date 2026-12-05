// Where the Landing is for a person (spec #518, #533): a visitor's is the front page, `/`. A signed-in Owner's `/` is
// their Workspace, so their Landing is at `/home`. Every wordmark and every footer's Home link lead there.

/** The Workspace's address, where "My Winnies" leads: `/`, which shows the Winnie that was selected. */
export const WORKSPACE_PATH = "/";

/** The Landing's address for a visitor: the front page, which is the Workspace for a signed-in Owner. */
export const LANDING_FOR_VISITOR = "/";

/** The Landing's address for a signed-in Owner. A visitor who opens it lands on `/`. */
export const LANDING_FOR_OWNER = "/home";

/**
 * The Landing's address for a person.
 * @param owner an Owner is signed in
 * @returns `/home` for an Owner, `/` for a visitor
 */
export function landingPath(owner: boolean): string {
  return owner
    ? LANDING_FOR_OWNER
    : LANDING_FOR_VISITOR;
}
