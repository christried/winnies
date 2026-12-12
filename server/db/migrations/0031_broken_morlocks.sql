CREATE TYPE "public"."run_outcome" AS ENUM('won', 'ended', 'open');--> statement-breakpoint
CREATE TABLE "run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"winnie_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"seconds" integer NOT NULL,
	"ended_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_by_id" uuid,
	"ended_by_game" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "run_challenge" (
	"run_id" uuid NOT NULL,
	"challenge_id" uuid NOT NULL,
	"seconds" integer NOT NULL,
	"losses" integer NOT NULL,
	"outcome" "run_outcome" NOT NULL,
	CONSTRAINT "run_challenge_run_id_challenge_id_pk" PRIMARY KEY("run_id","challenge_id")
);
--> statement-breakpoint
ALTER TABLE "run" ADD CONSTRAINT "run_winnie_id_winnie_id_fk" FOREIGN KEY ("winnie_id") REFERENCES "public"."winnie"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run" ADD CONSTRAINT "run_ended_by_id_challenge_id_fk" FOREIGN KEY ("ended_by_id") REFERENCES "public"."challenge"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run_challenge" ADD CONSTRAINT "run_challenge_run_id_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run_challenge" ADD CONSTRAINT "run_challenge_challenge_id_challenge_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenge"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "run_winnie_id_number_index" ON "run" USING btree ("winnie_id","number");--> statement-breakpoint
CREATE INDEX "run_ended_by_id_index" ON "run" USING btree ("ended_by_id");--> statement-breakpoint
CREATE INDEX "run_challenge_challenge_id_index" ON "run_challenge" USING btree ("challenge_id");