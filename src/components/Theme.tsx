"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { Moon, Sun } from "lucide-react";

type ThemeValue = [boolean, (dark: boolean) => void];

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({
  initialDark,
  children,
}: {
  initialDark: boolean;
  children: ReactNode;
}) {
  const [dark, setDark] = useState(initialDark);

  function change(next: boolean) {
    setDark(next);

    const value = next ? "dark" : "light";

    document.cookie =
      "dayloop_theme=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
  }

  return (
    <ThemeContext.Provider value={[dark, change]}>
      <div className={dark ? "dayloop-dark" : ""}>{children}</div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const value = useContext(ThemeContext);

  if (!value) {
    throw new Error("Missing ThemeProvider");
  }

  return value;
}

export function ThemeButton() {
  const [dark, change] = useTheme();

  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={() => change(!dark)}
      className="
        rounded-full
        border border-current/25
        p-3
      "
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
