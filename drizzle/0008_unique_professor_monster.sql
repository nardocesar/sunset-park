ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "founder_number" integer;--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "founder_display_name" text;
