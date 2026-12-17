import { useEffect, useRef, useState } from "react";
import { API } from "../api.js";
import "./TripScreen.css";

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const HUBS = ["Delhi", "Mumbai", "Kolkata"];
const INTERESTS = ["quiet", "romantic", "lively", "food", "heritage", "family", "views", "pool"];

export default function TripScreen({ city, onClose }) {
  const [form, setForm] = useState({
    origin: "", start_date: "", nights: 3, travellers: 2,
    budget_total: 50000, stairs_free: false, interests: [],
  });
  const [events, setEvents] = useState([]);
  const [saved, setSaved] = useState(0);
  const [trip, setTrip] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const control = useRef(null);

  useEffect(() => () => control.current?.abort(), []);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggle = (tag) =>
    set("interests", form.interests.includes(tag)
      ? form.interests.filter((t) => t !== tag)
      : [...form.interests, tag]);

  async function start() {
    control.current = new AbortController();
    setEvents([]);
    setSaved(0);
    setTrip(null);
    setError("");
    setBusy(true);
    const profile = {
      ...form,
      destination: city.name,
      origin: form.origin || null,
      start_date: form.start_date || null,
    };
    try {
      const res = await fetch(`${API}/trip/stream?delay=0.8`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
        signal: control.current.signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(typeof body.detail === "string" ? body.detail : "Please check your trip details.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop();
        for (const part of parts) {
          const event = JSON.parse(part.replace(/^data: /, ""));
          if (event.type === "round" || event.type === "item_done") setEvents((all) => [...all, event]);
          if (event.type === "item_done") setSaved(event.running_saved);
          if (event.type === "done") setTrip(event.trip);
          if (event.type === "error") setError(event.message);
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    }
    setBusy(false);
  }

  const number = (key, label) => (
    <label>
      {label}
      <input type="number" min="1" value={form[key]} disabled={busy}
        onChange={(e) => set(key, Number(e.target.value))} />
    </label>
  );

  return (
    <div className="trip">
      <button type="button" className="trip-back" data-hover="" onClick={onClose}>← Map</button>
      <h1>{city.name}</h1>

      <div className="trip-form">
        <label>
          Flying from
          <select value={form.origin} disabled={busy} onChange={(e) => set("origin", e.target.value)}>
            <option value="">No flights</option>
            {HUBS.filter((h) => h !== city.name).map((h) => <option key={h}>{h}</option>)}
          </select>
        </label>
        <label>
          Start date
          <input type="date" value={form.start_date} disabled={busy}
            onChange={(e) => set("start_date", e.target.value)} />
        </label>
        {number("nights", "Nights")}
        {number("travellers", "People")}
        {number("budget_total", "Budget (₹)")}
      </div>

      <div className="trip-form trip-chips">
        {INTERESTS.map((tag) => (
          <button key={tag} type="button" data-hover="" disabled={busy}
            className={form.interests.includes(tag) ? "chip on" : "chip"}
            aria-pressed={form.interests.includes(tag)} onClick={() => toggle(tag)}>
            {tag}
          </button>
        ))}
        <button type="button" data-hover="" disabled={busy}
          className={form.stairs_free ? "chip on" : "chip"}
          aria-pressed={form.stairs_free} onClick={() => set("stairs_free", !form.stairs_free)}>
          step-free
        </button>
      </div>

      <div className="trip-form">
        <button type="button" data-hover="" disabled={busy} onClick={start}>
          {busy ? "Negotiating…" : "Negotiate my trip"}
        </button>
      </div>

      <p className="trip-saved">Saved so far <strong>{rupees(saved)}</strong></p>
      {error && <p className="trip-error">{error}</p>}

      <div className="trip-feed">
        {events.map((e, i) =>
          e.type === "round" ? (
            <div key={i} className="round">
              <small>{e.item_name} · round {e.round}</small>
              <p className="you">{e.traveller}</p>
              <p className="them">{e.supplier}</p>
            </div>
          ) : (
            <p key={i} className="deal">
              ✓ {e.item_name}: {rupees(e.line.final_total)} (saved {rupees(e.line.saved)})
              {e.line.perks.length > 0 && ` · free extras: ${e.line.perks.join(", ")}`}
            </p>
          ),
        )}
      </div>

      {trip && (
        <p className="trip-total">
          Total {rupees(trip.final_total)} instead of {rupees(trip.list_total)}
          {trip.within_budget ? "" : " (over your budget)"}
        </p>
      )}
    </div>
  );
}