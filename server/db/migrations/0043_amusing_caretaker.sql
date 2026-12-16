ALTER TABLE "overlay_settings" ALTER COLUMN "show_conditions" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "show_losses" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "show_faces" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "show_pinned" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "show_players" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "overlay_settings" ALTER COLUMN "show_winniebert" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "overlay_settings" DROP COLUMN "placement";