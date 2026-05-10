/**
 * Webhook: checkouts/create — fired when a customer initiates checkout.
 * We capture the cart for later abandoned-cart sweep (1h / 6h / 24h).
 */
import { NextRequest, NextResponse } from "next/server";
import { db, abandonedCarts, shopSettings } from "@/db";
import { eq, and } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!(await verifyHmac(req, rawBody)))
    return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });

  const shop = req.headers.get("x-shopify-shop-domain") || "";
  const checkout = JSON.parse(rawBody);

  const rows = await db.select().from(shopSettings).where(eq(shopSettings.shop, shop)).limit(1);
  const settings = rows[0];
  if (!settings?.enableAbandonedCart) return NextResponse.json({ ok: true, skipped: "disabled" });

  const phone = checkout.billing_address?.phone || checkout.shipping_address?.phone || checkout.phone || "";
  const email = checkout.email || "";
  if (!phone && !email) return NextResponse.json({ ok: true, skipped: "no contact" });

  const row = {
    shop,
    checkoutToken: checkout.token,
    customerPhone: phone || null,
    customerEmail: email || null,
    customerFirstName: checkout.billing_address?.first_name || null,
    cartTotal: String(checkout.total_price ?? "0") as any,
    cartItemsCount: checkout.line_items?.length ?? 0,
    cartUrl: checkout.abandoned_checkout_url || null,
    capturedAt: new Date(),
  };

  await db
    .insert(abandonedCarts)
    .values(row)
    .onConflictDoUpdate({
      target: [abandonedCarts.shop, abandonedCarts.checkoutToken],
      set: { ...row, capturedAt: new Date() },
    });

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
