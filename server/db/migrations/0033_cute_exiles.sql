CREATE TABLE "game_key" (
	"key" text PRIMARY KEY NOT NULL,
	"game_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "win_condition" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "win_condition_key" (
	"game_id" uuid NOT NULL,
	"key" text NOT NULL,
	"win_condition_id" uuid NOT NULL,
	CONSTRAINT "win_condition_key_game_id_key_pk" PRIMARY KEY("game_id","key")
);
--> statement-breakpoint
-- Written by hand (#701): every Game's key from 2.0 leads to it from the table of keys, before the Game's own goes below.
INSERT INTO "game_key" ("key", "game_id") SELECT "key", "id" FROM "game";--> statement-breakpoint
DROP INDEX "game_key_index";--> statement-breakpoint
-- Written by hand (#701): the reference starts empty and is made required below, once every Challenge points to its Win
-- Condition.
ALTER TABLE "challenge" ADD COLUMN "win_condition_id" uuid;--> statement-breakpoint
-- Written by hand (#701): the key of a Win Condition's text, `catalogKey` of shared/utils/catalog-key.ts in SQL as the
-- 2.0 migration (0023) has it, for the Challenges from before this one, and dropped once they point to their Win
-- Conditions. Apostrophes removed, decomposed (NFKD), the combining accents removed, composed again (NFC), lower-cased,
-- everything that is not a letter or a digit a space, trimmed; with nothing left, the trimmed (as JavaScript trims),
-- lower-cased text. No Win Condition, or one of white space only, is the empty key.
CREATE FUNCTION catalog_key(text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT coalesce(
    nullif(btrim(regexp_replace(
      lower(normalize(regexp_replace(normalize(regexp_replace($1, '[''\u2018\u2019\u02bc`\u00b4\uff07]', '', 'g'), NFKD),
        '[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]', '', 'g'), NFC) COLLATE "und-x-icu"),
      '[^[:alnum:]]+', ' ', 'g'), ' '), ''),
    lower(btrim($1, E' \t\n\u000b\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff') COLLATE "und-x-icu")
  )
$$;--> statement-breakpoint
-- Written by hand (#701): one Win Condition per Game and key of the Win Conditions of its Challenges from before this
-- one, the empty one included, named after the trimmed spelling most of them use, a tie going to the spelling of the
-- oldest Challenge (`nameCatalog` in server/db/queries/catalog.ts), and its key leading to it. The ids are drawn once.
WITH "spellings" AS (
  SELECT
    "game_id",
    catalog_key("spec") AS "key",
    btrim("spec", E' \t\n\u000b\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff') AS "spelling",
    count(*) AS "challenges",
    min("created_at") AS "first"
  FROM "challenge"
  GROUP BY 1, 2, 3
), "made" AS MATERIALIZED (
  SELECT gen_random_uuid() AS "id", "game_id", "key", "spelling"
  FROM (
    SELECT DISTINCT ON ("game_id", "key") "game_id", "key", "spelling"
    FROM "spellings"
    ORDER BY "game_id", "key", "challenges" DESC, "first", "spelling" COLLATE "C"
  ) AS "majority"
), "conditions" AS (
  INSERT INTO "win_condition" ("id", "game_id", "name") SELECT "id", "game_id", "spelling" FROM "made"
)
INSERT INTO "win_condition_key" ("game_id", "key", "win_condition_id") SELECT "game_id", "key", "id" FROM "made";--> statement-breakpoint
-- Written by hand (#701): every Challenge points to its Game's Win Condition of its key. No Challenge's text changes.
UPDATE "challenge" SET "win_condition_id" = "win_condition_key"."win_condition_id"
FROM "win_condition_key"
WHERE "win_condition_key"."game_id" = "challenge"."game_id" AND "win_condition_key"."key" = catalog_key("challenge"."spec");--> statement-breakpoint
DROP FUNCTION catalog_key(text);--> statement-breakpoint
ALTER TABLE "challenge" ALTER COLUMN "win_condition_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "game_key" ADD CONSTRAINT "game_key_game_id_game_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win_condition" ADD CONSTRAINT "win_condition_game_id_game_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win_condition_key" ADD CONSTRAINT "win_condition_key_game_id_game_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "win_condition_key" ADD CONSTRAINT "win_condition_key_win_condition_id_win_condition_id_fk" FOREIGN KEY ("win_condition_id") REFERENCES "public"."win_condition"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_key_game_id_index" ON "game_key" USING btree ("game_id");--> statement-breakpoint
CREATE INDEX "win_condition_game_id_index" ON "win_condition" USING btree ("game_id");--> statement-breakpoint
CREATE INDEX "win_condition_key_win_condition_id_index" ON "win_condition_key" USING btree ("win_condition_id");--> statement-breakpoint
ALTER TABLE "challenge" ADD CONSTRAINT "challenge_win_condition_id_win_condition_id_fk" FOREIGN KEY ("win_condition_id") REFERENCES "public"."win_condition"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "challenge_win_condition_id_index" ON "challenge" USING btree ("win_condition_id");--> statement-breakpoint
ALTER TABLE "game" DROP COLUMN "key";