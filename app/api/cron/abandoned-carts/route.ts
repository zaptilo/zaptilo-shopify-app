/**
 * Hourly cron — sweeps abandoned_carts for 1h / 6h / 24h reminders.
 *
 * Deploy as Vercel Cron with vercel.json:
 *   { "crons": [{ "path": "/api/cron/abandoned-carts", "schedule": "0 * * * *" }] }
 */
import { NextRequest, NextResponse } from "next/server";
import { db, abandonedCarts, shopSettings, messageLog } from "@/db";
import { and, eq, isNull, lte } from "drizzle-orm";
import { sendTemplate } from "@/lib/zaptilo";

export async function GET(req: NextRequest) {
  // Optional: protect with a Vercel-cron secret header
  const secret = req.headers.get("authorization");
  if (process.env.CRON_SECRET && secret !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stages: { hours: number; flagCol: "sent1hAt" | "sent6hAt" | "sent24hAt"; templateField: any }[] = [
    { hours: 1, flagCol: "sent1hAt", templateField: shopSettings.abandonedCart1hTemplate },
    { hours: 6, flagCol: "sent6hAt", templateField: shopSettings.abandonedCart6hTemplate },
    { hours: 24, flagCol: "sent24hAt", templateField: shopSettings.abandonedCart24hTemplate },
  ];

  let totalSent = 0;
  for (const stage of stages) {
    const threshold = new Date(Date.now() - stage.hours * 60 * 60 * 1000);
    const candidates = await db
      .select()
      .from(abandonedCarts)
      .where(
        and(
          isNull(abandonedCarts.recoveredAt),
          isNull(abandonedCarts[stage.flagCol]),
          lte(abandonedCarts.capturedAt, threshold)
        )
      )
      .limit(100);

    for (const cart of candidates) {
      const settingsRows = await db.select().from(shopSettings).where(eq(shopSettings.shop, cart.shop)).limit(1);
      const settings = settingsRows[0];
      if (!settings?.zaptiloApiToken || !settings.enableAbandonedCart || !cart.customerPhone) continue;

      const cfg: any =
        stage.flagCol === "sent1hAt"
          ? settings.abandonedCart1hTemplate
          : stage.flagCol === "sent6hAt"
            ? settings.abandonedCart6hTemplate
            : settings.abandonedCart24hTemplate;
      if (!cfg) continue;

      const tokens: Record<string, string> = {
        customer_first_name: cart.customerFirstName || "there",
        cart_total: String(cart.cartTotal || "0"),
        cart_items_count: String(cart.cartItemsCount || 0),
        cart_url: cart.cartUrl || "",
        shop_name: cart.shop,
      };
      const bodyValues = (cfg.fields || []).map((f: string) => tokens[f] ?? "");

      const result = await sendTemplate({
        shopToken: settings.zaptiloApiToken,
        phone: cart.customerPhone,
        templateName: cfg.template,
        language: cfg.lang || "en",
        bodyValues,
      });

      await db.update(abandonedCarts).set({ [stage.flagCol]: new Date() }).where(eq(abandonedCarts.id, cart.id));
      await db.insert(messageLog).values({
        shop: cart.shop,
        event: `abandoned_cart_${stage.hours}h`,
        referenceId: cart.checkoutToken,
        phone: cart.customerPhone,
        template: cfg.template,
        requestBody: { tokens, cfg },
        responseStatus: result.status,
        responseBody: result.body as any,
        error: result.error,
      });
      totalSent++;
    }
  }

  return NextResponse.json({ ok: true, sent: totalSent });
}
