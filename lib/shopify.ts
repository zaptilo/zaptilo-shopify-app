/**
 * Shopify SDK setup. Re-exported across the app.
 * Uses the Shopify Node API library directly (no Express middleware) so we can mount routes in Next.js.
 */
import "@shopify/shopify-api/adapters/node";
import { shopifyApi, LATEST_API_VERSION, Session } from "@shopify/shopify-api";

if (!process.env.SHOPIFY_API_KEY || !process.env.SHOPIFY_API_SECRET) {
  throw new Error("SHOPIFY_API_KEY / SHOPIFY_API_SECRET not set. See .env.example.");
}

export const shopify = shopifyApi({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET,
  scopes: (process.env.SHOPIFY_SCOPES || "read_orders,read_customers,read_products").split(","),
  hostName: (process.env.SHOPIFY_APP_URL || "").replace(/^https?:\/\//, ""),
  apiVersion: LATEST_API_VERSION,
  isEmbeddedApp: true,
});

export type ShopSession = Session;
