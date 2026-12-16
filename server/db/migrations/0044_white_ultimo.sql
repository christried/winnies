-- The width becomes px and the size percent, any step between the tiles (#827): each stored tile becomes its value.
-- The text defaults go first, since they don't cast to a number.
ALTER TABLE "overlay_settings" ALTER COLUMN "width" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "width" SET DATA TYPE integer USING (CASE "width" WHEN 'narrow' THEN 540 WHEN 'wide' THEN 800 ELSE 660 END);--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "width" SET DEFAULT 660;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "size" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "size" SET DATA TYPE integer USING (CASE "size" WHEN 's' THEN 80 WHEN 'l' THEN 120 WHEN 'xl' THEN 140 ELSE 100 END);--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "size" SET DEFAULT 100;
