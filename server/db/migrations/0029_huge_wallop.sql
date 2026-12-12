CREATE TYPE "public"."game_mode" AS ENUM('standard', 'gauntlet');--> statement-breakpoint
ALTER TABLE "challenge" ADD COLUMN "run_losses" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "challenge" ADD COLUMN "run_start_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "game_mode" "game_mode" DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "lives" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "lives_per_challenge" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "run_number" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "run_start_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "run_played" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "winnie" ADD COLUMN "celebrated_run" integer;