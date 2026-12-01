"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { SkinProvider } from "./skin-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SkinProvider>
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          toastOptions={{
            duration: 3800,
          }}
        />
      </SkinProvider>
    </ThemeProvider>
  );
}
