CREATE TABLE "win_condition_merge" (
	"win_condition_id" uuid PRIMARY KEY NOT NULL,
	"into_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "win_condition_merge" ADD CONSTRAINT "win_condition_merge_into_id_win_condition_id_fk" FOREIGN KEY ("into_id") REFERENCES "public"."win_condition"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "win_condition_merge_into_id_index" ON "win_condition_merge" USING btree ("into_id");