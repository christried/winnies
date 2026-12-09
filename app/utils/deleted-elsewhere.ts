import type { MessageKey } from "./translate";

// Deleted on another device (#669, spec #165 "Deleted elsewhere"): what the live Workspace's toast says when a poll's
// answer lacks what this device has open.

/** An open edit card or Challenge menu whose Challenge is gone: it closes with this toast. */
export const CHALLENGE_DELETED_ELSEWHERE: MessageKey = "workspace.elsewhere.challengeDeleted";

/** The open Winnie is gone: the Workspace moves on as after its own Delete Winnie, with this toast. */
export const WINNIE_DELETED_ELSEWHERE: MessageKey = "workspace.elsewhere.winnieDeleted";
