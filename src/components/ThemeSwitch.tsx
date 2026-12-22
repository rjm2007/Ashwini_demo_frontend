"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

const key = "warranty-ai.theme";

function setTheme(light: boolean) {
  document.documentElement.dataset.theme = light ? "light" : "dark";
}

export default function ThemeSwitch() {
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setTheme(event.newValue !== "dark");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function toggle() {
    const light = document.documentElement.dataset.theme !== "light";
    setTheme(light);
    try { localStorage.setItem(key, light ? "light" : "dark"); }
    catch { /* Keep the selected appearance for this page when storage is blocked. */ }
  }

  return <button type="button" className="icon-button appearance" onClick={toggle}>
    <span title="Switch to light mode"><Sun size={18} aria-hidden /><span className="sr-only">Switch to light mode</span></span>
    <span title="Switch to dark mode"><Moon size={18} aria-hidden /><span className="sr-only">Switch to dark mode</span></span>
  </button>;
}
