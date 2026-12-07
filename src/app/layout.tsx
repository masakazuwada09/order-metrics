import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Order metrics",
  description: "Sales, top products, repeat customers and returns for May to October 2025.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
