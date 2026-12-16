ALTER TABLE "counted_time" ADD COLUMN "units" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "counted_time" ADD COLUMN "counter" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "win_condition" ADD COLUMN "admin_countable" boolean;--> statement-breakpoint
-- Written by hand (#838, ADR 0016): a counted time whose Challenge has a Counter takes its Units and its Counter from
-- it, as a Time check given now would: its count, Overshoot included, and at least its Target, which a Won Challenge's
-- count always is. One whose Challenge is gone or has no Counter keeps 1 Unit and no Counter, as before.
UPDATE "counted_time" SET "units" = greatest("challenge"."count", "challenge"."target"), "counter" = true
FROM "challenge"
WHERE "challenge"."id" = "counted_time"."challenge_id" AND "challenge"."target" > 0;
