// src/app/layout.jsx
import "./globals.css";

export const metadata = {
  title: { default: "Qup admin", template: "%s · Qup admin" },
  description: "Visits across the qupda.com sites",
  robots: { index: false, follow: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
