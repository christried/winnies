import { WORKSPACE_PATH } from "./landing-path";
import { PROFILE_PATH } from "./linked-accounts";

// What's new (GLOSSARY.md, #631, spec #640): the dialog that shows a signed-in Owner each Release they haven't seen.
// It is decided once per page load (`WhatsNew`), and never opens on top of another dialog: Still running? goes first,
// and What's new waits for the next page load. Pure, so a unit test runs it.

/** The two pages What's new opens on: the Workspace, which is `/` signed in, and the Profile. */
const WHATS_NEW_PATHS: readonly string[] = [WORKSPACE_PATH, PROFILE_PATH];

/** What the decision reads of a page load. */
export interface WhatsNewMoment {
  /** An Owner is signed in. */
  signedIn: boolean;
  /** The page's path. */
  path: string;
  /** How many Releases the Owner hasn't seen (`unseenReleases`). */
  unseen: number;
  /** Another dialog is open. */
  otherDialogOpen: boolean;
  /** Another dialog opens on this page load by itself: Still running? on the Workspace. */
  otherDialogDue: boolean;
}

/**
 * Whether What's new opens on this page load.
 * @param moment the page load
 * @returns true for a signed-in Owner on the Workspace or the Profile with an unseen Release, while no other dialog is
 * open or due
 */
export function whatsNewDue(moment: WhatsNewMoment): boolean {
  return moment.signedIn
    && WHATS_NEW_PATHS.includes(moment.path)
    && moment.unseen > 0
    && !moment.otherDialogOpen
    && !moment.otherDialogDue;
}
