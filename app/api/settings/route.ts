/**
 * GET /api/settings — fetch this shop's settings (called from the embedded app UI)
 * PUT /api/settings — save this shop's settings
 *
 * Authenticated via Shopify session in cookie / Authorization header.
 */
import { NextRequest, NextResponse } from "next/server";
import { shopify } from "@/lib/shopify";
import { db, shopSettings } from "@/db";
import { eq } from "drizzle-orm";

async function getShopFromRequest(req: NextRequest): Promise<string | null> {
  // In an embedded app, the session token is in Authorization: Bearer <jwt>
  const auth = req.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  try {
    const payload = await shopify.session.decodeSessionToken(token);
    return payload.dest.replace(/^https?:\/\//, "");
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const shop = await getShopFromRequest(req);
  if (!shop) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db.select().from(shopSettings).where(eq(shopSettings.shop, shop)).limit(1);
  return NextResponse.json(rows[0] || { shop });
}

export async function PUT(req: NextRequest) {
  const shop = await getShopFromRequest(req);
  if (!shop) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const updates = {
    shop,
    zaptiloApiToken: body.zaptiloApiToken ?? null,
    defaultCountryCode: body.defaultCountryCode ?? "91",
    orderPlacedTemplate: body.orderPlacedTemplate ?? null,
    orderShippedTemplate: body.orderShippedTemplate ?? null,
    orderCancelledTemplate: body.orderCancelledTemplate ?? null,
    codVerificationTemplate: body.codVerificationTemplate ?? null,
    abandonedCart1hTemplate: body.abandonedCart1hTemplate ?? null,
    abandonedCart6hTemplate: body.abandonedCart6hTemplate ?? null,
    abandonedCart24hTemplate: body.abandonedCart24hTemplate ?? null,
    enableOrderPlaced: body.enableOrderPlaced ?? true,
    enableOrderShipped: body.enableOrderShipped ?? true,
    enableCodVerification: body.enableCodVerification ?? true,
    enableAbandonedCart: body.enableAbandonedCart ?? true,
    updatedAt: new Date(),
  };

  await db
    .insert(shopSettings)
    .values(updates as any)
    .onConflictDoUpdate({ target: shopSettings.shop, set: updates as any });

  return NextResponse.json({ ok: true });
}
