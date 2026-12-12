CREATE TABLE "player" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"winnie_id" uuid NOT NULL,
	"name" text NOT NULL,
	"colour" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "player" ADD CONSTRAINT "player_winnie_id_winnie_id_fk" FOREIGN KEY ("winnie_id") REFERENCES "public"."winnie"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_winnie_id_index" ON "player" USING btree ("winnie_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_winnie_id_colour_index" ON "player" USING btree ("winnie_id","colour");