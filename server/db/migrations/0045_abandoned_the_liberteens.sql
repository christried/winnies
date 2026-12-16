CREATE TABLE "genre" (
	"key" text PRIMARY KEY NOT NULL,
	"name_en" text NOT NULL,
	"name_de" text NOT NULL,
	"description" text NOT NULL,
	"position" integer GENERATED ALWAYS AS IDENTITY (sequence name "genre_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1)
);
--> statement-breakpoint
-- Written by hand (#835, ADR 0014): the 19 Genres of the code until now, with their names of the message files and the
-- lines Winnies sorts by, in the list's order, which their positions keep.
INSERT INTO "genre" ("key", "name_en", "name_de", "description") VALUES
  ('action', 'Action', 'Action', 'Fast real-time games about reflexes and combat that fit no narrower Genre, such as character action games.'),
  ('adventure', 'Adventure', 'Abenteuer', 'Games about exploring a world and its story, solving its problems along the way.'),
  ('platformer', 'Platformer', 'Jump ’n’ Run', 'Games about running and jumping across platforms and obstacles.'),
  ('metroidvania', 'Metroidvania', 'Metroidvania', 'Games with one large connected map that opens up as new abilities are found.'),
  ('shooter', 'Shooter', 'Shooter', 'Games whose combat is mainly aiming and shooting, first-person or third-person.'),
  ('fighting', 'Fighting', 'Kampfspiel', 'Games of one-on-one or small-group close combat between characters, such as versus fighters.'),
  ('racing', 'Racing', 'Rennspiel', 'Games about racing vehicles or characters against others or the clock.'),
  ('sports', 'Sports', 'Sport', 'Games of a real sport or one built like it, such as football, golf or skating.'),
  ('puzzle', 'Puzzle', 'Puzzle', 'Games whose challenge is mainly solving puzzles.'),
  ('strategy', 'Strategy', 'Strategie', 'Games about planning and managing units, armies or resources, in turns or in real time.'),
  ('rpg', 'RPG', 'Rollenspiel', 'Role-playing games: a character or party that grows through levels, gear and choices.'),
  ('roguelike', 'Roguelike', 'Roguelike', 'Games of runs on generated levels where a death starts the run over, roguelites included.'),
  ('soulslike', 'Soulslike', 'Soulslike', 'Hard action games built like Dark Souls: deliberate combat, stamina, checkpoints and lost progress on death.'),
  ('horror', 'Horror', 'Horror', 'Games that aim to frighten, by atmosphere, threat or shock.'),
  ('survival', 'Survival', 'Survival', 'Games about staying alive by gathering, crafting and managing hunger, health or shelter.'),
  ('simulation', 'Simulation', 'Simulation', 'Games that simulate a real activity, a life or a system to run, such as farming, flying or building a city.'),
  ('sandbox', 'Sandbox', 'Sandbox', 'Open games about building and making one''s own goals, with few set objectives.'),
  ('rhythm', 'Rhythm', 'Rhythmus', 'Games played to music, with input timed to the beat.'),
  ('party', 'Party', 'Party', 'Games for a group playing together, made of short and light rounds or minigames.');--> statement-breakpoint
-- Written by hand (#835): a Game's Genre the list does not have would refuse the reference below. The writes only ever
-- took keys of the list, which never lost one, so this removes nothing; it keeps the migration from failing if it did.
DELETE FROM "game_genre" WHERE "genre" NOT IN (SELECT "key" FROM "genre");--> statement-breakpoint
ALTER TABLE "game_genre" ADD CONSTRAINT "game_genre_genre_genre_key_fk" FOREIGN KEY ("genre") REFERENCES "public"."genre"("key") ON DELETE cascade ON UPDATE no action;