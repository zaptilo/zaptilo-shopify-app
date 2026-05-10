/**
 * Embedded Shopify app — root page.
 * Renders inside Shopify Admin via App Bridge. Lets the merchant configure their Zaptilo token + per-event templates.
 */
"use client";
import { useEffect, useState } from "react";
import { Page, Card, BlockStack, Text, TextField, FormLayout, Button, Banner, Checkbox, InlineStack, Divider } from "@shopify/polaris";

type EventConfig = { template: string; lang: string; fields: string[] } | null;

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [token, setToken] = useState("");
  const [country, setCountry] = useState("91");

  const [enableOrderPlaced, setEnableOrderPlaced] = useState(true);
  const [enableOrderShipped, setEnableOrderShipped] = useState(true);
  const [enableCod, setEnableCod] = useState(true);
  const [enableAbandoned, setEnableAbandoned] = useState(true);

  const [orderPlaced, setOrderPlaced] = useState("");
  const [orderShipped, setOrderShipped] = useState("");
  const [orderCancelled, setOrderCancelled] = useState("");
  const [cod, setCod] = useState("");
  const [ab1, setAb1] = useState("");
  const [ab6, setAb6] = useState("");
  const [ab24, setAb24] = useState("");

  // Format: "template_name|en|field1,field2,field3"
  const parse = (raw: string): EventConfig => {
    const t = raw.trim();
    if (!t) return null;
    const [template, lang, fieldsRaw] = t.split("|").map((s) => s.trim());
    if (!template) return null;
    return {
      template,
      lang: lang || "en",
      fields: (fieldsRaw || "").split(",").map((s) => s.trim()).filter(Boolean),
    };
  };

  const stringify = (cfg: EventConfig) =>
    cfg ? `${cfg.template}|${cfg.lang}|${(cfg.fields || []).join(",")}` : "";

  useEffect(() => {
    fetch("/api/settings", { headers: { Authorization: `Bearer ${getSessionToken()}` } })
      .then((r) => r.json())
      .then((data) => {
        setToken(data.zaptiloApiToken || "");
        setCountry(data.defaultCountryCode || "91");
        setEnableOrderPlaced(data.enableOrderPlaced ?? true);
        setEnableOrderShipped(data.enableOrderShipped ?? true);
        setEnableCod(data.enableCodVerification ?? true);
        setEnableAbandoned(data.enableAbandonedCart ?? true);
        setOrderPlaced(stringify(data.orderPlacedTemplate));
        setOrderShipped(stringify(data.orderShippedTemplate));
        setOrderCancelled(stringify(data.orderCancelledTemplate));
        setCod(stringify(data.codVerificationTemplate));
        setAb1(stringify(data.abandonedCart1hTemplate));
        setAb6(stringify(data.abandonedCart6hTemplate));
        setAb24(stringify(data.abandonedCart24hTemplate));
        setLoading(false);
      })
      .catch((e) => { setError(String(e)); setLoading(false); });
  }, []);

  const save = async () => {
    setSaving(true); setError(null); setSuccess(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getSessionToken()}` },
        body: JSON.stringify({
          zaptiloApiToken: token,
          defaultCountryCode: country,
          enableOrderPlaced, enableOrderShipped,
          enableCodVerification: enableCod,
          enableAbandonedCart: enableAbandoned,
          orderPlacedTemplate: parse(orderPlaced),
          orderShippedTemplate: parse(orderShipped),
          orderCancelledTemplate: parse(orderCancelled),
          codVerificationTemplate: parse(cod),
          abandonedCart1hTemplate: parse(ab1),
          abandonedCart6hTemplate: parse(ab6),
          abandonedCart24hTemplate: parse(ab24),
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setSuccess("Saved.");
    } catch (e) { setError(String(e)); }
    finally { setSaving(false); }
  };

  if (loading) return <Page title="Zaptilo WhatsApp">Loading…</Page>;

  return (
    <Page title="Zaptilo WhatsApp" subtitle="Send order, COD, and abandoned cart messages on WhatsApp">
      <BlockStack gap="400">
        {error && <Banner tone="critical" title="Error">{error}</Banner>}
        {success && <Banner tone="success" title="Saved">{success}</Banner>}

        <Card>
          <BlockStack gap="300">
            <Text as="h2" variant="headingMd">Zaptilo connection</Text>
            <FormLayout>
              <TextField
                label="Zaptilo API token"
                value={token}
                onChange={setToken}
                autoComplete="off"
                type="password"
                helpText="Get from web.zaptilo.ai → Developer Tools → Access Tokens"
              />
              <TextField
                label="Default country code (digits only)"
                value={country}
                onChange={setCountry}
                autoComplete="off"
              />
            </FormLayout>
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h2" variant="headingMd">Order events</Text>
            <Checkbox label="Send WhatsApp on order placed (paid)" checked={enableOrderPlaced} onChange={setEnableOrderPlaced} />
            <TextField label="Order placed template" value={orderPlaced} onChange={setOrderPlaced} autoComplete="off"
              placeholder="order_confirmation|en|customer_first_name,order_number,order_total" />

            <Checkbox label="Send WhatsApp on order shipped (fulfilled)" checked={enableOrderShipped} onChange={setEnableOrderShipped} />
            <TextField label="Order shipped template" value={orderShipped} onChange={setOrderShipped} autoComplete="off"
              placeholder="order_shipped|en|customer_first_name,order_number,tracking_url" />

            <TextField label="Order cancelled template (optional)" value={orderCancelled} onChange={setOrderCancelled} autoComplete="off"
              placeholder="order_cancelled|en|customer_first_name,order_number" />
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h2" variant="headingMd">COD verification</Text>
            <Text as="p" tone="subdued">Sends a confirmation request when a Cash-on-Delivery order is placed. Reduces RTO 25-40% for Indian D2C.</Text>
            <Checkbox label="Enable COD verification" checked={enableCod} onChange={setEnableCod} />
            <TextField label="COD verification template" value={cod} onChange={setCod} autoComplete="off"
              placeholder="cod_verification|en|customer_first_name,order_number,order_total" />
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h2" variant="headingMd">Abandoned cart recovery</Text>
            <Checkbox label="Enable abandoned cart recovery (1h, 6h, 24h)" checked={enableAbandoned} onChange={setEnableAbandoned} />
            <TextField label="1-hour reminder template" value={ab1} onChange={setAb1} autoComplete="off"
              placeholder="abandoned_cart_1h|en|customer_first_name,cart_url" />
            <TextField label="6-hour reminder template" value={ab6} onChange={setAb6} autoComplete="off"
              placeholder="abandoned_cart_6h|en|customer_first_name,cart_total,cart_url" />
            <TextField label="24-hour reminder template" value={ab24} onChange={setAb24} autoComplete="off"
              placeholder="abandoned_cart_24h|en|customer_first_name,cart_url" />
          </BlockStack>
        </Card>

        <InlineStack align="end">
          <Button variant="primary" onClick={save} loading={saving}>Save settings</Button>
        </InlineStack>

        <Divider />
        <Text as="p" tone="subdued">
          Field tokens for templates: customer_first_name · customer_full_name · order_number · order_total · order_status · tracking_number · tracking_url · cart_total · cart_url · shop_name
        </Text>
      </BlockStack>
    </Page>
  );
}

function getSessionToken(): string {
  // App Bridge session token from the iframe context. In production, use @shopify/app-bridge-react useAppBridge.
  // This minimal stub is replaced when running embedded in Shopify Admin.
  return typeof window !== "undefined" && (window as any).shopify?.idToken
    ? (window as any).shopify.idToken()
    : "";
}
