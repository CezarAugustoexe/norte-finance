"use client";

import * as React from "react";

export type AppSkin = "pulse-mint" | "banco-retro";

const STORAGE_KEY = "norte-finance-skin";

interface SkinContextValue {
  skin: AppSkin;
  setSkin: (next: AppSkin) => void;
}

const SkinContext = React.createContext<SkinContextValue>({
  skin: "pulse-mint",
  setSkin: () => {},
});

export function SkinProvider({ children }: { children: React.ReactNode }) {
  const [skin, setSkinState] = React.useState<AppSkin>("pulse-mint");

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as AppSkin | null;
      if (saved === "pulse-mint" || saved === "banco-retro") {
        setSkinState(saved);
        document.documentElement.setAttribute("data-skin", saved);
      } else {
        document.documentElement.setAttribute("data-skin", "pulse-mint");
      }
    } catch {
      document.documentElement.setAttribute("data-skin", "pulse-mint");
    }
  }, []);

  const setSkin = React.useCallback((next: AppSkin) => {
    setSkinState(next);
    document.documentElement.setAttribute("data-skin", next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <SkinContext.Provider value={{ skin, setSkin }}>
      {children}
    </SkinContext.Provider>
  );
}

export function useSkin() {
  return React.useContext(SkinContext);
}
