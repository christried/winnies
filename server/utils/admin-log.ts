import type { Review, TimeCheckResult } from "../../shared/constants";

/**
 * What an Admin did: deleted an Owner, or gave them the role `admin` or `user` (#586); renamed or deleted a Winnie,
 * edited or deleted a Challenge (#585); gave a Game of the Catalog its Review (spec #654, #702), or a Win Condition
 * (#703); fixed or cleared the name of either (#704); gave a Won Challenge its Time check (#705); set or removed a Win Condition's Expected time (#706).
 */
export type AdminAction = "owner.delete" | "owner.role.admin" | "owner.role.user"
  | "winnie.rename" | "winnie.delete" | "challenge.edit" | "challenge.delete"
  | `game.review.${Review}` | `winCondition.review.${Review}`
  | "game.name.fix" | "game.name.clear" | "winCondition.name.fix" | "winCondition.name.clear"
  | `timeCheck.${TimeCheckResult}`
  | "winCondition.expectedTime.set" | "winCondition.expectedTime.remove";

/**
 * Where the line goes: the server's log, which the host keeps for a while. A warning, the one level the server logs at
 * besides errors (`no-console`), so the host's log tells an Admin's change from a request's noise.
 */
type Log = (line: string) => void;

/**
 * Writes one line to the server's log for a write in the admin panel (spec #566 story 50): the acting Admin's id, the
 * action and the target's id. Ids only, no name or email: the log is no place for an Owner's data.
 * @param write who did what to whom
 * @param write.adminId the acting Admin
 * @param write.action what they did
 * @param write.targetId the Owner, Winnie or Challenge it touched
 * @param log where the line goes, the server's log unless a test hands its own
 */
export function logAdminWrite(
  { adminId, action, targetId }: { adminId: string; action: AdminAction; targetId: string },
  log: Log = console.warn,
): void {
  log(`[admin] ${adminId} ${action} ${targetId}`);
}
