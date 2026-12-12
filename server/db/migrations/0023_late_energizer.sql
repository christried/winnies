CREATE TABLE "game" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Written by hand (#678): the reference starts empty and is made required below, once every Challenge points to its Game.
ALTER TABLE "challenge" ADD COLUMN "game_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "game_key_index" ON "game" USING btree ("key");--> statement-breakpoint
-- Written by hand (#678): the key of a game's text, `catalogKey` of shared/utils/catalog-key.ts in SQL, for the
-- Challenges from before 2.0 and dropped once they point to their Games. Apostrophes removed, decomposed (NFKD), the
-- combining accents removed, composed again (NFC), lower-cased, everything that is not a letter or a digit a space,
-- trimmed; with nothing left, the trimmed (as JavaScript trims), lower-cased text. Letters, digits and lower case are
-- Unicode's through the ICU collation, as in JavaScript: a database without it fails here, and nothing is applied.
CREATE FUNCTION catalog_key(text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT coalesce(
    nullif(btrim(regexp_replace(
      lower(normalize(regexp_replace(normalize(regexp_replace($1, '[''\u2018\u2019\u02bc`\u00b4\uff07]', '', 'g'), NFKD),
        '[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]', '', 'g'), NFC) COLLATE "und-x-icu"),
      '[^[:alnum:]]+', ' ', 'g'), ' '), ''),
    lower(btrim($1, E' \t\n\u000b\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff') COLLATE "und-x-icu")
  )
$$;--> statement-breakpoint
-- Written by hand (#678): one Game per key of the Challenges from before 2.0, named after the trimmed spelling most of
-- them use, a tie going to the spelling of the oldest Challenge (`nameGames` in server/db/queries/catalog.ts).
INSERT INTO "game" ("key", "name")
SELECT DISTINCT ON ("key") "key", "spelling"
FROM (
  SELECT
    catalog_key("game") AS "key",
    btrim("game", E' \t\n\u000b\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff') AS "spelling",
    count(*) AS "challenges",
    min("created_at") AS "first"
  FROM "challenge"
  GROUP BY 1, 2
) AS "spellings"
ORDER BY "key", "challenges" DESC, "first", "spelling" COLLATE "C";--> statement-breakpoint
-- Written by hand (#678): every Challenge points to the Game of its key. No Challenge's text changes.
UPDATE "challenge" SET "game_id" = "game"."id" FROM "game" WHERE "game"."key" = catalog_key("challenge"."game");--> statement-breakpoint
DROP FUNCTION catalog_key(text);--> statement-breakpoint
ALTER TABLE "challenge" ALTER COLUMN "game_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "challenge" ADD CONSTRAINT "challenge_game_id_game_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "challenge_game_id_index" ON "challenge" USING btree ("game_id");
