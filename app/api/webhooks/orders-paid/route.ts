/**
 * Webhook: Shopify "orders/paid" — fires when an order is paid (or COD created).
 * - For COD orders: send a COD verification template
 * - For paid orders: send an order_placed template
 */
import { NextRequest, NextResponse } from "next/server";
import { db, shopSettings, messageLog } from "@/db";
import { eq } from "drizzle-orm";
import { sendTemplate } from "@/lib/zaptilo";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const valid = await verifyHmac(req, rawBody);
  if (!valid) return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });

  const shop = req.headers.get("x-shopify-shop-domain") || "";
  const order = JSON.parse(rawBody);

  const settings = await fetchShopSettings(shop);
  if (!settings?.zaptiloApiToken) return NextResponse.json({ ok: true, skipped: "no token" });

  const isCOD = (order.payment_gateway_names ?? []).some((g: string) => /cod|cash on delivery/i.test(g));
  const cfg = (isCOD ? settings.codVerificationTemplate : settings.orderPlacedTemplate) as any;
  const enabled = isCOD ? settings.enableCodVerification : settings.enableOrderPlaced;
  if (!cfg || !enabled) return NextResponse.json({ ok: true, skipped: "disabled" });

  const tokens = orderTokens(order, settings.defaultCountryCode || "91");
  if (!tokens.phone) return NextResponse.json({ ok: true, skipped: "no phone" });

  const bodyValues = (cfg.fields || []).map((f: string) => tokens[f] ?? "");

  const result = await sendTemplate({
    shopToken: settings.zaptiloApiToken,
    phone: tokens.phone,
    templateName: cfg.template,
    language: cfg.lang || "en",
    bodyValues,
  });

  await db.insert(messageLog).values({
    shop,
    event: isCOD ? "cod_verification" : "order_placed",
    referenceId: String(order.id),
    phone: tokens.phone,
    template: cfg.template,
    requestBody: { tokens, cfg },
    responseStatus: result.status,
    responseBody: result.body as any,
    error: result.error,
  });

  return NextResponse.json({ ok: result.ok, status: result.status });
}

async function fetchShopSettings(shop: string) {
  const rows = await db.select().from(shopSettings).where(eq(shopSettings.shop, shop)).limit(1);
  return rows[0];
}

function orderTokens(order: any, defaultCC: string) {
  const rawPhone = order.billing_address?.phone || order.customer?.phone || order.shipping_address?.phone || "";
  const phone = normalizePhone(rawPhone, defaultCC);
  return {
    phone,
    customer_first_name: order.customer?.first_name || order.billing_address?.first_name || "",
    customer_full_name:
      `${order.customer?.first_name || ""} ${order.customer?.last_name || ""}`.trim(),
    order_number: String(order.order_number || order.name),
    order_total: `${order.currency} ${Number(order.total_price).toFixed(2)}`,
    order_status: order.financial_status || "",
    shop_name: order.shop_name || "",
  } as Record<string, string>;
}

function normalizePhone(phone: string, defaultCC: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return digits.length <= 10 && !digits.startsWith(defaultCC) ? defaultCC + digits : digits;
}

async function verifyHmac(req: NextRequest, rawBody: string): Promise<boolean> {
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  const secret = process.env.SHOPIFY_API_SECRET || "";
  if (!hmac || !secret) return false;

  const crypto = await import("node:crypto");
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expected));
}
