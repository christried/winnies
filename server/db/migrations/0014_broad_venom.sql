ALTER TABLE "winnie" ADD COLUMN "total_alone_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "keep_running_until" timestamp with time zone;--> statement-breakpoint
-- Written by hand (#622): a Winnie whose Total Timer runs with no Challenge Timer running as this migration runs has run
-- alone since an unknown moment. It gets this migration's moment, so Still running? takes back no time nobody saw.
UPDATE "winnie" SET "total_alone_since" = now()
WHERE "total_running_since" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "challenge" WHERE "challenge"."winnie_id" = "winnie"."id" AND "challenge"."running_since" IS NOT NULL);
