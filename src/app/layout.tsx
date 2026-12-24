import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { CartProvider } from "@/components/cart/CartProvider";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const display = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Manoj Confectionery Store — Chocolates, Snacks & More",
    template: "%s | Manoj Confectionery Store",
  },
  description:
    "Shop chocolates, biscuits, namkeen, cold drinks, ice cream and daily essentials from Manoj Confectionery Store. Pay online and pick up from the store.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Manoj Store" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#4a2a1e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-screen font-sans">
        <CartProvider>
          {children}
          <Toaster position="top-right" richColors closeButton />
          <PwaRegister />
        </CartProvider>
      </body>
    </html>
  );
}
