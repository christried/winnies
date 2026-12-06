ALTER TABLE "winnie" ADD COLUMN "last_played_at" timestamp with time zone;--> statement-breakpoint
-- Winnies made before Last played existed (#569): one whose Total Timer has run takes its last-updated time, any other stays empty.
UPDATE "winnie" SET "last_played_at" = "updated_at" WHERE "total_accumulated_seconds" > 0 OR "total_running_since" IS NOT NULL;
