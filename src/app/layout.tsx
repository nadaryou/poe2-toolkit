import type { Metadata } from "next";
import { AppNav } from "./components/AppNav";
import { LocaleProvider } from "./components/LocaleContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "PoE2 Toolkit",
  description: "Path of Exile 2 Price Tracker, Farm Comparator & Build Toolkit",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>
        <LocaleProvider>
          <AppNav />
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
