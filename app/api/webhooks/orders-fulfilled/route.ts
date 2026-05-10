/**
 * Webhook: orders/fulfilled — order shipped.
 */
import { NextRequest, NextResponse } from "next/server";
import { db, shopSettings, messageLog } from "@/db";
import { eq } from "drizzle-orm";
import { sendTemplate } from "@/lib/zaptilo";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!(await verifyHmac(req, rawBody)))
    return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });

  const shop = req.headers.get("x-shopify-shop-domain") || "";
  const order = JSON.parse(rawBody);

  const rows = await db.select().from(shopSettings).where(eq(shopSettings.shop, shop)).limit(1);
  const settings = rows[0];
  if (!settings?.zaptiloApiToken || !settings.enableOrderShipped)
    return NextResponse.json({ ok: true, skipped: true });

  const cfg = settings.orderShippedTemplate as any;
  if (!cfg) return NextResponse.json({ ok: true, skipped: "no template" });

  const cc = settings.defaultCountryCode || "91";
  const phone = normalizePhone(
    order.billing_address?.phone || order.customer?.phone || order.shipping_address?.phone || "",
    cc
  );
  if (!phone) return NextResponse.json({ ok: true, skipped: "no phone" });

  const tracking = order.fulfillments?.[0]?.tracking_number || "";
  const trackingUrl = order.fulfillments?.[0]?.tracking_url || "";

  const tokens: Record<string, string> = {
    customer_first_name: order.customer?.first_name || "",
    order_number: String(order.order_number || order.name),
    order_total: `${order.currency} ${Number(order.total_price).toFixed(2)}`,
    tracking_number: tracking,
    tracking_url: trackingUrl,
    shop_name: order.shop_name || "",
  };
  const bodyValues = (cfg.fields || []).map((f: string) => tokens[f] ?? "");

  const result = await sendTemplate({
    shopToken: settings.zaptiloApiToken,
    phone,
    templateName: cfg.template,
    language: cfg.lang || "en",
    bodyValues,
  });

  await db.insert(messageLog).values({
    shop,
    event: "order_shipped",
    referenceId: String(order.id),
    phone,
    template: cfg.template,
    requestBody: { tokens, cfg },
    responseStatus: result.status,
    responseBody: result.body as any,
    error: result.error,
  });

  return NextResponse.json({ ok: result.ok });
}

function normalizePhone(phone: string, cc: string) {
  const d = phone.replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 10 && !d.startsWith(cc) ? cc + d : d;
}

async function verifyHmac(req: NextRequest, rawBody: string) {
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  const secret = process.env.SHOPIFY_API_SECRET || "";
  if (!hmac || !secret) return false;
  const crypto = await import("node:crypto");
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expected));
}
