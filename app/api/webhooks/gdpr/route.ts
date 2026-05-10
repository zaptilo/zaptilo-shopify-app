/**
 * GDPR mandatory webhooks: customers/data_request, customers/redact, shop/redact.
 * Shopify requires all 3 to be implemented for App Store approval.
 * For an outgoing-only WhatsApp app we mostly just delete logs / contacts on redaction.
 */
import { NextRequest, NextResponse } from "next/server";
import { db, abandonedCarts, messageLog, shopSettings } from "@/db";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!(await verifyHmac(req, rawBody)))
    return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });

  const topic = req.headers.get("x-shopify-topic") || "";
  const payload = JSON.parse(rawBody);
  const shop = payload.shop_domain || req.headers.get("x-shopify-shop-domain") || "";

  switch (topic) {
    case "customers/data_request":
      // Respond within 30 days. We only store phone numbers in abandoned_carts and message_log.
      // For an MVP, an email-based response is acceptable; here we just log the request.
      console.log("GDPR data_request:", payload);
      break;

    case "customers/redact":
      // Delete this customer's data from our tables.
      // We don't store customer_id directly; we delete by phone if provided.
      if (payload.customer?.phone) {
        await db.delete(abandonedCarts).where(eq(abandonedCarts.customerPhone, payload.customer.phone));
        await db.delete(messageLog).where(eq(messageLog.phone, payload.customer.phone));
      }
      break;

    case "shop/redact":
      // The shop has uninstalled and 48 hours have passed. Delete everything for this shop.
      await db.delete(abandonedCarts).where(eq(abandonedCarts.shop, shop));
      await db.delete(messageLog).where(eq(messageLog.shop, shop));
      await db.delete(shopSettings).where(eq(shopSettings.shop, shop));
      break;
  }

  return NextResponse.json({ ok: true });
}

async function verifyHmac(req: NextRequest, rawBody: string) {
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  const secret = process.env.SHOPIFY_API_SECRET || "";
  if (!hmac || !secret) return false;
  const crypto = await import("node:crypto");
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expected));
}
