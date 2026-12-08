import "./globals.css";
import "./app-utilities.css";
import { ToastProvider } from "../context/ToastContext";
import { Analytics } from "@vercel/analytics/react";
import { Suspense } from "react";
import ReferralTracker from "../components/ReferralTracker";
import UtmTracker from "../components/UtmTracker";

export const metadata = {
  metadataBase: new URL('https://www.joobescrow.com'),
  title: "JoobEscrow | The Universal Web3 Escrow",
  description: "Secure every payment. Pay only when the work is approved. The universal non-custodial escrow platform for freelancers, creators, and businesses.",
  keywords: ["escrow", "web3 escrow", "crypto escrow", "freelance crypto", "smart contract", "secure payment"],
  icons: {
    icon: [{ url: '/logo.svg', type: 'image/svg+xml' }, { url: '/logo.png', type: 'image/png' }],
    apple: '/apple-icon.png',
  },
  openGraph: {
    title: "JoobEscrow | The Universal Web3 Escrow",
    description: "Secure every payment. Pay only when the work is approved. The universal non-custodial escrow platform for freelancers, creators, and businesses.",
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "JoobEscrow: secure every deal with smart escrow on BNB Chain" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "JoobEscrow | The Universal Web3 Escrow",
    description: "Secure every payment. Pay only when the work is approved. The universal non-custodial escrow platform for freelancers, creators, and businesses.",
    images: ["/og-default.png"],
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <ToastProvider>
          {children}
          <Suspense fallback={null}>
            <ReferralTracker />
          </Suspense>
          <UtmTracker />
          <Analytics />
        </ToastProvider>
      </body>
    </html>
  );
}
