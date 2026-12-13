CREATE TYPE "public"."time_check_result" AS ENUM('counts', 'doesnt-count');--> statement-breakpoint
CREATE TABLE "counted_time" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"win_condition_id" uuid NOT NULL,
	"seconds" integer NOT NULL,
	"challenge_id" uuid,
	CONSTRAINT "counted_time_challengeId_unique" UNIQUE("challenge_id")
);
--> statement-breakpoint
CREATE TABLE "time_check" (
	"challenge_id" uuid PRIMARY KEY NOT NULL,
	"won_at" timestamp with time zone,
	"result" time_check_result,
	"seconds" integer,
	"win_condition_id" uuid
);
--> statement-breakpoint
ALTER TABLE "counted_time" ADD CONSTRAINT "counted_time_win_condition_id_win_condition_id_fk" FOREIGN KEY ("win_condition_id") REFERENCES "public"."win_condition"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counted_time" ADD CONSTRAINT "counted_time_challenge_id_challenge_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenge"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_check" ADD CONSTRAINT "time_check_challenge_id_challenge_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenge"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_check" ADD CONSTRAINT "time_check_win_condition_id_win_condition_id_fk" FOREIGN KEY ("win_condition_id") REFERENCES "public"."win_condition"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "counted_time_win_condition_id_index" ON "counted_time" USING btree ("win_condition_id");--> statement-breakpoint
CREATE INDEX "time_check_win_condition_id_index" ON "time_check" USING btree ("win_condition_id");