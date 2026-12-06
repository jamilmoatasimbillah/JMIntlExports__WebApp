import { connection } from "next/server";
import { appEnvironment } from "@/shared/config/app-environment";
import { AppEnvironmentProvider } from "@/shared/context/AppEnvironmentContext";

import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@/app/globals.css";

export const metadata: Metadata = {
  title: "JM International Exports",
  description: "Explore the JM International Exports collection and order with quick, secure checkout.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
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
