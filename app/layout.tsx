import "@shopify/polaris/build/esm/styles.css";
import { AppProvider } from "@shopify/polaris";
import enTranslations from "@shopify/polaris/locales/en.json";
import Script from "next/script";

export const metadata = {
  title: "Zaptilo WhatsApp",
  description: "Send WhatsApp Business messages from Shopify via Zaptilo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Script src="https://cdn.shopify.com/shopifycloud/app-bridge.js" strategy="beforeInteractive" />
        <AppProvider i18n={enTranslations}>{children}</AppProvider>
      </body>
    </html>
  );
}
