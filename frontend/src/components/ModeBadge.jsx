import { useEffect, useState } from "react";
import { API } from "../api.js";

const BASE = {
  position: "fixed", top: 16, right: 16, zIndex: 90, padding: "6px 14px", borderRadius: 999,
  fontSize: 12, background: "rgba(10, 14, 24, 0.85)", border: "1px solid #333c52", color: "#f4f2ef",
};

export default function ModeBadge() {
  const [mode, setMode] = useState(null); // "live", "practice" or "down"

  useEffect(() => {
    let stop = false;
    async function check() {
      try {
        const h = await (await fetch(`${API}/health`)).json();
        if (stop) return;
        if (h.llm_provider === "mock") setMode("practice");
        else setMode(h.llm_calls?.offline ? "down" : "live");
      } catch {
        if (!stop) setMode(null);
      }
    }
    check();
    const timer = setInterval(check, 8000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);

  if (!mode) return null;
  const text = {
    live: "● Live AI",
    practice: "○ Practice mode (scripted sellers)",
    down: "! AI unavailable, using practice mode",
  }[mode];
  const colour = { live: "#8fe3a5", practice: "#f5c451", down: "#ff8a80" }[mode];
  return <div style={{ ...BASE, color: colour }}>{text}</div>;
}