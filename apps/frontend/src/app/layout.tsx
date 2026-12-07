import { connection } from "next/server";
import { appEnvironment } from "@/shared/config/app-environment";
import { AppEnvironmentProvider } from "@/shared/context/AppEnvironmentContext";

import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@/app/globals.css";

export const metadata: Metadata = {
  title: "JM International Exports",
  description:
    "Explore dry fruits, potatoes, onions and more from India-based JM International Exports. Choose your variants, build a cart and review your order before checkout.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();

  return (
    <html lang="en">
      <body>
        <AppEnvironmentProvider environment={appEnvironment()}>
          {children}
        </AppEnvironmentProvider>
      </body>
    </html>
  );
}
