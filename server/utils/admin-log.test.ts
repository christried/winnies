import { describe, expect, it } from "vitest";
import { logAdminWrite } from "./admin-log";

// Every write of the admin panel leaves one line in the server's log (spec #566 story 50): the acting Admin's id, the
// action and the target's id, and nothing else of anyone.
describe("the admin write's log line", () => {
  const ADMIN_ID = "00000000-0000-4000-8000-000000000001";
  const OWNER_ID = "00000000-0000-4000-8000-000000000002";

  it("names the acting Admin, the action and the target, in one line", () => {
    const lines: string[] = [];

    logAdminWrite({ adminId: ADMIN_ID, action: "owner.delete", targetId: OWNER_ID }, line => lines.push(line));

    expect(lines).toEqual([`[admin] ${ADMIN_ID} owner.delete ${OWNER_ID}`]);
  });

  it("tells giving the role from taking it away", () => {
    const lines: string[] = [];
    const log = (line: string) => lines.push(line);

    logAdminWrite({ adminId: ADMIN_ID, action: "owner.role.admin", targetId: OWNER_ID }, log);
    logAdminWrite({ adminId: ADMIN_ID, action: "owner.role.user", targetId: OWNER_ID }, log);

    expect(lines).toEqual([
      `[admin] ${ADMIN_ID} owner.role.admin ${OWNER_ID}`,
      `[admin] ${ADMIN_ID} owner.role.user ${OWNER_ID}`,
    ]);
  });

  it.each([
    "winnie.rename",
    "winnie.delete",
    "challenge.edit",
    "challenge.delete",
  ] as const)("names a repair: %s (#585)", (action) => {
    const lines: string[] = [];
    const TARGET_ID = "00000000-0000-4000-8000-0000000000b1";

    logAdminWrite({ adminId: ADMIN_ID, action, targetId: TARGET_ID }, line => lines.push(line));

    expect(lines).toEqual([`[admin] ${ADMIN_ID} ${action} ${TARGET_ID}`]);
  });

  it.each([
    "game.merge",
    "winCondition.merge",
  ] as const)("names the one kept beside the one merged away: %s (#707)", (action) => {
    const lines: string[] = [];
    const MERGED_ID = "00000000-0000-4000-8000-0000000000c1";
    const KEPT_ID = "00000000-0000-4000-8000-0000000000c2";

    logAdminWrite({
      adminId: ADMIN_ID,
      action,
      targetId: MERGED_ID,
      intoId: KEPT_ID,
    }, line => lines.push(line));

    expect(lines).toEqual([`[admin] ${ADMIN_ID} ${action} ${MERGED_ID} into ${KEPT_ID}`]);
  });

  it("names a write of the whole Catalog without a target: Sort into Genres (#712)", () => {
    const lines: string[] = [];

    logAdminWrite({ adminId: ADMIN_ID, action: "catalog.genres.sort" }, line => lines.push(line));

    expect(lines).toEqual([`[admin] ${ADMIN_ID} catalog.genres.sort`]);
  });
});
