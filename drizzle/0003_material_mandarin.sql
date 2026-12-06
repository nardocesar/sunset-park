ALTER TABLE "purchases" ADD COLUMN "provider" text DEFAULT 'abacatepay' NOT NULL;--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "currency" text DEFAULT 'BRL' NOT NULL;--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "stripe_checkout_id" text;