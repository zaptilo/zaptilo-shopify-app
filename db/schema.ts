/**
 * Database schema (Drizzle ORM, Postgres).
 * 4 tables: sessions, shop_settings, abandoned_carts, message_log.
 */
import { pgTable, text, integer, timestamp, jsonb, boolean, decimal, serial, uniqueIndex, index } from "drizzle-orm/pg-core";

/** Shopify session storage (offline + online). Required by @shopify/shopify-app-express. */
export const sessions = pgTable(
  "shopify_sessions",
  {
    id: text("id").primaryKey(),
    shop: text("shop").notNull(),
    state: text("state").notNull(),
    isOnline: boolean("is_online").notNull().default(false),
    scope: text("scope"),
    expires: timestamp("expires", { withTimezone: true }),
    accessToken: text("access_token").notNull(),
    onlineAccessInfo: jsonb("online_access_info"),
  },
  (t) => ({ shopIdx: index("idx_session_shop").on(t.shop) })
);

/** Per-shop Zaptilo settings: API token, default country, template mapping per event. */
export const shopSettings = pgTable(
  "shop_settings",
  {
    id: serial("id").primaryKey(),
    shop: text("shop").notNull(),
    zaptiloApiToken: text("zaptilo_api_token"),
    defaultCountryCode: text("default_country_code").default("91"),

    // Per-event template mappings (stored as JSON: { template, lang, fields }).
    orderPlacedTemplate: jsonb("order_placed_template"),
    orderShippedTemplate: jsonb("order_shipped_template"),
    orderCancelledTemplate: jsonb("order_cancelled_template"),
    codVerificationTemplate: jsonb("cod_verification_template"),
    abandonedCart1hTemplate: jsonb("abandoned_cart_1h_template"),
    abandonedCart6hTemplate: jsonb("abandoned_cart_6h_template"),
    abandonedCart24hTemplate: jsonb("abandoned_cart_24h_template"),

    enableOrderPlaced: boolean("enable_order_placed").default(true),
    enableOrderShipped: boolean("enable_order_shipped").default(true),
    enableCodVerification: boolean("enable_cod_verification").default(true),
    enableAbandonedCart: boolean("enable_abandoned_cart").default(true),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (t) => ({ shopUq: uniqueIndex("uq_shop_settings_shop").on(t.shop) })
);

/** Open / abandoned checkouts. Hourly cron sweeps for 1h / 6h / 24h reminders. */
export const abandonedCarts = pgTable(
  "abandoned_carts",
  {
    id: serial("id").primaryKey(),
    shop: text("shop").notNull(),
    checkoutToken: text("checkout_token").notNull(),
    customerPhone: text("customer_phone"),
    customerEmail: text("customer_email"),
    customerFirstName: text("customer_first_name"),
    cartTotal: decimal("cart_total", { precision: 12, scale: 2 }),
    cartItemsCount: integer("cart_items_count"),
    cartUrl: text("cart_url"),
    capturedAt: timestamp("captured_at", { withTimezone: true }).defaultNow(),
    recoveredAt: timestamp("recovered_at", { withTimezone: true }),
    sent1hAt: timestamp("sent_1h_at", { withTimezone: true }),
    sent6hAt: timestamp("sent_6h_at", { withTimezone: true }),
    sent24hAt: timestamp("sent_24h_at", { withTimezone: true }),
  },
  (t) => ({
    checkoutUq: uniqueIndex("uq_abandoned_carts_token").on(t.shop, t.checkoutToken),
    capturedIdx: index("idx_abandoned_carts_captured_at").on(t.capturedAt),
    recoveredIdx: index("idx_abandoned_carts_recovered_at").on(t.recoveredAt),
  })
);

/** Audit log of every Zaptilo API call, for debugging delivery failures. */
export const messageLog = pgTable(
  "message_log",
  {
    id: serial("id").primaryKey(),
    shop: text("shop").notNull(),
    event: text("event").notNull(), // 'order_placed' | 'cod_verification' | 'abandoned_cart_1h' | ...
    referenceId: text("reference_id"), // order id / checkout token / etc.
    phone: text("phone"),
    template: text("template"),
    requestBody: jsonb("request_body"),
    responseStatus: integer("response_status"),
    responseBody: jsonb("response_body"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => ({ shopCreatedIdx: index("idx_message_log_shop_created").on(t.shop, t.createdAt) })
);
