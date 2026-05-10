# Zaptilo WhatsApp for Shopify

> Send WhatsApp Business messages from your Shopify store — order confirmations, dispatch alerts, COD verification, abandoned cart recovery — via the Zaptilo WhatsApp API. Free Shopify app, pay-as-you-go INR pricing on the messaging side.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000)](https://vercel.com)
[![Zaptilo](https://img.shields.io/badge/powered_by-Zaptilo.ai-d97706)](https://zaptilo.ai)

## Features

| Event | Webhook | Default behavior |
|---|---|---|
| **Order placed (paid)** | `orders/paid` | Send order confirmation template |
| **COD order placed** | `orders/paid` (when `cod` payment gateway) | Send COD verification template |
| **Order shipped** | `orders/fulfilled` | Send dispatch alert with tracking URL |
| **Order cancelled** | `orders/cancelled` | Send cancellation notification |
| **Abandoned cart 1h / 6h / 24h** | `checkouts/create` + cron | Three-stage WhatsApp recovery sequence |

Plus an embedded admin UI built with Polaris where merchants paste their Zaptilo API token and map templates per event.

## Tech stack

- **Next.js 14** (App Router) on **Vercel**
- **Postgres** via **Drizzle ORM** (Vercel Postgres / Neon / Supabase)
- **Shopify Node API** for OAuth + webhook signature verification
- **Polaris** + **App Bridge React** for the embedded admin UI
- **Vercel Cron** for hourly abandoned-cart sweep

## Repo layout

```
zaptilo-shopify-app/
├── app/                              ← Next.js App Router
│   ├── layout.tsx                    Polaris provider + App Bridge script
│   ├── page.tsx                      Embedded settings UI (paste token, map templates)
│   └── api/
│       ├── auth/                     OAuth begin + callback
│       ├── webhooks/
│       │   ├── orders-paid/          (incl. COD detection)
│       │   ├── orders-fulfilled/
│       │   ├── checkouts-create/     captures abandoned carts
│       │   └── gdpr/                 customers/data_request, redact, shop/redact
│       ├── settings/                 GET / PUT shop settings
│       └── cron/abandoned-carts/     hourly sweep — Vercel Cron
├── db/
│   ├── schema.ts                     Drizzle Postgres schema (sessions, settings, abandoned_carts, message_log)
│   └── index.ts                      DB client
├── lib/
│   ├── shopify.ts                    Shopify SDK setup
│   ├── sessions.ts                   Postgres-backed session store
│   └── zaptilo.ts                    Zaptilo REST API wrapper
├── shopify.app.toml                  App config (scopes, webhooks, app proxy)
├── vercel.json                       Vercel cron config
├── drizzle.config.ts
├── .env.example
└── README.md
```

## Setup

### 1. Create the Shopify Partner app

1. Sign up free at [partners.shopify.com](https://partners.shopify.com/)
2. Apps → Create app → Custom or Public app
3. Note your **Client ID (API key)** and **Client secret**
4. Set App URL: `https://your-app.vercel.app`
5. Set Allowed redirection URLs: `https://your-app.vercel.app/api/auth/callback`

### 2. Set up a database

Use Vercel Postgres (free tier), Neon, or Supabase. Get the connection string.

### 3. Local development

```bash
git clone https://github.com/zaptilo/zaptilo-shopify-app.git
cd zaptilo-shopify-app
npm install
cp .env.example .env.local
# Fill in: SHOPIFY_API_KEY, SHOPIFY_API_SECRET, SHOPIFY_APP_URL, DATABASE_URL, etc.
npx drizzle-kit push:pg          # create tables
npm run dev                       # start at localhost:3000
```

For local Shopify dev, you'll need a tunnel like `ngrok` so Shopify can reach your localhost. Or use the [Shopify CLI](https://shopify.dev/docs/apps/tools/cli):

```bash
npm install -g @shopify/cli @shopify/app
shopify app dev
```

### 4. Deploy to Vercel

1. Push to GitHub
2. Import to Vercel → connect this repo
3. Add env vars (same as `.env.local`)
4. Connect Vercel Postgres / paste DATABASE_URL
5. Deploy
6. Update `application_url` in `shopify.app.toml` and the Shopify Partner dashboard with the Vercel URL
7. `shopify app deploy` from CLI to register webhook subscriptions

### 5. Submit to Shopify App Store

1. From Shopify Partner dashboard → Apps → Distribution → Public distribution
2. Fill the listing: name, tagline, description, screenshots, pricing (free), categories
3. Privacy policy URL: `https://zaptilo.ai/privacy`
4. Terms of use URL: `https://zaptilo.ai/terms`
5. Submit for review — typically 1-3 weeks

## How merchants use it

1. Click "Install" on the Shopify App Store listing
2. Approve the OAuth scopes
3. Embedded app opens inside their Shopify Admin
4. Paste their Zaptilo API token (from web.zaptilo.ai → Developer Tools)
5. Map templates per event: `template_name|en|customer_first_name,order_number,...`
6. Approved templates auto-fire on Shopify events

## Pricing

The app is **free**. Merchants pay Zaptilo for the WhatsApp messages they send (from ₹0.04/msg at volume, INR with GST invoice).

## Sister integrations

- [WordPress / WooCommerce plugin](https://github.com/zaptilo/wordpress-whatsapp-plugin)
- [Zoho Marketplace extensions (CRM, Books, Invoice, Desk, Recruit, People)](https://github.com/zaptilo)
- [Zapier app](https://github.com/zaptilo/zaptilo-zapier-app)

## Support

- Plugin docs: <https://zaptilo.ai/shopify-whatsapp-integration>
- Sign up: <https://zaptilo.ai>
- Email: connect@zaptilo.ai

## License

MIT — see [LICENSE](./LICENSE).
