import type { Metadata } from "next";
import "./globals.css";
import ClientProvider from "./ClientProvider";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import MobileHeader from "@/components/TopNav";
import ChatWidget from "@/components/ChatWidget";
import type { Viewport } from 'next';

export const metadata: Metadata = {
  title: "Kiveclair Teem",
  description: "Portail interne de gestion pour l'équipe Kiveclair",
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>
        <ClientProvider>
          <div className="layout-container">
            <Sidebar />
            <MobileHeader />
            <main className="main-content">
              {children}
            </main>
            <BottomNav />
            <ChatWidget />
          </div>
        </ClientProvider>
      </body>
    </html>
  );
}
