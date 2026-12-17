import { useEffect, useState } from "react";
import { API } from "../api.js";

const MODES = [
  { id: "slump", label: "Quiet" },
  { id: null, label: "Normal" },
  { id: "surge", label: "Busy" },
];

const box = {
  position: "fixed", right: 24, bottom: 24, zIndex: 90, display: "flex", gap: 6,
  alignItems: "center", padding: 8, borderRadius: 999, background: "#111726",
  border: "1px solid #333c52", color: "#f4f2ef",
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
      {MODES.map((m) => (
        <button key={m.label} type="button" data-hover="" aria-pressed={mode === m.id}
          onClick={() => choose(m.id)}
          style={{
            padding: "8px 16px", borderRadius: 999,
            background: mode === m.id ? "#f5c451" : "transparent",
            color: mode === m.id ? "#111" : "#f4f2ef",
          }}>
          {m.label}
        </button>
      ))}
      {error && <small style={{ color: "#ff8a80", maxWidth: 240 }}>{error}</small>}
    </div>
  );
}