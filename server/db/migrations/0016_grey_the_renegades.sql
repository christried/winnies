CREATE TABLE "winnie_discord" (
	"winnie_id" uuid PRIMARY KEY NOT NULL,
	"webhook_sealed" text NOT NULL,
	"webhook_last_four" text NOT NULL,
	"notify_won" boolean DEFAULT false NOT NULL,
	"notify_complete" boolean DEFAULT false NOT NULL,
	"failures_in_a_row" integer DEFAULT 0 NOT NULL,
	"paused_at" timestamp with time zone,
	"last_answer" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "winnie_discord" ADD CONSTRAINT "winnie_discord_winnie_id_winnie_id_fk" FOREIGN KEY ("winnie_id") REFERENCES "public"."winnie"("id") ON DELETE cascade ON UPDATE no action;