ALTER TABLE "winner" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "winner" ADD COLUMN "via_all" boolean DEFAULT false NOT NULL;