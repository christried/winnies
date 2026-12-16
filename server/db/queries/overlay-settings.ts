import type { OverlaySettings, OverlaySettingsPatch } from "~~/shared/schemas/overlay-settings";
import { eq, getTableColumns, sql } from "drizzle-orm";
import { OVERLAY_SETTINGS_DEFAULTS } from "~~/shared/schemas/overlay-settings";
import { db } from "..";
import { overlaySettings, user, winnie } from "../schema";

// An Owner's Overlay settings (spec #477, #688): one row per Owner, made with its defaults when first read or written.
// Every read and write answers every field, and nothing else: no Owner, no times.

const { userId: _userId, createdAt: _createdAt, updatedAt: _updatedAt, ...SETTINGS } = getTableColumns(overlaySettings);

/**
 * Makes an Owner's row with its defaults, unless they have one. An account deleted while its session was still alive
 * gets none: the row is made from the Owner's own.
 * @param userId The signed in user.
 */
async function ensureRow(userId: string) {
  await db.execute(sql`
    insert into ${overlaySettings} ("user_id")
    select ${user.id} from ${user} where ${user.id} = ${userId}
    on conflict do nothing`);
}

/**
 * Reads an Owner's Overlay settings, making their row with the defaults the first time.
 * @param userId The signed in user.
 * @returns Every field.
 */
export async function readOverlaySettings(userId: string): Promise<OverlaySettings> {
  await ensureRow(userId);
  const [row] = await db.select(SETTINGS).from(overlaySettings).where(eq(overlaySettings.userId, userId));
  if (!row)
    throw apiError("account-not-found");
  return row;
}

/**
 * Writes some of an Owner's Overlay settings; the others stay as they are, or take their defaults when the row is new.
 * @param userId The signed in user.
 * @param patch The fields to change, already checked.
 * @returns Every field, after the write.
 */
export async function writeOverlaySettings(userId: string, patch: Partial<OverlaySettings>): Promise<OverlaySettings> {
  await ensureRow(userId);
  const [row] = await db
    .update(overlaySettings)
    .set(patch)
    .where(eq(overlaySettings.userId, userId))
    .returning(SETTINGS);
  if (!row)
    throw apiError("account-not-found");
  return row;
}

/**
 * Reset to default: every field of an Owner's Overlay settings back to today's look.
 * @param userId The signed in user.
 * @returns Every field: the defaults.
 */
export function resetOverlaySettings(userId: string): Promise<OverlaySettings> {
  return writeOverlaySettings(userId, OVERLAY_SETTINGS_DEFAULTS satisfies OverlaySettingsPatch);
}

/**
 * The Overlay settings of the Owner of the Winnie behind a share code, for the Overlay's snapshot. A read of the public
 * route: it makes no row, an Owner without one has the defaults, and it answers no Owner.
 * @param shareCode The share code taken from the Share Link.
 * @returns Every field.
 */
export async function overlaySettingsByShareCode(shareCode: string): Promise<OverlaySettings> {
  const [row] = await db
    .select(SETTINGS)
    .from(winnie)
    .innerJoin(overlaySettings, eq(overlaySettings.userId, winnie.ownerId))
    .where(eq(winnie.shareCode, shareCode));
  return row ?? { ...OVERLAY_SETTINGS_DEFAULTS };
}
