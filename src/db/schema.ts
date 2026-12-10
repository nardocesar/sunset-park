import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const levels = pgTable("levels", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  order: integer("order").notNull(),
  data: jsonb("data").notNull(),
});

/** Só o melhor tempo de cada fase por número de jogadores: a tabela não cresce a cada vitória. */
export const bestTimes = pgTable(
  "best_times",
  {
    id: serial("id").primaryKey(),
    levelId: integer("level_id")
      .notNull()
      .references(() => levels.id),
    playerCount: integer("player_count").notNull(),
    timeMs: integer("time_ms").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("best_times_level_players_idx").on(t.levelId, t.playerCount)],
);

// Players (passwordless accounts via email magic link)
export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Magic link tokens for passwordless authentication
export const magicLinks = pgTable("magic_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id")
    .notNull()
    .references(() => players.id),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Purchases from Abacate Pay and Stripe
export const purchases = pgTable("purchases", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id")
    .notNull()
    .references(() => players.id),
  product: text("product").notNull(), // e.g., 'sunset_pass', 'tip'
  provider: text("provider").notNull().default("abacatepay"), // 'abacatepay' | 'stripe'
  currency: text("currency").notNull().default("BRL"), // 'BRL' | 'USD'
  abacateCheckoutId: text("abacate_checkout_id"),
  stripeCheckoutId: text("stripe_checkout_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  status: text("status").notNull(), // 'pending', 'paid', 'refunded', 'disputed', 'failed'
  amountCents: integer("amount_cents").notNull(),
  paidAt: timestamp("paid_at"),
  founderNumber: integer("founder_number"), // Unique sequential number for founders (1-100)
  founderDisplayName: text("founder_display_name"), // Optional name for /founders page
  rawEvent: jsonb("raw_event"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  // uma compra por sessão de checkout: entrega repetida do webhook não duplica
  uniqueIndex("purchases_stripe_checkout_id_unique").on(t.stripeCheckoutId),
  uniqueIndex("purchases_founder_number_unique").on(t.founderNumber),
]);

// Player cosmetics ownership (Sunset Pass grants these)
export const playerCosmetics = pgTable(
  "player_cosmetics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    cosmeticId: text("cosmetic_id").notNull(), // e.g., 'hat_sheriff', 'trail_gold'
    grantedAt: timestamp("granted_at").notNull().defaultNow(),
  },
  // cada cosmético uma vez por jogador: webhook repetido não duplica a posse
  (t) => [uniqueIndex("player_cosmetics_player_cosmetic_idx").on(t.playerId, t.cosmeticId)],
);

// Player equipped cosmetics (for rendering)
export const playerEquipped = pgTable("player_equipped", {
  playerId: uuid("player_id")
    .primaryKey()
    .references(() => players.id),
  hat: text("hat"),
  trail: text("trail"),
  badge: boolean("badge").notNull().default(false),
});

// Analytics: pageviews
export const pageviews = pgTable("pageviews", {
  id: serial("id").primaryKey(),
  path: text("path").notNull(),
  referrerHost: text("referrer_host"),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  country: text("country"),
  deviceType: text("device_type"),
  visitorHash: text("visitor_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  // Index for time-based queries (daily/weekly/monthly stats)
  index("pageviews_created_at_idx").on(t.createdAt),
]);

// Analytics: game/funnel events
export const analyticsEvents = pgTable("analytics_events", {
  id: serial("id").primaryKey(),
  eventName: text("event_name").notNull(),
  visitorHash: text("visitor_hash"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  // Index for time-based queries (daily/weekly/monthly stats)
  index("analytics_events_created_at_idx").on(t.createdAt),
]);
