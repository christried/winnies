CREATE TYPE "public"."genres_set_by" AS ENUM('none', 'winnies', 'admin');--> statement-breakpoint
CREATE TABLE "game_genre" (
	"game_id" uuid NOT NULL,
	"genre" text NOT NULL,
	CONSTRAINT "game_genre_game_id_genre_pk" PRIMARY KEY("game_id","genre")
);
--> statement-breakpoint
ALTER TABLE "game" ADD COLUMN "genres_set_by" "genres_set_by" DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "game" ADD COLUMN "fits_no_genre_fingerprint" text;--> statement-breakpoint
ALTER TABLE "game_genre" ADD CONSTRAINT "game_genre_game_id_game_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game"("id") ON DELETE cascade ON UPDATE no action;