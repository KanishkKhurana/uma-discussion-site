import type { Metadata } from "next";
import "@/styles/globals.css";
import { Providers } from "./providers";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: "UMA Discussions",
  description: "Threaded discussions for every UMA vote",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          <main
            className="max-w-page mx-auto px-4 pt-8"
            style={{ paddingTop: "calc(var(--header-height) + 32px)" }}
          >
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
