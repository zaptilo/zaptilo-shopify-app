/**
 * Postgres-backed Shopify session store. Implements the SessionStorage interface.
 */
import { Session } from "@shopify/shopify-api";
import { eq } from "drizzle-orm";
import { db, sessions } from "@/db";

export const sessionStorage = {
  async storeSession(session: Session): Promise<boolean> {
    const row = {
      id: session.id,
      shop: session.shop,
      state: session.state,
      isOnline: session.isOnline,
      scope: session.scope ?? null,
      expires: session.expires ?? null,
      accessToken: session.accessToken!,
      onlineAccessInfo: session.onlineAccessInfo ?? null,
    };
    await db
      .insert(sessions)
      .values(row)
      .onConflictDoUpdate({ target: sessions.id, set: row });
    return true;
  },

  async loadSession(id: string): Promise<Session | undefined> {
    const rows = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
    if (rows.length === 0) return undefined;
    const r = rows[0];
    return new Session({
      id: r.id,
      shop: r.shop,
      state: r.state,
      isOnline: r.isOnline,
      scope: r.scope ?? undefined,
      expires: r.expires ?? undefined,
      accessToken: r.accessToken,
      onlineAccessInfo: r.onlineAccessInfo as any,
    });
  },

  async deleteSession(id: string): Promise<boolean> {
    await db.delete(sessions).where(eq(sessions.id, id));
    return true;
  },

  async deleteSessions(ids: string[]): Promise<boolean> {
    for (const id of ids) await this.deleteSession(id);
    return true;
  },

  async findSessionsByShop(shop: string): Promise<Session[]> {
    const rows = await db.select().from(sessions).where(eq(sessions.shop, shop));
    return rows.map(
      (r) =>
        new Session({
          id: r.id,
          shop: r.shop,
          state: r.state,
          isOnline: r.isOnline,
          scope: r.scope ?? undefined,
          expires: r.expires ?? undefined,
          accessToken: r.accessToken,
          onlineAccessInfo: r.onlineAccessInfo as any,
        })
    );
  },
};
