CREATE TYPE "public"."creation_kind" AS ENUM('winnie', 'challenge');--> statement-breakpoint
CREATE TABLE "creation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"kind" "creation_kind" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "creation" ADD CONSTRAINT "creation_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "creation_owner_id_kind_created_at_index" ON "creation" USING btree ("owner_id","kind","created_at");--> statement-breakpoint
-- The record of creations is seeded from the Winnies and Challenges that exist, each at its own creation time, so
-- what an Owner created in the last 24 hours counts into the Quota from the first request on (#172, #384).
INSERT INTO "creation" ("owner_id", "kind", "created_at")
SELECT "owner_id", 'winnie', "created_at" FROM "winnie";--> statement-breakpoint
INSERT INTO "creation" ("owner_id", "kind", "created_at")
SELECT "winnie"."owner_id", 'challenge', "challenge"."created_at"
FROM "challenge"
INNER JOIN "winnie" ON "winnie"."id" = "challenge"."winnie_id";
