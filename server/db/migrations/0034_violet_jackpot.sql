CREATE TYPE "public"."review" AS ENUM('unreviewed', 'approved', 'rejected');--> statement-breakpoint
ALTER TABLE "game" ADD COLUMN "review" "review" DEFAULT 'unreviewed' NOT NULL;