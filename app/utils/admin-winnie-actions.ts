import type { AdminChallengeBody } from "./admin-challenge-form";

/**
 * The admin panel's writes on one Winnie (#585), as the Winnie page hands them to its drawing: each resolves once the
 * server took it and throws what `$fetch` throws. The page's send the requests and load the Winnie again; a component test's are
 * its own.
 */
export interface AdminWinnieActions {
  rename: (name: string) => Promise<void>;
  deleteWinnie: () => Promise<void>;
  editChallenge: (challengeId: string, body: AdminChallengeBody) => Promise<void>;
  deleteChallenge: (challengeId: string) => Promise<void>;
}
