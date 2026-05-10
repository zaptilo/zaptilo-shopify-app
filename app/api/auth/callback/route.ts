/**
 * GET /api/auth/callback?shop=<shop>&code=<code>&state=<state>&hmac=<hmac>
 *
 * Shopify redirects here after the merchant authorizes.
 * We exchange the code for an access token, store it via sessionStorage,
 * register webhooks, and redirect into the embedded app.
 */
import { NextRequest, NextResponse } from "next/server";
import { shopify } from "@/lib/shopify";
import { sessionStorage } from "@/lib/sessions";

export async function GET(req: NextRequest) {
  try {
    const callback = await shopify.auth.callback({
      rawRequest: req as any,
      rawResponse: NextResponse as any,
    });

    await sessionStorage.storeSession(callback.session);

    // Register webhook subscriptions defined in shopify.app.toml
    // (in practice, the Shopify CLI uploads them on `shopify app deploy`).
    // This is a backstop in case they drift.
    // await shopify.webhooks.register({ session: callback.session });

    const host = req.nextUrl.searchParams.get("host") ?? "";
    const redirectUrl = `/?shop=${callback.session.shop}&host=${host}`;
    return NextResponse.redirect(new URL(redirectUrl, req.nextUrl));
  } catch (err) {
    console.error("OAuth callback failed:", err);
    return NextResponse.json({ error: "OAuth callback failed", detail: String(err) }, { status: 500 });
  }
}
