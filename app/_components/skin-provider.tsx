"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_SKIN, type Skin } from "@/app/_games/types";

type SkinContextValue = {
  skin: Skin;
  setSkin: (skin: Skin) => void;
};

const SkinContext = createContext<SkinContextValue | null>(null);

function readSkin(): Skin {
  try {
    const raw = localStorage.getItem("av_skin");
    if (raw === "neon" || raw === "retro" || raw === "clasico") return raw;
    return DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

// Preferencia de paleta de colores, global para todos los juegos con motor
// real (no es una preferencia por juego). Mismo patrón que
// app/_components/session-provider.tsx: estado inicial `DEFAULT_SKIN` en el
// primer render, y solo se lee `localStorage` dentro de un `useEffect` tras
// el montaje, para no romper la hidratación.
export function SkinProvider({ children }: { children: React.ReactNode }) {
  const [skin, setSkinState] = useState<Skin>(DEFAULT_SKIN);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSkinState(readSkin());
  }, []);

  const setSkin = (next: Skin) => {
    setSkinState(next);
    try {
      localStorage.setItem("av_skin", next);
    } catch {}
  };

  return (
    <SkinContext.Provider value={{ skin, setSkin }}>
      {children}
    </SkinContext.Provider>
  );
}

export function useSkin(): SkinContextValue {
  const ctx = useContext(SkinContext);
  if (!ctx) {
    throw new Error("useSkin must be used within a SkinProvider");
  }
  return ctx;
}
