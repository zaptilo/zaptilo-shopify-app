/**
 * GET /api/auth?shop=<shop>.myshopify.com
 *
 * Entrypoint when a merchant clicks "Install" on the Shopify App Store.
 * Begins OAuth — redirects to Shopify's authorize page.
 */
import { NextRequest, NextResponse } from "next/server";
import { shopify } from "@/lib/shopify";

export async function GET(req: NextRequest) {
  const shop = req.nextUrl.searchParams.get("shop");
  if (!shop || !/^[a-z0-9-]+\.myshopify\.com$/i.test(shop)) {
    return NextResponse.json({ error: "Invalid shop parameter" }, { status: 400 });
  }

  const sanitized = shopify.utils.sanitizeShop(shop, true);
  const authRoute = await shopify.auth.begin({
    shop: sanitized!,
    callbackPath: "/api/auth/callback",
    isOnline: false,
    rawRequest: req as any,
    rawResponse: NextResponse as any,
  });

  return NextResponse.redirect(authRoute as unknown as string);
}
