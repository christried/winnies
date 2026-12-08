-- A share code (ADR 0009, #610): six characters of lower-case letters and digits without 0, o, 1, l and i, drawn from
-- the random bytes of a version 4 UUID (bytes 0 to 5 and 10 to 15: the others carry its version and variant).
-- Written by hand: drizzle-kit generates no functions.
CREATE FUNCTION draw_share_code() RETURNS text LANGUAGE sql VOLATILE AS $$
  SELECT string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + (get_byte(drawn.bytes, k) * 256 + get_byte(drawn.bytes, k + 1)) % 31, 1), '')
  FROM (SELECT uuid_send(gen_random_uuid()) AS bytes) AS drawn, unnest(ARRAY[0, 2, 4, 10, 12, 14]) AS k
$$;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "share_code" text DEFAULT draw_share_code() NOT NULL;--> statement-breakpoint
-- Written by hand: the default gave every existing Winnie its own draw. Two that drew the same code draw again until
-- none share one, so the unique index below always builds.
DO $$
BEGIN
  WHILE EXISTS (SELECT 1 FROM "winnie" GROUP BY "share_code" HAVING count(*) > 1) LOOP
    UPDATE "winnie" SET "share_code" = draw_share_code()
    WHERE "id" IN (
      SELECT "id" FROM (
        SELECT "id", row_number() OVER (PARTITION BY "share_code" ORDER BY "id") AS n FROM "winnie"
      ) AS numbered
      WHERE n > 1
    );
  END LOOP;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX "winnie_share_code_index" ON "winnie" USING btree ("share_code");
