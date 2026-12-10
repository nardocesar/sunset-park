-- Add founder fields to purchases table
ALTER TABLE "purchases" ADD COLUMN "founder_number" integer;
ALTER TABLE "purchases" ADD COLUMN "founder_display_name" text;

-- Make founder_number unique
CREATE UNIQUE INDEX IF NOT EXISTS "purchases_founder_number_unique" ON "purchases" ("founder_number");

-- Comment
COMMENT ON COLUMN "purchases"."founder_number" IS 'Sequential number 1-100 for Founder Pack purchasers';
COMMENT ON COLUMN "purchases"."founder_display_name" IS 'Optional display name for /founders page (opt-in)';
