import { useEffect, useState } from "react";
import { API } from "../api.js";

const MODES = [
  { id: "slump", label: "Quiet" },
  { id: null, label: "Normal" },
  { id: "surge", label: "Busy" },
];

// Inside the black area of the trip screen, top right, in line with the Map button.
const box = {
  position: "fixed", top: 86, right: 90, zIndex: 90, display: "flex", gap: 0, alignItems: "stretch",
  border: "1px solid rgba(255, 255, 255, 0.4)", background: "#05070d", color: "#f4f2ef",
  fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase",
};

export default function MarketSwitch({ city }) {
  const [mode, setMode] = useState(null);
  const [error, setError] = useState("");

  // Show what the server has for this city.
  useEffect(() => {
    fetch(`${API}/market`)
      .then((r) => r.json())
      .then((m) => setMode(m.shocks.find((s) => s.destination === city)?.kind ?? null))
      .catch(() => setError("Backend not reachable"));
  }, [city]);

  async function choose(id) {
    setError("");
    try {
      // "Normal" clears every city's setting.
      const res = await fetch(`${API}/market/${id ? "shock" : "reset"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: id ? JSON.stringify({ destination: city, kind: id }) : undefined,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Could not change the market");
      }
      setMode(id);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={box}>
      <span style={{ padding: "10px 14px", opacity: 0.6, borderRight: "1px solid rgba(255,255,255,0.25)" }}>Market</span>
      {MODES.map((m) => (
        <button key={m.label} type="button" data-hover="" aria-pressed={mode === m.id}
          onClick={() => choose(m.id)}
          style={{
            padding: "10px 16px", borderRadius: 0, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase",
            background: mode === m.id ? "#fff" : "transparent",
            color: mode === m.id ? "#05070d" : "#f4f2ef",
          }}>
          {m.label}
        </button>
      ))}
      {error && <small style={{ color: "#ff9a9a", maxWidth: 220, padding: "10px 12px" }}>{error}</small>}
    </div>
  );
}