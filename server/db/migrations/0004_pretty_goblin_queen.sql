ALTER TABLE "winnie" ADD COLUMN "first_completed_at" timestamp with time zone;--> statement-breakpoint
-- Every Target above 9999 is lowered to 9999, and its count with it (#384). A Counter at its Target means Won,
-- so the count of a Challenge that is not Won stops one below.
UPDATE "challenge"
SET "target" = 9999,
    "count" = least("count", case when "status" = 'won' then 9999 else 9998 end)
WHERE "target" > 9999;--> statement-breakpoint
-- A Winnie that is Complete now (it has Challenges and all are Won) first completed at migration time (#182).
UPDATE "winnie"
SET "first_completed_at" = now()
WHERE EXISTS (SELECT 1 FROM "challenge" WHERE "challenge"."winnie_id" = "winnie"."id")
  AND NOT EXISTS (SELECT 1 FROM "challenge" WHERE "challenge"."winnie_id" = "winnie"."id" AND "challenge"."status" <> 'won');
