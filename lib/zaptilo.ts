/**
 * Zaptilo WhatsApp Business API client — server-side only.
 *
 * Each shop has its own Zaptilo API token, stored in `shop_settings` (see db/schema.ts).
 * This module is the single place that talks to https://web.zaptilo.ai.
 */

const BASE_URL = process.env.ZAPTILO_BASE_URL || "https://web.zaptilo.ai";

export interface SendTemplateOpts {
  shopToken: string; // the Zaptilo API token for this shop
  phone: string;
  templateName: string;
  language?: string;
  bodyValues?: string[];
  headerMedia?: { type: "image" | "video" | "document"; link: string; filename?: string };
}

export interface ZaptiloResponse<T = unknown> {
  ok: boolean;
  status: number;
  body: T | null;
  error?: string;
}

export async function sendTemplate(opts: SendTemplateOpts): Promise<ZaptiloResponse> {
  const components: any[] = [];

  if (opts.headerMedia) {
    components.push({
      type: "header",
      parameters: [
        {
          type: opts.headerMedia.type,
          [opts.headerMedia.type]: {
            link: opts.headerMedia.link,
            ...(opts.headerMedia.filename ? { filename: opts.headerMedia.filename } : {}),
          },
        },
      ],
    });
  }

  if (opts.bodyValues && opts.bodyValues.length > 0) {
    components.push({
      type: "body",
      parameters: opts.bodyValues.map((v) => ({ type: "text", text: v })),
    });
  }

  return await request("/api/send/template", "POST", opts.shopToken, {
    phone: normalizePhone(opts.phone),
    template: {
      name: opts.templateName,
      language: { code: opts.language || "en" },
      components,
    },
  });
}

export async function sendText(shopToken: string, phone: string, message: string) {
  return await request("/api/send", "POST", shopToken, {
    phone: normalizePhone(phone),
    message,
  });
}

async function request(path: string, method: string, token: string, body?: unknown): Promise<ZaptiloResponse> {
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });

    let parsed: unknown = null;
    const text = await res.text();
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    return {
      ok: res.ok,
      status: res.status,
      body: parsed,
      error: res.ok ? undefined : (typeof parsed === "string" ? parsed : JSON.stringify(parsed)),
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      body: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function normalizePhone(input: string): string {
  return input.replace(/\D/g, "");
}
