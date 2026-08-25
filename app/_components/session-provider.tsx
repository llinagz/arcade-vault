"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { SessionUser } from "@/app/_lib/types";

type SessionContextValue = {
  user: SessionUser | null;
  login: (user: SessionUser | null) => void;
  logout: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

function readUser(): SessionUser | null {
  try {
    return JSON.parse(localStorage.getItem("av_user") || "null");
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    // Read localStorage only after mount to keep server/client markup identical on first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(readUser());
  }, []);

  const login = (nextUser: SessionUser | null) => {
    setUser(nextUser);
    try {
      localStorage.setItem("av_user", JSON.stringify(nextUser));
    } catch {}
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem("av_user");
    } catch {}
  };

  return (
    <SessionContext.Provider value={{ user, login, logout }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return ctx;
}
